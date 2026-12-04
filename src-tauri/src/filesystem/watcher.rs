use crate::persistence::database::Database;
use crate::services::scan_service::spawn_library_scan;
use crate::library::scanner::LibraryScanner;
use parking_lot::Mutex;
use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::time::{Duration, SystemTime};
use tauri::AppHandle;

fn compute_dir_fingerprint(root: &PathBuf) -> Option<u64> {
    let meta = std::fs::metadata(root).ok()?;
    let mut acc: u64 = meta
        .modified()
        .ok()
        .and_then(|t| t.duration_since(SystemTime::UNIX_EPOCH).ok())
        .map(|d| d.as_secs())
        .unwrap_or(0);

    if let Ok(entries) = std::fs::read_dir(root) {
        for entry in entries.flatten().take(500) {
            if let Ok(em) = entry.metadata() {
                let secs = em
                    .modified()
                    .ok()
                    .and_then(|t| t.duration_since(SystemTime::UNIX_EPOCH).ok())
                    .map(|d| d.as_secs())
                    .unwrap_or(0);
                acc = acc.wrapping_mul(31).wrapping_add(secs).wrapping_add(em.len());
            }
        }
    }
    Some(acc)
}

/// Spawns a low-overhead debounced filesystem watcher that hints incremental
/// scan reconciliation when watched Song Space folders change on disk.
pub fn spawn_source_watcher(
    app: AppHandle,
    db: Arc<Mutex<Database>>,
    scanner: Arc<LibraryScanner>,
    is_scanning: Arc<AtomicBool>,
) {
    let _ = std::thread::Builder::new()
        .name("spot-source-watcher".to_string())
        .spawn(move || {
            let mut last_fingerprints: HashMap<String, u64> = HashMap::new();

            loop {
                std::thread::sleep(Duration::from_secs(15));

                if is_scanning.load(Ordering::Relaxed) {
                    continue;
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
                    continue;
                }

                let mut changed_source_ids: Vec<String> = Vec::new();
                for (src_id, src_path) in &sources {
                    let path = PathBuf::from(src_path);
                    if let Some(fp) = compute_dir_fingerprint(&path) {
                        match last_fingerprints.get(src_id) {
                            Some(&prev) if prev != fp => {
                                last_fingerprints.insert(src_id.clone(), fp);
                                changed_source_ids.push(src_id.clone());
                            }
                            None => {
                                last_fingerprints.insert(src_id.clone(), fp);
                            }
                            _ => {}
                        }
                    }
                }

                if !changed_source_ids.is_empty() {
                    // Debounce burst file copies by waiting 2 seconds before reconciling
                    std::thread::sleep(Duration::from_secs(2));
                    if !is_scanning.load(Ordering::Relaxed) {
                        for src_id in changed_source_ids {
                            let _ = spawn_library_scan(
                                app.clone(),
                                db.clone(),
                                scanner.clone(),
                                is_scanning.clone(),
                                Some(src_id),
                            );
                            break; // One incremental scan per cycle; subsequent cycles catch others
                        }
                    }
                }
            }
        });
}
