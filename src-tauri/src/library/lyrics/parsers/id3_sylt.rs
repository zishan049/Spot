use crate::domain::lyrics::{LyricLine, LyricsMetadata, LyricsSourceKind, LyricTrack, SyncType};
use encoding_rs::{UTF_16BE, UTF_16LE, WINDOWS_1252};
use std::fs::File;
use std::io::Read;
use std::path::Path;

/// Extracts ID3v2.3 / ID3v2.4 `SYLT` (Synchronized Lyrics/Text) frames directly from an audio file.
/// Supports ISO-8859-1, UTF-16 (with BOM), UTF-16BE, and UTF-8 text encodings,
/// as well as both millisecond (`0x02`) and MPEG-frame (`0x01`) timestamp units.
pub fn extract_id3_sylt_tracks(path: &Path, sample_rate_hz: Option<u32>) -> Vec<LyricTrack> {
    let mut file = match File::open(path) {
        Ok(f) => f,
        Err(_) => return Vec::new(),
    };
    let mut header = [0u8; 10];
    if file.read_exact(&mut header).is_err() {
        return Vec::new();
    }

    if &header[0..3] != b"ID3" {
        // Check RIFF/WAV or AIFF embedded `id3 ` / `ID3 ` chunk near file start/end if small enough
        use std::io::{Seek, SeekFrom};
        let Ok(file_len) = file.metadata().map(|m| m.len()) else {
            return Vec::new();
        };
        if file_len > 64 * 1024 * 1024 {
            return Vec::new();
        }
        let mut buf = Vec::new();
        if file.seek(SeekFrom::Start(0)).is_err() || file.read_to_end(&mut buf).is_err() {
            return Vec::new();
        }
        let Some(pos) = buf.windows(4).position(|w| {
            w.len() == 4 && &w[0..3] == b"ID3" && (w[3] == 3 || w[3] == 4)
        }) else {
            return Vec::new();
        };
        if pos + 10 > buf.len() {
            return Vec::new();
        }
        header.copy_from_slice(&buf[pos..pos + 10]);
        let cursor = pos + 10;
        let version_major = header[3];
        let flags = header[5];
        let unsync_global = (flags & 0x80) != 0;
        let has_extended = (flags & 0x40) != 0;
        let tag_size = decode_synchsafe(&header[6..10]);
        if tag_size == 0 || cursor + tag_size > buf.len() {
            return Vec::new();
        }
        let mut body = buf[cursor..cursor + tag_size].to_vec();
        if unsync_global && version_major == 3 {
            body = remove_unsync(&body);
        }
        return parse_id3_body(&body, version_major, has_extended, sample_rate_hz);
    }

    let version_major = header[3];
    if version_major != 3 && version_major != 4 {
        return Vec::new();
    }
    let flags = header[5];
    let unsync_global = (flags & 0x80) != 0;
    let has_extended = (flags & 0x40) != 0;
    let tag_size = decode_synchsafe(&header[6..10]);
    if tag_size == 0 || tag_size > 16 * 1024 * 1024 {
        return Vec::new();
    }

    let mut body = vec![0u8; tag_size];
    if file.read_exact(&mut body).is_err() {
        return Vec::new();
    }
    if unsync_global && version_major == 3 {
        body = remove_unsync(&body);
    }

    parse_id3_body(&body, version_major, has_extended, sample_rate_hz)
}

