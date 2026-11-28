use crate::filesystem::identity::normalize_path_key;
use sha2::{Digest, Sha256};
use std::fs::{self, File};
use std::path::{Path, PathBuf};
use std::time::UNIX_EPOCH;
use symphonia::core::audio::SampleBuffer;
use symphonia::core::codecs::{DecoderOptions, CODEC_TYPE_NULL};
use symphonia::core::errors::Error as SymphoniaError;
use symphonia::core::formats::FormatOptions;
use symphonia::core::io::MediaSourceStream;
use symphonia::core::meta::MetadataOptions;
use symphonia::core::probe::Hint;

const MAX_FINE_BINS: usize = 4096;
const MAX_WAVEFORM_CACHE_BYTES: u64 = 64 * 1024 * 1024;
const WAVEFORM_FILE_MAGIC: &[u8; 7] = b"SPOTWF1";

#[derive(Clone, Copy, Default)]
struct FineBin {
    start_sample: u64,
    end_sample: u64,
    sum_sq: f64,
    count: u64,
}

impl FineBin {
    fn new(start_sample: u64) -> Self {
        Self {
            start_sample,
            end_sample: start_sample,
            sum_sq: 0.0,
            count: 0,
        }
    }

    fn push(&mut self, sample_idx: u64, mono_sample: f32) {
        if self.count == 0 {
            self.start_sample = sample_idx;
        }
        self.end_sample = sample_idx + 1;
        let s = mono_sample as f64;
        self.sum_sq += s * s;
        self.count += 1;
    }

    fn merge(a: Self, b: Self) -> Self {
        if a.count == 0 {
            return b;
        }
        if b.count == 0 {
            return a;
        }
        Self {
            start_sample: a.start_sample.min(b.start_sample),
            end_sample: a.end_sample.max(b.end_sample),
            sum_sq: a.sum_sq + b.sum_sq,
            count: a.count + b.count,
        }
    }

    fn rms(&self) -> f32 {
        if self.count == 0 {
            0.0
        } else {
            (self.sum_sq / self.count as f64).sqrt() as f32
        }
    }
}

/// Extracts a time-linear, sample-accurate RMS amplitude waveform (`0.05..=1.0`)
/// in a single streaming pass with O(1) bounded memory and percentile contrast expansion.
pub fn extract_audio_waveform(path: &Path, target_bins: usize) -> Result<Vec<f32>, String> {
    let bins_out = target_bins.clamp(16, 256);
    let file = File::open(path).map_err(|e| format!("Cannot open audio file: {}", e))?;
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
        .map_err(|e| format!("Unsupported audio container: {}", e))?;

    let mut format = probed.format;
    let track = format
        .tracks()
        .iter()
        .find(|t| t.codec_params.codec != CODEC_TYPE_NULL)
        .ok_or_else(|| "No playable audio stream found.".to_string())?;

    let track_id = track.id;
    let mut decoder = symphonia::default::get_codecs()
        .make(&track.codec_params, &DecoderOptions::default())
        .map_err(|e| format!("Unsupported audio codec: {}", e))?;

    let mut fine_bins: Vec<FineBin> = Vec::with_capacity(MAX_FINE_BINS);
    let mut sample_cursor: u64 = 0;
    let mut current_bin = FineBin::new(0);
    let mut samples_per_bin: u64 = 256;
    let mut sample_buf: Option<SampleBuffer<f32>> = None;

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
            Err(_) => break,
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
                    for chunk in sbuf.samples()[..total].chunks(channels) {
                        let mono = chunk.iter().copied().sum::<f32>() / channels as f32;
                        current_bin.push(sample_cursor, mono);
                        sample_cursor += 1;

                        if current_bin.count >= samples_per_bin {
                            fine_bins.push(current_bin);
                            current_bin = FineBin::new(sample_cursor);
                            if fine_bins.len() >= MAX_FINE_BINS {
                                let mut folded = Vec::with_capacity(MAX_FINE_BINS / 2);
                                for pair in fine_bins.chunks_exact(2) {
                                    folded.push(FineBin::merge(pair[0], pair[1]));
                                }
                                fine_bins = folded;
                                samples_per_bin = samples_per_bin.saturating_mul(2);
                            }
                        }
                    }
                }
            }
            Err(SymphoniaError::DecodeError(_)) => continue,
            Err(_) => break,
        }
    }

    if current_bin.count > 0 {
        fine_bins.push(current_bin);
    }

    let total_samples = sample_cursor.max(1);
    if fine_bins.is_empty() {
        return Ok(vec![0.08; bins_out]);
    }

    // Map each fine bin by exact timestamp midpoint into equal-time output bars
    let mut accumulators = vec![FineBin::default(); bins_out];
    for bin in fine_bins {
        let mid_sample = (bin.start_sample + bin.end_sample) / 2;
        let target_idx = ((mid_sample as u128 * bins_out as u128) / total_samples as u128)
            .min((bins_out - 1) as u128) as usize;
        accumulators[target_idx] = FineBin::merge(accumulators[target_idx], bin);
    }

    let raw_rms: Vec<f32> = accumulators.into_iter().map(|b| b.rms()).collect();

    // Dynamic range expansion using 5th–98th percentiles preserves drops, verses, and silence cleanly
    let mut sorted = raw_rms.clone();
    sorted.sort_by(|a, b| a.partial_cmp(b).unwrap_or(std::cmp::Ordering::Equal));
    let p_low = sorted[(sorted.len() * 5) / 100];
    let p_high = sorted[((sorted.len() * 98) / 100).min(sorted.len() - 1)].max(p_low + 1e-4);
    let span = (p_high - p_low).max(1e-4);

    let normalized: Vec<f32> = raw_rms
        .into_iter()
        .map(|v| {
            let scaled = ((v - p_low * 0.65) / span).clamp(0.0, 1.0);
            scaled.powf(1.22).clamp(0.05, 1.0)
        })
        .collect();

    Ok(normalized)
}

