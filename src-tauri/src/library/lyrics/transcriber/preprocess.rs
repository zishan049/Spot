use std::fs::File;
use std::io::{BufWriter, Read, Seek, SeekFrom, Write};
use std::path::Path;
use symphonia::core::audio::SampleBuffer;
use symphonia::core::codecs::{DecoderOptions, CODEC_TYPE_NULL};
use symphonia::core::errors::Error as SymphoniaError;
use symphonia::core::formats::FormatOptions;
use symphonia::core::io::MediaSourceStream;
use symphonia::core::meta::MetadataOptions;
use symphonia::core::probe::Hint;

pub const WHISPER_TARGET_SAMPLE_RATE: u32 = 16_000;
const FAST_PROBE_SKIP_THRESHOLD_SAMPLES: u64 = 42 * (WHISPER_TARGET_SAMPLE_RATE as u64);
const FAST_PROBE_CLIP_SAMPLES: u64 = 12 * (WHISPER_TARGET_SAMPLE_RATE as u64);
const FAST_PROBE_GAP_SAMPLES: usize = 6_400;
const FAST_PROBE_ANCHORS_PCT: &[u64] = &[8, 33, 58, 82];

/// Streams an audio file through Symphonia, mixes down to mono, applies a lightweight
/// 85 Hz vocal high-pass + anti-aliasing low-pass, resamples to 16 kHz, and writes a
/// 16-bit PCM WAV file using bounded memory (< 2 MB RAM regardless of file size).
pub fn prepare_16khz_mono_wav(source_path: &Path, out_wav_path: &Path) -> Result<u64, String> {
    let file = File::open(source_path).map_err(|e| format!("Cannot open audio file: {}", e))?;
    let mss = MediaSourceStream::new(Box::new(file), Default::default());

    let mut hint = Hint::new();
    if let Some(ext) = source_path.extension().and_then(|e| e.to_str()) {
        hint.with_extension(ext);
    }

    let probed = symphonia::default::get_probe()
        .format(
            &hint,
            mss,
            &FormatOptions::default(),
            &MetadataOptions::default(),
        )
        .map_err(|e| format!("Unsupported audio container: {}", e))?;

    let mut format = probed.format;
    let track = format
        .tracks()
        .iter()
        .find(|t| t.codec_params.codec != CODEC_TYPE_NULL)
        .ok_or_else(|| "No playable audio stream found in file.".to_string())?;

    let track_id = track.id;
    let src_rate = track.codec_params.sample_rate.unwrap_or(44_100).max(8_000);

    let mut decoder = symphonia::default::get_codecs()
        .make(&track.codec_params, &DecoderOptions::default())
        .map_err(|e| format!("Unsupported audio codec: {}", e))?;

    if let Some(parent) = out_wav_path.parent() {
        let _ = std::fs::create_dir_all(parent);
    }
    let out_file = File::create(out_wav_path)
        .map_err(|e| format!("Could not create temp WAV file: {}", e))?;
    let mut writer = BufWriter::with_capacity(64 * 1024, out_file);
    write_wav_header(&mut writer, WHISPER_TARGET_SAMPLE_RATE, 0)?;

    let mut resampler = MonoVoiceResampler::new(src_rate, WHISPER_TARGET_SAMPLE_RATE);
    let mut sample_buf: Option<SampleBuffer<f32>> = None;
    let mut total_pcm_bytes: u64 = 0;

    loop {
        let packet = match format.next_packet() {
            Ok(pkt) => pkt,
            Err(SymphoniaError::IoError(ref err))
                if err.kind() == std::io::ErrorKind::UnexpectedEof =>
            {
                break;
            }
            Err(SymphoniaError::ResetRequired) => {
                decoder.reset();
                continue;
            }
            Err(err) => return Err(format!("Failed reading audio packets: {}", err)),
        };

        if packet.track_id() != track_id {
            continue;
        }

        match decoder.decode(&packet) {
            Ok(decoded) => {
                let channels = decoded.spec().channels.count().max(1);
                let frames = decoded.frames();
                if sample_buf.is_none() {
                    sample_buf = Some(SampleBuffer::new(
                        decoded.capacity() as u64,
                        *decoded.spec(),
                    ));
                }
                if let Some(ref mut sbuf) = sample_buf {
                    sbuf.copy_interleaved_ref(decoded);
                    let total = (frames * channels).min(sbuf.samples().len());
                    let samples = &sbuf.samples()[..total];
                    for chunk in samples.chunks(channels) {
                        let mono = mix_frame_to_mono(chunk);
                        let mut write_err: Option<String> = None;
                        resampler.push_sample(mono, |pcm16| {
                            if write_err.is_none() {
                                if let Err(e) = writer.write_all(&pcm16.to_le_bytes()) {
                                    write_err = Some(e.to_string());
                                } else {
                                    total_pcm_bytes += 2;
                                }
                            }
                        });
                        if let Some(err) = write_err {
                            return Err(err);
                        }
                    }
                }
            }
            Err(SymphoniaError::DecodeError(_)) => continue,
            Err(err) => return Err(format!("Audio decode error: {}", err)),
        }
    }

    writer.flush().map_err(|e| e.to_string())?;
    let mut inner = writer.into_inner().map_err(|e| e.to_string())?;
    patch_wav_sizes(&mut inner, total_pcm_bytes)?;

    if total_pcm_bytes == 0 {
        return Err("Audio file produced zero decodable samples.".to_string());
    }

    Ok(total_pcm_bytes / 2)
}

