use crate::app_state::AppState;
use crate::errors::SpotError;
use crate::events::EVENT_LIBRARY_CHANGED;
use crate::filesystem::identity::validate_authorized_path;
use crate::services::backup_service::{export_backup, restore_backup, SpotBackupBundle};
use std::path::{Path, PathBuf};
use tauri::{AppHandle, Emitter, State};
use tauri_plugin_dialog::DialogExt;

#[tauri::command]
pub async fn export_spot_backup(
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<Option<SpotBackupBundle>, SpotError> {
    let (tx, mut rx) = tauri::async_runtime::channel::<Option<String>>(1);
    app.dialog()
        .file()
        .set_file_name("spot-library.spot-backup.json")
        .add_filter("Spot Backup", &["json"])
        .save_file(move |path| {
            let _ = tx.blocking_send(path.map(|p| p.to_string()));
        });

    let Some(picked) = rx.recv().await.flatten() else {
        return Ok(None);
    };

    state.session_paths.register(Path::new(&picked));
    let db = state.db.lock();
    let bundle = export_backup(&db, Path::new(&picked))?;
    Ok(Some(bundle))
}

#[tauri::command]
pub async fn restore_spot_backup(
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<Option<SpotBackupBundle>, SpotError> {
    let (tx, mut rx) = tauri::async_runtime::channel::<Option<String>>(1);
    app.dialog()
        .file()
        .add_filter("Spot Backup", &["json"])
        .pick_file(move |path| {
            let _ = tx.blocking_send(path.map(|p| p.to_string()));
        });

    let Some(picked) = rx.recv().await.flatten() else {
        return Ok(None);
    };

    state.session_paths.register(Path::new(&picked));
    let existing_roots: Vec<PathBuf> = {
        let db = state.db.lock();
        db.list_library_sources()?
            .into_iter()
            .map(|s| PathBuf::from(s.path))
            .collect()
    };
    let validated = validate_authorized_path(
        Path::new(&picked),
        &state.session_paths,
        &existing_roots,
        &state.data_dir,
    )?;

    let bundle = {
        let mut db = state.db.lock();
        restore_backup(&mut db, &validated)?
    };
    let _ = app.emit(
        EVENT_LIBRARY_CHANGED,
        serde_json::json!({ "reason": "backup_restored" }),
    );
    Ok(Some(bundle))
}
