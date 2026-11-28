use crate::events::{
    EVENT_LIBRARY_CHANGED, EVENT_SCAN_COMPLETED, EVENT_SCAN_FAILED, EVENT_SCAN_PROGRESS,
    ScanProgressPayload,
};
use crate::library::scanner::LibraryScanner;
use crate::persistence::database::Database;
use parking_lot::Mutex;
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use tauri::{AppHandle, Emitter};
use uuid::Uuid;

pub fn spawn_library_scan(
    app: AppHandle,
    db: Arc<Mutex<Database>>,
    scanner: Arc<LibraryScanner>,
    is_scanning: Arc<AtomicBool>,
    source_id_filter: Option<String>,
) -> Result<String, String> {
    if is_scanning
        .compare_exchange(false, true, Ordering::SeqCst, Ordering::SeqCst)
        .is_err()
    {
        return Err("A library scan is already in progress.".to_string());
    }

    let job_id = Uuid::new_v4().to_string();

    let sources: Vec<(String, PathBuf)> = {
        let guard = db.lock();
        let all = guard.list_library_sources().map_err(|e| e.to_string())?;
        all.into_iter()
            .filter(|s| {
                source_id_filter
                    .as_deref()
                    .map(|id| id == s.id)
                    .unwrap_or(true)
            })
            .map(|s| (s.id, PathBuf::from(s.path)))
            .collect()
    };

    if sources.is_empty() {
        is_scanning.store(false, Ordering::SeqCst);
        return Err("No Song Space folders are configured to scan.".to_string());
    }

    let source_ids: Vec<String> = sources.iter().map(|(id, _)| id.clone()).collect();
    let existing_sigs = {
        let guard = db.lock();
        guard
            .load_existing_location_sigs(&source_ids)
            .map_err(|e| e.to_string())?
    };

    let job_id_ret = job_id.clone();
    let is_scanning_thread = is_scanning.clone();
    std::thread::Builder::new()
        .name("spot-library-scan".to_string())
        .spawn(move || {
            let app_progress = app.clone();
            let job_progress = job_id.clone();
            let src_filter_clone = source_id_filter.clone();

            let outcome = scanner.scan_sources(&sources, &existing_sigs, move |tick| {
                let _ = app_progress.emit(
                    EVENT_SCAN_PROGRESS,
                    ScanProgressPayload {
                        job_id: job_progress.clone(),
                        source_id: src_filter_clone.clone(),
                        processed: tick.processed,
                        total: tick.total,
                        current_file: tick.current_file,
                        status: if tick.in_background {
                            "background".to_string()
                        } else {
                            "scanning".to_string()
                        },
                        in_background: tick.in_background,
                    },
                );
            });

            let deferred = outcome.deferred.clone();
            let was_cancelled = outcome.cancelled;

            let apply_res = {
                let mut guard = db.lock();
                guard.apply_scan_outcome(&job_id, &source_ids, &outcome)
            };

            match apply_res {
                Ok(mut summary) => {
                    let _ = app.emit(EVENT_LIBRARY_CHANGED, serde_json::json!({ "reason": "scan" }));

                    let deferred_count = deferred.len();
                    let all_seen = outcome.seen_normalized_paths.clone();
                    // Pass 2: Rescan deferred timed-out tracks only after all fast tracks finish (always in background)
                    if !was_cancelled && deferred_count > 0 {
                        let app_bg = app.clone();
                        let job_bg = job_id.clone();
                        let src_bg = source_id_filter.clone();
                        let mut deferred_outcome = scanner.scan_deferred_tracks(deferred, move |tick| {
                            let _ = app_bg.emit(
                                EVENT_SCAN_PROGRESS,
                                ScanProgressPayload {
                                    job_id: job_bg.clone(),
                                    source_id: src_bg.clone(),
                                    processed: tick.processed,
                                    total: tick.total,
                                    current_file: tick.current_file,
                                    status: "background".to_string(),
                                    in_background: true,
                                },
                            );
                        });
                        deferred_outcome.seen_normalized_paths = all_seen;

                        if !deferred_outcome.extracted.is_empty() {
                            let bg_job_id = format!("{}-deferred", job_id);
                            let bg_apply = {
                                let mut guard = db.lock();
                                guard.apply_scan_outcome(&bg_job_id, &source_ids, &deferred_outcome)
                            };
                            if let Ok(bg_summary) = bg_apply {
                                summary.added += bg_summary.added;
                                summary.updated += bg_summary.updated;
                            }
                            let _ = app.emit(
                                EVENT_LIBRARY_CHANGED,
                                serde_json::json!({ "reason": "scan_deferred" }),
                            );
                        }
                    }

                    let _ = app.emit(EVENT_SCAN_COMPLETED, &summary);
                }
                Err(err) => {
                    let _ = app.emit(EVENT_SCAN_FAILED, &err);
                }
            }

            is_scanning_thread.store(false, Ordering::SeqCst);
        })
        .map_err(|e| {
            is_scanning.store(false, Ordering::SeqCst);
            format!("Failed to spawn scan thread: {}", e)
        })?;

    Ok(job_id_ret)
}
