pub mod ass;
pub mod id3_sylt;
pub mod lrc;
pub mod srt_vtt;
pub mod ttml;

use crate::domain::lyrics::{LyricLine, LyricsMetadata, LyricsSourceKind, LyricTrack, SyncType};

/// Routes raw decoded text to the appropriate format parser, with automatic LRC detection
/// for plain-text containers (`txt`, `uslt`, `vorbis`, `mp4`).
pub fn parse_lyrics_text(
    id: String,
    format_hint: &str,
    source: LyricsSourceKind,
    source_path: Option<String>,
    language: Option<String>,
    raw_text: &str,
) -> Option<LyricTrack> {
    let trimmed = raw_text.trim();
    if trimmed.is_empty() {
        return None;
    }

    let hint = format_hint.to_ascii_lowercase();
    match hint.as_str() {
        "lrc" | "elrc" => {
            let parsed = lrc::parse_lrc(trimmed);
            if parsed.lines.is_empty() {
                return build_unsynced_track(id, hint, source, source_path, language, trimmed);
            }
            Some(LyricTrack {
                id,
                format: hint,
                source,
                source_path,
                language,
                sync_type: parsed.sync_type,
                offset_ms: parsed.offset_ms,
                metadata: parsed.metadata,
                lines: parsed.lines,
            })
        }
        "srt" => {
            let parsed = srt_vtt::parse_srt_or_vtt(trimmed, false);
            if parsed.lines.is_empty() {
                return None;
            }
            Some(LyricTrack {
                id,
                format: hint,
                source,
                source_path,
                language,
                sync_type: parsed.sync_type,
                offset_ms: 0,
                metadata: LyricsMetadata::default(),
                lines: parsed.lines,
            })
        }
        "vtt" => {
            let parsed = srt_vtt::parse_srt_or_vtt(trimmed, true);
            if parsed.lines.is_empty() {
                return None;
            }
            Some(LyricTrack {
                id,
                format: hint,
                source,
                source_path,
                language,
                sync_type: parsed.sync_type,
                offset_ms: 0,
                metadata: LyricsMetadata::default(),
                lines: parsed.lines,
            })
        }
        "ass" | "ssa" => {
            let parsed = ass::parse_ass(trimmed);
            if parsed.lines.is_empty() {
                return None;
            }
            Some(LyricTrack {
                id,
                format: hint,
                source,
                source_path,
                language,
                sync_type: parsed.sync_type,
                offset_ms: 0,
                metadata: LyricsMetadata::default(),
                lines: parsed.lines,
            })
        }
        "ttml" | "dfxp" => {
            let parsed = ttml::parse_ttml(trimmed);
            if parsed.lines.is_empty() {
                return None;
            }
            Some(LyricTrack {
                id,
                format: hint,
                source,
                source_path,
                language,
                sync_type: parsed.sync_type,
                offset_ms: 0,
                metadata: LyricsMetadata::default(),
                lines: parsed.lines,
            })
        }
        _ => {
            // Auto-upgrade plain-text tags or .txt files that actually contain LRC timestamps
            if lrc::looks_like_lrc(trimmed) {
                let parsed = lrc::parse_lrc(trimmed);
                if !parsed.lines.is_empty() {
                    let upgraded_source = if source == LyricsSourceKind::EmbeddedUnsynced {
                        LyricsSourceKind::EmbeddedSynced
                    } else {
                        source
                    };
                    return Some(LyricTrack {
                        id,
                        format: "lrc".to_string(),
                        source: upgraded_source,
                        source_path,
                        language,
                        sync_type: parsed.sync_type,
                        offset_ms: parsed.offset_ms,
                        metadata: parsed.metadata,
                        lines: parsed.lines,
                    });
                }
            }
            build_unsynced_track(id, hint, source, source_path, language, trimmed)
        }
    }
}

fn build_unsynced_track(
    id: String,
    format: String,
    source: LyricsSourceKind,
    source_path: Option<String>,
    language: Option<String>,
    text: &str,
) -> Option<LyricTrack> {
    let lines: Vec<LyricLine> = text
        .lines()
        .map(|line| {
            let clean = line.trim_end().to_string();
            let is_instrumental = clean.trim().is_empty();
            LyricLine {
                start_ms: None,
                end_ms: None,
                text: clean,
                words: Vec::new(),
                is_instrumental,
            }
        })
        .collect();

    if lines.is_empty() {
        return None;
    }

    Some(LyricTrack {
        id,
        format,
        source,
        source_path,
        language,
        sync_type: SyncType::Unsynced,
        offset_ms: 0,
        metadata: LyricsMetadata::default(),
        lines,
    })
}
