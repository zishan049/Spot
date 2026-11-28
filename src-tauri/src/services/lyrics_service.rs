use crate::domain::lyrics::{LyricTrack, LyricsDocument, LyricsSourceKind};
use crate::errors::{SpotError, SpotErrorCode};
use crate::filesystem::identity::normalize_path_key;
use crate::library::lyrics::discovery::find_sidecar_files;
use crate::library::lyrics::resolve_lyrics_for_track;
use crate::library::lyrics::transcriber::format_lyric_track_as_lrc;
use crate::persistence::database::Database;
use crate::persistence::lyrics_db::LyricsDatabase;
use std::fs;
use std::path::Path;
use std::time::UNIX_EPOCH;

pub fn get_or_resolve_track_lyrics(
    db: &Database,
    lyrics_db: &LyricsDatabase,
    track_id: &str,
    force_rescan: bool,
) -> Result<LyricsDocument, SpotError> {
    let track = db.get_track_by_id(track_id)?.ok_or_else(|| {
        SpotError::not_found(
            "Track not found in Spot's library index.",
            format!("No indexed track exists with ID {}.", track_id),
            "Rescan your Song Space folders if the file was moved or removed.",
        )
    })?;

    let audio_path = Path::new(&track.path);
    let norm_path = normalize_path_key(audio_path);
    let mtime_sig = compute_lyrics_mtime_signature(audio_path);
    let existing = lyrics_db.get_entry(track_id, &norm_path)?;
    let preserved_offset = existing.as_ref().map(|r| r.user_offset_ms).unwrap_or(0);

    let prior_doc: Option<LyricsDocument> = existing
        .as_ref()
        .and_then(|c| serde_json::from_str::<LyricsDocument>(&c.document_json).ok());

    let prior_transcribed: Option<LyricTrack> = prior_doc.as_ref().and_then(|d| {
        d.tracks
            .iter()
            .find(|t| t.source == LyricsSourceKind::Transcribed)
            .cloned()
    });
    let prior_no_lyrics = prior_doc
        .as_ref()
        .map(|d| d.no_lyrics_detected)
        .unwrap_or(false);

    if !force_rescan {
        if let Some(cached) = existing {
            if cached.mtime_signature == mtime_sig {
                if let Ok(mut doc) = serde_json::from_str::<LyricsDocument>(&cached.document_json) {
                    doc.track_id = track_id.to_string();
                    doc.user_offset_ms = cached.user_offset_ms;
                    if !doc.tracks.is_empty() {
                        doc.no_lyrics_detected = false;
                    }
                    return Ok(doc);
                }
            }
        }
    }

    let mut doc = resolve_lyrics_for_track(track_id, audio_path, preserved_offset);
    if !force_rescan {
        if let Some(transcribed) = prior_transcribed {
            if doc.tracks.is_empty() {
                doc.tracks.push(transcribed);
                doc.active_index = 0;
            }
        }
        if doc.tracks.is_empty() && prior_no_lyrics {
            doc.no_lyrics_detected = true;
        }
    } else if doc.tracks.is_empty() && prior_no_lyrics {
        doc.no_lyrics_detected = true;
    }

    if !doc.tracks.is_empty() {
        doc.no_lyrics_detected = false;
    }

    let has_transcribed = doc.no_lyrics_detected
        || doc
            .tracks
            .iter()
            .any(|t| t.source == LyricsSourceKind::Transcribed);
    lyrics_db.upsert_entry(track_id, &norm_path, &mtime_sig, &doc, has_transcribed)?;
    Ok(doc)
}

pub fn save_transcribed_track_lyrics(
    db: &Database,
    lyrics_db: &LyricsDatabase,
    track_id: &str,
    transcribed: LyricTrack,
) -> Result<LyricsDocument, SpotError> {
    let track = db.get_track_by_id(track_id)?.ok_or_else(|| {
        SpotError::not_found(
            "Track not found in Spot's library index.",
            format!("No indexed track exists with ID {}.", track_id),
            "Rescan your Song Space folders if the file was moved or removed.",
        )
    })?;

    let audio_path = Path::new(&track.path);
    let norm_path = normalize_path_key(audio_path);
    let mtime_sig = compute_lyrics_mtime_signature(audio_path);
    let mut doc = get_or_resolve_track_lyrics(db, lyrics_db, track_id, false)?;
    doc.tracks
        .retain(|t| t.source != LyricsSourceKind::Transcribed);
    doc.tracks.push(transcribed);
    doc.active_index = doc.tracks.len().saturating_sub(1);
    doc.no_lyrics_detected = false;
    lyrics_db.upsert_entry(track_id, &norm_path, &mtime_sig, &doc, true)?;
    Ok(doc)
}

