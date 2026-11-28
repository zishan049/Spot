use crate::domain::lyrics::{
    LyricLine, LyricTrack, LyricWord, LyricsMetadata, LyricsSourceKind, SyncType,
};
use crate::library::lyrics::normalizer::normalize_lyric_track;
use parking_lot::Mutex;
use serde::Deserialize;
use std::io::Read;
use std::path::Path;
use std::process::{Command, Stdio};
use std::sync::Arc;
use std::time::Duration;

#[cfg(target_os = "windows")]
use std::os::windows::process::CommandExt;

#[cfg(target_os = "windows")]
const WIN_CREATE_NO_WINDOW_AND_BELOW_NORMAL: u32 = 0x0800_0000 | 0x0000_4000;

#[derive(Debug, Deserialize)]
struct WhisperJsonRoot {
    #[serde(default)]
    result: Option<WhisperResultMeta>,
    #[serde(default)]
    transcription: Vec<WhisperSegment>,
}

#[derive(Debug, Deserialize)]
struct WhisperResultMeta {
    #[serde(default)]
    language: Option<String>,
}

#[derive(Debug, Deserialize)]
struct WhisperSegment {
    offsets: WhisperOffsets,
    #[serde(default)]
    text: String,
    #[serde(default)]
    tokens: Vec<WhisperToken>,
}

#[derive(Debug, Deserialize)]
struct WhisperOffsets {
    from: u64,
    to: u64,
}

#[derive(Debug, Deserialize)]
struct WhisperToken {
    #[serde(default)]
    text: String,
    #[serde(default)]
    offsets: Option<WhisperOffsets>,
}

pub const ERR_TRANSCRIPTION_CANCELLED: &str = "TRANSCRIPTION_CANCELLED";

#[cfg(target_os = "windows")]
pub fn kill_process_by_pid(pid: u32) {
    const PROCESS_TERMINATE: u32 = 0x0001;
    #[link(name = "kernel32")]
    extern "system" {
        fn OpenProcess(dw_desired_access: u32, b_inherit_handle: i32, dw_process_id: u32) -> isize;
        fn TerminateProcess(h_process: isize, u_exit_code: u32) -> i32;
        fn CloseHandle(h_object: isize) -> i32;
    }
    unsafe {
        let handle = OpenProcess(PROCESS_TERMINATE, 0, pid);
        if handle != 0 {
            let _ = TerminateProcess(handle, 1);
            let _ = CloseHandle(handle);
        }
    }
}

#[cfg(not(target_os = "windows"))]
pub fn kill_process_by_pid(_pid: u32) {}

pub fn run_whisper_cli<F, P>(
    cli_path: &Path,
    model_path: &Path,
    wav_path: &Path,
    out_prefix: &Path,
    language: &str,
    use_gpu: bool,
    allow_cpu_fallback: bool,
    active_pid: &Mutex<Option<u32>>,
    is_cancelled: &F,
    on_progress: &mut P,
) -> Result<Option<LyricTrack>, String>
where
    F: Fn() -> bool,
    P: FnMut(u8),
{
    match invoke_whisper_once(
        cli_path,
        model_path,
        wav_path,
        out_prefix,
        language,
        use_gpu,
        active_pid,
        is_cancelled,
        on_progress,
    ) {
        Ok(track) => Ok(track),
        Err(err) if err == ERR_TRANSCRIPTION_CANCELLED => Err(err),
        Err(gpu_err) if use_gpu && allow_cpu_fallback => {
            log::warn!(
                "GPU whisper run failed ({}); retrying with --no-gpu CPU fallback...",
                gpu_err
            );
            invoke_whisper_once(
                cli_path,
                model_path,
                wav_path,
                out_prefix,
                language,
                false,
                active_pid,
                is_cancelled,
                on_progress,
            )
        }
        Err(err) => Err(err),
    }
}

fn sanitize_whisper_language(lang: &str) -> String {
    let trimmed = lang.trim().to_ascii_lowercase();
    if trimmed.is_empty()
        || trimmed == "auto"
        || !trimmed.chars().all(|c| c.is_ascii_alphabetic() || c == '-')
        || trimmed.len() > 12
    {
        "auto".to_string()
    } else {
        trimmed
    }
}

