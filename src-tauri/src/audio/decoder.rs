use parking_lot::Mutex;
use rtrb::Producer;
use std::fs::File;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::Arc;
use std::time::Duration;
use symphonia::core::audio::SampleBuffer;
use symphonia::core::codecs::{DecoderOptions, CODEC_TYPE_NULL};
use symphonia::core::errors::Error as SymphoniaError;
use symphonia::core::formats::{FormatOptions, SeekMode, SeekTo};
use symphonia::core::io::MediaSourceStream;
use symphonia::core::meta::MetadataOptions;
use symphonia::core::probe::Hint;
use symphonia::core::units::Time;

#[derive(Debug)]
pub enum DecoderCommand {
    Load {
        generation: u64,
        path: PathBuf,
        start_pos_sec: f64,
        target_sample_rate: u32,
    },
    Seek {
        generation: u64,
        position_sec: f64,
    },
    Stop {
        generation: u64,
    },
    Shutdown,
}

#[derive(Debug, Clone)]
pub enum DecoderEvent {
    Loaded {
        generation: u64,
        duration_sec: f64,
    },
    Failed {
        generation: u64,
        reason: String,
    },
    Ended {
        generation: u64,
    },
}

pub struct DecoderWorker {
    command_tx: Mutex<std::sync::mpsc::Sender<DecoderCommand>>,
}

impl DecoderWorker {
    pub fn spawn(
        mut producer: Producer<f32>,
        is_playing: Arc<AtomicBool>,
        active_generation: Arc<AtomicU64>,
        shutdown: Arc<AtomicBool>,
        atomic_duration: Arc<Mutex<f64>>,
        atomic_position: Arc<Mutex<f64>>,
        event_tx: std::sync::mpsc::Sender<DecoderEvent>,
    ) -> (Self, std::thread::JoinHandle<()>) {
        let (command_tx, command_rx) = std::sync::mpsc::channel::<DecoderCommand>();

        let handle = std::thread::Builder::new()
            .name("spot-audio-decoder".to_string())
            .spawn(move || {
                let mut pending_cmd: Option<DecoderCommand> = None;

                loop {
                    if shutdown.load(Ordering::Relaxed) {
                        break;
                    }
                    let next_cmd = match pending_cmd.take() {
                        Some(cmd) => Some(cmd),
                        None => match command_rx.recv_timeout(Duration::from_millis(15)) {
                            Ok(cmd) => Some(cmd),
                            Err(std::sync::mpsc::RecvTimeoutError::Timeout) => None,
                            Err(std::sync::mpsc::RecvTimeoutError::Disconnected) => break,
                        },
                    };
                    match next_cmd {
                        Some(DecoderCommand::Shutdown) => break,
                        Some(DecoderCommand::Load {
                            generation,
                            path,
                            start_pos_sec,
                            target_sample_rate,
                        }) => {
                            if active_generation.load(Ordering::SeqCst) != generation {
                                continue;
                            }
                            *atomic_position.lock() = start_pos_sec;
                            pending_cmd = run_file_playback(
                                generation,
                                &path,
                                start_pos_sec,
                                target_sample_rate,
                                &mut producer,
                                &is_playing,
                                &active_generation,
                                &shutdown,
                                &atomic_duration,
                                &atomic_position,
                                &command_rx,
                                &event_tx,
                            );
                        }
                        Some(DecoderCommand::Stop { .. }) | Some(DecoderCommand::Seek { .. }) => {}
                        None => {}
                    }
                }
            })
            .expect("failed to spawn audio decoder thread");

        (
            Self {
                command_tx: Mutex::new(command_tx),
            },
            handle,
        )
    }

    pub fn send(&self, cmd: DecoderCommand) {
        let _ = self.command_tx.lock().send(cmd);
    }
}

struct StereoResampler {
    source_rate: u32,
    target_rate: u32,
    ratio: f64,
    fraction: f64,
    buf_l: [f32; 4],
    buf_r: [f32; 4],
    history_count: usize,
}

impl StereoResampler {
    fn new(source_rate: u32, target_rate: u32) -> Self {
        let s = source_rate.max(1);
        let t = target_rate.max(1);
        Self {
            source_rate: s,
            target_rate: t,
            ratio: s as f64 / t as f64,
            fraction: 0.0,
            buf_l: [0.0; 4],
            buf_r: [0.0; 4],
            history_count: 0,
        }
    }

    #[inline(always)]
    fn interpolate_cubic(p: &[f32; 4], x: f32) -> f32 {
        let a0 = -0.5 * p[0] + 1.5 * p[1] - 1.5 * p[2] + 0.5 * p[3];
        let a1 = p[0] - 2.5 * p[1] + 2.0 * p[2] - 0.5 * p[3];
        let a2 = -0.5 * p[0] + 0.5 * p[2];
        let a3 = p[1];
        let x2 = x * x;
        (a0 * x * x2 + a1 * x2 + a2 * x + a3).clamp(-1.0, 1.0)
    }