pub fn build_waveform_cache_key(track_id: &str, audio_path: &Path, target_bins: usize) -> String {
    let norm_path = normalize_path_key(audio_path);
    let (file_len, mtime_nanos) = fs::metadata(audio_path)
        .map(|m| {
            let nanos = m
                .modified()
                .ok()
                .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
                .map(|d| d.as_nanos())
                .unwrap_or(0);
            (m.len(), nanos)
        })
        .unwrap_or((0, 0));

    let mut hasher = Sha256::new();
    hasher.update(track_id.as_bytes());
    hasher.update(b"|");
    hasher.update(norm_path.as_bytes());
    hasher.update(b"|");
    hasher.update(file_len.to_le_bytes());
    hasher.update(mtime_nanos.to_le_bytes());
    hasher.update((target_bins as u32).to_le_bytes());
    format!("{:x}", hasher.finalize())
}

pub fn load_cached_waveform(
    waveforms_dir: &Path,
    cache_key: &str,
    target_bins: usize,
) -> Option<Vec<f32>> {
    let path = waveforms_dir.join(format!("{}.wf", cache_key));
    let bytes = fs::read(&path).ok()?;
    let expected_len = 9 + target_bins * 4;
    if bytes.len() != expected_len || &bytes[0..7] != WAVEFORM_FILE_MAGIC {
        return None;
    }
    let stored_bins = u16::from_le_bytes([bytes[7], bytes[8]]) as usize;
    if stored_bins != target_bins {
        return None;
    }
    let mut peaks = Vec::with_capacity(target_bins);
    for chunk in bytes[9..].chunks_exact(4) {
        let val = f32::from_le_bytes([chunk[0], chunk[1], chunk[2], chunk[3]]);
        if !val.is_finite() {
            return None;
        }
        peaks.push(val.clamp(0.05, 1.0));
    }
    Some(peaks)
}

pub fn save_cached_waveform(
    waveforms_dir: &Path,
    cache_key: &str,
    peaks: &[f32],
) -> Result<(), String> {
    if peaks.is_empty() || peaks.len() > u16::MAX as usize {
        return Ok(());
    }
    fs::create_dir_all(waveforms_dir).map_err(|e| e.to_string())?;
    let mut payload = Vec::with_capacity(9 + peaks.len() * 4);
    payload.extend_from_slice(WAVEFORM_FILE_MAGIC);
    payload.extend_from_slice(&(peaks.len() as u16).to_le_bytes());
    for &p in peaks {
        let safe = if p.is_finite() {
            p.clamp(0.05, 1.0)
        } else {
            0.08
        };
        payload.extend_from_slice(&safe.to_le_bytes());
    }

    let final_path = waveforms_dir.join(format!("{}.wf", cache_key));
    let tmp_path = waveforms_dir.join(format!("{}.wf.tmp", cache_key));
    fs::write(&tmp_path, &payload).map_err(|e| e.to_string())?;
    if fs::rename(&tmp_path, &final_path).is_err() {
        let _ = fs::remove_file(&tmp_path);
        fs::write(&final_path, &payload).map_err(|e| e.to_string())?;
    }
    enforce_waveform_cache_budget(waveforms_dir);
    Ok(())
}

