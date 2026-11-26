use serde::{Deserialize, Serialize};
use std::fmt;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum SpotErrorCode {
    PathNotFound,
    PermissionDenied,
    InvalidPath,
    DatabaseError,
    IoError,
    ScanInProgress,
    ScanCancelled,
    MetadataReadError,
    UnsupportedCodec,
    PlaybackError,
    OutputDeviceError,
    NotFound,
    ValidationError,
    ConflictError,
    OperationInterrupted,
    InternalError,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SpotError {
    pub code: SpotErrorCode,
    pub what: String,
    pub why: String,
    pub next_step: String,
    pub recoverable: bool,
}

impl SpotError {
    pub fn new(
        code: SpotErrorCode,
        what: impl Into<String>,
        why: impl Into<String>,
        next_step: impl Into<String>,
        recoverable: bool,
    ) -> Self {
        Self {
            code,
            what: what.into(),
            why: why.into(),
            next_step: next_step.into(),
            recoverable,
        }
    }

    pub fn db(err: impl fmt::Display) -> Self {
        Self::new(
            SpotErrorCode::DatabaseError,
            "Spot could not update its local library database.",
            err.to_string(),
            "Try the action again. If the problem persists, restart Spot or run diagnostics in Settings.",
            true,
        )
    }

    pub fn invalid_path(path: &str, reason: impl Into<String>) -> Self {
        Self::new(
            SpotErrorCode::InvalidPath,
            format!("Spot rejected an unverified path: {}", path),
            reason,
            "Select folders or files using Spot's native picker or configured Song Space sources.",
            true,
        )
    }

    pub fn not_found(what: impl Into<String>, why: impl Into<String>, next_step: impl Into<String>) -> Self {
        Self::new(SpotErrorCode::NotFound, what, why, next_step, true)
    }
}

impl fmt::Display for SpotError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "[{:?}] {} ({})", self.code, self.what, self.why)
    }
}

impl std::error::Error for SpotError {}