    fn push_stereo(
        &mut self,
        stereo_samples: &[f32],
        producer: &mut Producer<f32>,
        generation: u64,
        active_generation: &Arc<AtomicU64>,
    ) -> bool {
        if self.source_rate == self.target_rate {
            for chunk in stereo_samples.chunks(2) {
                if chunk.len() < 2 {
                    break;
                }
                while producer.slots() < 2 {
                    if active_generation.load(Ordering::Relaxed) != generation {
                        return false;
                    }
                    std::thread::sleep(Duration::from_millis(1));
                }
                let _ = producer.push(chunk[0]);
                let _ = producer.push(chunk[1]);
            }
            return true;
        }

        for chunk in stereo_samples.chunks(2) {
            let curr_l = chunk[0];
            let curr_r = if chunk.len() > 1 { chunk[1] } else { curr_l };

            self.buf_l[0] = self.buf_l[1];
            self.buf_l[1] = self.buf_l[2];
            self.buf_l[2] = self.buf_l[3];
            self.buf_l[3] = curr_l;

            self.buf_r[0] = self.buf_r[1];
            self.buf_r[1] = self.buf_r[2];
            self.buf_r[2] = self.buf_r[3];
            self.buf_r[3] = curr_r;

            if self.history_count < 4 {
                self.history_count += 1;
                if self.history_count < 4 {
                    continue;
                }
            }

            while self.fraction < 1.0 {
                let t = self.fraction as f32;
                let out_l = Self::interpolate_cubic(&self.buf_l, t);
                let out_r = Self::interpolate_cubic(&self.buf_r, t);

                while producer.slots() < 2 {
                    if active_generation.load(Ordering::Relaxed) != generation {
                        return false;
                    }
                    std::thread::sleep(Duration::from_millis(1));
                }

                let _ = producer.push(out_l);
                let _ = producer.push(out_r);

                self.fraction += self.ratio;
            }

            self.fraction -= 1.0;
        }
        true
    }
}

fn to_stereo(samples: &[f32], channels: usize) -> Vec<f32> {
    if channels == 2 {
        samples.to_vec()
    } else if channels == 1 {
        let mut out = Vec::with_capacity(samples.len() * 2);
        for &s in samples {
            out.push(s);
            out.push(s);
        }
        out
    } else {
        let mut out = Vec::with_capacity((samples.len() / channels.max(1)) * 2);
        for chunk in samples.chunks(channels) {
            if chunk.len() >= 2 {
                out.push(chunk[0]);
                out.push(chunk[1]);
            } else if !chunk.is_empty() {
                out.push(chunk[0]);
                out.push(chunk[0]);
            }
        }
        out
    }
}

/// Validates that a file can be opened, probed, and decoded by Symphonia.
pub fn probe_playable_track(path: &Path) -> Result<(f64, u32), String> {
    let file = File::open(path).map_err(|e| format!("Cannot open file: {}", e))?;
    let mss = MediaSourceStream::new(Box::new(file), Default::default());
    let mut hint = Hint::new();
    if let Some(ext) = path.extension().and_then(|e| e.to_str()) {
        hint.with_extension(ext);
    }

    let probed = symphonia::default::get_probe()
        .format(
            &hint,
            mss,
            &FormatOptions::default(),
            &MetadataOptions::default(),
        )
        .map_err(|e| format!("Unsupported or unreadable container: {}", e))?;

    let track = probed
        .format
        .tracks()
        .iter()
        .find(|t| t.codec_params.codec != CODEC_TYPE_NULL)
        .ok_or_else(|| "No playable audio stream found in file.".to_string())?;

    let sr = track.codec_params.sample_rate.unwrap_or(44100);
    let dur = match (track.codec_params.n_frames, track.codec_params.time_base) {
        (Some(n_frames), Some(tb)) => {
            let t = tb.calc_time(n_frames);
            t.seconds as f64 + t.frac
        }
        _ => 0.0,
    };

    symphonia::default::get_codecs()
        .make(&track.codec_params, &DecoderOptions::default())
        .map_err(|e| format!("Unsupported audio codec: {}", e))?;

    Ok((dur, sr))
}

