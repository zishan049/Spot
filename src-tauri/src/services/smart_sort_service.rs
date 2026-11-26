use crate::errors::{SpotError, SpotErrorCode};
use crate::events::{
    EVENT_LIBRARY_CHANGED, EVENT_SMART_SORT_COMPLETED, EVENT_SMART_SORT_PROGRESS,
};
use crate::filesystem::identity::{canonicalize_best_effort, normalize_path_key};
use crate::persistence::database::Database;
use crate::persistence::library_repo::TrackQueryFilter;
use parking_lot::Mutex;
use rusqlite::params;
use serde::{Deserialize, Serialize};
use std::collections::HashSet;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Arc;
use tauri::{AppHandle, Emitter};
use uuid::Uuid;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum SmartSortConfidence {
    HighConfidence,
    ReviewRecommended,
    NeedsAttention,
}

impl SmartSortConfidence {
    pub fn as_str(&self) -> &'static str {
        match self {
            Self::HighConfidence => "high_confidence",
            Self::ReviewRecommended => "review_recommended",
            Self::NeedsAttention => "needs_attention",
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum ConflictResolution {
    Skip,
    KeepBoth,
    Replace,
}

impl ConflictResolution {
    pub fn as_str(&self) -> &'static str {
        match self {
            Self::Skip => "skip",
            Self::KeepBoth => "keep_both",
            Self::Replace => "replace",
        }
    }

    pub fn from_str(s: &str) -> Self {
        match s {
            "keep_both" => Self::KeepBoth,
            "replace" => Self::Replace,
            _ => Self::Skip,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SmartSortPlanItem {
    pub track_id: String,
    pub title: String,
    pub artist: String,
    pub album: String,
    pub source_path: String,
    pub destination_path: String,
    pub confidence: SmartSortConfidence,
    pub has_collision: bool,
    pub warning: Option<String>,
    pub resolution: ConflictResolution,
    pub selected: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SmartSortPlan {
    pub target_root: String,
    pub items: Vec<SmartSortPlanItem>,
    pub safe_count: usize,
    pub review_count: usize,
    pub attention_count: usize,
    pub collision_count: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SmartSortOperationSummary {
    pub id: String,
    pub status: String,
    pub target_root: String,
    pub total_files: i64,
    pub completed_files: i64,
    pub failed_files: i64,
    pub created_at: String,
    pub completed_at: Option<String>,
    pub error_message: Option<String>,
}

fn sanitize_segment(raw: &str, fallback: &str) -> String {
    let cleaned: String = raw
        .chars()
        .map(|c| {
            if matches!(c, '/' | '\\' | ':' | '*' | '?' | '"' | '<' | '>' | '|') || c.is_control()
            {
                '_'
            } else {
                c
            }
        })
        .collect();
    let trimmed = cleaned.trim().trim_matches('.');
    if trimmed.is_empty() {
        fallback.to_string()
    } else {
        trimmed.to_string()
    }
}

fn unique_keep_both_path(dest: &Path) -> PathBuf {
    let parent = dest.parent().unwrap_or_else(|| Path::new("."));
    let stem = dest
        .file_stem()
        .and_then(|s| s.to_str())
        .unwrap_or("track");
    let ext = dest.extension().and_then(|e| e.to_str()).unwrap_or("");
    for i in 1..1000 {
        let candidate_name = if ext.is_empty() {
            format!("{} ({})", stem, i)
        } else {
            format!("{} ({}).{}", stem, i, ext)
        };
        let candidate = parent.join(candidate_name);
        if !candidate.exists() {
            return candidate;
        }
    }
    dest.to_path_buf()
}

pub fn build_smart_sort_plan(
    db: &Database,
    target_root: &Path,
    source_id: Option<&str>,
) -> Result<SmartSortPlan, SpotError> {
    let root = canonicalize_best_effort(target_root);
    if !root.exists() || !root.is_dir() {
        return Err(SpotError::new(
            SpotErrorCode::PathNotFound,
            "Smart Sort target folder does not exist.",
            format!("Invalid target folder: {}", root.display()),
            "Select an existing destination folder for Smart Sort.",
            true,
        ));
    }

    let tracks = db.query_tracks(&TrackQueryFilter {
        sort_by: Some("artist".to_string()),
        order: Some("asc".to_string()),
        availability: Some("available".to_string()),
        source_id: source_id.map(str::to_string),
        format: None,
        favorites_only: None,
        limit: Some(10000),
        offset: Some(0),
    })?;

    let mut seen_destinations: HashSet<String> = HashSet::new();
    let mut items = Vec::new();
    let mut safe_count = 0usize;
    let mut review_count = 0usize;
    let mut attention_count = 0usize;
    let mut collision_count = 0usize;

    for track in tracks {
        let src_path = PathBuf::from(&track.path);
        let file_name = src_path
            .file_name()
            .and_then(|n| n.to_str())
            .unwrap_or("track.audio");

        let artist_seg = sanitize_segment(
            track.album_artist.as_deref().unwrap_or(&track.artist),
            "Unknown Artist",
        );
        let album_seg = sanitize_segment(&track.album, "Unknown Album");

        let proposed_dest = root.join(&artist_seg).join(&album_seg).join(file_name);
        let src_norm = normalize_path_key(&src_path);
        let dest_norm = normalize_path_key(&proposed_dest);

        // Skip tracks already sitting at their exact proposed destination
        if src_norm == dest_norm {
            continue;
        }

        let exists_on_disk = proposed_dest.exists();
        let dup_in_plan = !seen_destinations.insert(dest_norm);
        let has_collision = exists_on_disk || dup_in_plan;
        let src_missing = !src_path.exists();

        let (confidence, warning) = if src_missing {
            attention_count += 1;
            (
                SmartSortConfidence::NeedsAttention,
                Some("Source file is currently unavailable on disk.".to_string()),
            )
        } else if has_collision {
            collision_count += 1;
            attention_count += 1;
            (
                SmartSortConfidence::NeedsAttention,
                Some(if exists_on_disk {
                    "A file already exists at this destination path.".to_string()
                } else {
                    "Another track in this plan targets the exact same destination.".to_string()
                }),
            )
        } else if track.artist == "Unknown Artist" || track.album == "Unknown Album" {
            review_count += 1;
            (
                SmartSortConfidence::ReviewRecommended,
                Some("Missing artist or album tags; will sort under Unknown.".to_string()),
            )
        } else {
            safe_count += 1;
            (SmartSortConfidence::HighConfidence, None)
        };

        items.push(SmartSortPlanItem {
            track_id: track.id,
            title: track.title,
            artist: track.artist,
            album: track.album,
            source_path: track.path,
            destination_path: proposed_dest.to_string_lossy().to_string(),
            confidence,
            has_collision,
            warning,
            resolution: ConflictResolution::Skip,
            selected: !src_missing && !has_collision,
        });
    }

    Ok(SmartSortPlan {
        target_root: root.to_string_lossy().to_string(),
        items,
        safe_count,
        review_count,
        attention_count,
        collision_count,
    })
}

fn move_and_verify(src: &Path, dest: &Path) -> Result<(), String> {
    if let Some(parent) = dest.parent() {
        fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    let src_len = fs::metadata(src).map_err(|e| e.to_string())?.len();

    if fs::rename(src, dest).is_ok() {
        let dest_meta = fs::metadata(dest).map_err(|e| e.to_string())?;
        if dest_meta.len() != src_len {
            return Err("Destination file size mismatch after rename.".to_string());
        }
        return Ok(());
    }

    // Cross-volume fallback: copy -> verify size -> remove original
    fs::copy(src, dest).map_err(|e| format!("Copy failed: {}", e))?;
    let dest_meta = fs::metadata(dest).map_err(|e| format!("Verification failed: {}", e))?;
    if dest_meta.len() != src_len {
        let _ = fs::remove_file(dest);
        return Err("Copied file verification failed (size mismatch).".to_string());
    }
    fs::remove_file(src).map_err(|e| format!("Failed to remove original after verified copy: {}", e))?;
    Ok(())
}

pub fn execute_smart_sort_plan(
    db_arc: &Arc<Mutex<Database>>,
    plan: &SmartSortPlan,
    app: Option<&AppHandle>,
) -> Result<SmartSortOperationSummary, SpotError> {
    let selected_items: Vec<&SmartSortPlanItem> =
        plan.items.iter().filter(|i| i.selected).collect();
    if selected_items.is_empty() {
        return Err(SpotError::new(
            SpotErrorCode::ValidationError,
            "No files selected for Smart Sort.",
            "Every item in the preview was unchecked or skipped.",
            "Select at least one file to organize.",
            true,
        ));
    }

    let op_id = Uuid::new_v4().to_string();
    let total = selected_items.len();

    // 1. Journal operation + planned file operations BEFORE touching disk
    {
        let mut db = db_arc.lock();
        let tx = db.conn_mut().transaction().map_err(SpotError::db)?;
        tx.execute(
            "INSERT INTO smart_sort_operations (id, status, mode, target_root, total_files)
             VALUES (?1, 'executing', 'artist_album', ?2, ?3);",
            params![&op_id, &plan.target_root, total as i64],
        )
        .map_err(SpotError::db)?;

        for item in &selected_items {
            let file_op_id = Uuid::new_v4().to_string();
            tx.execute(
                "INSERT INTO smart_sort_file_operations (
                    id, operation_id, track_id, source_path, destination_path,
                    conflict_resolution, confidence, status
                 ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, 'pending');",
                params![
                    file_op_id,
                    &op_id,
                    &item.track_id,
                    &item.source_path,
                    &item.destination_path,
                    item.resolution.as_str(),
                    item.confidence.as_str(),
                ],
            )
            .map_err(SpotError::db)?;
        }
        tx.commit().map_err(SpotError::db)?;
    }

    // 2. Execute each item, verify, update index, and update journal
    let mut completed = 0i64;
    let mut failed = 0i64;

    let file_rows: Vec<(String, Option<String>, String, String, String)> = {
        let db = db_arc.lock();
        let mut stmt = db
            .conn()
            .prepare(
                "SELECT id, track_id, source_path, destination_path, conflict_resolution
                 FROM smart_sort_file_operations WHERE operation_id = ?1;",
            )
            .map_err(SpotError::db)?;
        let rows = stmt
            .query_map(params![&op_id], |r| {
                Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?, r.get(4)?))
            })
            .map_err(SpotError::db)?
            .collect::<Result<Vec<_>, _>>()
            .map_err(SpotError::db)?;
        rows
    };

    for (idx, (file_op_id, track_id, src_str, dest_str, res_str)) in file_rows.iter().enumerate() {
        let src = Path::new(src_str);
        let raw_dest = PathBuf::from(dest_str);
        let resolution = ConflictResolution::from_str(res_str);

        if let Some(a) = app {
            let _ = a.emit(
                EVENT_SMART_SORT_PROGRESS,
                serde_json::json!({
                    "operationId": op_id,
                    "processed": idx + 1,
                    "total": total,
                    "currentFile": src_str,
                }),
            );
        }

        if !src.exists() {
            failed += 1;
            let db = db_arc.lock();
            let _ = db.conn().execute(
                "UPDATE smart_sort_file_operations SET status = 'failed', error_message = 'Source file missing' WHERE id = ?1;",
                params![file_op_id],
            );
            continue;
        }

        let actual_dest = if raw_dest.exists() {
            match resolution {
                ConflictResolution::Skip => {
                    let db = db_arc.lock();
                    let _ = db.conn().execute(
                        "UPDATE smart_sort_file_operations SET status = 'skipped', error_message = 'Destination already exists' WHERE id = ?1;",
                        params![file_op_id],
                    );
                    continue;
                }
                ConflictResolution::KeepBoth => unique_keep_both_path(&raw_dest),
                ConflictResolution::Replace => {
                    if let Err(e) = fs::remove_file(&raw_dest) {
                        failed += 1;
                        let db = db_arc.lock();
                        let _ = db.conn().execute(
                            "UPDATE smart_sort_file_operations SET status = 'failed', error_message = ?1 WHERE id = ?2;",
                            params![e.to_string(), file_op_id],
                        );
                        continue;
                    }
                    raw_dest
                }
            }
        } else {
            raw_dest
        };

        match move_and_verify(src, &actual_dest) {
            Ok(()) => {
                completed += 1;
                let dest_display = actual_dest.to_string_lossy().to_string();
                let dest_norm = normalize_path_key(&actual_dest);

                let mut db = db_arc.lock();
                if let Ok(tx) = db.conn_mut().transaction() {
                    if let Some(tid) = track_id {
                        let _ = tx.execute(
                            "UPDATE track_locations
                             SET path = ?1, normalized_path = ?2, availability = 'available', last_seen_at = datetime('now')
                             WHERE track_id = ?3;",
                            params![&dest_display, &dest_norm, tid],
                        );
                        let _ = tx.execute(
                            "UPDATE tracks SET canonical_key = ?1 WHERE id = ?2;",
                            params![&dest_norm, tid],
                        );
                    }
                    let _ = tx.execute(
                        "UPDATE smart_sort_file_operations
                         SET status = 'verified', destination_path = ?1, executed_at = datetime('now')
                         WHERE id = ?2;",
                        params![&dest_display, file_op_id],
                    );
                    let _ = tx.commit();
                };
            }
            Err(err) => {
                failed += 1;
                let db = db_arc.lock();
                let _ = db.conn().execute(
                    "UPDATE smart_sort_file_operations SET status = 'failed', error_message = ?1 WHERE id = ?2;",
                    params![err, file_op_id],
                );
            }
        }
    }

    let final_status = if failed > 0 && completed == 0 {
        "failed"
    } else {
        "completed"
    };

    {
        let db = db_arc.lock();
        db.conn()
            .execute(
                "UPDATE smart_sort_operations
                 SET status = ?1, completed_files = ?2, failed_files = ?3,
                     updated_at = datetime('now'), completed_at = datetime('now')
                 WHERE id = ?4;",
                params![final_status, completed, failed, &op_id],
            )
            .map_err(SpotError::db)?;
    }

    let summary = get_operation_summary(&db_arc.lock(), &op_id)?;

    if let Some(a) = app {
        let _ = a.emit(EVENT_SMART_SORT_COMPLETED, &summary);
        let _ = a.emit(EVENT_LIBRARY_CHANGED, serde_json::json!({ "reason": "smart_sort" }));
    }

    Ok(summary)
}

pub fn get_operation_summary(
    db: &Database,
    op_id: &str,
) -> Result<SmartSortOperationSummary, SpotError> {
    db.conn()
        .query_row(
            "SELECT id, status, target_root, total_files, completed_files, failed_files,
                    created_at, completed_at, error_message
             FROM smart_sort_operations WHERE id = ?1;",
            params![op_id],
            |r| {
                Ok(SmartSortOperationSummary {
                    id: r.get(0)?,
                    status: r.get(1)?,
                    target_root: r.get(2)?,
                    total_files: r.get(3)?,
                    completed_files: r.get(4)?,
                    failed_files: r.get(5)?,
                    created_at: r.get(6)?,
                    completed_at: r.get(7)?,
                    error_message: r.get(8)?,
                })
            },
        )
        .map_err(SpotError::db)
}

pub fn list_smart_sort_operations(
    db: &Database,
) -> Result<Vec<SmartSortOperationSummary>, SpotError> {
    let mut stmt = db
        .conn()
        .prepare(
            "SELECT id, status, target_root, total_files, completed_files, failed_files,
                    created_at, completed_at, error_message
             FROM smart_sort_operations
             ORDER BY created_at DESC
             LIMIT 30;",
        )
        .map_err(SpotError::db)?;
    let rows = stmt
        .query_map([], |r| {
            Ok(SmartSortOperationSummary {
                id: r.get(0)?,
                status: r.get(1)?,
                target_root: r.get(2)?,
                total_files: r.get(3)?,
                completed_files: r.get(4)?,
                failed_files: r.get(5)?,
                created_at: r.get(6)?,
                completed_at: r.get(7)?,
                error_message: r.get(8)?,
            })
        })
        .map_err(SpotError::db)?;
    rows.collect::<Result<Vec<_>, _>>().map_err(SpotError::db)
}

pub fn find_interrupted_operation(
    db: &Database,
) -> Result<Option<SmartSortOperationSummary>, SpotError> {
    let ops = list_smart_sort_operations(db)?;
    Ok(ops.into_iter().find(|o| o.status == "executing"))
}

pub fn undo_smart_sort_operation(
    db_arc: &Arc<Mutex<Database>>,
    operation_id: &str,
    app: Option<&AppHandle>,
) -> Result<SmartSortOperationSummary, SpotError> {
    let summary = {
        let db = db_arc.lock();
        get_operation_summary(&db, operation_id)?
    };

    if summary.status == "undone" {
        return Err(SpotError::new(
            SpotErrorCode::ValidationError,
            "This Smart Sort operation has already been undone.",
            format!("Operation {} is already marked undone.", operation_id),
            "No further file moves are needed.",
            true,
        ));
    }

    let verified_rows: Vec<(String, Option<String>, String, String)> = {
        let db = db_arc.lock();
        let mut stmt = db
            .conn()
            .prepare(
                "SELECT id, track_id, source_path, destination_path
                 FROM smart_sort_file_operations
                 WHERE operation_id = ?1 AND status = 'verified';",
            )
            .map_err(SpotError::db)?;
        let rows = stmt
            .query_map(params![operation_id], |r| {
                Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?))
            })
            .map_err(SpotError::db)?
            .collect::<Result<Vec<_>, _>>()
            .map_err(SpotError::db)?;
        rows
    };

    let target_root = PathBuf::from(&summary.target_root);

    for (fop_id, track_id, src_str, dest_str) in verified_rows {
        let src = Path::new(&src_str);
        let dest = Path::new(&dest_str);
        if dest.exists() && !src.exists() && move_and_verify(dest, src).is_ok() {
            // Clean up empty Artist / Album directories created inside target_root
            if let Some(album_dir) = dest.parent() {
                if album_dir != target_root {
                    let _ = fs::remove_dir(album_dir);
                    if let Some(artist_dir) = album_dir.parent() {
                        if artist_dir != target_root {
                            let _ = fs::remove_dir(artist_dir);
                        }
                    }
                }
            }

            let src_norm = normalize_path_key(src);
            let mut db = db_arc.lock();
            if let Ok(tx) = db.conn_mut().transaction() {
                if let Some(tid) = track_id {
                    let _ = tx.execute(
                        "UPDATE track_locations SET path = ?1, normalized_path = ?2, availability = 'available', last_seen_at = datetime('now') WHERE track_id = ?3;",
                        params![&src_str, &src_norm, tid],
                    );
                    let _ = tx.execute(
                        "UPDATE tracks SET canonical_key = ?1 WHERE id = ?2;",
                        params![&src_norm, tid],
                    );
                }
                let _ = tx.execute(
                    "UPDATE smart_sort_file_operations SET status = 'undone' WHERE id = ?1;",
                    params![&fop_id],
                );
                let _ = tx.commit();
            };
        }
    }

    {
        let db = db_arc.lock();
        db.conn()
            .execute(
                "UPDATE smart_sort_operations SET status = 'undone', completed_at = datetime('now'), updated_at = datetime('now') WHERE id = ?1;",
                params![operation_id],
            )
            .map_err(SpotError::db)?;
    }

    if let Some(a) = app {
        let _ = a.emit(
            EVENT_LIBRARY_CHANGED,
            serde_json::json!({ "reason": "smart_sort_undo" }),
        );
    }

    get_operation_summary(&db_arc.lock(), operation_id)
}

pub fn recover_interrupted_operation(
    db_arc: &Arc<Mutex<Database>>,
    operation_id: &str,
    action: &str,
    app: Option<&AppHandle>,
) -> Result<SmartSortOperationSummary, SpotError> {
    match action {
        "undo" => undo_smart_sort_operation(db_arc, operation_id, app),
        _ => {
            // "dismiss" / keep current state
            {
                let db = db_arc.lock();
                db.conn()
                    .execute(
                        "UPDATE smart_sort_operations SET status = 'resolved', completed_at = datetime('now') WHERE id = ?1;",
                        params![operation_id],
                    )
                    .map_err(SpotError::db)?;
            }

            if let Some(a) = app {
                let _ = a.emit(
                    EVENT_LIBRARY_CHANGED,
                    serde_json::json!({ "reason": "smart_sort_recovery" }),
                );
            }

            get_operation_summary(&db_arc.lock(), operation_id)
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::library::scanner::LibraryScanner;
    use std::collections::HashMap;

    fn write_wav(path: &Path) {
        let mut buf = Vec::new();
        buf.extend_from_slice(b"RIFF");
        buf.extend_from_slice(&(36u32 + 64).to_le_bytes());
        buf.extend_from_slice(b"WAVEfmt ");
        buf.extend_from_slice(&16u32.to_le_bytes());
        buf.extend_from_slice(&1u16.to_le_bytes());
        buf.extend_from_slice(&2u16.to_le_bytes());
        buf.extend_from_slice(&44100u32.to_le_bytes());
        buf.extend_from_slice(&(44100u32 * 4).to_le_bytes());
        buf.extend_from_slice(&4u16.to_le_bytes());
        buf.extend_from_slice(&16u16.to_le_bytes());
        buf.extend_from_slice(b"data");
        buf.extend_from_slice(&64u32.to_le_bytes());
        buf.extend(vec![0u8; 64]);
        fs::write(path, buf).unwrap();
    }

    #[test]
    fn smart_sort_detects_collisions_and_never_overwrites_silently() {
        let root = std::env::temp_dir().join(format!("spot_ss_col_{}", Uuid::new_v4()));
        let incoming = root.join("Incoming");
        let existing_dest = root.join("Unknown Artist").join("Unknown Album");
        fs::create_dir_all(&incoming).unwrap();
        fs::create_dir_all(&existing_dest).unwrap();

        let src_file = incoming.join("Track.wav");
        let collide_file = existing_dest.join("Track.wav");
        write_wav(&src_file);
        fs::write(&collide_file, b"EXISTING_PROTECTED_CONTENT").unwrap();

        let mut db = Database::open_in_memory().unwrap();
        let src = db.add_library_source(&incoming).unwrap();
        let scanner = LibraryScanner::new();
        let out = scanner.scan_sources(&[(src.id.clone(), incoming.clone())], &HashMap::new(), |_| {});
        db.apply_scan_outcome("j", &[src.id], &out).unwrap();

        let plan = build_smart_sort_plan(&db, &root, None).unwrap();
        assert_eq!(plan.collision_count, 1);
        assert!(plan.items[0].has_collision);
        assert!(!plan.items[0].selected);
        assert_eq!(
            fs::read(&collide_file).unwrap(),
            b"EXISTING_PROTECTED_CONTENT"
        );

        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn smart_sort_moves_verifies_updates_index_and_supports_undo_recovery() {
        let root = std::env::temp_dir().join(format!("spot_ss_exec_{}", Uuid::new_v4()));
        let incoming = root.join("Downloads");
        fs::create_dir_all(&incoming).unwrap();
        let orig = incoming.join("Song.wav");
        write_wav(&orig);

        let mut db = Database::open_in_memory().unwrap();
        let src = db.add_library_source(&root).unwrap();
        let scanner = LibraryScanner::new();
        let out = scanner.scan_sources(&[(src.id.clone(), root.clone())], &HashMap::new(), |_| {});
        db.apply_scan_outcome("j", &[src.id], &out).unwrap();

        let db_arc = Arc::new(Mutex::new(db));
        let plan = build_smart_sort_plan(&db_arc.lock(), &root, None).unwrap();
        assert_eq!(plan.items.len(), 1);
        assert!(plan.items[0].selected);

        let summary = execute_smart_sort_plan(&db_arc, &plan, None).unwrap();
        assert_eq!(summary.completed_files, 1);
        assert!(!orig.exists());
        let expected_dest = PathBuf::from(&plan.items[0].destination_path);
        assert!(expected_dest.exists());

        // Simulate undo recovery
        let undone = recover_interrupted_operation(&db_arc, &summary.id, "undo", None).unwrap();
        assert_eq!(undone.status, "undone");
        assert!(orig.exists());
        assert!(!expected_dest.exists());

        // Attempting undo again cleanly returns ValidationError rather than duplicating moves
        assert!(undo_smart_sort_operation(&db_arc, &summary.id, None).is_err());

        let _ = fs::remove_dir_all(&root);
    }
}