fn mix_frame_to_mono(frame: &[f32]) -> f32 {
    if frame.len() == 1 {
        return frame[0];
    }
    let sum: f32 = frame.iter().copied().sum();
    sum / (frame.len() as f32)
}

/// Lightweight streaming 1-pole high-pass (85 Hz) + low-pass (7.4 kHz) + linear resampler + soft AGC.
struct MonoVoiceResampler {
    ratio: f64,
    phase: f64,
    prev_sample: f32,
    has_prev: bool,
    hp_alpha: f32,
    hp_prev_in: f32,
    hp_prev_out: f32,
    lp_alpha: f32,
    lp_prev_out: f32,
    rms_env: f32,
}

impl MonoVoiceResampler {
    fn new(src_rate: u32, dst_rate: u32) -> Self {
        let sr = src_rate.max(8_000) as f32;
        let dt = 1.0 / sr;
        let rc_hp = 1.0 / (2.0 * std::f32::consts::PI * 85.0);
        let hp_alpha = rc_hp / (rc_hp + dt);

        let rc_lp = 1.0 / (2.0 * std::f32::consts::PI * 7_400.0);
        let lp_alpha = dt / (rc_lp + dt);

        Self {
            ratio: (src_rate as f64) / (dst_rate as f64),
            phase: 0.0,
            prev_sample: 0.0,
            has_prev: false,
            hp_alpha,
            hp_prev_in: 0.0,
            hp_prev_out: 0.0,
            lp_alpha,
            lp_prev_out: 0.0,
            rms_env: 0.05,
        }
    }

    fn push_sample<F: FnMut(i16)>(&mut self, raw: f32, mut emit: F) {
        // 85 Hz high-pass filter removes DC offset and heavy sub-bass kick energy
        let hp = self.hp_alpha * (self.hp_prev_out + raw - self.hp_prev_in);
        self.hp_prev_in = raw;
        self.hp_prev_out = hp;

        // Simple 1-pole anti-aliasing low-pass below Nyquist of 16 kHz
        let filtered = self.lp_prev_out + self.lp_alpha * (hp - self.lp_prev_out);
        self.lp_prev_out = filtered;

        if !self.has_prev {
            self.prev_sample = filtered;
            self.has_prev = true;
            return;
        }

        while self.phase < 1.0 {
            let t = self.phase as f32;
            let interp = self.prev_sample + (filtered - self.prev_sample) * t;
            emit(self.normalize_to_i16(interp));
            self.phase += self.ratio;
        }

        self.phase -= 1.0;
        self.prev_sample = filtered;
    }

    fn normalize_to_i16(&mut self, sample: f32) -> i16 {
        // Slow streaming envelope follower for gentle vocal level stabilization
        let abs = sample.abs();
        self.rms_env = self.rms_env * 0.9995 + abs * 0.0005;
        let gain = (0.18 / self.rms_env.max(0.02)).clamp(0.75, 4.0);
        let scaled = (sample * gain).tanh().clamp(-1.0, 1.0);
        (scaled * 32_767.0) as i16
    }
}

fn write_wav_header<W: Write>(w: &mut W, sample_rate: u32, data_bytes: u32) -> Result<(), String> {
    let byte_rate = sample_rate * 2;
    w.write_all(b"RIFF").map_err(|e| e.to_string())?;
    w.write_all(&(36u32.saturating_add(data_bytes)).to_le_bytes())
        .map_err(|e| e.to_string())?;
    w.write_all(b"WAVE").map_err(|e| e.to_string())?;
    w.write_all(b"fmt ").map_err(|e| e.to_string())?;
    w.write_all(&16u32.to_le_bytes()).map_err(|e| e.to_string())?;
    w.write_all(&1u16.to_le_bytes()).map_err(|e| e.to_string())?; // PCM
    w.write_all(&1u16.to_le_bytes()).map_err(|e| e.to_string())?; // Mono
    w.write_all(&sample_rate.to_le_bytes()).map_err(|e| e.to_string())?;
    w.write_all(&byte_rate.to_le_bytes()).map_err(|e| e.to_string())?;
    w.write_all(&2u16.to_le_bytes()).map_err(|e| e.to_string())?; // Block align
    w.write_all(&16u16.to_le_bytes()).map_err(|e| e.to_string())?; // Bits per sample
    w.write_all(b"data").map_err(|e| e.to_string())?;
    w.write_all(&data_bytes.to_le_bytes()).map_err(|e| e.to_string())?;
    Ok(())
}

