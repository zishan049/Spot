use crate::domain::playback::AudioDeviceDescriptor;
use cpal::traits::{DeviceTrait, HostTrait, StreamTrait};
use cpal::{Stream, StreamConfig};
use parking_lot::{Mutex, RwLock};
use rtrb::Consumer;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;

pub struct AudioOutputStream {
    _stream: Stream,
    pub sample_rate: u32,
    pub channels: u16,
}

unsafe impl Send for AudioOutputStream {}
unsafe impl Sync for AudioOutputStream {}

impl AudioOutputStream {
    #[allow(clippy::too_many_arguments)]
    pub fn new(
        mut consumer: Consumer<f32>,
        volume: Arc<RwLock<f32>>,
        is_muted: Arc<AtomicBool>,
        is_playing: Arc<AtomicBool>,
        position_sec: Arc<Mutex<f64>>,
        needs_flush: Arc<AtomicBool>,
        duration_sec: Arc<Mutex<f64>>,
    ) -> Result<Self, String> {
        let host = cpal::default_host();
        let device = host
            .default_output_device()
            .ok_or_else(|| "No default audio output device available.".to_string())?;

        let default_config = match device.default_output_config() {
            Ok(c) => c,
            Err(_) => {
                let mut supported = device
                    .supported_output_configs()
                    .map_err(|e| format!("No supported output configs on device: {}", e))?;
                supported
                    .next()
                    .ok_or_else(|| "No output configs supported on device.".to_string())?
                    .with_max_sample_rate()
            }
        };

        let sample_rate = default_config.sample_rate().0;
        let channels = default_config.channels();
        let sample_format = default_config.sample_format();
        let stream_config: StreamConfig = default_config.into();
        let ch_count = channels as usize;
        let ramp_step = 1.0 / (sample_rate as f32 * 0.005).max(1.0);

        let err_fn = |err| {
            log::error!("CPAL audio output error: {}", err);
        };

        macro_rules! build_typed_stream {
            ($sample_ty:ty, $convert:expr, $zero:expr) => {{
                let v = volume.clone();
                let m = is_muted.clone();
                let p = is_playing.clone();
                let pos = position_sec.clone();
                let dur = duration_sec.clone();
                let fl = needs_flush.clone();
                let mut current_gain = 0.0f32;

                device.build_output_stream(
                    &stream_config,
                    move |data: &mut [$sample_ty], _: &cpal::OutputCallbackInfo| {
                        if fl.swap(false, Ordering::SeqCst) {
                            while consumer.pop().is_ok() {}
                            current_gain = 0.0;
                        }

                        let active = p.load(Ordering::Relaxed);
                        let muted = m.load(Ordering::Relaxed);
                        let target_vol = if muted || !active { 0.0 } else { *v.read() };

                        let mut frames_read = 0usize;
                        let mut had_samples = false;

                        for frame in data.chunks_mut(ch_count) {
                            if (current_gain - target_vol).abs() <= ramp_step {
                                current_gain = target_vol;
                            } else if current_gain < target_vol {
                                current_gain += ramp_step;
                            } else {
                                current_gain -= ramp_step;
                            }

                            if current_gain > 0.00001 || active {
                                let (left_raw, right_raw) = match consumer.pop() {
                                    Ok(l) => match consumer.pop() {
                                        Ok(r) => {
                                            had_samples = true;
                                            (l, r)
                                        }
                                        Err(_) => {
                                            had_samples = true;
                                            (l, l)
                                        }
                                    },
                                    Err(_) => (0.0, 0.0),
                                };

                                let left = (left_raw * current_gain).clamp(-1.0, 1.0);
                                let right = (right_raw * current_gain).clamp(-1.0, 1.0);

                                if frame.len() >= 2 {
                                    frame[0] = ($convert)(left);
                                    frame[1] = ($convert)(right);
                                    for ch in &mut frame[2..] {
                                        *ch = $zero;
                                    }
                                } else if frame.len() == 1 {
                                    frame[0] = ($convert)((left + right) * 0.5);
                                }
                                if had_samples {
                                    frames_read += 1;
                                }
                            } else {
                                for s in frame.iter_mut() {
                                    *s = $zero;
                                }
                            }
                        }

                        if active && frames_read > 0 {
                            let sec = frames_read as f64 / sample_rate as f64;
                            let mut p_val = pos.lock();
                            let d = *dur.lock();
                            if d > 0.0 {
                                *p_val = (*p_val + sec).min(d);
                            } else {
                                *p_val += sec;
                            }
                        }
                    },
                    err_fn,
                    None,
                )
            }};
        }

        let stream = match sample_format {
            cpal::SampleFormat::F32 => build_typed_stream!(f32, |s: f32| s, 0.0f32),
            cpal::SampleFormat::I16 => {
                build_typed_stream!(i16, |s: f32| (s * 32767.0) as i16, 0i16)
            }
            cpal::SampleFormat::U16 => {
                build_typed_stream!(u16, |s: f32| ((s * 0.5 + 0.5) * 65535.0) as u16, 32768u16)
            }
            cpal::SampleFormat::I32 => {
                build_typed_stream!(i32, |s: f32| (s * 2147483647.0) as i32, 0i32)
            }
            fmt => {
                return Err(format!("Unsupported output sample format: {:?}", fmt));
            }
        }
        .map_err(|e| format!("Failed to build audio output stream: {}", e))?;

        stream
            .play()
            .map_err(|e| format!("Failed to start audio output stream: {}", e))?;

        Ok(Self {
            _stream: stream,
            sample_rate,
            channels,
        })
    }
}

pub fn list_output_devices() -> Vec<AudioDeviceDescriptor> {
    let host = cpal::default_host();
    let mut descriptors = Vec::new();
    let default_name = host
        .default_output_device()
        .and_then(|d| d.name().ok())
        .unwrap_or_default();

    if let Ok(devices) = host.output_devices() {
        for (idx, dev) in devices.enumerate() {
            if let Ok(name) = dev.name() {
                descriptors.push(AudioDeviceDescriptor {
                    id: format!("device_{}", idx),
                    name: name.clone(),
                    is_default: name == default_name,
                });
            }
        }
    }

    descriptors
}