fn parse_id3_body(
    body: &[u8],
    version_major: u8,
    has_extended: bool,
    sample_rate_hz: Option<u32>,
) -> Vec<LyricTrack> {
    let mut cursor = 0usize;
    if has_extended && body.len() >= 4 {
        let ext_size = if version_major == 4 {
            decode_synchsafe(&body[0..4])
        } else {
            u32::from_be_bytes([body[0], body[1], body[2], body[3]]) as usize + 4
        };
        cursor = cursor.saturating_add(ext_size).min(body.len());
    }

    let mut tracks = Vec::new();
    let mut idx = 0usize;

    while cursor + 10 <= body.len() {
        let frame_id = &body[cursor..cursor + 4];
        if frame_id == [0, 0, 0, 0] {
            break;
        }
        let frame_size = if version_major == 4 {
            decode_synchsafe(&body[cursor + 4..cursor + 8])
        } else {
            u32::from_be_bytes([
                body[cursor + 4],
                body[cursor + 5],
                body[cursor + 6],
                body[cursor + 7],
            ]) as usize
        };
        let frame_flags = u16::from_be_bytes([body[cursor + 8], body[cursor + 9]]);
        cursor += 10;

        if frame_size == 0 || cursor + frame_size > body.len() {
            break;
        }
        let raw_payload = &body[cursor..cursor + frame_size];
        cursor += frame_size;

        if frame_id != b"SYLT" {
            continue;
        }

        let payload_cow;
        let payload = if version_major == 4 && (frame_flags & 0x0002) != 0 {
            payload_cow = remove_unsync(raw_payload);
            &payload_cow[..]
        } else {
            raw_payload
        };

        if let Some(track) = parse_sylt_payload(payload, sample_rate_hz, idx) {
            tracks.push(track);
            idx += 1;
        }
    }

    tracks
}

pub fn parse_sylt_payload(
    payload: &[u8],
    sample_rate_hz: Option<u32>,
    idx: usize,
) -> Option<LyricTrack> {
    // Minimum: encoding(1) + language(3) + timestamp_format(1) + content_type(1) + null terminator(1)
    if payload.len() < 7 {
        return None;
    }

    let encoding = payload[0];
    let lang = std::str::from_utf8(&payload[1..4])
        .ok()
        .map(|s| s.trim_matches('\0').trim().to_string())
        .filter(|s| !s.is_empty() && s != "xxx");
    let ts_format = payload[4]; // 0x01 = MPEG frames, 0x02 = milliseconds
    let _content_type = payload[5];

    let mut pos = 6usize;
    let is_utf16 = encoding == 1 || encoding == 2;
    // Skip content descriptor (null-terminated)
    let (_, after_desc) = read_terminated_string(payload, pos, encoding)?;
    pos = after_desc;

    let mut raw_entries: Vec<(u64, String)> = Vec::new();
    while pos < payload.len() {
        let Some((text, next_pos)) = read_terminated_string(payload, pos, encoding) else {
            break;
        };
        if next_pos + 4 > payload.len() {
            break;
        }
        let raw_ts = u32::from_be_bytes([
            payload[next_pos],
            payload[next_pos + 1],
            payload[next_pos + 2],
            payload[next_pos + 3],
        ]) as u64;
        pos = next_pos + 4;

        let ts_ms = match ts_format {
            0x02 => raw_ts,
            0x01 => {
                let sr = sample_rate_hz.unwrap_or(44_100).max(1) as u64;
                (raw_ts * 1152 * 1000) / sr
            }
            _ => raw_ts,
        };

        raw_entries.push((ts_ms, text.replace('\r', "")));

        // Guard against stray single-byte padding at end of UTF-16 frame
        if is_utf16 && pos + 1 == payload.len() {
            break;
        }
    }

    if raw_entries.is_empty() {
        return None;
    }

    // Detect if entries are syllable-level (newlines delimit lines inside a multi-syllable stream)
    let has_leading_newlines = raw_entries.iter().skip(1).any(|(_, t)| t.starts_with('\n'));
    let mut lines: Vec<LyricLine> = Vec::new();
    let mut sync_type = SyncType::LineSynced;

    if has_leading_newlines {
        use crate::domain::lyrics::LyricWord;
        sync_type = SyncType::WordSynced;
        let mut cur_words: Vec<LyricWord> = Vec::new();
        let mut cur_text = String::new();
        let mut cur_start: Option<u64> = None;

        for (ts_ms, text) in raw_entries {
            if text.starts_with('\n') && !cur_text.is_empty() {
                let clean = cur_text.trim().to_string();
                let is_instrumental = clean.is_empty();
                lines.push(LyricLine {
                    start_ms: cur_start,
                    end_ms: None,
                    text: clean,
                    words: std::mem::take(&mut cur_words),
                    is_instrumental,
                });
                cur_text.clear();
                cur_start = None;
            }
            let part = text.trim_start_matches('\n');
            if cur_start.is_none() {
                cur_start = Some(ts_ms);
            }
            cur_text.push_str(part);
            if !part.trim().is_empty() {
                cur_words.push(LyricWord {
                    start_ms: ts_ms,
                    end_ms: None,
                    text: part.to_string(),
                });
            }
        }
        if cur_start.is_some() || !cur_text.trim().is_empty() {
            let clean = cur_text.trim().to_string();
            let is_instrumental = clean.is_empty();
            lines.push(LyricLine {
                start_ms: cur_start,
                end_ms: None,
                text: clean,
                words: cur_words,
                is_instrumental,
            });
        }
    } else {
        for (ts_ms, text) in raw_entries {
            let cleaned = text.trim().to_string();
            let is_instrumental = cleaned.is_empty();
            lines.push(LyricLine {
                start_ms: Some(ts_ms),
                end_ms: None,
                text: cleaned,
                words: Vec::new(),
                is_instrumental,
            });
        }
    }

    if lines.is_empty() {
        return None;
    }

    Some(LyricTrack {
        id: format!("embedded-sylt-{}", idx),
        format: "sylt".to_string(),
        source: LyricsSourceKind::EmbeddedSynced,
        source_path: None,
        language: lang,
        sync_type,
        offset_ms: 0,
        metadata: LyricsMetadata::default(),
        lines,
    })
}

