use crate::audio::decoder::{DecoderCommand, DecoderEvent, DecoderWorker};
use crate::audio::output::{list_output_devices, AudioOutputStream};
use crate::domain::playback::AudioDeviceDescriptor;
use parking_lot::{Mutex, RwLock};
use rtrb::RingBuffer;
use std::path::Path;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::Arc;

pub struct AudioEngine {
    worker: DecoderWorker,
    _output_stream: Arc<Mutex<Option<AudioOutputStream>>>,
    output_error: Arc<Mutex<Option<String>>>,
    active_generation: Arc<AtomicU64>,
    shutdown: Arc<AtomicBool>,
    worker_thread: Option<std::thread::JoinHandle<()>>,
    init_thread: Option<std::thread::JoinHandle<()>>,
    position_sec: Arc<Mutex<f64>>,
    duration_sec: Arc<Mutex<f64>>,
    volume: Arc<RwLock<f32>>,
    is_muted: Arc<AtomicBool>,
    is_playing: Arc<AtomicBool>,
    needs_flush: Arc<AtomicBool>,
    sample_rate: Arc<Mutex<Option<u32>>>,
    channels: Arc<Mutex<Option<u16>>>,
}

unsafe impl Send for AudioEngine {}
unsafe impl Sync for AudioEngine {}

impl Drop for AudioEngine {
    fn drop(&mut self) {
        self.active_generation.fetch_add(1, Ordering::SeqCst);
        self.is_playing.store(false, Ordering::SeqCst);
        self.shutdown.store(true, Ordering::SeqCst);
        self.worker.send(DecoderCommand::Shutdown);
        if let Some(handle) = self.worker_thread.take() {
            let _ = handle.join();
        }
        if let Some(handle) = self.init_thread.take() {
            let _ = handle.join();
        }
    }
}

impl AudioEngine {
    pub fn new() -> (Self, std::sync::mpsc::Receiver<DecoderEvent>) {
        Self::new_with_audio(true)
    }

    #[cfg(test)]
    pub(crate) fn new_headless() -> (Self, std::sync::mpsc::Receiver<DecoderEvent>) {
        Self::new_with_audio(false)
    }

    fn new_with_audio(init_audio: bool) -> (Self, std::sync::mpsc::Receiver<DecoderEvent>) {
        let (producer, consumer) = RingBuffer::<f32>::new(384_000);
        let (event_tx, event_rx) = std::sync::mpsc::channel::<DecoderEvent>();

        let is_playing = Arc::new(AtomicBool::new(false));
        let is_muted = Arc::new(AtomicBool::new(false));
        let needs_flush = Arc::new(AtomicBool::new(false));
        let active_generation = Arc::new(AtomicU64::new(0));
        let shutdown = Arc::new(AtomicBool::new(false));
        let volume = Arc::new(RwLock::new(0.85f32));
        let position_sec = Arc::new(Mutex::new(0.0f64));
        let duration_sec = Arc::new(Mutex::new(0.0f64));

        let (worker, worker_thread) = DecoderWorker::spawn(
            producer,
            is_playing.clone(),
            active_generation.clone(),
            shutdown.clone(),
            duration_sec.clone(),
            position_sec.clone(),
            event_tx,
        );

        let output_stream = Arc::new(Mutex::new(None));
        let output_error = Arc::new(Mutex::new(None));
        let sample_rate = Arc::new(Mutex::new(None));
        let channels = Arc::new(Mutex::new(None));

        let init_thread = if init_audio {
            let out_clone = output_stream.clone();
            let err_clone = output_error.clone();
            let sr_clone = sample_rate.clone();
            let ch_clone = channels.clone();
            let vol_clone = volume.clone();
            let muted_clone = is_muted.clone();
            let playing_clone = is_playing.clone();
            let pos_clone = position_sec.clone();
            let flush_clone = needs_flush.clone();
            let dur_clone = duration_sec.clone();

            std::thread::Builder::new()
                .name("spot-audio-init".to_string())
                .spawn(move || {
                    match AudioOutputStream::new(
                        consumer,
                        vol_clone,
                        muted_clone,
                        playing_clone,
                        pos_clone,
                        flush_clone,
                        dur_clone,
                    ) {
                        Ok(stream) => {
                            *sr_clone.lock() = Some(stream.sample_rate);
                            *ch_clone.lock() = Some(stream.channels);
                            *out_clone.lock() = Some(stream);
                        }
                        Err(err) => {
                            log::warn!("Audio output initialization failed: {}", err);
                            *err_clone.lock() = Some(err);
                        }
                    }
                })
                .ok()
        } else {
            drop(consumer);
            *output_error.lock() = Some("Headless test audio mode.".to_string());
            None
        };

        (
            Self {
                worker,
                _output_stream: output_stream,
                output_error,
                active_generation,
                shutdown,
                worker_thread: Some(worker_thread),
                init_thread,
                position_sec,
                duration_sec,
                volume,
                is_muted,
                is_playing,
                needs_flush,
                sample_rate,
                channels,
            },
            event_rx,
        )
    }