fn enforce_waveform_cache_budget(waveforms_dir: &Path) {
    let Ok(entries) = fs::read_dir(waveforms_dir) else {
        return;
    };
    let mut files: Vec<(PathBuf, u64, std::time::SystemTime)> = Vec::new();
    let mut total_bytes: u64 = 0;

    for entry in entries.flatten() {
        let path = entry.path();
        if path.is_file() {
            if let Ok(meta) = entry.metadata() {
                let len = meta.len();
                total_bytes = total_bytes.saturating_add(len);
                let modified = meta
                    .modified()
                    .unwrap_or(std::time::SystemTime::UNIX_EPOCH);
                files.push((path, len, modified));
            }
        }
    }

    if total_bytes <= MAX_WAVEFORM_CACHE_BYTES {
        return;
    }

    files.sort_by_key(|(_, _, modified)| *modified);
    for (path, len, _) in files {
        if total_bytes <= MAX_WAVEFORM_CACHE_BYTES {
            break;
        }
        if fs::remove_file(&path).is_ok() {
            total_bytes = total_bytes.saturating_sub(len);
        }
    }
}

pub fn clear_waveform_cache(waveforms_dir: &Path) -> Result<usize, String> {
    if !waveforms_dir.exists() {
        return Ok(0);
    }
    let mut removed = 0usize;
    for entry in fs::read_dir(waveforms_dir).map_err(|e| e.to_string())?.flatten() {
        let path = entry.path();
        if path.is_file() && fs::remove_file(&path).is_ok() {
            removed += 1;
        }
    }
    Ok(removed)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn disk_cache_roundtrip_validation_and_clear() {
        let dir = std::env::temp_dir().join("spot_waveform_disk_cache_test");
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();

        let audio_file = dir.join("song.mp3");
        fs::write(&audio_file, b"dummy-audio-bytes").unwrap();
        let key_128 = build_waveform_cache_key("tr-1", &audio_file, 128);
        let key_64 = build_waveform_cache_key("tr-1", &audio_file, 64);
        assert_ne!(key_128, key_64);

        let peaks = vec![0.12f32, 0.45, 0.91, 0.25];
        save_cached_waveform(&dir, &key_128, &peaks).unwrap();
        let loaded = load_cached_waveform(&dir, &key_128, 4).unwrap();
        assert_eq!(loaded, peaks);
        assert!(load_cached_waveform(&dir, &key_128, 8).is_none());

        let corrupt_path = dir.join("corrupt.wf");
        fs::write(&corrupt_path, b"BADMAGIC!").unwrap();
        assert!(load_cached_waveform(&dir, "corrupt", 4).is_none());

        let removed = clear_waveform_cache(&dir).unwrap();
        assert!(removed >= 2);
        assert!(load_cached_waveform(&dir, &key_128, 4).is_none());

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn waveform_reflects_quiet_intro_vs_loud_drop() {
        let dir = std::env::temp_dir().join("spot_waveform_test");
        let _ = std::fs::create_dir_all(&dir);
        let src = dir.join("dynamics.wav");

        let sr = 16_000u32;
        let frames = sr * 2;
        let data_bytes = frames * 2;
        let mut buf = Vec::new();
        buf.extend_from_slice(b"RIFF");
        buf.extend_from_slice(&(36u32 + data_bytes).to_le_bytes());
        buf.extend_from_slice(b"WAVEfmt ");
        buf.extend_from_slice(&16u32.to_le_bytes());
        buf.extend_from_slice(&1u16.to_le_bytes());
        buf.extend_from_slice(&1u16.to_le_bytes());
        buf.extend_from_slice(&sr.to_le_bytes());
        buf.extend_from_slice(&(sr * 2).to_le_bytes());
        buf.extend_from_slice(&2u16.to_le_bytes());
        buf.extend_from_slice(&16u16.to_le_bytes());
        buf.extend_from_slice(b"data");
        buf.extend_from_slice(&data_bytes.to_le_bytes());

        for i in 0..frames {
            let amp = if i < sr { 1500.0 } else { 24000.0 };
            let s = ((i as f32 * 440.0 * 2.0 * std::f32::consts::PI / sr as f32).sin() * amp) as i16;
            buf.extend_from_slice(&s.to_le_bytes());
        }
        std::fs::write(&src, buf).unwrap();

        let peaks = extract_audio_waveform(&src, 64).unwrap();
        assert_eq!(peaks.len(), 64);
        let first_half_avg: f32 = peaks[..28].iter().sum::<f32>() / 28.0;
        let second_half_avg: f32 = peaks[36..].iter().sum::<f32>() / 28.0;
        assert!(
            second_half_avg > first_half_avg * 2.5,
            "expected loud second half ({}) > 2.5x quiet first half ({})",
            second_half_avg,
            first_half_avg
        );

        let _ = std::fs::remove_dir_all(&dir);
    }
}
