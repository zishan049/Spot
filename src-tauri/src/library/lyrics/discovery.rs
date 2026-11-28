use crate::domain::lyrics::{LyricsSourceKind, LyricTrack, SyncType};
use crate::library::lyrics::encoding::decode_lyrics_bytes;
use crate::library::lyrics::normalizer::normalize_lyric_track;
use crate::library::lyrics::parsers::id3_sylt::extract_id3_sylt_tracks;
use crate::library::lyrics::parsers::parse_lyrics_text;
use lofty::file::{AudioFile, TaggedFileExt};
use lofty::probe::Probe;
use lofty::tag::ItemKey;
use std::fs;
use std::path::{Path, PathBuf};

const SIDECAR_EXTENSIONS: &[&str] = &[
    "elrc", "lrc", "vtt", "srt", "ass", "ssa", "ttml", "dfxp", "txt",
];

/// Discovers all sidecar and embedded lyric tracks for an audio file and ranks them
/// deterministically (`WordSynced > LineSynced > Unsynced`, then `SidecarFile > EmbeddedSynced > EmbeddedUnsynced`).
pub fn discover_all_lyrics(audio_path: &Path) -> Vec<LyricTrack> {
    let mut tracks = Vec::new();

    // 1. Sidecar files (<stem>.<ext> and <stem>.<lang>.<ext>)
    for (idx, (sidecar_path, ext, lang)) in find_sidecar_files(audio_path).into_iter().enumerate() {
        if let Ok(bytes) = fs::read(&sidecar_path) {
            let text = decode_lyrics_bytes(&bytes);
            if let Some(track) = parse_lyrics_text(
                format!("sidecar-{}", idx),
                &ext,
                LyricsSourceKind::SidecarFile,
                Some(sidecar_path.to_string_lossy().to_string()),
                lang,
                &text,
            ) {
                tracks.push(normalize_lyric_track(track));
            }
        }
    }

    // 2. Embedded tags via Lofty + raw ID3v2 SYLT
    let mut sample_rate_hz: Option<u32> = None;
    if let Ok(tagged) = Probe::open(audio_path)
        .and_then(|p| p.guess_file_type().map_err(lofty::error::LoftyError::from))
        .and_then(|p| p.read())
        .or_else(|_| Probe::open(audio_path).and_then(|p| p.read()))
    {
        sample_rate_hz = tagged.properties().sample_rate();
        let mut emb_idx = 0usize;
        for tag in tagged.tags() {
            for item in tag.items() {
                let is_lyrics_key = match item.key() {
                    ItemKey::Lyrics => true,
                    ItemKey::Unknown(name) => matches!(
                        name.trim().to_ascii_uppercase().as_str(),
                        "LYRICS"
                            | "LYRIC"
                            | "UNSYNCEDLYRICS"
                            | "UNSYNCED LYRICS"
                            | "SYNCEDLYRICS"
                            | "SYNCED LYRICS"
                            | "TXXX:LYRICS"
                            | "TXXX:SYNCEDLYRICS"
                            | "TXXX:UNSYNCEDLYRICS"
                    ),
                    _ => false,
                };
                if !is_lyrics_key {
                    continue;
                }
                if let Some(val) = item.value().text() {
                    let lang = std::str::from_utf8(item.lang())
                        .ok()
                        .map(|s| s.trim_matches('\0').trim())
                        .filter(|s| !s.is_empty() && !s.eq_ignore_ascii_case("xxx"))
                        .map(str::to_string);
                    if let Some(track) = parse_lyrics_text(
                        format!("embedded-tag-{}", emb_idx),
                        "embedded",
                        LyricsSourceKind::EmbeddedUnsynced,
                        None,
                        lang,
                        val,
                    ) {
                        tracks.push(normalize_lyric_track(track));
                        emb_idx += 1;
                    }
                }
            }
        }
    }

    for sylt_track in extract_id3_sylt_tracks(audio_path, sample_rate_hz) {
        tracks.push(normalize_lyric_track(sylt_track));
    }

    tracks.sort_by_key(|t| {
        let sync_rank = match t.sync_type {
            SyncType::WordSynced => 0u8,
            SyncType::LineSynced => 1u8,
            SyncType::Unsynced => 2u8,
        };
        let source_rank = match t.source {
            LyricsSourceKind::SidecarFile => 0u8,
            LyricsSourceKind::EmbeddedSynced => 1u8,
            LyricsSourceKind::EmbeddedUnsynced => 2u8,
            LyricsSourceKind::Transcribed => 3u8,
        };
        (sync_rank, source_rank)
    });

    tracks
}

pub fn find_sidecar_files(audio_path: &Path) -> Vec<(PathBuf, String, Option<String>)> {
    let Some(parent) = audio_path.parent() else {
        return Vec::new();
    };
    let Some(stem) = audio_path.file_stem().and_then(|s| s.to_str()) else {
        return Vec::new();
    };
    let Ok(entries) = fs::read_dir(parent) else {
        return Vec::new();
    };

    let stem_lower = stem.to_ascii_lowercase();
    let mut found = Vec::new();

    for entry in entries.flatten() {
        let path = entry.path();
        if !path.is_file() {
            continue;
        }
        let Some(ext) = path.extension().and_then(|e| e.to_str()) else {
            continue;
        };
        let ext_lower = ext.to_ascii_lowercase();
        if !SIDECAR_EXTENSIONS.contains(&ext_lower.as_str()) {
            continue;
        }
        let Some(file_stem) = path.file_stem().and_then(|s| s.to_str()) else {
            continue;
        };
        let file_stem_lower = file_stem.to_ascii_lowercase();

        if file_stem_lower == stem_lower {
            found.push((path, ext_lower, None));
        } else if let Some(suffix) = file_stem_lower.strip_prefix(&format!("{}.", stem_lower)) {
            if !suffix.is_empty() && !suffix.contains('.') {
                found.push((path, ext_lower, Some(suffix.to_string())));
            }
        }
    }

    found
}