fn patch_wav_sizes(file: &mut File, data_bytes: u64) -> Result<(), String> {
    let clamped = data_bytes.min(u32::MAX as u64 - 36) as u32;
    file.seek(SeekFrom::Start(4)).map_err(|e| e.to_string())?;
    file.write_all(&(36u32 + clamped).to_le_bytes())
        .map_err(|e| e.to_string())?;
    file.seek(SeekFrom::Start(40)).map_err(|e| e.to_string())?;
    file.write_all(&clamped.to_le_bytes())
        .map_err(|e| e.to_string())?;
    file.flush().map_err(|e| e.to_string())?;
    Ok(())
}

/// Samples up to four 12s windows across an already-prepared 16 kHz mono WAV file
/// (early, first chorus, middle, late) with short zero-silence separators so the fast
/// vocal check catches songs with long instrumental intros without false-skipping.
/// Returns `Ok(false)` when the full WAV is already <= 42s.
pub fn create_fast_scan_probe_wav(
    full_wav_path: &Path,
    probe_wav_path: &Path,
) -> Result<bool, String> {
    let mut src =
        File::open(full_wav_path).map_err(|e| format!("Cannot open prepared WAV: {}", e))?;
    let mut riff = [0u8; 12];
    src.read_exact(&mut riff)
        .map_err(|e| format!("Invalid WAV header: {}", e))?;
    if &riff[0..4] != b"RIFF" || &riff[8..12] != b"WAVE" {
        return Err("Source file is not a canonical RIFF/WAVE recording.".to_string());
    }

    let mut data_offset: Option<u64> = None;
    let mut data_bytes: u64 = 0;
    loop {
        let mut chunk_hdr = [0u8; 8];
        if src.read_exact(&mut chunk_hdr).is_err() {
            break;
        }
        let chunk_len = u32::from_le_bytes([
            chunk_hdr[4],
            chunk_hdr[5],
            chunk_hdr[6],
            chunk_hdr[7],
        ]) as u64;
        if &chunk_hdr[0..4] == b"data" {
            data_offset = src.stream_position().ok();
            data_bytes = chunk_len;
            break;
        }
        let advance = chunk_len + (chunk_len % 2);
        src.seek(SeekFrom::Current(advance as i64))
            .map_err(|e| format!("Failed scanning WAV chunks: {}", e))?;
    }

    let data_start =
        data_offset.ok_or_else(|| "WAV file did not contain a PCM data chunk.".to_string())?;
    let total_samples = data_bytes / 2;
    if total_samples <= FAST_PROBE_SKIP_THRESHOLD_SAMPLES {
        return Ok(false);
    }

    let max_start = total_samples.saturating_sub(FAST_PROBE_CLIP_SAMPLES);
    let min_window_samples = (WHISPER_TARGET_SAMPLE_RATE as u64) * 3;
    let mut prev_end = 0u64;
    let mut windows: Vec<(u64, u64)> = Vec::with_capacity(FAST_PROBE_ANCHORS_PCT.len());

    for &pct in FAST_PROBE_ANCHORS_PCT {
        let raw_start = (total_samples.saturating_mul(pct)) / 100;
        let start = raw_start.max(prev_end).min(max_start);
        if start < prev_end {
            continue;
        }
        let len = FAST_PROBE_CLIP_SAMPLES.min(total_samples.saturating_sub(start));
        if len >= min_window_samples {
            windows.push((start, len));
            prev_end = start + len;
        }
    }

    if windows.is_empty() {
        return Ok(false);
    }

    let out_file = File::create(probe_wav_path)
        .map_err(|e| format!("Could not create fast-scan probe WAV: {}", e))?;
    let mut writer = BufWriter::with_capacity(64 * 1024, out_file);
    write_wav_header(&mut writer, WHISPER_TARGET_SAMPLE_RATE, 0)?;

    let silence_gap = vec![0u8; FAST_PROBE_GAP_SAMPLES * 2];
    let mut copy_buf = vec![0u8; 64 * 1024];
    let mut total_written_bytes: u64 = 0;

    for (idx, (start_sample, len_samples)) in windows.iter().enumerate() {
        if idx > 0 {
            writer.write_all(&silence_gap).map_err(|e| e.to_string())?;
            total_written_bytes += silence_gap.len() as u64;
        }
        src.seek(SeekFrom::Start(data_start + start_sample * 2))
            .map_err(|e| e.to_string())?;
        let mut remaining_bytes = (*len_samples) * 2;
        while remaining_bytes > 0 {
            let chunk_cap = (remaining_bytes as usize).min(copy_buf.len());
            let read_n = src
                .read(&mut copy_buf[..chunk_cap])
                .map_err(|e| e.to_string())?;
            if read_n == 0 {
                break;
            }
            writer
                .write_all(&copy_buf[..read_n])
                .map_err(|e| e.to_string())?;
            total_written_bytes += read_n as u64;
            remaining_bytes -= read_n as u64;
        }
    }

    writer.flush().map_err(|e| e.to_string())?;
    let mut inner = writer.into_inner().map_err(|e| e.to_string())?;
    patch_wav_sizes(&mut inner, total_written_bytes)?;
    Ok(true)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn write_test_pcm_wav(path: &Path, sample_rate: u32, channels: u16, seconds: u32, amp: f32) {
        let frames = sample_rate * seconds;
        let data_bytes = frames * (channels as u32) * 2;
        let byte_rate = sample_rate * (channels as u32) * 2;
        let block_align = channels * 2;
        let mut buf = Vec::with_capacity(44 + data_bytes as usize);
        buf.extend_from_slice(b"RIFF");
        buf.extend_from_slice(&(36u32 + data_bytes).to_le_bytes());
        buf.extend_from_slice(b"WAVEfmt ");
        buf.extend_from_slice(&16u32.to_le_bytes());
        buf.extend_from_slice(&1u16.to_le_bytes());
        buf.extend_from_slice(&channels.to_le_bytes());
        buf.extend_from_slice(&sample_rate.to_le_bytes());
        buf.extend_from_slice(&byte_rate.to_le_bytes());
        buf.extend_from_slice(&block_align.to_le_bytes());
        buf.extend_from_slice(&16u16.to_le_bytes());
        buf.extend_from_slice(b"data");
        buf.extend_from_slice(&data_bytes.to_le_bytes());
        for i in 0..frames {
            let v = ((i as f32 * 440.0 * 2.0 * std::f32::consts::PI / sample_rate as f32).sin()
                * amp) as i16;
            for _ in 0..channels {
                buf.extend_from_slice(&v.to_le_bytes());
            }
        }
        std::fs::write(path, buf).unwrap();
    }

    #[test]
    fn resamples_stereo_44100_wav_to_16khz_mono() {
        let dir = std::env::temp_dir().join("spot_transcribe_prep_test");
        let _ = std::fs::create_dir_all(&dir);
        let src = dir.join("src.wav");
        let dst = dir.join("out_16k.wav");

        // Write a 1-second stereo 44.1kHz WAV file
        write_test_pcm_wav(&src, 44_100, 2, 1, 8000.0);

        let samples = prepare_16khz_mono_wav(&src, &dst).unwrap();
        assert!(samples >= 15_600 && samples <= 16_400, "got {} samples", samples);

        let wav = std::fs::read(&dst).unwrap();
        assert_eq!(&wav[0..4], b"RIFF");
        assert_eq!(u16::from_le_bytes([wav[22], wav[23]]), 1); // mono
        assert_eq!(u32::from_le_bytes([wav[24], wav[25], wav[26], wav[27]]), 16_000);

        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn probe_skips_short_wav_and_samples_long_wav() {
        let dir = std::env::temp_dir().join("spot_fast_probe_test");
        let _ = std::fs::create_dir_all(&dir);
        let short_wav = dir.join("short.wav");
        let short_probe = dir.join("short_probe.wav");
        let long_wav = dir.join("long.wav");
        let long_probe = dir.join("long_probe.wav");

        write_test_pcm_wav(&short_wav, 16_000, 1, 30, 9000.0);
        assert!(!create_fast_scan_probe_wav(&short_wav, &short_probe).unwrap());
        assert!(!short_probe.exists());

        write_test_pcm_wav(&long_wav, 16_000, 1, 120, 9000.0);
        assert!(create_fast_scan_probe_wav(&long_wav, &long_probe).unwrap());
        let probe_bytes = std::fs::read(&long_probe).unwrap();
        let data_bytes = u32::from_le_bytes([
            probe_bytes[40],
            probe_bytes[41],
            probe_bytes[42],
            probe_bytes[43],
        ]) as usize;
        // 4 * 12s + 3 * 0.4s gaps = 49.2s of 16 kHz mono 16-bit PCM (~1,574,400 bytes)
        assert_eq!(probe_bytes.len(), 44 + data_bytes);
        assert_eq!(
            data_bytes,
            (4 * FAST_PROBE_CLIP_SAMPLES as usize + 3 * FAST_PROBE_GAP_SAMPLES) * 2
        );

        let _ = std::fs::remove_dir_all(&dir);
    }
}
