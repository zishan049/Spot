use crate::filesystem::identity::{canonicalize_best_effort, normalize_path_key};
use crate::library::metadata::{
    extract_track_metadata, is_supported_audio_extension, ExtractedTrackMetadata,
};
use std::collections::{HashMap, HashSet};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{mpsc, Arc};
use std::time::{Duration, Instant};
use walkdir::WalkDir;

/// Hard per-track time limit during normal library indexing (12s, within 10s–20s).
/// Tracks exceeding this limit are skipped during Pass 1 and rescanned after fast tracks finish.
pub const TRACK_SCAN_TIMEOUT: Duration = Duration::from_secs(12);
pub const DEFERRED_SCAN_TIMEOUT: Duration = Duration::from_secs(20);
/// Elapsed threshold after which an ongoing scan smoothly transitions to background mode.
pub const SCAN_BACKGROUND_HANDOFF: Duration = Duration::from_secs(10);

#[derive(Debug, Clone)]
pub struct ScannedCandidate {
    pub source_id: String,
    pub path: PathBuf,
    pub normalized_path: String,
    pub metadata: ExtractedTrackMetadata,
}

#[derive(Debug, Clone)]
pub struct ExistingLocationSig {
    pub track_id: String,
    pub file_size_bytes: u64,
    pub modified_at: String,
}

#[derive(Debug, Clone)]
pub struct DeferredScanItem {
    pub source_id: String,
    pub path: PathBuf,
    pub normalized_path: String,
}

#[derive(Debug, Clone)]
pub struct ScanOutcome {
    pub cancelled: bool,
    pub total_discovered: usize,
    pub skipped_unchanged: usize,
    pub extracted: Vec<ScannedCandidate>,
    pub deferred: Vec<DeferredScanItem>,
    pub seen_normalized_paths: HashSet<String>,
    pub unavailable_sources: Vec<(String, String)>,
}

#[derive(Debug, Clone)]
pub struct ScanProgressTick {
    pub processed: usize,
    pub total: usize,
    pub current_file: String,
    pub in_background: bool,
}

enum ExtractAttempt {
    Ok(ExtractedTrackMetadata),
    Failed,
    TimedOut,
    Cancelled,
}

pub struct LibraryScanner {
    cancel_flag: Arc<AtomicBool>,
}

impl Default for LibraryScanner {
    fn default() -> Self {
        Self::new()
    }
}

impl LibraryScanner {
    pub fn new() -> Self {
        Self {
            cancel_flag: Arc::new(AtomicBool::new(false)),
        }
    }

    pub fn cancel(&self) {
        self.cancel_flag.store(true, Ordering::SeqCst);
    }

    pub fn is_cancelled(&self) -> bool {
        self.cancel_flag.load(Ordering::SeqCst)
    }

    /// Performs READ -> ANALYZE over configured sources with a hard per-track time limit.
    /// Any track exceeding `TRACK_SCAN_TIMEOUT` is skipped into `outcome.deferred` to be
    /// rescanned only after the rest of the library finishes.
    pub fn scan_sources<F>(
        &self,
        sources: &[(String, PathBuf)],
        existing_sigs: &HashMap<String, ExistingLocationSig>,
        mut on_progress: F,
    ) -> ScanOutcome
    where
        F: FnMut(ScanProgressTick),
    {
        self.cancel_flag.store(false, Ordering::SeqCst);
        let scan_started = Instant::now();

        let mut discovered: Vec<(String, PathBuf, String)> = Vec::new();
        let mut seen_normalized_paths: HashSet<String> = HashSet::new();
        let mut unavailable_sources: Vec<(String, String)> = Vec::new();

        for (source_id, root) in sources {
            if self.is_cancelled() {
                break;
            }

            if !root.exists() || !root.is_dir() {
                unavailable_sources.push((
                    source_id.clone(),
                    format!("Folder is unavailable: {}", root.display()),
                ));
                continue;
            }

            if std::fs::read_dir(root).is_err() {
                unavailable_sources.push((
                    source_id.clone(),
                    format!("Permission denied or unreadable folder: {}", root.display()),
                ));
                continue;
            }

            for entry in WalkDir::new(root)
                .follow_links(false)
                .into_iter()
                .filter_map(|e| e.ok())
            {
                if self.is_cancelled() {
                    break;
                }
                let path = entry.path();
                if path.is_file() && is_supported_audio_extension(path) {
                    let canonical = canonicalize_best_effort(path);
                    let norm_key = normalize_path_key(&canonical);
                    if seen_normalized_paths.insert(norm_key.clone()) {
                        discovered.push((source_id.clone(), canonical, norm_key));
                    }
                }
            }
        }

        let total = discovered.len();
        let mut extracted = Vec::new();
        let mut deferred = Vec::new();
        let mut skipped_unchanged = 0usize;
        let mut last_emit = Instant::now();

        for (idx, (source_id, path, norm_key)) in discovered.into_iter().enumerate() {
            if self.is_cancelled() {
                return ScanOutcome {
                    cancelled: true,
                    total_discovered: total,
                    skipped_unchanged,
                    extracted,
                    deferred,
                    seen_normalized_paths,
                    unavailable_sources,
                };
            }

            if let Ok(meta) = std::fs::metadata(&path) {
                let size = meta.len();
                let mtime = meta
                    .modified()
                    .map(|m| {
                        let dt: chrono::DateTime<chrono::Utc> = m.into();
                        dt.to_rfc3339()
                    })
                    .unwrap_or_default();

                if let Some(existing) = existing_sigs.get(&norm_key) {
                    if existing.file_size_bytes == size && existing.modified_at == mtime {
                        skipped_unchanged += 1;
                        continue;
                    }
                }
            }

            let file_name = path
                .file_name()
                .and_then(|n| n.to_str())
                .unwrap_or_default()
                .to_string();

            if idx == 0 || idx + 1 == total || last_emit.elapsed().as_millis() >= 60 {
                on_progress(ScanProgressTick {
                    processed: idx + 1,
                    total,
                    current_file: file_name,
                    in_background: scan_started.elapsed() >= SCAN_BACKGROUND_HANDOFF,
                });
                last_emit = Instant::now();
            }

            match extract_metadata_with_timeout(&path, TRACK_SCAN_TIMEOUT, &self.cancel_flag) {
                ExtractAttempt::Ok(metadata) => {
                    extracted.push(ScannedCandidate {
                        source_id,
                        path,
                        normalized_path: norm_key,
                        metadata,
                    });
                }
                ExtractAttempt::TimedOut => {
                    log::warn!(
                        "Track scan exceeded {:?} hard limit; deferring {:?} until end of scan",
                        TRACK_SCAN_TIMEOUT,
                        path
                    );
                    deferred.push(DeferredScanItem {
                        source_id,
                        path,
                        normalized_path: norm_key,
                    });
                }
                ExtractAttempt::Cancelled => {
                    return ScanOutcome {
                        cancelled: true,
                        total_discovered: total,
                        skipped_unchanged,
                        extracted,
                        deferred,
                        seen_normalized_paths,
                        unavailable_sources,
                    };
                }
                ExtractAttempt::Failed => {}
            }
        }

        ScanOutcome {
            cancelled: false,
            total_discovered: total,
            skipped_unchanged,
            extracted,
            deferred,
            seen_normalized_paths,
            unavailable_sources,
        }
    }

