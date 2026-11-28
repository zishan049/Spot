use crate::domain::lyrics::{LyricLine, LyricWord, LyricsMetadata, SyncType};

#[derive(Debug, Clone)]
pub struct ParsedLrc {
    pub metadata: LyricsMetadata,
    pub offset_ms: i64,
    pub sync_type: SyncType,
    pub lines: Vec<LyricLine>,
}

/// Parses a single timestamp inside `[...]` or `<...>`.
/// Supports:
/// - `mm:ss.xx` (centiseconds)
/// - `mm:ss.xxx` (milliseconds)
/// - `mm:ss:xx` (colon-separated centiseconds)
/// - `hh:mm:ss.xx` / `hh:mm:ss.xxx`
/// - `mm:ss` (whole seconds)
pub fn parse_lrc_timestamp(token: &str) -> Option<u64> {
    let trimmed = token.trim();
    if trimmed.is_empty() {
        return None;
    }

    // Split fractional part if present via '.'
    let (main_part, frac_ms) = if let Some((left, right)) = trimmed.split_once('.') {
        (left, parse_fraction_ms(right)?)
    } else {
        (trimmed, 0)
    };

    let parts: Vec<&str> = main_part.split(':').collect();
    match parts.len() {
        2 => {
            let mins: u64 = parts[0].parse().ok()?;
            let secs: u64 = parts[1].parse().ok()?;
            if secs >= 60 && mins > 0 {
                // Allow >59s only if someone wrote 00:75, still compute deterministically
            }
            Some(mins * 60_000 + secs * 1_000 + frac_ms)
        }
        3 => {
            let a: u64 = parts[0].parse().ok()?;
            let b: u64 = parts[1].parse().ok()?;
            let c: u64 = parts[2].parse().ok()?;
            if trimmed.contains('.') {
                // hh:mm:ss.frac
                Some(a * 3_600_000 + b * 60_000 + c * 1_000 + frac_ms)
            } else {
                // mm:ss:xx (colon-separated centiseconds or milliseconds)
                let sub_ms = if parts[2].len() <= 2 {
                    c * 10
                } else {
                    parse_fraction_ms(parts[2])?
                };
                Some(a * 60_000 + b * 1_000 + sub_ms)
            }
        }
        _ => None,
    }
}

fn parse_fraction_ms(frac: &str) -> Option<u64> {
    if frac.is_empty() || !frac.bytes().all(|b| b.is_ascii_digit()) {
        return None;
    }
    let val: u64 = frac.get(..3).unwrap_or(frac).parse().ok()?;
    match frac.len() {
        1 => Some(val * 100),
        2 => Some(val * 10),
        _ => Some(val),
    }
}

/// Applies LRC `[offset:±ms]` to a timestamp.
/// In standard LRC, positive `[offset:+500]` shifts lyrics earlier (-500ms) and negative delays them (+500ms).
pub fn apply_offset(ts_ms: u64, offset_ms: i64) -> u64 {
    let shifted = (ts_ms as i128) - (offset_ms as i128);
    shifted.max(0) as u64
}

pub fn looks_like_lrc(text: &str) -> bool {
    text.lines().any(|line| {
        let trimmed = line.trim();
        if !trimmed.starts_with('[') {
            return false;
        }
        if let Some(end) = trimmed.find(']') {
            parse_lrc_timestamp(&trimmed[1..end]).is_some()
        } else {
            false
        }
    })
}

