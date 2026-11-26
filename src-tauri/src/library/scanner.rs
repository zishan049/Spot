use crate::filesystem::identity::{canonicalize_best_effort, normalize_path_key};
use crate::library::metadata::{
    extract_track_metadata, is_supported_audio_extension, ExtractedTrackMetadata,
};
use std::collections::{HashMap, HashSet};
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::time::Instant;
use walkdir::WalkDir;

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
pub struct ScanOutcome {
    pub cancelled: bool,
    pub total_discovered: usize,
    pub skipped_unchanged: usize,
    pub extracted: Vec<ScannedCandidate>,
    pub seen_normalized_paths: HashSet<String>,
    pub unavailable_sources: Vec<(String, String)>,
}

#[derive(Debug, Clone)]
pub struct ScanProgressTick {
    pub processed: usize,
    pub total: usize,
    pub current_file: String,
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

    /// Performs READ -> ANALYZE over configured sources without moving, renaming, or deleting any files.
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
                    // Deduplicate overlapping Song Space roots before metadata extraction
                    if seen_normalized_paths.insert(norm_key.clone()) {
                        discovered.push((source_id.clone(), canonical, norm_key));
                    }
                }
            }
        }

        let total = discovered.len();
        let mut extracted = Vec::new();
        let mut skipped_unchanged = 0usize;
        let mut last_emit = Instant::now();

        for (idx, (source_id, path, norm_key)) in discovered.into_iter().enumerate() {
            if self.is_cancelled() {
                return ScanOutcome {
                    cancelled: true,
                    total_discovered: total,
                    skipped_unchanged,
                    extracted,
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
                });
                last_emit = Instant::now();
            }

            if let Ok(metadata) = extract_track_metadata(&path) {
                extracted.push(ScannedCandidate {
                    source_id,
                    path,
                    normalized_path: norm_key,
                    metadata,
                });
            }
        }

        ScanOutcome {
            cancelled: false,
            total_discovered: total,
            skipped_unchanged,
            extracted,
            seen_normalized_paths,
            unavailable_sources,
        }
    }
}
