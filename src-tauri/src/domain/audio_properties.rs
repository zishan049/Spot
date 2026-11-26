use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Default, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct AudioProperties {
    pub file_extension: Option<String>,
    pub container: Option<String>,
    pub codec: Option<String>,
    pub bitrate_bps: Option<u64>,
    pub sample_rate_hz: Option<u32>,
    pub bit_depth: Option<u8>,
    pub channels: Option<u8>,
    pub duration_ms: Option<u64>,
    pub is_lossless: Option<bool>,
}

impl AudioProperties {
    /// Returns a factual compact format label distinguishing container vs codec when clear.
    pub fn format_label(&self) -> Option<String> {
        if let Some(codec) = self.codec.as_deref() {
            let norm = codec.trim().to_uppercase();
            if !norm.is_empty() {
                return Some(norm);
            }
        }
        if let Some(ext) = self.file_extension.as_deref() {
            let norm = ext.trim().trim_start_matches('.').to_uppercase();
            if !norm.is_empty() {
                return Some(norm);
            }
        }
        None
    }
}
