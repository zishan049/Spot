use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum SourceStatus {
    Indexed,
    Unavailable,
    PermissionDenied,
    Scanning,
    Pending,
}

impl SourceStatus {
    pub fn as_str(&self) -> &'static str {
        match self {
            Self::Indexed => "indexed",
            Self::Unavailable => "unavailable",
            Self::PermissionDenied => "permission_denied",
            Self::Scanning => "scanning",
            Self::Pending => "pending",
        }
    }

    pub fn from_db(s: &str) -> Self {
        match s {
            "indexed" => Self::Indexed,
            "unavailable" => Self::Unavailable,
            "permission_denied" => Self::PermissionDenied,
            "scanning" => Self::Scanning,
            _ => Self::Pending,
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum TrackAvailability {
    Available,
    Missing,
    PermissionDenied,
    UnsupportedCodec,
}

impl TrackAvailability {
    pub fn as_str(&self) -> &'static str {
        match self {
            Self::Available => "available",
            Self::Missing => "missing",
            Self::PermissionDenied => "permission_denied",
            Self::UnsupportedCodec => "unsupported_codec",
        }
    }

    pub fn from_db(s: &str) -> Self {
        match s {
            "available" => Self::Available,
            "missing" => Self::Missing,
            "permission_denied" => Self::PermissionDenied,
            "unsupported_codec" => Self::UnsupportedCodec,
            _ => Self::Available,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LibrarySource {
    pub id: String,
    pub path: String,
    pub label: String,
    pub status: SourceStatus,
    pub watch_enabled: bool,
    pub date_added: String,
    pub last_scanned: Option<String>,
    pub track_count: i64,
    pub last_error: Option<String>,
}