    pub fn play_file(&self, path: &Path, start_pos_ms: u64, paused: bool) -> u64 {
        let gen = self.active_generation.fetch_add(1, Ordering::SeqCst) + 1;
        self.needs_flush.store(true, Ordering::SeqCst);
        let start_sec = (start_pos_ms as f64) / 1000.0;
        *self.position_sec.lock() = start_sec;
        *self.duration_sec.lock() = 0.0;
        self.is_playing.store(!paused, Ordering::SeqCst);

        let target_sr = self.sample_rate.lock().unwrap_or(48000);
        self.worker.send(DecoderCommand::Load {
            generation: gen,
            path: path.to_path_buf(),
            start_pos_sec: start_sec,
            target_sample_rate: target_sr,
        });
        gen
    }

    pub fn pause(&self) {
        self.is_playing.store(false, Ordering::SeqCst);
    }

    pub fn resume(&self) {
        self.is_playing.store(true, Ordering::SeqCst);
    }

    pub fn stop(&self) {
        let gen = self.active_generation.fetch_add(1, Ordering::SeqCst) + 1;
        self.is_playing.store(false, Ordering::SeqCst);
        self.needs_flush.store(true, Ordering::SeqCst);
        *self.position_sec.lock() = 0.0;
        *self.duration_sec.lock() = 0.0;
        self.worker.send(DecoderCommand::Stop { generation: gen });
    }

    pub fn seek_ms(&self, position_ms: u64) -> u64 {
        let gen = self.active_generation.load(Ordering::SeqCst);
        let dur_sec = *self.duration_sec.lock();
        let target_sec = if dur_sec > 0.0 {
            ((position_ms as f64) / 1000.0).clamp(0.0, dur_sec)
        } else {
            (position_ms as f64) / 1000.0
        };
        *self.position_sec.lock() = target_sec;
        self.needs_flush.store(true, Ordering::SeqCst);
        self.worker.send(DecoderCommand::Seek {
            generation: gen,
            position_sec: target_sec,
        });
        (target_sec * 1000.0).round() as u64
    }

    pub fn set_volume(&self, vol: f32) {
        *self.volume.write() = vol.clamp(0.0, 1.0);
    }

    pub fn set_muted(&self, muted: bool) {
        self.is_muted.store(muted, Ordering::Relaxed);
    }

    pub fn position_ms(&self) -> u64 {
        ((*self.position_sec.lock()) * 1000.0).max(0.0).round() as u64
    }

    pub fn duration_ms(&self) -> u64 {
        ((*self.duration_sec.lock()) * 1000.0).max(0.0).round() as u64
    }

    pub fn volume(&self) -> f32 {
        *self.volume.read()
    }

    pub fn is_muted(&self) -> bool {
        self.is_muted.load(Ordering::Relaxed)
    }

    pub fn output_sample_rate_hz(&self) -> Option<u32> {
        *self.sample_rate.lock()
    }

    pub fn output_channels(&self) -> Option<u16> {
        *self.channels.lock()
    }

    pub fn output_error(&self) -> Option<String> {
        self.output_error.lock().clone()
    }

    pub fn list_devices(&self) -> Vec<AudioDeviceDescriptor> {
        list_output_devices()
    }
}
