use crate::domain::audio_properties::AudioProperties;
use crate::domain::library_source::TrackAvailability;
use lofty::file::{AudioFile, FileType, TaggedFileExt};
use lofty::probe::Probe;
use lofty::tag::{Accessor, ItemKey};
use std::fs::{self, File};
use std::path::Path;
use symphonia::core::codecs::{
    CODEC_TYPE_AAC, CODEC_TYPE_ADPCM_G722, CODEC_TYPE_ADPCM_G726, CODEC_TYPE_ADPCM_IMA_QT,
    CODEC_TYPE_ADPCM_IMA_WAV, CODEC_TYPE_ADPCM_MS, CODEC_TYPE_ALAC, CODEC_TYPE_FLAC,
    CODEC_TYPE_MP1, CODEC_TYPE_MP2, CODEC_TYPE_MP3, CODEC_TYPE_NULL, CODEC_TYPE_OPUS,
    CODEC_TYPE_PCM_ALAW, CODEC_TYPE_PCM_F32BE, CODEC_TYPE_PCM_F32LE, CODEC_TYPE_PCM_F64BE,
    CODEC_TYPE_PCM_F64LE, CODEC_TYPE_PCM_MULAW, CODEC_TYPE_PCM_S16BE, CODEC_TYPE_PCM_S16LE,
    CODEC_TYPE_PCM_S24BE, CODEC_TYPE_PCM_S24LE, CODEC_TYPE_PCM_S32BE, CODEC_TYPE_PCM_S32LE,
    CODEC_TYPE_PCM_U16BE, CODEC_TYPE_PCM_U16LE, CODEC_TYPE_PCM_U8, CODEC_TYPE_VORBIS,
};
use symphonia::core::io::MediaSourceStream;
use symphonia::core::probe::Hint;

/// Extensions whose container/codec stack is verified in Symphonia 0.5.5.
/// Note: .opus and .aiff are intentionally excluded from normal playable scan
/// until a verified decoder is bundled (ADR-001).
pub const SCANNABLE_EXTENSIONS: &[&str] = &["mp3", "flac", "wav", "m4a", "aac", "ogg", "alac"];

#[derive(Debug, Clone)]
pub struct ExtractedTrackMetadata {
    pub title: String,
    pub artist: String,
    pub album: String,
    pub album_artist: Option<String>,
    pub genre: Option<String>,
    pub year: Option<u32>,
    pub track_number: Option<u32>,
    pub track_total: Option<u32>,
    pub disc_number: Option<u32>,
    pub disc_total: Option<u32>,
    pub comment: Option<String>,
    pub lyrics: Option<String>,
    pub credits: Option<String>,
    pub audio: AudioProperties,
    pub file_size_bytes: u64,
    pub has_artwork: bool,
    pub date_modified: String,
    pub availability: TrackAvailability,
    pub last_error: Option<String>,
}

pub fn is_supported_audio_extension(path: &Path) -> bool {
    path.extension()
        .and_then(|e| e.to_str())
        .map(|ext| SCANNABLE_EXTENSIONS.contains(&ext.to_lowercase().as_str()))
        .unwrap_or(false)
}

#[derive(Debug, Default)]
struct SymphoniaProbeInfo {
    codec: Option<String>,
    is_lossless: Option<bool>,
    is_supported_decoder: Option<bool>,
    sample_rate_hz: Option<u32>,
    bit_depth: Option<u8>,
    channels: Option<u8>,
    duration_ms: Option<u64>,
}

