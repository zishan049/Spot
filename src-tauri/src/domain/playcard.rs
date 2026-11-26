use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum PlayCardArtworkMode {
    Collage,
    FirstTrack,
    Custom,
}

impl PlayCardArtworkMode {
    pub fn as_str(&self) -> &'static str {
        match self {
            Self::Collage => "collage",
            Self::FirstTrack => "first_track",
            Self::Custom => "custom",
        }
    }

    pub fn from_db(s: &str) -> Self {
        match s {
            "first_track" => Self::FirstTrack,
            "custom" => Self::Custom,
            _ => Self::Collage,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PlayCard {
    pub id: String,
    pub name: String,
    pub description: Option<String>,
    pub artwork_mode: PlayCardArtworkMode,
    pub custom_artwork_path: Option<String>,
    pub track_count: i64,
    pub total_duration_ms: i64,
    pub created_at: String,
    pub updated_at: String,
}
