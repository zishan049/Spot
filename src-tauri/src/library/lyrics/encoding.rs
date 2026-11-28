use chardetng::EncodingDetector;
use encoding_rs::{Encoding, UTF_8};

/// Decodes raw bytes from a sidecar lyrics file into normalized UTF-8 (`\n` line endings).
///
/// Detection order:
/// 1. Explicit BOM (`UTF-8`, `UTF-16LE`, `UTF-16BE`)
/// 2. Strict UTF-8 validation
/// 3. `chardetng` statistical detection + `encoding_rs` transcoding
pub fn decode_lyrics_bytes(bytes: &[u8]) -> String {
    if bytes.is_empty() {
        return String::new();
    }

    let decoded = if let Some((enc, bom_len)) = Encoding::for_bom(bytes) {
        let (cow, _, _) = enc.decode(&bytes[bom_len..]);
        cow.into_owned()
    } else if let Ok(valid_utf8) = std::str::from_utf8(bytes) {
        valid_utf8.to_string()
    } else {
        let mut detector = EncodingDetector::new();
        detector.feed(bytes, true);
        let enc = detector.guess(None, true);
        if enc == UTF_8 {
            String::from_utf8_lossy(bytes).into_owned()
        } else {
            let (cow, _, _) = enc.decode(bytes);
            cow.into_owned()
        }
    };

    normalize_line_endings(&decoded)
}

pub fn normalize_line_endings(text: &str) -> String {
    text.replace("\r\n", "\n").replace('\r', "\n")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn decodes_utf8_bom_and_normalizes_crlf() {
        let raw = b"\xEF\xBB\xBF[00:01.00]Hello\r\n[00:02.00]World\r";
        assert_eq!(decode_lyrics_bytes(raw), "[00:01.00]Hello\n[00:02.00]World\n");
    }

    #[test]
    fn decodes_utf16le_bom() {
        let mut raw = vec![0xFF, 0xFE];
        for ch in "[00:01.00]Hi".encode_utf16() {
            raw.extend_from_slice(&ch.to_le_bytes());
        }
        assert_eq!(decode_lyrics_bytes(&raw), "[00:01.00]Hi");
    }

    #[test]
    fn decodes_shift_jis_without_mojibake() {
        let (encoded, _, had_errors) = encoding_rs::SHIFT_JIS.encode("[00:01.00]桜の花");
        assert!(!had_errors);
        let decoded = decode_lyrics_bytes(&encoded);
        assert!(decoded.contains("桜の花"));
    }
}
