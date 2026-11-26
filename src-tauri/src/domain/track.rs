use crate::domain::audio_properties::AudioProperties;
use crate::domain::library_source::TrackAvailability;
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TrackRow {
    pub id: String,
    pub source_id: String,
    pub path: String,
    pub title: String,
    pub artist: String,
    pub album: String,
    pub album_artist: Option<String>,
    pub genre: Option<String>,
    pub year: Option<u32>,
    pub track_number: Option<u32>,
    pub track_total: Option<u32>,
    pub disc_number: Option<u32>,
    pub disc_total: Option<u32>,
    pub comment: Option<String>,
    pub lyrics: Option<String>,
    pub credits: Option<String>,
    pub audio: AudioProperties,
    pub file_size_bytes: u64,
    pub has_artwork: bool,
    pub artwork_hash: Option<String>,
    pub is_favorite: bool,
    pub availability: TrackAvailability,
    pub date_added: String,
    pub date_modified: String,
    pub last_error: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LibraryStats {
    pub track_count: i64,
    pub available_track_count: i64,
    pub missing_track_count: i64,
    pub album_count: i64,
    pub artist_count: i64,
    pub source_count: i64,
    pub playcard_count: i64,
    pub favorite_count: i64,
}