    /// Pass 2: Rescans tracks skipped due to the hard per-track time limit after the rest
    /// of the library has finished scanning. Always runs in background mode.
    pub fn scan_deferred_tracks<F>(
        &self,
        deferred: Vec<DeferredScanItem>,
        mut on_progress: F,
    ) -> ScanOutcome
    where
        F: FnMut(ScanProgressTick),
    {
        let total = deferred.len();
        let mut extracted = Vec::new();
        let mut seen = HashSet::new();

        for (idx, item) in deferred.into_iter().enumerate() {
            if self.is_cancelled() {
                return ScanOutcome {
                    cancelled: true,
                    total_discovered: total,
                    skipped_unchanged: 0,
                    extracted,
                    deferred: Vec::new(),
                    seen_normalized_paths: seen,
                    unavailable_sources: Vec::new(),
                };
            }

            let file_name = item
                .path
                .file_name()
                .and_then(|n| n.to_str())
                .unwrap_or_default()
                .to_string();

            on_progress(ScanProgressTick {
                processed: idx + 1,
                total,
                current_file: file_name,
                in_background: true,
            });

            if let ExtractAttempt::Ok(metadata) =
                extract_metadata_with_timeout(&item.path, DEFERRED_SCAN_TIMEOUT, &self.cancel_flag)
            {
                seen.insert(item.normalized_path.clone());
                extracted.push(ScannedCandidate {
                    source_id: item.source_id,
                    path: item.path,
                    normalized_path: item.normalized_path,
                    metadata,
                });
            }
        }

        ScanOutcome {
            cancelled: false,
            total_discovered: total,
            skipped_unchanged: 0,
            extracted,
            deferred: Vec::new(),
            seen_normalized_paths: seen,
            unavailable_sources: Vec::new(),
        }
    }
}

fn extract_metadata_with_timeout(
    path: &Path,
    timeout: Duration,
    cancel_flag: &AtomicBool,
) -> ExtractAttempt {
    let path_owned = path.to_path_buf();
    let (tx, rx) = mpsc::sync_channel::<Result<ExtractedTrackMetadata, String>>(1);

    let spawned = std::thread::Builder::new()
        .name("spot-track-meta-probe".to_string())
        .spawn(move || {
            let res = extract_track_metadata(&path_owned);
            let _ = tx.send(res);
        });

    if spawned.is_err() {
        return match extract_track_metadata(path) {
            Ok(m) => ExtractAttempt::Ok(m),
            Err(_) => ExtractAttempt::Failed,
        };
    }

    let start = Instant::now();
    loop {
        if cancel_flag.load(Ordering::SeqCst) {
            return ExtractAttempt::Cancelled;
        }
        let remaining = timeout.saturating_sub(start.elapsed());
        if remaining.is_zero() {
            return ExtractAttempt::TimedOut;
        }
        let step = remaining.min(Duration::from_millis(100));
        match rx.recv_timeout(step) {
            Ok(Ok(m)) => return ExtractAttempt::Ok(m),
            Ok(Err(_)) => return ExtractAttempt::Failed,
            Err(mpsc::RecvTimeoutError::Timeout) => continue,
            Err(mpsc::RecvTimeoutError::Disconnected) => return ExtractAttempt::Failed,
        }
    }
}