fn invoke_whisper_once<F, P>(
    cli_path: &Path,
    model_path: &Path,
    wav_path: &Path,
    out_prefix: &Path,
    language: &str,
    use_gpu: bool,
    active_pid: &Mutex<Option<u32>>,
    is_cancelled: &F,
    on_progress: &mut P,
) -> Result<Option<LyricTrack>, String>
where
    F: Fn() -> bool,
    P: FnMut(u8),
{
    if is_cancelled() {
        return Err(ERR_TRANSCRIPTION_CANCELLED.to_string());
    }

    let threads = std::thread::available_parallelism()
        .map(|n| n.get())
        .unwrap_or(2)
        .div_ceil(2)
        .clamp(1, 2);

    let safe_lang = sanitize_whisper_language(language);

    let mut cmd = Command::new(cli_path);
    cmd.arg("-m")
        .arg(model_path)
        .arg("-f")
        .arg(wav_path)
        .arg("-t")
        .arg(threads.to_string())
        .arg("-bs")
        .arg("1")
        .arg("-bo")
        .arg("1")
        .arg("-nth")
        .arg("0.65")
        .arg("-l")
        .arg(&safe_lang)
        .arg("-pp")
        .arg("-oj")
        .arg("-ojf")
        .arg("-of")
        .arg(out_prefix);

    if !use_gpu {
        cmd.arg("-ng");
    }

    cmd.stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::piped());

    #[cfg(target_os = "windows")]
    cmd.creation_flags(WIN_CREATE_NO_WINDOW_AND_BELOW_NORMAL);

    let mut child = cmd
        .spawn()
        .map_err(|e| format!("Could not launch whisper-cli: {}", e))?;
    *active_pid.lock() = Some(child.id());

    let stderr_tail = Arc::new(Mutex::new(String::new()));
    let (prog_tx, prog_rx) = std::sync::mpsc::channel::<u8>();
    if let Some(mut stderr_pipe) = child.stderr.take() {
        let tail_ref = stderr_tail.clone();
        let _ = std::thread::Builder::new()
            .name("spot-whisper-progress".to_string())
            .spawn(move || {
                let mut chunk = [0u8; 512];
                let mut line_buf = String::new();
                while let Ok(n) = stderr_pipe.read(&mut chunk) {
                    if n == 0 {
                        break;
                    }
                    let text = String::from_utf8_lossy(&chunk[..n]);
                    {
                        let mut guard = tail_ref.lock();
                        guard.push_str(&text);
                        if guard.len() > 2048 {
                            let trim_at = guard.len() - 1024;
                            *guard = guard[trim_at..].to_string();
                        }
                    }
                    line_buf.push_str(&text);
                    while let Some(pos) = line_buf.find(['\n', '\r']) {
                        let line = line_buf[..pos].trim().to_string();
                        line_buf.drain(..=pos);
                        if let Some(pct) = parse_whisper_progress_line(&line) {
                            let _ = prog_tx.send(pct);
                        }
                    }
                }
            });
    }

    let json_path = Path::new(&format!("{}.json", out_prefix.to_string_lossy())).to_path_buf();

    let status = loop {
        while let Ok(pct) = prog_rx.try_recv() {
            on_progress(pct);
        }

        if is_cancelled() {
            let _ = child.kill();
            let _ = child.wait();
            *active_pid.lock() = None;
            let _ = std::fs::remove_file(&json_path);
            return Err(ERR_TRANSCRIPTION_CANCELLED.to_string());
        }

        match child.try_wait() {
            Ok(Some(st)) => break st,
            Ok(None) => std::thread::sleep(Duration::from_millis(50)),
            Err(err) => {
                let _ = child.kill();
                *active_pid.lock() = None;
                let _ = std::fs::remove_file(&json_path);
                return Err(format!("Whisper process wait error: {}", err));
            }
        }
    };

    while let Ok(pct) = prog_rx.try_recv() {
        on_progress(pct);
    }

    *active_pid.lock() = None;

    if is_cancelled() {
        let _ = std::fs::remove_file(&json_path);
        return Err(ERR_TRANSCRIPTION_CANCELLED.to_string());
    }

    if !status.success() {
        let stderr_txt = stderr_tail.lock().clone();
        let _ = std::fs::remove_file(&json_path);
        return Err(format!(
            "Whisper transcription failed (code {:?}): {}",
            status.code(),
            stderr_txt.trim()
        ));
    }

    let raw_json = std::fs::read_to_string(&json_path)
        .map_err(|e| format!("Whisper output JSON missing: {}", e))?;
    let _ = std::fs::remove_file(&json_path);

    parse_whisper_json_optional(&raw_json)
}

fn parse_whisper_progress_line(line: &str) -> Option<u8> {
    if !line.to_ascii_lowercase().contains("progress") {
        return None;
    }
    let eq_pos = line.rfind('=')?;
    let after = line[eq_pos + 1..].trim();
    let digits: String = after.chars().take_while(|c| c.is_ascii_digit()).collect();
    digits.parse::<u8>().ok().map(|v| v.min(100))
}