pub fn parse_lrc(input: &str) -> ParsedLrc {
    let mut metadata = LyricsMetadata::default();
    let mut offset_ms: i64 = 0;
    let mut raw_entries: Vec<(u64, String)> = Vec::new();
    let mut has_word_sync = false;

    for raw_line in input.lines() {
        let line = raw_line.trim();
        if line.is_empty() {
            continue;
        }

        let mut rest = line;
        let mut line_timestamps: Vec<u64> = Vec::new();
        let mut is_metadata_only = false;

        while rest.starts_with('[') {
            let Some(close_idx) = rest.find(']') else {
                break;
            };
            let tag = &rest[1..close_idx];
            if let Some(ts) = parse_lrc_timestamp(tag) {
                line_timestamps.push(ts);
                rest = &rest[close_idx + 1..];
            } else if let Some((key, val)) = tag.split_once(':') {
                let k = key.trim().to_ascii_lowercase();
                let v = val.trim();
                match k.as_str() {
                    "ti" => metadata.title = non_empty(v),
                    "ar" => metadata.artist = non_empty(v),
                    "al" => metadata.album = non_empty(v),
                    "au" => metadata.author = non_empty(v),
                    "by" => metadata.by = non_empty(v),
                    "length" => metadata.length = non_empty(v),
                    "offset" => {
                        if let Ok(parsed) = v.parse::<i64>() {
                            offset_ms = parsed;
                        }
                    }
                    _ => {}
                }
                rest = &rest[close_idx + 1..];
                if line_timestamps.is_empty() && rest.trim().is_empty() {
                    is_metadata_only = true;
                }
            } else {
                break;
            }
        }

        if is_metadata_only || line_timestamps.is_empty() {
            continue;
        }

        let content = rest.trim_start().to_string();
        for ts in line_timestamps {
            raw_entries.push((ts, content.clone()));
        }
    }

    let mut lines = Vec::with_capacity(raw_entries.len());
    for (raw_ts, content) in raw_entries {
        let start_ms = apply_offset(raw_ts, offset_ms);
        let (clean_text, words) = parse_inline_elrc_words(&content, offset_ms);
        if !words.is_empty() {
            has_word_sync = true;
        }
        let is_instrumental = clean_text.trim().is_empty();
        lines.push(LyricLine {
            start_ms: Some(start_ms),
            end_ms: None,
            text: clean_text,
            words,
            is_instrumental,
        });
    }

    let sync_type = if lines.is_empty() {
        SyncType::Unsynced
    } else if has_word_sync {
        SyncType::WordSynced
    } else {
        SyncType::LineSynced
    };

    ParsedLrc {
        metadata,
        offset_ms,
        sync_type,
        lines,
    }
}

fn parse_inline_elrc_words(content: &str, offset_ms: i64) -> (String, Vec<LyricWord>) {
    if !content.contains('<') {
        return (content.trim().to_string(), Vec::new());
    }

    let mut words: Vec<LyricWord> = Vec::new();
    let mut clean_parts: Vec<String> = Vec::new();
    let mut cursor = 0usize;
    let bytes = content.as_bytes();
    let mut current_word_ts: Option<u64> = None;

    while cursor < bytes.len() {
        if bytes[cursor] == b'<' {
            if let Some(rel_end) = content[cursor + 1..].find('>') {
                let inner = &content[cursor + 1..cursor + 1 + rel_end];
                if let Some(ts) = parse_lrc_timestamp(inner) {
                    current_word_ts = Some(apply_offset(ts, offset_ms));
                    cursor += rel_end + 2;
                    continue;
                }
            }
        }

        let next_lt = content[cursor..]
            .find('<')
            .map(|i| cursor + i)
            .unwrap_or(bytes.len());
        let segment = &content[cursor..next_lt];
        if !segment.is_empty() {
            clean_parts.push(segment.to_string());
            if let Some(ts) = current_word_ts {
                if !segment.trim().is_empty() {
                    words.push(LyricWord {
                        start_ms: ts,
                        end_ms: None,
                        text: segment.to_string(),
                    });
                } else if let Some(last) = words.last_mut() {
                    last.text.push_str(segment);
                }
            }
        }
        cursor = next_lt;
    }

    for i in 0..words.len().saturating_sub(1) {
        words[i].end_ms = Some(words[i + 1].start_ms);
    }

    let clean_text = clean_parts.concat().trim().to_string();
    (clean_text, words)
}

fn non_empty(s: &str) -> Option<String> {
    let t = s.trim();
    if t.is_empty() {
        None
    } else {
        Some(t.to_string())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_multi_timestamp_and_offset() {
        let src = "[ti:Test Song]\n[offset:+500]\n[00:10.00][00:30.50]Chorus line\n";
        let parsed = parse_lrc(src);
        assert_eq!(parsed.metadata.title.as_deref(), Some("Test Song"));
        assert_eq!(parsed.sync_type, SyncType::LineSynced);
        assert_eq!(parsed.lines.len(), 2);
        assert_eq!(parsed.lines[0].start_ms, Some(9_500));
        assert_eq!(parsed.lines[1].start_ms, Some(30_000));
        assert_eq!(parsed.lines[0].text, "Chorus line");
    }

    #[test]
    fn parses_enhanced_lrc_words() {
        let src = "[00:12.00]<00:12.00>Hello <00:12.450>world\n";
        let parsed = parse_lrc(src);
        assert_eq!(parsed.sync_type, SyncType::WordSynced);
        assert_eq!(parsed.lines[0].text, "Hello world");
        assert_eq!(parsed.lines[0].words.len(), 2);
        assert_eq!(parsed.lines[0].words[0].start_ms, 12_000);
        assert_eq!(parsed.lines[0].words[0].end_ms, Some(12_450));
        assert_eq!(parsed.lines[0].words[1].text, "world");
    }
}
