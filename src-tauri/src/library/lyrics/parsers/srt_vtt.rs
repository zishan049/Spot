use crate::domain::lyrics::{LyricLine, LyricWord, SyncType};
use crate::library::lyrics::parsers::lrc::parse_lrc_timestamp;

#[derive(Debug, Clone)]
pub struct ParsedSubtitle {
    pub sync_type: SyncType,
    pub lines: Vec<LyricLine>,
}

/// Parses `.srt` (SubRip) and `.vtt` (WebVTT) files with millisecond precision.
pub fn parse_srt_or_vtt(input: &str, is_vtt: bool) -> ParsedSubtitle {
    let mut lines: Vec<LyricLine> = Vec::new();
    let mut has_word_sync = false;

    let blocks: Vec<&str> = input.split("\n\n").collect();
    for block in blocks {
        let raw_lines: Vec<&str> = block
            .lines()
            .map(str::trim)
            .filter(|l| !l.is_empty())
            .collect();
        if raw_lines.is_empty() {
            continue;
        }

        // Skip WebVTT header / NOTE / STYLE / REGION blocks
        if is_vtt {
            let head = raw_lines[0];
            if head.starts_with("WEBVTT")
                || head.starts_with("NOTE")
                || head.starts_with("STYLE")
                || head.starts_with("REGION")
            {
                continue;
            }
        }

        let Some(timing_idx) = raw_lines.iter().position(|l| l.contains("-->")) else {
            continue;
        };

        let Some((start_ms, end_ms)) = parse_cue_timing(raw_lines[timing_idx]) else {
            continue;
        };

        let text_lines = &raw_lines[timing_idx + 1..];
        if text_lines.is_empty() {
            continue;
        }
        let joined = text_lines.join("\n");
        let (clean_text, words) = if is_vtt {
            parse_vtt_inline_words(&joined, start_ms, end_ms)
        } else {
            (strip_markup_tags(&joined), Vec::new())
        };

        if !words.is_empty() {
            has_word_sync = true;
        }
        let is_instrumental = clean_text.trim().is_empty();
        lines.push(LyricLine {
            start_ms: Some(start_ms),
            end_ms: Some(end_ms),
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

    ParsedSubtitle { sync_type, lines }
}

fn parse_cue_timing(line: &str) -> Option<(u64, u64)> {
    let (left, right) = line.split_once("-->")?;
    let start_token = left.trim();
    let end_token = right.trim().split_whitespace().next()?;
    let start_ms = parse_subtitle_timestamp(start_token)?;
    let end_ms = parse_subtitle_timestamp(end_token)?;
    Some((start_ms, end_ms.max(start_ms)))
}

pub fn parse_subtitle_timestamp(token: &str) -> Option<u64> {
    let normalized = token.trim().replace(',', ".");
    parse_lrc_timestamp(&normalized)
}

fn parse_vtt_inline_words(input: &str, line_start: u64, line_end: u64) -> (String, Vec<LyricWord>) {
    let mut words: Vec<LyricWord> = Vec::new();
    let mut clean_parts: Vec<String> = Vec::new();
    let mut current_ts = line_start;
    let mut saw_inline_ts = false;
    let mut cursor = 0usize;

    while cursor < input.len() {
        if input.as_bytes()[cursor] == b'<' {
            if let Some(rel_end) = input[cursor + 1..].find('>') {
                let tag = &input[cursor + 1..cursor + 1 + rel_end];
                if let Some(ts) = parse_subtitle_timestamp(tag) {
                    current_ts = ts;
                    saw_inline_ts = true;
                }
                cursor += rel_end + 2;
                continue;
            }
        }
        let next_lt = input[cursor..]
            .find('<')
            .map(|i| cursor + i)
            .unwrap_or(input.len());
        let seg = &input[cursor..next_lt];
        if !seg.is_empty() {
            clean_parts.push(seg.to_string());
            if saw_inline_ts {
                if !seg.trim().is_empty() {
                    words.push(LyricWord {
                        start_ms: current_ts,
                        end_ms: None,
                        text: seg.to_string(),
                    });
                } else if let Some(last) = words.last_mut() {
                    last.text.push_str(seg);
                }
            }
        }
        cursor = next_lt;
    }

    if !saw_inline_ts {
        return (clean_parts.concat().trim().to_string(), Vec::new());
    }

    for i in 0..words.len() {
        let next_end = words
            .get(i + 1)
            .map(|w| w.start_ms)
            .unwrap_or(line_end.max(words[i].start_ms));
        words[i].end_ms = Some(next_end);
    }

    (clean_parts.concat().trim().to_string(), words)
}

pub fn strip_markup_tags(input: &str) -> String {
    let mut out = String::with_capacity(input.len());
    let mut in_tag = false;
    for ch in input.chars() {
        match ch {
            '<' => in_tag = true,
            '>' if in_tag => in_tag = false,
            _ if !in_tag => out.push(ch),
            _ => {}
        }
    }
    out.trim().to_string()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_srt_cues_and_strips_html() {
        let srt = "1\n00:00:01,250 --> 00:00:04,500\n<i>First line</i>\n\n2\n00:00:05,000 --> 00:00:08,000\nSecond line\n";
        let parsed = parse_srt_or_vtt(srt, false);
        assert_eq!(parsed.sync_type, SyncType::LineSynced);
        assert_eq!(parsed.lines.len(), 2);
        assert_eq!(parsed.lines[0].start_ms, Some(1_250));
        assert_eq!(parsed.lines[0].end_ms, Some(4_500));
        assert_eq!(parsed.lines[0].text, "First line");
    }

    #[test]
    fn parses_vtt_with_inline_karaoke_timestamps() {
        let vtt = "WEBVTT\n\n00:01.000 --> 00:03.000 align:center\n<00:01.000>Sing <00:01.800>along\n";
        let parsed = parse_srt_or_vtt(vtt, true);
        assert_eq!(parsed.sync_type, SyncType::WordSynced);
        assert_eq!(parsed.lines[0].text, "Sing along");
        assert_eq!(parsed.lines[0].words.len(), 2);
        assert_eq!(parsed.lines[0].words[0].end_ms, Some(1_800));
        assert_eq!(parsed.lines[0].words[1].end_ms, Some(3_000));
    }
}