pub fn parse_whisper_json_optional(raw_json: &str) -> Result<Option<LyricTrack>, String> {
    let parsed: WhisperJsonRoot = serde_json::from_str(raw_json)
        .map_err(|e| format!("Invalid Whisper JSON output: {}", e))?;

    let language = parsed
        .result
        .and_then(|r| r.language)
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty());

    let mut lines: Vec<LyricLine> = Vec::new();
    let mut has_words = false;
    let mut last_clean = String::new();
    let mut repeat_streak = 0usize;

    for seg in parsed.transcription {
        let cleaned = clean_whisper_text(&seg.text);
        if cleaned.is_empty() || is_music_hallucination(&cleaned) {
            continue;
        }

        // Suppress infinite decoding loops common on instrumental passages
        if cleaned.eq_ignore_ascii_case(&last_clean) {
            repeat_streak += 1;
            if repeat_streak >= 2 {
                continue;
            }
        } else {
            last_clean = cleaned.clone();
            repeat_streak = 0;
        }

        let start_ms = seg.offsets.from;
        let end_ms = seg.offsets.to.max(start_ms);

        let words = extract_words_from_tokens(&seg.tokens, start_ms, end_ms);
        if !words.is_empty() {
            has_words = true;
        }

        lines.push(LyricLine {
            start_ms: Some(start_ms),
            end_ms: Some(end_ms),
            text: cleaned,
            words,
            is_instrumental: false,
        });
    }

    if lines.is_empty() {
        return Ok(None);
    }

    let track = LyricTrack {
        id: "transcribed-whisper".to_string(),
        format: "whisper".to_string(),
        source: LyricsSourceKind::Transcribed,
        source_path: None,
        language,
        sync_type: if has_words {
            SyncType::WordSynced
        } else {
            SyncType::LineSynced
        },
        offset_ms: 0,
        metadata: LyricsMetadata::default(),
        lines,
    };

    Ok(Some(normalize_lyric_track(track)))
}

pub fn parse_whisper_json_to_track(raw_json: &str) -> Result<LyricTrack, String> {
    parse_whisper_json_optional(raw_json)?
        .ok_or_else(|| "No vocal lyrics were detected in this audio file.".to_string())
}

/// Checks whether Whisper output reflects real vocal lyrics rather than a single
/// instrumental glitch/filler hallucination (supports spaced and CJK/unspaced scripts).
pub fn inspect_vocal_presence(track: &LyricTrack) -> bool {
    let mut valid_lines = 0usize;
    let mut total_words = 0usize;
    let mut total_alnum_chars = 0usize;

    for line in &track.lines {
        if line.is_instrumental {
            continue;
        }
        let trimmed = line.text.trim();
        if trimmed.is_empty()
            || is_music_hallucination(trimmed)
            || is_solitary_filler_hallucination(trimmed)
        {
            continue;
        }
        let alnum_chars = trimmed.chars().filter(|c| c.is_alphanumeric()).count();
        if alnum_chars < 2 {
            continue;
        }
        let words = trimmed
            .split_whitespace()
            .filter(|w| w.chars().any(|c| c.is_alphanumeric()))
            .count();
        valid_lines += 1;
        total_words += words;
        total_alnum_chars += alnum_chars;
    }

    valid_lines >= 2 || total_words >= 4 || total_alnum_chars >= 10
}

fn extract_words_from_tokens(
    tokens: &[WhisperToken],
    seg_start_ms: u64,
    seg_end_ms: u64,
) -> Vec<LyricWord> {
    let mut words: Vec<LyricWord> = Vec::new();
    for tok in tokens {
        // Skip special Whisper tokens like [_BEG_], [_TT_123], [_EOT_]
        let raw = tok.text.as_str();
        if raw.trim().starts_with("[_") && raw.trim().ends_with(']') {
            continue;
        }
        // If multi-byte UTF-8 BPE split produced a replacement char, fall back cleanly to line-level sync
        if raw.contains('\u{FFFD}') {
            return Vec::new();
        }
        let cleaned_piece = clean_whisper_text(raw);
        if cleaned_piece.is_empty() && !raw.contains(' ') {
            continue;
        }

        let (ws, we) = match &tok.offsets {
            Some(off) => (off.from.max(seg_start_ms), off.to.max(off.from)),
            None => (seg_start_ms, seg_end_ms),
        };

        // BPE tokens starting with a space begin a new word; continuation tokens append to previous word
        if raw.starts_with(' ') || words.is_empty() {
            if !cleaned_piece.is_empty() {
                let text = if words.is_empty() {
                    cleaned_piece
                } else {
                    format!(" {}", cleaned_piece)
                };
                words.push(LyricWord {
                    start_ms: ws,
                    end_ms: Some(we),
                    text,
                });
            }
        } else if let Some(last) = words.last_mut() {
            last.text.push_str(&cleaned_piece);
            last.end_ms = Some(last.end_ms.unwrap_or(we).max(we));
        }
    }

    if words.len() <= 1 {
        return Vec::new();
    }
    words
}

