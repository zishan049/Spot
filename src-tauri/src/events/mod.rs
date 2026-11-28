use serde::Serialize;

pub const EVENT_SCAN_PROGRESS: &str = "scan://progress";
pub const EVENT_SCAN_COMPLETED: &str = "scan://completed";
pub const EVENT_SCAN_FAILED: &str = "scan://failed";
pub const EVENT_PLAYBACK_STATE: &str = "playback://state";
pub const EVENT_PLAYBACK_TRACK_CHANGED: &str = "playback://track-changed";
pub const EVENT_PLAYBACK_POSITION: &str = "playback://position";
pub const EVENT_QUEUE_CHANGED: &str = "playback://queue-changed";
pub const EVENT_LIBRARY_CHANGED: &str = "library://changed";
pub const EVENT_SMART_SORT_PROGRESS: &str = "smart-sort://progress";
pub const EVENT_SMART_SORT_COMPLETED: &str = "smart-sort://completed";
pub const EVENT_SMART_SORT_RECOVERY: &str = "smart-sort://recovery-required";
pub const EVENT_TRANSCRIBER_PROGRESS: &str = "transcriber://progress";
pub const EVENT_TRANSCRIBER_BATCH_PROGRESS: &str = "transcriber://batch-progress";

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ScanProgressPayload {
    pub job_id: String,
    pub source_id: Option<String>,
    pub processed: usize,
    pub total: usize,
    pub current_file: String,
    pub status: String,
    pub in_background: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PlaybackPositionPayload {
    pub position_ms: u64,
    pub duration_ms: u64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TranscriberProgressPayload {
    pub track_id: Option<String>,
    pub stage: String,
    pub progress: u8,
    pub message: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BatchTranscribeProgressPayload {
    pub processed: usize,
    pub total: usize,
    pub transcribed: usize,
    pub skipped: usize,
    pub failed: usize,
    pub current_title: String,
    pub status: String,
}
