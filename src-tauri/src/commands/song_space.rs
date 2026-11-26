use crate::app_state::AppState;
use crate::domain::library_source::LibrarySource;
use crate::errors::{SpotError, SpotErrorCode};
use crate::events::EVENT_LIBRARY_CHANGED;
use crate::filesystem::identity::validate_authorized_path;
use crate::services::scan_service::spawn_library_scan;
use std::path::{Path, PathBuf};
use tauri::{AppHandle, Emitter, State};

#[tauri::command]
pub fn list_library_sources(state: State<'_, AppState>) -> Result<Vec<LibrarySource>, SpotError> {
    let db = state.db.lock();
    db.list_library_sources()
}

#[tauri::command]
pub fn add_library_source(
    app: AppHandle,
    state: State<'_, AppState>,
    path: String,
) -> Result<LibrarySource, SpotError> {
    let existing_roots: Vec<PathBuf> = {
        let db = state.db.lock();
        db.list_library_sources()?
            .into_iter()
            .map(|s| PathBuf::from(s.path))
            .collect()
    };

    let validated = validate_authorized_path(
        Path::new(&path),
        &state.session_paths,
        &existing_roots,
        &state.data_dir,
    )?;

    let source = {
        let db = state.db.lock();
        db.add_library_source(&validated)?
    };

    let _ = app.emit(EVENT_LIBRARY_CHANGED, serde_json::json!({ "reason": "source_added" }));
    Ok(source)
}

#[tauri::command]
pub fn remove_library_source(
    app: AppHandle,
    state: State<'_, AppState>,
    source_id: String,
) -> Result<(), SpotError> {
    {
        let mut db = state.db.lock();
        db.remove_library_source(&source_id)?;
    }
    state.playback.reconcile_queue_with_db();
    let _ = app.emit(
        EVENT_LIBRARY_CHANGED,
        serde_json::json!({ "reason": "source_removed" }),
    );
    Ok(())
}

#[tauri::command]
pub fn scan_source(
    app: AppHandle,
    state: State<'_, AppState>,
    source_id: String,
) -> Result<String, SpotError> {
    spawn_library_scan(
        app,
        state.db.clone(),
        state.scanner.clone(),
        state.is_scanning.clone(),
        Some(source_id),
    )
    .map_err(|msg| {
        SpotError::new(
            SpotErrorCode::ScanInProgress,
            "Spot could not start scanning this Song Space folder.",
            msg,
            "Wait for the current scan to finish or cancel it before starting another.",
            true,
        )
    })
}

#[tauri::command]
pub fn rescan_all(app: AppHandle, state: State<'_, AppState>) -> Result<String, SpotError> {
    spawn_library_scan(
        app,
        state.db.clone(),
        state.scanner.clone(),
        state.is_scanning.clone(),
        None,
    )
    .map_err(|msg| {
        SpotError::new(
            SpotErrorCode::ScanInProgress,
            "Spot could not start scanning your Song Space folders.",
            msg,
            "Add a music folder first or wait for the active scan to finish.",
            true,
        )
    })
}

#[tauri::command]
pub fn cancel_scan(state: State<'_, AppState>) -> Result<(), SpotError> {
    state.scanner.cancel();
    Ok(())
}
