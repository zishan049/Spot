use crate::domain::lyrics::{LyricLine, LyricWord, SyncType};
use crate::library::lyrics::parsers::lrc::parse_lrc_timestamp;
use quick_xml::events::Event;
use quick_xml::Reader;

#[derive(Debug, Clone)]
pub struct ParsedTtml {
    pub sync_type: SyncType,
    pub lines: Vec<LyricLine>,
}

/// Parses `.ttml` / `.dfxp` Timed Text Markup Language XML (`<p>` and `<span>`).
pub fn parse_ttml(input: &str) -> ParsedTtml {
    let mut reader = Reader::from_str(input);
    reader.config_mut().trim_text(false);

    let mut lines: Vec<LyricLine> = Vec::new();
    let mut has_word_sync = false;
    let mut tick_rate: u64 = 1000;

    let mut in_p = false;
    let mut p_start: Option<u64> = None;
    let mut p_end: Option<u64> = None;
    let mut p_text = String::new();
    let mut p_words: Vec<LyricWord> = Vec::new();

    let mut in_span = false;
    let mut span_start: Option<u64> = None;
    let mut span_end: Option<u64> = None;
    let mut span_text = String::new();

    loop {
        match reader.read_event() {
            Ok(Event::Start(ref e)) => {
                let qn = e.name();
                let local = local_name(qn.as_ref());
                if local == b"tt" {
                    for attr in e.attributes().flatten() {
                        if local_name(attr.key.as_ref()) == b"tickRate" {
                            if let Ok(val) = attr.unescape_value() {
                                if let Ok(rate) = val.trim().parse::<u64>() {
                                    if rate > 0 {
                                        tick_rate = rate;
                                    }
                                }
                            }
                        }
                    }
                } else if local == b"p" {
                    in_p = true;
                    p_text.clear();
                    p_words.clear();
                    let (b, end) = extract_timing_attrs(e, tick_rate);
                    p_start = b;
                    p_end = end;
                } else if in_p && local == b"span" {
                    in_span = true;
                    span_text.clear();
                    let (b, end) = extract_timing_attrs(e, tick_rate);
                    span_start = b;
                    span_end = end;
                } else if in_p && local == b"br" {
                    p_text.push('\n');
                }
            }
            Ok(Event::Empty(ref e)) => {
                if in_p && local_name(e.name().as_ref()) == b"br" {
                    p_text.push('\n');
                }
            }
            Ok(Event::Text(ref e)) => {
                if in_p {
                    if let Ok(t) = e.unescape() {
                        if in_span {
                            span_text.push_str(&t);
                        } else {
                            p_text.push_str(&t);
                        }
                    }
                }
            }
            Ok(Event::End(ref e)) => {
                let qn = e.name();
                let local = local_name(qn.as_ref());
                if in_span && local == b"span" {
                    let trimmed = span_text.trim();
                    if !span_text.is_empty() {
                        p_text.push_str(&span_text);
                    }
                    if let (Some(ws), false) = (span_start, trimmed.is_empty()) {
                        has_word_sync = true;
                        p_words.push(LyricWord {
                            start_ms: ws,
                            end_ms: span_end,
                            text: span_text.clone(),
                        });
                    }
                    in_span = false;
                    span_text.clear();
                } else if in_p && local == b"p" {
                    let clean = p_text.trim().to_string();
                    if p_start.is_some() || !clean.is_empty() {
                        let is_instrumental = clean.is_empty();
                        lines.push(LyricLine {
                            start_ms: p_start,
                            end_ms: p_end,
                            text: clean,
                            words: std::mem::take(&mut p_words),
                            is_instrumental,
                        });
                    }
                    in_p = false;
                    p_text.clear();
                }
            }
            Ok(Event::Eof) => break,
            Err(_) => break,
            _ => {}
        }
    }

    let sync_type = if lines.iter().all(|l| l.start_ms.is_none()) {
        SyncType::Unsynced
    } else if has_word_sync {
        SyncType::WordSynced
    } else {
        SyncType::LineSynced
    };

    ParsedTtml { sync_type, lines }
}

fn local_name(raw: &[u8]) -> &[u8] {
    raw.rsplit(|&b| b == b':').next().unwrap_or(raw)
}

fn extract_timing_attrs(
    e: &quick_xml::events::BytesStart<'_>,
    tick_rate: u64,
) -> (Option<u64>, Option<u64>) {
    let mut begin: Option<u64> = None;
    let mut end: Option<u64> = None;
    let mut dur: Option<u64> = None;

    for attr in e.attributes().flatten() {
        let key = local_name(attr.key.as_ref());
        let Ok(val) = attr.unescape_value() else {
            continue;
        };
        match key {
            b"begin" => begin = parse_ttml_time(&val, tick_rate),
            b"end" => end = parse_ttml_time(&val, tick_rate),
            b"dur" => dur = parse_ttml_time(&val, tick_rate),
            _ => {}
        }
    }

    if end.is_none() {
        if let (Some(b), Some(d)) = (begin, dur) {
            end = Some(b + d);
        }
    }

    (begin, end)
}

fn parse_ttml_time(token: &str, tick_rate: u64) -> Option<u64> {
    let t = token.trim();
    if let Some(ms_str) = t.strip_suffix("ms") {
        return ms_str.trim().parse::<f64>().ok().map(|v| v.max(0.0).round() as u64);
    }
    if let Some(s_str) = t.strip_suffix('s') {
        return s_str.trim().parse::<f64>().ok().map(|v| (v.max(0.0) * 1000.0).round() as u64);
    }
    if let Some(m_str) = t.strip_suffix('m') {
        return m_str.trim().parse::<f64>().ok().map(|v| (v.max(0.0) * 60_000.0).round() as u64);
    }
    if let Some(t_str) = t.strip_suffix('t') {
        return t_str
            .trim()
            .parse::<u64>()
            .ok()
            .map(|ticks| (ticks * 1000) / tick_rate.max(1));
    }
    parse_lrc_timestamp(t)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_ttml_with_spans_and_offsets() {
        let xml = r#"<?xml version="1.0" encoding="UTF-8"?>
<tt xmlns="http://www.w3.org/ns/ttml">
  <body>
    <div>
      <p begin="00:01.000" end="00:03.500"><span begin="1.0s" end="1.8s">Hello </span><span begin="1800ms" dur="1.2s">world</span></p>
    </div>
  </body>
</tt>"#;
        let parsed = parse_ttml(xml);
        assert_eq!(parsed.sync_type, SyncType::WordSynced);
        assert_eq!(parsed.lines.len(), 1);
        assert_eq!(parsed.lines[0].start_ms, Some(1_000));
        assert_eq!(parsed.lines[0].end_ms, Some(3_500));
        assert_eq!(parsed.lines[0].text, "Hello world");
        assert_eq!(parsed.lines[0].words.len(), 2);
        assert_eq!(parsed.lines[0].words[1].start_ms, 1_800);
        assert_eq!(parsed.lines[0].words[1].end_ms, Some(3_000));
    }
}
