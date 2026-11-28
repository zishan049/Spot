use crate::app_state::AppState;
use crate::domain::settings::AppSettings;
use crate::domain::track::LibraryStats;
use crate::errors::SpotError;
use serde::Serialize;
use std::path::Path;
use tauri::{AppHandle, State};
use tauri_plugin_dialog::DialogExt;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SystemHealth {
    pub app_version: String,
    pub schema_version: i64,
    pub data_dir: String,
    pub db_dir: String,
    pub cache_dir: String,
    pub artwork_dir: String,
    pub waveforms_dir: String,
    pub models_dir: String,
    pub offline_mode: bool,
    pub os: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AppBootstrap {
    pub settings: AppSettings,
    pub stats: LibraryStats,
    pub health: SystemHealth,
}

#[tauri::command]
pub fn get_app_bootstrap(state: State<'_, AppState>) -> Result<AppBootstrap, SpotError> {
    let db = state.db.lock();
    let settings = db.load_app_settings()?;
    let schema_version = db.schema_version()?;

    let stats = LibraryStats {
        track_count: db
            .conn()
            .query_row("SELECT COUNT(*) FROM tracks;", [], |r| r.get(0))
            .unwrap_or(0),
        available_track_count: db
            .conn()
            .query_row(
                "SELECT COUNT(DISTINCT track_id) FROM track_locations WHERE availability = 'available';",
                [],
                |r| r.get(0),
            )
            .unwrap_or(0),
        missing_track_count: db
            .conn()
            .query_row(
                "SELECT COUNT(DISTINCT track_id) FROM track_locations WHERE availability != 'available';",
                [],
                |r| r.get(0),
            )
            .unwrap_or(0),
        album_count: db
            .conn()
            .query_row("SELECT COUNT(DISTINCT album) FROM tracks;", [], |r| r.get(0))
            .unwrap_or(0),
        artist_count: db
            .conn()
            .query_row("SELECT COUNT(DISTINCT artist) FROM tracks;", [], |r| r.get(0))
            .unwrap_or(0),
        source_count: db
            .conn()
            .query_row("SELECT COUNT(*) FROM library_sources;", [], |r| r.get(0))
            .unwrap_or(0),
        playcard_count: db
            .conn()
            .query_row("SELECT COUNT(*) FROM playcards;", [], |r| r.get(0))
            .unwrap_or(0),
        favorite_count: db
            .conn()
            .query_row("SELECT COUNT(*) FROM favorites;", [], |r| r.get(0))
            .unwrap_or(0),
    };

    let health = SystemHealth {
        app_version: env!("CARGO_PKG_VERSION").to_string(),
        schema_version,
        data_dir: state.data_dir.to_string_lossy().to_string(),
        db_dir: state.db_dir.to_string_lossy().to_string(),
        cache_dir: state.cache_dir.to_string_lossy().to_string(),
        artwork_dir: state.artwork_dir.to_string_lossy().to_string(),
        waveforms_dir: state.waveforms_dir.to_string_lossy().to_string(),
        models_dir: state.models_dir.to_string_lossy().to_string(),
        offline_mode: true,
        os: std::env::consts::OS.to_string(),
    };

    Ok(AppBootstrap {
        settings,
        stats,
        health,
    })
}

#[tauri::command]
pub fn get_app_version() -> String {
    env!("CARGO_PKG_VERSION").to_string()
}

#[tauri::command]
pub fn get_settings(state: State<'_, AppState>) -> Result<AppSettings, SpotError> {
    let db = state.db.lock();
    db.load_app_settings()
}

#[tauri::command]
pub fn update_settings(
    state: State<'_, AppState>,
    settings: AppSettings,
) -> Result<AppSettings, SpotError> {
    let db = state.db.lock();
    db.save_app_settings(&settings)?;
    Ok(settings)
}

#[tauri::command]
pub async fn pick_music_folders(app: AppHandle, state: State<'_, AppState>) -> Result<Option<Vec<String>>, SpotError> {
    let (tx, mut rx) = tauri::async_runtime::channel::<Option<Vec<String>>>(1);
    app.dialog().file().pick_folders(move |paths| {
        let strings = paths.map(|list| list.into_iter().map(|p| p.to_string()).collect());
        let _ = tx.blocking_send(strings);
    });
    let picked = rx.recv().await.flatten();
    if let Some(ref paths) = picked {
        for p in paths {
            state.session_paths.register(Path::new(p));
        }
    }
    Ok(picked)
}
