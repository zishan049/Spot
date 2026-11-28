pub mod discovery;
pub mod encoding;
pub mod normalizer;
pub mod parsers;
pub mod transcriber;

use crate::domain::lyrics::LyricsDocument;
use discovery::discover_all_lyrics;
use std::path::Path;

/// Resolves all available lyric tracks for an audio file into a canonical `LyricsDocument`.
pub fn resolve_lyrics_for_track(
    track_id: &str,
    audio_path: &Path,
    user_offset_ms: i64,
) -> LyricsDocument {
    let tracks = discover_all_lyrics(audio_path);
    LyricsDocument {
        track_id: track_id.to_string(),
        active_index: 0,
        user_offset_ms,
        tracks,
        no_lyrics_detected: false,
    }
}
