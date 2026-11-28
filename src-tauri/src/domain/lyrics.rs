use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum SyncType {
    Unsynced,
    LineSynced,
    WordSynced,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum LyricsSourceKind {
    SidecarFile,
    EmbeddedSynced,
    EmbeddedUnsynced,
    Transcribed,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum TranscriberModelId {
    #[serde(rename = "tiny-q5_1")]
    TinyQ5_1,
    #[serde(rename = "base-q5_1")]
    BaseQ5_1,
    #[serde(rename = "small-q5_1")]
    SmallQ5_1,
    #[serde(rename = "medium-q5_0")]
    MediumQ5_0,
    #[serde(rename = "large-v3-turbo-q5_0")]
    LargeV3TurboQ5_0,
}

impl Default for TranscriberModelId {
    fn default() -> Self {
        Self::TinyQ5_1
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TranscriberModelInfo {
    pub id: TranscriberModelId,
    pub label: String,
    pub description: String,
    pub approx_size_mb: u32,
    pub approx_ram_mb: u32,
    pub installed: bool,
    pub size_bytes: Option<u64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TranscriberStatus {
    pub engine_installed: bool,
    pub models_dir: String,
    pub is_busy: bool,
    pub system_ram_mb: u64,
    pub available_ram_mb: u64,
    pub cpu_cores: u32,
    pub gpu_backend: String,
    pub gpu_name: Option<String>,
    pub gpu_vram_mb: Option<u64>,
    pub recommended_model: TranscriberModelId,
    pub hardware_note: String,
    pub models: Vec<TranscriberModelInfo>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LyricWord {
    pub start_ms: u64,
    pub end_ms: Option<u64>,
    pub text: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LyricLine {
    pub start_ms: Option<u64>,
    pub end_ms: Option<u64>,
    pub text: String,
    pub words: Vec<LyricWord>,
    pub is_instrumental: bool,
}

#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LyricsMetadata {
    pub title: Option<String>,
    pub artist: Option<String>,
    pub album: Option<String>,
    pub author: Option<String>,
    pub by: Option<String>,
    pub length: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LyricTrack {
    pub id: String,
    pub format: String,
    pub source: LyricsSourceKind,
    pub source_path: Option<String>,
    pub language: Option<String>,
    pub sync_type: SyncType,
    pub offset_ms: i64,
    pub metadata: LyricsMetadata,
    pub lines: Vec<LyricLine>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LyricsDocument {
    pub track_id: String,
    pub active_index: usize,
    pub user_offset_ms: i64,
    pub tracks: Vec<LyricTrack>,
    #[serde(default)]
    pub no_lyrics_detected: bool,
}