fn read_terminated_string(buf: &[u8], start: usize, encoding: u8) -> Option<(String, usize)> {
    if start >= buf.len() {
        return None;
    }
    match encoding {
        0 | 3 => {
            let rel_end = buf[start..].iter().position(|&b| b == 0)?;
            let slice = &buf[start..start + rel_end];
            let text = if encoding == 3 {
                String::from_utf8_lossy(slice).into_owned()
            } else {
                WINDOWS_1252.decode(slice).0.into_owned()
            };
            Some((text, start + rel_end + 1))
        }
        1 | 2 => {
            let mut i = start;
            let mut found = None;
            while i + 1 < buf.len() {
                if buf[i] == 0 && buf[i + 1] == 0 {
                    found = Some(i);
                    break;
                }
                i += 2;
            }
            let end = found?;
            let slice = &buf[start..end];
            let text = if encoding == 2 {
                UTF_16BE.decode(slice).0.into_owned()
            } else if slice.starts_with(&[0xFE, 0xFF]) {
                UTF_16BE.decode(&slice[2..]).0.into_owned()
            } else if slice.starts_with(&[0xFF, 0xFE]) {
                UTF_16LE.decode(&slice[2..]).0.into_owned()
            } else {
                UTF_16LE.decode(slice).0.into_owned()
            };
            Some((text, end + 2))
        }
        _ => None,
    }
}

fn decode_synchsafe(bytes: &[u8]) -> usize {
    ((bytes[0] as usize & 0x7F) << 21)
        | ((bytes[1] as usize & 0x7F) << 14)
        | ((bytes[2] as usize & 0x7F) << 7)
        | (bytes[3] as usize & 0x7F)
}

fn remove_unsync(bytes: &[u8]) -> Vec<u8> {
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0usize;
    while i < bytes.len() {
        out.push(bytes[i]);
        if bytes[i] == 0xFF && i + 1 < bytes.len() && bytes[i + 1] == 0x00 {
            i += 2;
        } else {
            i += 1;
        }
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_utf8_sylt_ms_frame() {
        let mut payload = Vec::new();
        payload.push(3); // UTF-8
        payload.extend_from_slice(b"eng");
        payload.push(0x02); // ms
        payload.push(0x01); // lyrics
        payload.push(0x00); // empty descriptor
        payload.extend_from_slice(b"First line\0");
        payload.extend_from_slice(&1500u32.to_be_bytes());
        payload.extend_from_slice(b"Second line\0");
        payload.extend_from_slice(&4200u32.to_be_bytes());

        let track = parse_sylt_payload(&payload, Some(44100), 0).unwrap();
        assert_eq!(track.language.as_deref(), Some("eng"));
        assert_eq!(track.lines.len(), 2);
        assert_eq!(track.lines[0].start_ms, Some(1500));
        assert_eq!(track.lines[0].text, "First line");
        assert_eq!(track.lines[1].start_ms, Some(4200));
    }
}
