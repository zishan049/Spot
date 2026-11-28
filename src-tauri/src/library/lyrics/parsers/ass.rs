use crate::domain::lyrics::{LyricLine, LyricWord, SyncType};
use crate::library::lyrics::parsers::lrc::parse_lrc_timestamp;

#[derive(Debug, Clone)]
pub struct ParsedAss {
    pub sync_type: SyncType,
    pub lines: Vec<LyricLine>,
}

/// Parses `.ass` / `.ssa` (SubStation Alpha) `[Events]` `Dialogue:` lines,
/// including `\k`, `\kf`, and `\ko` karaoke timing tags.
pub fn parse_ass(input: &str) -> ParsedAss {
    let mut in_events = false;
    let mut format_cols: Vec<String> = Vec::new();
    let mut lines: Vec<LyricLine> = Vec::new();
    let mut has_word_sync = false;

    for raw_line in input.lines() {
        let line = raw_line.trim();
        if line.is_empty() || line.starts_with(';') {
            continue;
        }
        if line.starts_with('[') && line.ends_with(']') {
            in_events = line.eq_ignore_ascii_case("[Events]");
            continue;
        }
        if !in_events {
            continue;
        }

        if let Some(rest) = strip_prefix_ignore_case(line, "Format:") {
            format_cols = rest
                .split(',')
                .map(|c| c.trim().to_ascii_lowercase())
                .collect();
            continue;
        }

        let Some(rest) = strip_prefix_ignore_case(line, "Dialogue:") else {
            continue;
        };

        let col_count = if format_cols.is_empty() {
            10
        } else {
            format_cols.len()
        };
        let fields: Vec<&str> = rest.splitn(col_count, ',').collect();
        if fields.len() < 4 {
            continue;
        }

        let start_idx = format_cols.iter().position(|c| c == "start").unwrap_or(1);
        let end_idx = format_cols.iter().position(|c| c == "end").unwrap_or(2);
        let text_idx = format_cols
            .iter()
            .position(|c| c == "text")
            .unwrap_or(fields.len() - 1);

        let Some(start_ms) = fields.get(start_idx).and_then(|s| parse_ass_timestamp(s)) else {
            continue;
        };
        let Some(end_ms) = fields.get(end_idx).and_then(|s| parse_ass_timestamp(s)) else {
            continue;
        };
        let raw_text = fields.get(text_idx).copied().unwrap_or("");
        let (clean_text, words) = parse_ass_text_and_karaoke(raw_text, start_ms);
        if !words.is_empty() {
            has_word_sync = true;
        }

        let is_instrumental = clean_text.trim().is_empty();
        lines.push(LyricLine {
            start_ms: Some(start_ms),
            end_ms: Some(end_ms.max(start_ms)),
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

    ParsedAss { sync_type, lines }
}

fn parse_ass_timestamp(token: &str) -> Option<u64> {
    // ASS format: H:MM:SS.cs (centiseconds)
    parse_lrc_timestamp(token.trim())
}

fn parse_ass_text_and_karaoke(raw: &str, line_start_ms: u64) -> (String, Vec<LyricWord>) {
    let normalized = raw.replace("\\N", "\n").replace("\\n", "\n");
    let mut clean_parts: Vec<String> = Vec::new();
    let mut words: Vec<LyricWord> = Vec::new();
    let mut cursor = 0usize;
    let mut current_ms = line_start_ms;
    let mut pending_duration_ms: Option<u64> = None;

    while cursor < normalized.len() {
        if normalized.as_bytes()[cursor] == b'{' {
            if let Some(rel_end) = normalized[cursor + 1..].find('}') {
                let block = &normalized[cursor + 1..cursor + 1 + rel_end];
                if let Some(dur_ms) = extract_karaoke_duration_ms(block) {
                    pending_duration_ms = Some(dur_ms);
                }
                cursor += rel_end + 2;
                continue;
            }
        }

        let next_brace = normalized[cursor..]
            .find('{')
            .map(|i| cursor + i)
            .unwrap_or(normalized.len());
        let segment = &normalized[cursor..next_brace];
        if !segment.is_empty() {
            clean_parts.push(segment.to_string());
            if let Some(dur_ms) = pending_duration_ms.take() {
                let word_end = current_ms + dur_ms;
                if !segment.trim().is_empty() {
                    words.push(LyricWord {
                        start_ms: current_ms,
                        end_ms: Some(word_end),
                        text: segment.to_string(),
                    });
                }
                current_ms = word_end;
            }
        }
        cursor = next_brace;
    }

    (clean_parts.concat().trim().to_string(), words)
}

fn extract_karaoke_duration_ms(override_block: &str) -> Option<u64> {
    // Matches \k45, \kf45, \ko45, \K45 (centiseconds)
    for tag in override_block.split('\\').skip(1) {
        let lower = tag.to_ascii_lowercase();
        let num_str = if let Some(rest) = lower.strip_prefix("kf") {
            rest
        } else if let Some(rest) = lower.strip_prefix("ko") {
            rest
        } else if let Some(rest) = lower.strip_prefix('k') {
            rest
        } else {
            continue;
        };
        let digits: String = num_str.chars().take_while(|c| c.is_ascii_digit()).collect();
        if let Ok(cs) = digits.parse::<u64>() {
            return Some(cs * 10);
        }
    }
    None
}

fn strip_prefix_ignore_case<'a>(s: &'a str, prefix: &str) -> Option<&'a str> {
    if s.len() >= prefix.len() && s[..prefix.len()].eq_ignore_ascii_case(prefix) {
        Some(&s[prefix.len()..])
    } else {
        None
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_ass_karaoke_dialogue() {
        let ass = "[Script Info]\nTitle: Test\n\n[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\nDialogue: 0,0:00:10.00,0:00:12.50,Default,,0,0,0,,{\\kf50}La {\\kf100}la\\N{\\i1}yeah{\\i0}\n";
        let parsed = parse_ass(ass);
        assert_eq!(parsed.sync_type, SyncType::WordSynced);
        assert_eq!(parsed.lines.len(), 1);
        assert_eq!(parsed.lines[0].start_ms, Some(10_000));
        assert_eq!(parsed.lines[0].end_ms, Some(12_500));
        assert_eq!(parsed.lines[0].text, "La la\nyeah");
        assert_eq!(parsed.lines[0].words.len(), 2);
        assert_eq!(parsed.lines[0].words[0].start_ms, 10_000);
        assert_eq!(parsed.lines[0].words[0].end_ms, Some(10_500));
        assert_eq!(parsed.lines[0].words[1].start_ms, 10_500);
        assert_eq!(parsed.lines[0].words[1].end_ms, Some(11_500));
    }
}