#[allow(clippy::too_many_arguments)]
fn run_file_playback(
    generation: u64,
    path: &Path,
    start_pos_sec: f64,
    target_sample_rate: u32,
    producer: &mut Producer<f32>,
    is_playing: &Arc<AtomicBool>,
    active_generation: &Arc<AtomicU64>,
    shutdown: &Arc<AtomicBool>,
    atomic_duration: &Arc<Mutex<f64>>,
    atomic_position: &Arc<Mutex<f64>>,
    command_rx: &std::sync::mpsc::Receiver<DecoderCommand>,
    event_tx: &std::sync::mpsc::Sender<DecoderEvent>,
) -> Option<DecoderCommand> {
    let file = match File::open(path) {
        Ok(f) => f,
        Err(err) => {
            let _ = event_tx.send(DecoderEvent::Failed {
                generation,
                reason: format!("Could not open audio file: {}", err),
            });
            return None;
        }
    };

    let mss = MediaSourceStream::new(Box::new(file), Default::default());
    let mut hint = Hint::new();
    if let Some(ext) = path.extension().and_then(|e| e.to_str()) {
        hint.with_extension(ext);
    }

    let probed = match symphonia::default::get_probe().format(
        &hint,
        mss,
        &FormatOptions::default(),
        &MetadataOptions::default(),
    ) {
        Ok(p) => p,
        Err(err) => {
            let _ = event_tx.send(DecoderEvent::Failed {
                generation,
                reason: format!("Unsupported or corrupted audio container: {}", err),
            });
            return None;
        }
    };

    let mut format = probed.format;
    let track = match format
        .tracks()
        .iter()
        .find(|t| t.codec_params.codec != CODEC_TYPE_NULL)
    {
        Some(t) => t.clone(),
        None => {
            let _ = event_tx.send(DecoderEvent::Failed {
                generation,
                reason: "No supported audio track stream found inside file.".to_string(),
            });
            return None;
        }
    };

    let track_id = track.id;
    let time_base = track.codec_params.time_base;
    let source_sample_rate = track.codec_params.sample_rate.unwrap_or(44100);

    let duration_sec = match (track.codec_params.n_frames, time_base) {
        (Some(n_frames), Some(tb)) => {
            let t = tb.calc_time(n_frames);
            t.seconds as f64 + t.frac
        }
        _ => 0.0,
    };
    *atomic_duration.lock() = duration_sec;

    let mut decoder = match symphonia::default::get_codecs()
        .make(&track.codec_params, &DecoderOptions::default())
    {
        Ok(d) => d,
        Err(err) => {
            let _ = event_tx.send(DecoderEvent::Failed {
                generation,
                reason: format!("Unsupported audio codec: {}", err),
            });
            return None;
        }
    };

    let effective_target_rate = if target_sample_rate == 0 {
        48000
    } else {
        target_sample_rate
    };
    let mut resampler = StereoResampler::new(source_sample_rate, effective_target_rate);

    if start_pos_sec > 0.0 {
        let _ = format.seek(
            SeekMode::Accurate,
            SeekTo::Time {
                time: Time::from(start_pos_sec),
                track_id: Some(track_id),
            },
        );
    }

    let _ = event_tx.send(DecoderEvent::Loaded {
        generation,
        duration_sec,
    });

    let mut sample_buf: Option<SampleBuffer<f32>> = None;

    loop {
        if shutdown.load(Ordering::Relaxed) || active_generation.load(Ordering::Relaxed) != generation {
            return None;
        }

        if let Ok(cmd) = command_rx.try_recv() {
            match cmd {
                DecoderCommand::Shutdown => return Some(DecoderCommand::Shutdown),
                DecoderCommand::Load { .. } => return Some(cmd),
                DecoderCommand::Stop { generation: g } if g >= generation => return None,
                DecoderCommand::Stop { .. } => {}
                DecoderCommand::Seek {
                    generation: g,
                    position_sec,
                } if g == generation => {
                    let _ = format.seek(
                        SeekMode::Accurate,
                        SeekTo::Time {
                            time: Time::from(position_sec),
                            track_id: Some(track_id),
                        },
                    );
                    *atomic_position.lock() = position_sec;
                    resampler = StereoResampler::new(source_sample_rate, effective_target_rate);
                }
                DecoderCommand::Seek { .. } => {}
            }
        }

        if !is_playing.load(Ordering::Relaxed) {
            std::thread::sleep(Duration::from_millis(15));
            continue;
        }

        if producer.slots() < 8192 {
            std::thread::sleep(Duration::from_millis(5));
            continue;
        }

        let mut burst = 0;
        let mut eof_reached = false;

        while burst < 8 && producer.slots() >= 8192 {
            if active_generation.load(Ordering::Relaxed) != generation {
                return None;
            }
            burst += 1;

            let packet = match format.next_packet() {
                Ok(pkt) => pkt,
                Err(SymphoniaError::IoError(ref err))
                    if err.kind() == std::io::ErrorKind::UnexpectedEof =>
                {
                    eof_reached = true;
                    break;
                }
                Err(SymphoniaError::ResetRequired) => {
                    decoder.reset();
                    break;
                }
                Err(err) => {
                    let _ = event_tx.send(DecoderEvent::Failed {
                        generation,
                        reason: format!("Audio stream read error: {}", err),
                    });
                    return None;
                }
            };

            if packet.track_id() != track_id {
                continue;
            }

            match decoder.decode(&packet) {
                Ok(decoded) => {
                    let channels = decoded.spec().channels.count();
                    let frames = decoded.frames();
                    if sample_buf.is_none() {
                        sample_buf =
                            Some(SampleBuffer::new(decoded.capacity() as u64, *decoded.spec()));
                    }
                    if let Some(ref mut sbuf) = sample_buf {
                        sbuf.copy_interleaved_ref(decoded);
                        let total = (frames * channels).min(sbuf.samples().len());
                        let stereo = to_stereo(&sbuf.samples()[..total], channels);
                        if !resampler.push_stereo(&stereo, producer, generation, active_generation)
                        {
                            return None;
                        }
                    }
                }
                Err(SymphoniaError::DecodeError(err)) => {
                    log::warn!("Non-fatal decode frame error: {}", err);
                    continue;
                }
                Err(err) => {
                    let _ = event_tx.send(DecoderEvent::Failed {
                        generation,
                        reason: format!("Audio decoder failure: {}", err),
                    });
                    return None;
                }
            }
        }

        if eof_reached {
            // Wait until the audio ring buffer drains (or user seeks/loads/stops) before signaling Ended.
            let ring_cap = producer.buffer().capacity();
            while producer.slots() < ring_cap {
                if shutdown.load(Ordering::Relaxed)
                    || active_generation.load(Ordering::Relaxed) != generation
                {
                    return None;
                }
                if let Ok(cmd) = command_rx.try_recv() {
                    match cmd {
                        DecoderCommand::Shutdown => return Some(DecoderCommand::Shutdown),
                        DecoderCommand::Load { .. } => return Some(cmd),
                        DecoderCommand::Stop { .. } => return None,
                        DecoderCommand::Seek {
                            generation: g,
                            position_sec,
                        } if g == generation => {
                            let _ = format.seek(
                                SeekMode::Accurate,
                                SeekTo::Time {
                                    time: Time::from(position_sec),
                                    track_id: Some(track_id),
                                },
                            );
                            *atomic_position.lock() = position_sec;
                            resampler =
                                StereoResampler::new(source_sample_rate, effective_target_rate);
                            eof_reached = false;
                            break;
                        }
                        DecoderCommand::Seek { .. } => {}
                    }
                }
                std::thread::sleep(Duration::from_millis(20));
            }
            if eof_reached && active_generation.load(Ordering::Relaxed) == generation {
                let _ = event_tx.send(DecoderEvent::Ended { generation });
                return None;
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn write_test_wav(path: &Path, sample_rate: u32, frames: u32) {
        let channels = 2u16;
        let bits = 16u16;
        let byte_rate = sample_rate * (channels as u32) * ((bits / 8) as u32);
        let block_align = channels * (bits / 8);
        let data_bytes = frames * (block_align as u32);

        let mut buf = Vec::new();
        buf.extend_from_slice(b"RIFF");
        buf.extend_from_slice(&(36u32 + data_bytes).to_le_bytes());
        buf.extend_from_slice(b"WAVEfmt ");
        buf.extend_from_slice(&16u32.to_le_bytes());
        buf.extend_from_slice(&1u16.to_le_bytes());
        buf.extend_from_slice(&channels.to_le_bytes());
        buf.extend_from_slice(&sample_rate.to_le_bytes());
        buf.extend_from_slice(&byte_rate.to_le_bytes());
        buf.extend_from_slice(&block_align.to_le_bytes());
        buf.extend_from_slice(&bits.to_le_bytes());
        buf.extend_from_slice(b"data");
        buf.extend_from_slice(&data_bytes.to_le_bytes());
        buf.extend(vec![0u8; data_bytes as usize]);
        std::fs::write(path, buf).unwrap();
    }

    #[test]
    fn probes_valid_wav_and_rejects_corrupt_stream() {
        let valid = std::env::temp_dir().join("spot_probe_valid.wav");
        write_test_wav(&valid, 44100, 44100);
        let (dur, sr) = probe_playable_track(&valid).expect("valid wav should probe");
        assert_eq!(sr, 44100);
        assert!((dur - 1.0).abs() < 0.05);
        let _ = std::fs::remove_file(&valid);

        let corrupt = std::env::temp_dir().join("spot_probe_bad.mp3");
        std::fs::write(&corrupt, b"corrupt-audio-bytes").unwrap();
        assert!(probe_playable_track(&corrupt).is_err());
        let _ = std::fs::remove_file(&corrupt);
    }
}