fn probe_with_symphonia(path: &Path) -> SymphoniaProbeInfo {
    let Ok(file) = File::open(path) else {
        return SymphoniaProbeInfo::default();
    };
    let mss = MediaSourceStream::new(Box::new(file), Default::default());
    let mut hint = Hint::new();
    if let Some(ext) = path.extension().and_then(|e| e.to_str()) {
        hint.with_extension(ext);
    }

    let Ok(probed) = symphonia::default::get_probe().format(
        &hint,
        mss,
        &Default::default(),
        &Default::default(),
    ) else {
        return SymphoniaProbeInfo::default();
    };

    let Some(track) = probed
        .format
        .tracks()
        .iter()
        .find(|t| t.codec_params.codec != CODEC_TYPE_NULL)
    else {
        return SymphoniaProbeInfo::default();
    };

    let cp = &track.codec_params;
    let codec_id = cp.codec;

    let (codec_name, is_lossless, is_supported) = match codec_id {
        c if c == CODEC_TYPE_FLAC => (Some("FLAC".to_string()), Some(true), Some(true)),
        c if c == CODEC_TYPE_ALAC => (Some("ALAC".to_string()), Some(true), Some(true)),
        c if c == CODEC_TYPE_MP3 => (Some("MP3".to_string()), Some(false), Some(true)),
        c if c == CODEC_TYPE_MP2 => (Some("MP2".to_string()), Some(false), Some(true)),
        c if c == CODEC_TYPE_MP1 => (Some("MP1".to_string()), Some(false), Some(true)),
        c if c == CODEC_TYPE_AAC => (Some("AAC".to_string()), Some(false), Some(true)),
        c if c == CODEC_TYPE_VORBIS => (Some("Vorbis".to_string()), Some(false), Some(true)),
        c if c == CODEC_TYPE_OPUS => (Some("Opus".to_string()), Some(false), Some(false)),
        c if c == CODEC_TYPE_PCM_S16LE
            || c == CODEC_TYPE_PCM_S16BE
            || c == CODEC_TYPE_PCM_S24LE
            || c == CODEC_TYPE_PCM_S24BE
            || c == CODEC_TYPE_PCM_S32LE
            || c == CODEC_TYPE_PCM_S32BE
            || c == CODEC_TYPE_PCM_U8
            || c == CODEC_TYPE_PCM_U16LE
            || c == CODEC_TYPE_PCM_U16BE
            || c == CODEC_TYPE_PCM_F32LE
            || c == CODEC_TYPE_PCM_F32BE
            || c == CODEC_TYPE_PCM_F64LE
            || c == CODEC_TYPE_PCM_F64BE =>
        {
            (Some("PCM".to_string()), Some(true), Some(true))
        }
        c if c == CODEC_TYPE_PCM_ALAW || c == CODEC_TYPE_PCM_MULAW => {
            (Some("PCM-Log".to_string()), Some(false), Some(true))
        }
        c if c == CODEC_TYPE_ADPCM_MS
            || c == CODEC_TYPE_ADPCM_IMA_WAV
            || c == CODEC_TYPE_ADPCM_IMA_QT
            || c == CODEC_TYPE_ADPCM_G722
            || c == CODEC_TYPE_ADPCM_G726 =>
        {
            (Some("ADPCM".to_string()), Some(false), Some(true))
        }
        _ => (None, None, None),
    };

    let duration_ms = match (cp.n_frames, cp.time_base) {
        (Some(n_frames), Some(tb)) => {
            let t = tb.calc_time(n_frames);
            let ms = ((t.seconds as f64 + t.frac) * 1000.0).round() as u64;
            if ms > 0 { Some(ms) } else { None }
        }
        _ => None,
    };

    SymphoniaProbeInfo {
        codec: codec_name,
        is_lossless,
        is_supported_decoder: is_supported,
        sample_rate_hz: cp.sample_rate,
        bit_depth: cp.bits_per_sample.and_then(|b| u8::try_from(b).ok()),
        channels: cp.channels.and_then(|c| u8::try_from(c.count()).ok()),
        duration_ms,
    }
}

fn container_from_lofty(ft: FileType) -> &'static str {
    match ft {
        FileType::Flac => "FLAC",
        FileType::Mpeg => "MPEG",
        FileType::Mp4 => "MPEG-4",
        FileType::Wav => "RIFF/WAVE",
        FileType::Vorbis | FileType::Opus | FileType::Speex => "Ogg",
        FileType::Aiff => "AIFF",
        FileType::Aac => "ADTS",
        _ => "Unknown",
    }
}

fn read_sidecar_lyrics(audio_path: &Path) -> Option<String> {
    let parent = audio_path.parent()?;
    let stem = audio_path.file_stem()?.to_str()?;
    for ext in ["elrc", "lrc", "vtt", "srt", "ass", "ssa", "ttml", "txt"] {
        let candidate = parent.join(format!("{}.{}", stem, ext));
        if candidate.exists() && candidate.is_file() {
            if let Ok(meta) = fs::metadata(&candidate) {
                if meta.len() <= 524_288 {
                    if let Ok(bytes) = fs::read(&candidate) {
                        let text = crate::library::lyrics::encoding::decode_lyrics_bytes(&bytes);
                        let trimmed = text.trim();
                        if !trimmed.is_empty() {
                            return Some(trimmed.to_string());
                        }
                    }
                }
            }
        }
    }
    None
}

