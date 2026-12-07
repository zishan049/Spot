use crate::events::EVENT_LIBRARY_CHANGED;
use crate::library::scanner::LibraryScanner;
use crate::persistence::database::Database;
use crate::services::playback_service::PlaybackService;
use crate::services::scan_service::spawn_library_scan;
use parking_lot::Mutex;
use std::collections::HashMap;
use std::path::Path;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::time::{Duration, SystemTime};
use tauri::{AppHandle, Emitter};
use walkdir::WalkDir;

const WATCH_POLL_INTERVAL: Duration = Duration::from_secs(5);
const WATCH_BOOT_DELAY: Duration = Duration::from_millis(1200);
const WATCH_DEBOUNCE_DELAY: Duration = Duration::from_millis(1200);
const MAX_FINGERPRINT_ENTRIES: usize = 6000;

fn fnv1a_step(hash: &mut u64, bytes: &[u8]) {
    for &b in bytes {
        *hash ^= u64::from(b);
        *hash = hash.wrapping_mul(1099511628211);
    }
}

/// Computes a fast recursive metadata fingerprint for a watched folder (paths, sizes, mtimes).
/// Returns `None` if the root folder is missing, moved, renamed, or unreadable.
pub fn compute_dir_fingerprint(root: &Path) -> Option<u64> {
    let root_meta = std::fs::metadata(root).ok()?;
    if !root_meta.is_dir() || std::fs::read_dir(root).is_err() {
        return None;
    }

    let mut items: Vec<(String, u64, u64)> = Vec::new();
    for entry in WalkDir::new(root)
        .follow_links(false)
        .into_iter()
        .filter_map(Result::ok)
        .take(MAX_FINGERPRINT_ENTRIES)
    {
        let rel = entry
            .path()
            .strip_prefix(root)
            .ok()
            .map(|p| p.to_string_lossy().to_lowercase())
            .unwrap_or_default();
        if let Ok(meta) = entry.metadata() {
            let secs = meta
                .modified()
                .ok()
                .and_then(|t| t.duration_since(SystemTime::UNIX_EPOCH).ok())
                .map(|d| d.as_secs())
                .unwrap_or(0);
            let len = if meta.is_file() { meta.len() } else { 0 };
            items.push((rel, secs, len));
        }
    }

    items.sort_by(|a, b| a.0.cmp(&b.0));

    let mut hash: u64 = 14695981039346656037;
    for (rel, secs, len) in items {
        fnv1a_step(&mut hash, rel.as_bytes());
        fnv1a_step(&mut hash, &secs.to_le_bytes());
        fnv1a_step(&mut hash, &len.to_le_bytes());
    }
    Some(hash)
}

fn reconcile_and_notify(
    app: &AppHandle,
    db: &Arc<Mutex<Database>>,
    playback: &Arc<PlaybackService>,
    reason: &str,
) {
    let result = {
        let mut guard = db.lock();
        guard.reconcile_library_availability()
    };
    if let Ok(res) = result {
        if res.changed {
            playback.reconcile_queue_with_db();
            let _ = app.emit(
                EVENT_LIBRARY_CHANGED,
                serde_json::json!({
                    "reason": reason,
                    "markedUnavailable": res.marked_unavailable,
                    "restored": res.restored,
                }),
            );
        }
    }
}

/// Spawns a recursive debounced filesystem watcher that catches deleted/moved files or
/// entire moved/renamed Song Space folders and updates availability + playback queue immediately.
pub fn spawn_source_watcher(
    app: AppHandle,
    db: Arc<Mutex<Database>>,
    scanner: Arc<LibraryScanner>,
    is_scanning: Arc<AtomicBool>,
    playback: Arc<PlaybackService>,
) {
    let _ = std::thread::Builder::new()
        .name("spot-source-watcher".to_string())
        .spawn(move || {
            let mut last_fingerprints: HashMap<String, Option<u64>> = HashMap::new();
            let mut initial_pass = true;

            loop {
                std::thread::sleep(if initial_pass {
                    WATCH_BOOT_DELAY
                } else {
                    WATCH_POLL_INTERVAL
                });

                if is_scanning.load(Ordering::Relaxed) {
                    continue;
                }

                if initial_pass {
                    initial_pass = false;
                    // Reconcile paths immediately at startup in case tracks moved while closed
                    reconcile_and_notify(&app, &db, &playback, "startup_reconcile");
                }

                let sources = {
                    let guard = db.lock();
                    let watch_enabled = guard
                        .load_app_settings()
                        .map(|s| s.watch_sources)
                        .unwrap_or(false);
                    if !watch_enabled {
                        Vec::new()
                    } else {
                        guard.list_watched_source_paths().unwrap_or_default()
                    }
                };

                if sources.is_empty() {
                    last_fingerprints.clear();
                    continue;
                }

                let mut any_availability_transition = false;
                let mut changed_present_ids: Vec<String> = Vec::new();

                for (src_id, src_path) in &sources {
                    let next_fp = compute_dir_fingerprint(Path::new(src_path));
                    match last_fingerprints.get(src_id) {
                        None => {
                            last_fingerprints.insert(src_id.clone(), next_fp);
                            if next_fp.is_none() {
                                any_availability_transition = true;
                            }
                        }
                        Some(&prev_fp) => {
                            if prev_fp != next_fp {
                                last_fingerprints.insert(src_id.clone(), next_fp);
                                any_availability_transition = true;
                                if next_fp.is_some() {
                                    changed_present_ids.push(src_id.clone());
                                }
                            }
                        }
                    }
                }

                if any_availability_transition {
                    // Instant stat reconciliation first so vanished/moved tracks go Unavailable immediately
                    reconcile_and_notify(&app, &db, &playback, "watcher_reconcile");
                }

                if !changed_present_ids.is_empty() {
                    std::thread::sleep(WATCH_DEBOUNCE_DELAY);
                    if !is_scanning.load(Ordering::Relaxed) {
                        let filter_id = if changed_present_ids.len() == 1 {
                            changed_present_ids.into_iter().next()
                        } else {
                            None
                        };
                        let _ = spawn_library_scan(
                            app.clone(),
                            db.clone(),
                            scanner.clone(),
                            is_scanning.clone(),
                            filter_id,
                        );
                    }
                }
            }
        });
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;
    use std::time::UNIX_EPOCH;

    #[test]
    fn recursive_fingerprint_detects_nested_file_moves_and_missing_root() {
        let unique = SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos();
        let root = std::env::temp_dir().join(format!("spot_watcher_fp_{unique}"));
        let nested = root.join("SubA").join("Nested");
        fs::create_dir_all(&nested).unwrap();
        let file = nested.join("song.mp3");
        fs::write(&file, b"abc123").unwrap();

        let fp1 = compute_dir_fingerprint(&root);
        assert!(fp1.is_some());

        // Rename nested file inside deep subfolder -> fingerprint must change
        let renamed = nested.join("song_moved.mp3");
        fs::rename(&file, &renamed).unwrap();
        let fp2 = compute_dir_fingerprint(&root);
        assert!(fp2.is_some());
        assert_ne!(fp1, fp2);

        // Remove whole watched directory -> None (signals unavailable root folder)
        fs::remove_dir_all(&root).unwrap();
        let fp3 = compute_dir_fingerprint(&root);
        assert!(fp3.is_none());
    }
}