pub fn save_no_lyrics_detected(
    db: &Database,
    lyrics_db: &LyricsDatabase,
    track_id: &str,
) -> Result<LyricsDocument, SpotError> {
    let track = db.get_track_by_id(track_id)?.ok_or_else(|| {
        SpotError::not_found(
            "Track not found in Spot's library index.",
            format!("No indexed track exists with ID {}.", track_id),
            "Rescan your Song Space folders if the file was moved or removed.",
        )
    })?;

    let audio_path = Path::new(&track.path);
    let norm_path = normalize_path_key(audio_path);
    let mtime_sig = compute_lyrics_mtime_signature(audio_path);
    let mut doc = get_or_resolve_track_lyrics(db, lyrics_db, track_id, false)?;
    if doc.tracks.is_empty() {
        doc.no_lyrics_detected = true;
        lyrics_db.upsert_entry(track_id, &norm_path, &mtime_sig, &doc, true)?;
    }
    Ok(doc)
}

pub fn update_track_lyrics_offset(
    db: &Database,
    lyrics_db: &LyricsDatabase,
    track_id: &str,
    offset_ms: i64,
) -> Result<LyricsDocument, SpotError> {
    let mut doc = get_or_resolve_track_lyrics(db, lyrics_db, track_id, false)?;
    doc.user_offset_ms = offset_ms;
    lyrics_db.set_user_offset(track_id, offset_ms)?;
    Ok(doc)
}

pub fn export_track_lyrics_to_lrc(
    db: &Database,
    lyrics_db: &LyricsDatabase,
    track_id: &str,
) -> Result<String, SpotError> {
    let track = db.get_track_by_id(track_id)?.ok_or_else(|| {
        SpotError::not_found(
            "Track not found in Spot's library index.",
            format!("No indexed track exists with ID {}.", track_id),
            "Rescan your Song Space folders if the file was moved or removed.",
        )
    })?;

    let doc = get_or_resolve_track_lyrics(db, lyrics_db, track_id, false)?;
    let lyric_track = doc
        .tracks
        .get(doc.active_index)
        .or_else(|| doc.tracks.first())
        .ok_or_else(|| {
            SpotError::not_found(
                "No lyrics available to export.",
                "This track has no parsed or transcribed lyrics yet.",
                "Transcribe or add lyrics before saving an .lrc file.",
            )
        })?;

    let audio_path = Path::new(&track.path);
    let lrc_path = audio_path.with_extension("lrc");
    let content = format_lyric_track_as_lrc(lyric_track);
    fs::write(&lrc_path, content).map_err(|e| {
        SpotError::new(
            SpotErrorCode::IoError,
            "Could not save .lrc file next to the track.",
            e.to_string(),
            "Verify write permissions for your music folder.",
            true,
        )
    })?;

    let _ = get_or_resolve_track_lyrics(db, lyrics_db, track_id, false);
    Ok(lrc_path.to_string_lossy().to_string())
}

fn compute_lyrics_mtime_signature(audio_path: &Path) -> String {
    let mut parts = Vec::new();
    parts.push(format!("a:{}", file_mtime_nanos(audio_path)));

    let mut sidecars = find_sidecar_files(audio_path);
    sidecars.sort_by(|a, b| a.0.cmp(&b.0));
    for (p, _, _) in sidecars {
        parts.push(format!(
            "s:{}:{}",
            p.file_name().and_then(|n| n.to_str()).unwrap_or(""),
            file_mtime_nanos(&p)
        ));
    }

    parts.join("|")
}

fn file_mtime_nanos(path: &Path) -> u128 {
    fs::metadata(path)
        .and_then(|m| m.modified())
        .ok()
        .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
        .map(|d| d.as_nanos())
        .unwrap_or(0)
}