/// Reads embedded metadata, container/codec properties, and optional local lyrics/credits.
/// Never moves or modifies the source file and tolerates malformed tags.
pub fn extract_track_metadata(path: &Path) -> Result<ExtractedTrackMetadata, String> {
    let file_meta = fs::metadata(path).map_err(|e| e.to_string())?;
    let file_size_bytes = file_meta.len();
    let date_modified = file_meta
        .modified()
        .map(|m| {
            let dt: chrono::DateTime<chrono::Utc> = m.into();
            dt.to_rfc3339()
        })
        .unwrap_or_else(|_| "1970-01-01T00:00:00Z".to_string());

    let file_stem = path
        .file_stem()
        .and_then(|s| s.to_str())
        .filter(|s| !s.trim().is_empty())
        .unwrap_or("Unknown Track")
        .to_string();

    let file_extension = path
        .extension()
        .and_then(|e| e.to_str())
        .map(|s| s.to_lowercase());

    let sym = probe_with_symphonia(path);

    let tagged_res = Probe::open(path)
        .and_then(|p| p.guess_file_type().map_err(lofty::error::LoftyError::from))
        .and_then(|p| p.read())
        .or_else(|_| Probe::open(path).and_then(|p| p.read()));

    match tagged_res {
        Ok(tagged_file) => {
            let props = tagged_file.properties();
            let tags = tagged_file.tags();

            let title = tags
                .iter()
                .find_map(|t| t.title().as_deref().map(str::to_string))
                .filter(|s| !s.trim().is_empty())
                .unwrap_or_else(|| file_stem.clone());

            let artist = tags
                .iter()
                .find_map(|t| t.artist().as_deref().map(str::to_string))
                .filter(|s| !s.trim().is_empty())
                .unwrap_or_else(|| "Unknown Artist".to_string());

            let album = tags
                .iter()
                .find_map(|t| t.album().as_deref().map(str::to_string))
                .filter(|s| !s.trim().is_empty())
                .unwrap_or_else(|| "Unknown Album".to_string());

            let album_artist = tags
                .iter()
                .find_map(|t| t.get_string(&ItemKey::AlbumArtist).map(str::to_string))
                .filter(|s| !s.trim().is_empty());

            let genre = tags
                .iter()
                .find_map(|t| t.genre().as_deref().map(str::to_string))
                .filter(|s| !s.trim().is_empty());

            let comment = tags
                .iter()
                .find_map(|t| t.comment().as_deref().map(str::to_string))
                .filter(|s| !s.trim().is_empty());

            let lyrics = tags
                .iter()
                .find_map(|t| t.get_string(&ItemKey::Lyrics).map(str::to_string))
                .filter(|s| !s.trim().is_empty())
                .or_else(|| read_sidecar_lyrics(path));

            let mut credit_parts: Vec<String> = Vec::new();
            for (label, key) in [
                ("Composer", ItemKey::Composer),
                ("Lyricist", ItemKey::Lyricist),
                ("Producer", ItemKey::Producer),
                ("Conductor", ItemKey::Conductor),
                ("Remixer", ItemKey::Remixer),
                ("Label", ItemKey::Label),
            ] {
                if let Some(val) = tags
                    .iter()
                    .find_map(|t| t.get_string(&key).map(str::to_string))
                    .filter(|s| !s.trim().is_empty())
                {
                    credit_parts.push(format!("{}: {}", label, val.trim()));
                }
            }
            let credits = if credit_parts.is_empty() {
                None
            } else {
                Some(credit_parts.join("\n"))
            };

            let track_number = tags.iter().find_map(|t| t.track());
            let track_total = tags.iter().find_map(|t| t.track_total());
            let disc_number = tags.iter().find_map(|t| t.disk());
            let disc_total = tags.iter().find_map(|t| t.disk_total());
            let year = tags.iter().find_map(|t| t.year());
            let has_artwork = tags.iter().any(|t| !t.pictures().is_empty());

            let lofty_duration_ms = props.duration().as_millis() as u64;
            let duration_ms = if lofty_duration_ms > 0 {
                Some(lofty_duration_ms)
            } else {
                sym.duration_ms
            };

            let container = Some(container_from_lofty(tagged_file.file_type()).to_string());
            let codec = sym.codec.or_else(|| match tagged_file.file_type() {
                FileType::Flac => Some("FLAC".to_string()),
                FileType::Mpeg => Some("MP3".to_string()),
                FileType::Vorbis => Some("Vorbis".to_string()),
                FileType::Opus => Some("Opus".to_string()),
                FileType::Aac => Some("AAC".to_string()),
                _ => None,
            });

            // Never infer lossless solely from ambiguous containers like .m4a or .wav without codec confirmation.
            let is_lossless = sym.is_lossless.or_else(|| match tagged_file.file_type() {
                FileType::Flac => Some(true),
                FileType::Mpeg | FileType::Vorbis | FileType::Opus | FileType::Aac => Some(false),
                _ => None,
            });

            let bitrate_bps = props.audio_bitrate().map(|kbps| (kbps as u64) * 1000);
            let sample_rate_hz = props.sample_rate().or(sym.sample_rate_hz);
            let bit_depth = props.bit_depth().or(sym.bit_depth);
            let channels = props.channels().or(sym.channels);

            let (availability, last_error) = if sym.is_supported_decoder == Some(false) {
                (
                    TrackAvailability::UnsupportedCodec,
                    Some("This container holds a codec (such as Opus) that Spot's current playback engine does not decode.".to_string()),
                )
            } else {
                (TrackAvailability::Available, None)
            };

            Ok(ExtractedTrackMetadata {
                title,
                artist,
                album,
                album_artist,
                genre,
                year,
                track_number,
                track_total,
                disc_number,
                disc_total,
                comment,
                lyrics,
                credits,
                audio: AudioProperties {
                    file_extension,
                    container,
                    codec,
                    bitrate_bps,
                    sample_rate_hz,
                    bit_depth,
                    channels,
                    duration_ms,
                    is_lossless,
                },
                file_size_bytes,
                has_artwork,
                date_modified,
                availability,
                last_error,
            })
        }
        Err(err) => {
            // Malformed tags or tag-parse failure: keep track diagnosable with Symphonia fallback
            let (availability, last_error) = if sym.is_supported_decoder == Some(false) {
                (
                    TrackAvailability::UnsupportedCodec,
                    Some("Unsupported codec detected in file.".to_string()),
                )
            } else {
                (
                    TrackAvailability::Available,
                    Some(format!("Metadata tags could not be parsed cleanly: {}", err)),
                )
            };

            Ok(ExtractedTrackMetadata {
                title: file_stem,
                artist: "Unknown Artist".to_string(),
                album: "Unknown Album".to_string(),
                album_artist: None,
                genre: None,
                year: None,
                track_number: None,
                track_total: None,
                disc_number: None,
                disc_total: None,
                comment: None,
                lyrics: None,
                credits: None,
                audio: AudioProperties {
                    file_extension,
                    container: None,
                    codec: sym.codec,
                    bitrate_bps: None,
                    sample_rate_hz: sym.sample_rate_hz,
                    bit_depth: sym.bit_depth,
                    channels: sym.channels,
                    duration_ms: sym.duration_ms,
                    is_lossless: sym.is_lossless,
                },
                file_size_bytes,
                has_artwork: false,
                date_modified,
                availability,
                last_error,
            })
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn write_minimal_pcm_wav(path: &Path, sample_rate: u32, bits: u16, channels: u16) {
        let byte_rate = sample_rate * (channels as u32) * ((bits / 8) as u32);
        let block_align = channels * (bits / 8);
        let data_bytes = 4096u32;
        let mut buf = Vec::new();
        buf.extend_from_slice(b"RIFF");
        buf.extend_from_slice(&(36u32 + data_bytes).to_le_bytes());
        buf.extend_from_slice(b"WAVE");
        buf.extend_from_slice(b"fmt ");
        buf.extend_from_slice(&16u32.to_le_bytes());
        buf.extend_from_slice(&1u16.to_le_bytes()); // PCM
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
    fn extracts_wav_pcm_properties_accurately() {
        let tmp = std::env::temp_dir().join("spot_meta_test.wav");
        write_minimal_pcm_wav(&tmp, 44100, 16, 2);

        let meta = extract_track_metadata(&tmp).unwrap();
        assert_eq!(meta.audio.file_extension.as_deref(), Some("wav"));
        assert_eq!(meta.audio.codec.as_deref(), Some("PCM"));
        assert_eq!(meta.audio.is_lossless, Some(true));
        assert_eq!(meta.audio.sample_rate_hz, Some(44100));
        assert_eq!(meta.audio.bit_depth, Some(16));
        assert_eq!(meta.audio.channels, Some(2));
        assert_eq!(meta.availability, TrackAvailability::Available);

        let _ = std::fs::remove_file(&tmp);
    }

    #[test]
    fn handles_corrupt_file_without_panicking() {
        let tmp = std::env::temp_dir().join("spot_corrupt_test.mp3");
        std::fs::write(&tmp, b"not-an-mp3-header-at-all").unwrap();

        let meta = extract_track_metadata(&tmp).unwrap();
        assert_eq!(meta.title, "spot_corrupt_test");
        assert_eq!(meta.artist, "Unknown Artist");
        assert!(meta.last_error.is_some());

        let _ = std::fs::remove_file(&tmp);
    }
}
