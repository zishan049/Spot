pub mod app_state;
pub mod audio;
pub mod commands;
pub mod domain;
pub mod errors;
pub mod events;
pub mod filesystem;
pub mod library;
pub mod persistence;
pub mod platform;
pub mod services;

use app_state::AppState;
use commands::app::*;
use commands::backup::*;
use commands::library::*;
use commands::lyrics::*;
use commands::playcards::*;
use commands::playback::*;
use commands::releases::*;
use commands::smart_sort::*;
use commands::song_space::*;
use events::EVENT_SMART_SORT_RECOVERY;
use filesystem::watcher::spawn_source_watcher;
use persistence::database::Database;
use persistence::lyrics_db::LyricsDatabase;
use services::smart_sort_service::find_interrupted_operation;
use std::path::{Path, PathBuf};
use tauri::{Emitter, Manager};

#[derive(Debug, Clone)]
pub struct SpotStoragePaths {
    pub data_dir: PathBuf,
    pub db_dir: PathBuf,
    pub db_path: PathBuf,
    pub lyrics_db_path: PathBuf,
    pub cache_dir: PathBuf,
    pub artwork_dir: PathBuf,
    pub waveforms_dir: PathBuf,
    pub models_dir: PathBuf,
}

pub fn build_storage_paths(root: &Path) -> SpotStoragePaths {
    let data_dir = root.join("data");
    let db_dir = root.join("db");
    let db_path = db_dir.join("spot.db");
    let lyrics_db_path = db_dir.join("lyrics.db");
    let cache_dir = root.join("cache");
    let artwork_dir = cache_dir.join("artwork");
    let waveforms_dir = cache_dir.join("waveforms");
    let models_dir = root.join("models");
    SpotStoragePaths {
        data_dir,
        db_dir,
        db_path,
        lyrics_db_path,
        cache_dir,
        artwork_dir,
        waveforms_dir,
        models_dir,
    }
}

fn ensure_writable_storage(paths: &SpotStoragePaths) -> bool {
    if std::fs::create_dir_all(&paths.data_dir).is_err()
        || std::fs::create_dir_all(&paths.db_dir).is_err()
        || std::fs::create_dir_all(&paths.artwork_dir).is_err()
        || std::fs::create_dir_all(&paths.waveforms_dir).is_err()
        || std::fs::create_dir_all(&paths.models_dir).is_err()
    {
        return false;
    }
    let probe = paths.data_dir.join(".spot_write_probe");
    if std::fs::write(&probe, b"ok").is_ok() {
        let _ = std::fs::remove_file(&probe);
        true
    } else {
        false
    }
}

fn copy_dir_files_if_missing(src: &Path, dst: &Path) {
    let Ok(entries) = std::fs::read_dir(src) else {
        return;
    };
    let _ = std::fs::create_dir_all(dst);
    for entry in entries.flatten() {
        let p = entry.path();
        if p.is_file() {
            if let Some(name) = p.file_name() {
                let target = dst.join(name);
                if !target.exists() {
                    let _ = std::fs::copy(&p, &target);
                }
            }
        }
    }
}

fn migrate_legacy_appdata_if_needed(app: &tauri::App, paths: &SpotStoragePaths) {
    if paths.db_path.exists() {
        return;
    }
    let Ok(legacy_dir) = app.path().app_local_data_dir() else {
        return;
    };
    let legacy_db = legacy_dir.join("spot.db");
    if !legacy_db.exists() || legacy_db == paths.db_path {
        return;
    }
    let _ = std::fs::create_dir_all(&paths.db_dir);
    let _ = std::fs::copy(&legacy_db, &paths.db_path);
    for suffix in ["-wal", "-shm"] {
        let sidecar = legacy_dir.join(format!("spot.db{}", suffix));
        if sidecar.exists() {
            let _ = std::fs::copy(&sidecar, paths.db_dir.join(format!("spot.db{}", suffix)));
        }
    }
    copy_dir_files_if_missing(&legacy_dir.join("artwork"), &paths.artwork_dir);
}