fn clean_whisper_text(raw: &str) -> String {
    let mut out = String::with_capacity(raw.len());
    let mut in_bracket = false;
    for ch in raw.chars() {
        match ch {
            '[' => in_bracket = true,
            ']' if in_bracket => in_bracket = false,
            '♪' | '♫' => {}
            _ if !in_bracket => out.push(ch),
            _ => {}
        }
    }
    out.split_whitespace().collect::<Vec<_>>().join(" ")
}

fn is_music_hallucination(text: &str) -> bool {
    let lower = text.trim().to_ascii_lowercase();
    if lower.is_empty() {
        return true;
    }
    let stripped = lower.trim_matches(|c: char| c.is_ascii_punctuation() || c.is_whitespace());
    matches!(
        stripped,
        "" | "music"
            | "instrumental"
            | "singing"
            | "applause"
            | "cheering"
            | "laughter"
            | "silence"
            | "blank_audio"
            | "blank audio"
            | "thanks for watching"
            | "thank you for watching"
            | "subtitles by"
    )
}

fn is_solitary_filler_hallucination(text: &str) -> bool {
    let lower = text.trim().to_ascii_lowercase();
    let stripped = lower.trim_matches(|c: char| c.is_ascii_punctuation() || c.is_whitespace());
    matches!(
        stripped,
        "" | "you"
            | "yeah"
            | "yes"
            | "oh"
            | "ah"
            | "hmm"
            | "hm"
            | "uh"
            | "um"
            | "la"
            | "na"
            | "hey"
            | "ok"
            | "okay"
            | "thank you"
            | "thanks"
            | "thank you so much"
            | "bye"
            | "bye bye"
            | "goodbye"
            | "the end"
            | "subscribe"
            | "like and subscribe"
            | "amara"
            | "captioned by"
            | "transcribed by"
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    fn make_track_from_lines(texts: &[&str]) -> LyricTrack {
        LyricTrack {
            id: "test".to_string(),
            format: "whisper".to_string(),
            source: LyricsSourceKind::Transcribed,
            source_path: None,
            language: Some("en".to_string()),
            sync_type: SyncType::LineSynced,
            offset_ms: 0,
            metadata: LyricsMetadata::default(),
            lines: texts
                .iter()
                .enumerate()
                .map(|(i, &t)| LyricLine {
                    start_ms: Some((i as u64) * 1000),
                    end_ms: Some((i as u64 + 1) * 1000),
                    text: t.to_string(),
                    words: Vec::new(),
                    is_instrumental: false,
                })
                .collect(),
        }
    }

    #[test]
    fn parses_whisper_json_and_filters_hallucinations() {
        let json = r#"{
          "result": { "language": "en" },
          "transcription": [
            { "offsets": { "from": 0, "to": 2000 }, "text": " [Music] ", "tokens": [] },
            { "offsets": { "from": 2500, "to": 5000 }, "text": " Hello world", "tokens": [
              { "text": "[_BEG_]", "offsets": { "from": 2500, "to": 2500 } },
              { "text": " Hello", "offsets": { "from": 2500, "to": 3400 } },
              { "text": " wor", "offsets": { "from": 3400, "to": 4100 } },
              { "text": "ld", "offsets": { "from": 4100, "to": 5000 } }
            ]},
            { "offsets": { "from": 6000, "to": 7000 }, "text": " (music)", "tokens": [] }
          ]
        }"#;
        let track = parse_whisper_json_to_track(json).unwrap();
        assert_eq!(track.language.as_deref(), Some("en"));
        assert_eq!(track.source, LyricsSourceKind::Transcribed);
        assert_eq!(track.sync_type, SyncType::WordSynced);
        assert_eq!(track.lines.len(), 1);
        assert_eq!(track.lines[0].text, "Hello world");
        assert_eq!(track.lines[0].words.len(), 2);
        assert_eq!(track.lines[0].words[0].text, "Hello");
        assert_eq!(track.lines[0].words[1].text, " world");
        assert_eq!(track.lines[0].words[1].end_ms, Some(5000));
    }

    #[test]
    fn vocal_presence_rejects_fillers_and_accepts_lyrics() {
        assert!(!inspect_vocal_presence(&make_track_from_lines(&["Thank you."])));
        assert!(!inspect_vocal_presence(&make_track_from_lines(&["you", "Bye."])));
        assert!(inspect_vocal_presence(&make_track_from_lines(&[
            "I've been trying to see your face"
        ])));
        assert!(inspect_vocal_presence(&make_track_from_lines(&[
            "Hold on tight",
            "Through the night"
        ])));
        assert!(inspect_vocal_presence(&make_track_from_lines(&[
            "夜明けの空を見上げて"
        ])));
    }
}