fn resolve_storage_paths(app: &tauri::App) -> SpotStoragePaths {
    if let Ok(override_dir) = std::env::var("SPOT_DATA_DIR") {
        let paths = build_storage_paths(&PathBuf::from(override_dir));
        let _ = ensure_writable_storage(&paths);
        return paths;
    }

    if let Some(install_dir) = std::env::current_exe()
        .ok()
        .and_then(|p| p.parent().map(|d| d.to_path_buf()))
    {
        let install_paths = build_storage_paths(&install_dir);
        if ensure_writable_storage(&install_paths) {
            migrate_legacy_appdata_if_needed(app, &install_paths);
            return install_paths;
        }
        log::warn!(
            "App installation directory {:?} is not writable; falling back to local app data.",
            install_dir
        );
    }

    let fallback_root = app
        .path()
        .app_local_data_dir()
        .unwrap_or_else(|_| PathBuf::from(".spot-data"));
    let fallback_paths = build_storage_paths(&fallback_root);
    let _ = ensure_writable_storage(&fallback_paths);
    fallback_paths
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    env_logger::Builder::from_env(env_logger::Env::default().default_filter_or("info")).init();

    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .setup(|app| {
            let storage = resolve_storage_paths(app);

            let db = Database::open(&storage.db_path).map_err(|e| {
                log::error!("Failed to initialize SQLite database: {}", e);
                Box::<dyn std::error::Error>::from(e.to_string())
            })?;

            let lyrics_db = LyricsDatabase::open(&storage.lyrics_db_path).map_err(|e| {
                log::error!("Failed to initialize lyrics SQLite database: {}", e);
                Box::<dyn std::error::Error>::from(e.to_string())
            })?;
            lyrics_db.migrate_from_main_db(&db);

            let scope = app.asset_protocol_scope();
            let _ = scope.allow_directory(&storage.artwork_dir, true);
            let _ = scope.allow_directory(&storage.cache_dir, true);

            let state = AppState::new(
                db,
                lyrics_db,
                storage.data_dir.clone(),
                storage.db_dir.clone(),
                storage.cache_dir.clone(),
                storage.artwork_dir.clone(),
                storage.waveforms_dir.clone(),
                storage.models_dir.clone(),
            );
            state.playback.attach_app(app.handle().clone());

            if let Some(win) = app.get_webview_window("main") {
                if let Ok(icon) = tauri::image::Image::from_bytes(include_bytes!("../icons/icon.png")) {
                    let _ = win.set_icon(icon);
                }
            }

            spawn_source_watcher(
                app.handle().clone(),
                state.db.clone(),
                state.scanner.clone(),
                state.is_scanning.clone(),
                state.playback.clone(),
            );

            if let Ok(Some(interrupted)) = find_interrupted_operation(&state.db.lock()) {
                let _ = app.handle().emit(EVENT_SMART_SORT_RECOVERY, interrupted);
            }

            app.manage(state);

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_app_bootstrap,
            get_app_version,
            get_settings,
            update_settings,
            pick_music_folders,
            reset_app_profile,
            list_library_sources,
            add_library_source,
            remove_library_source,
            scan_source,
            rescan_all,
            cancel_scan,
            get_tracks,
            get_track,
            search_library,
            get_albums,
            get_artists,
            get_recently_added,
            get_track_artwork_path,
            remove_track_from_library,
            verify_library_availability,
            relocate_track_file,
            reveal_track_in_folder,
            clear_artwork_cache_cmd,
            toggle_favorite,
            update_track_db_metadata,
            get_track_lyrics,
            get_track_waveform,
            clear_waveform_cache_cmd,
            rescan_track_lyrics,
            set_lyrics_offset,
            export_lyrics_lrc,
            get_transcriber_status,
            ensure_auto_transcriber_ready,
            download_transcriber_model,
            delete_transcriber_model,
            transcribe_track_lyrics,
            cancel_track_transcription,
            start_batch_transcribe_library,
            cancel_batch_transcribe,
            get_batch_transcribe_status,
            list_playcards,
            create_playcard,
            update_playcard,
            duplicate_playcard,
            delete_playcard,
            get_playcard_tracks,
            add_tracks_to_playcard,
            remove_playcard_track,
            reorder_playcard_track,
            playback_get_status,
            playback_play_track,
            playback_pause,
            playback_resume,
            playback_toggle,
            playback_stop,
            playback_seek,
            playback_next,
            playback_previous,
            playback_set_volume,
            playback_toggle_mute,
            playback_set_repeat,
            playback_set_shuffle,
            playback_list_devices,
            queue_get,
            queue_play_index,
            queue_add,
            queue_remove,
            queue_reorder,
            queue_clear,
            get_playback_history,
            plan_smart_sort,
            execute_smart_sort,
            list_smart_sort_history,
            get_interrupted_smart_sort,
            recover_smart_sort,
            undo_smart_sort,
            export_spot_backup,
            restore_spot_backup,
            list_release_notes,
            get_release_note_for_version,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Spot");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn storage_layout_uses_dedicated_db_cache_data_folders() {
        let root = std::env::temp_dir().join("spot_install_layout_test");
        let _ = std::fs::remove_dir_all(&root);
        let paths = build_storage_paths(&root);
        assert!(ensure_writable_storage(&paths));
        assert_eq!(paths.data_dir, root.join("data"));
        assert_eq!(paths.db_dir, root.join("db"));
        assert_eq!(paths.db_path, root.join("db").join("spot.db"));
        assert_eq!(paths.lyrics_db_path, root.join("db").join("lyrics.db"));
        assert_eq!(paths.cache_dir, root.join("cache"));
        assert_eq!(paths.artwork_dir, root.join("cache").join("artwork"));
        assert_eq!(paths.waveforms_dir, root.join("cache").join("waveforms"));
        assert_eq!(paths.models_dir, root.join("models"));
        assert!(paths.data_dir.is_dir());
        assert!(paths.db_dir.is_dir());
        assert!(paths.artwork_dir.is_dir());
        assert!(paths.waveforms_dir.is_dir());
        assert!(paths.models_dir.is_dir());
        let _ = std::fs::remove_dir_all(&root);
    }
}
