use crate::app_state::AppState;
use crate::domain::track::TrackRow;
use crate::errors::{SpotError, SpotErrorCode};
use crate::events::EVENT_LIBRARY_CHANGED;
use crate::library::artwork::{
    clear_artwork_cache, extract_and_cache_artwork, resolve_cached_artwork_path,
};
use crate::persistence::library_repo::{
    AlbumSummary, ArtistSummary, AvailabilityReconcileResult, TrackQueryFilter,
};
use crate::persistence::playcard_repo::TrackDbMetadataEdit;
use crate::platform::file_reveal::reveal_path_in_file_manager;
use std::path::Path;
use tauri::{AppHandle, Emitter, State};
use tauri_plugin_dialog::DialogExt;

#[tauri::command]
pub fn get_tracks(
    state: State<'_, AppState>,
    filter: Option<TrackQueryFilter>,
) -> Result<Vec<TrackRow>, SpotError> {
    let db = state.db.lock();
    let f = filter.unwrap_or(TrackQueryFilter {
        sort_by: None,
        order: None,
        availability: None,
        source_id: None,
        format: None,
        favorites_only: None,
        limit: None,
        offset: None,
    });
    db.query_tracks(&f)
}

#[tauri::command]
pub fn get_track(state: State<'_, AppState>, track_id: String) -> Result<TrackRow, SpotError> {
    let db = state.db.lock();
    db.get_track_by_id(&track_id)?.ok_or_else(|| {
        SpotError::not_found(
            "Track not found in Spot's library index.",
            format!("No indexed track exists with ID {}.", track_id),
            "Rescan your Song Space folders if the file was moved or removed.",
        )
    })
}

#[tauri::command]
pub fn search_library(
    state: State<'_, AppState>,
    query: String,
    limit: Option<u32>,
) -> Result<Vec<TrackRow>, SpotError> {
    let db = state.db.lock();
    db.search_tracks(&query, limit.unwrap_or(200))
}

#[tauri::command]
pub fn get_albums(state: State<'_, AppState>) -> Result<Vec<AlbumSummary>, SpotError> {
    let db = state.db.lock();
    db.list_albums()
}

#[tauri::command]
pub fn get_artists(state: State<'_, AppState>) -> Result<Vec<ArtistSummary>, SpotError> {
    let db = state.db.lock();
    db.list_artists()
}

#[tauri::command]
pub fn get_recently_added(
    state: State<'_, AppState>,
    limit: Option<u32>,
) -> Result<Vec<TrackRow>, SpotError> {
    let db = state.db.lock();
    db.get_recently_added(limit.unwrap_or(24))
}

#[tauri::command]
pub async fn get_track_artwork_path(
    state: State<'_, AppState>,
    track_id: String,
) -> Result<Option<String>, SpotError> {
    let db_arc = state.db.clone();
    let artwork_dir = state.artwork_dir.clone();

    tauri::async_runtime::spawn_blocking(move || {
        let (track_path, artwork_hash) = {
            let db = db_arc.lock();
            let track = db.get_track_by_id(&track_id)?.ok_or_else(|| {
                SpotError::not_found(
                    "Track not found.",
                    "Could not locate track for artwork lookup.",
                    "Refresh your library view.",
                )
            })?;
            (track.path, track.artwork_hash)
        };

        if let Some(ref hash) = artwork_hash {
            if let Some(cached) = resolve_cached_artwork_path(hash, &artwork_dir) {
                return Ok(Some(cached.to_string_lossy().to_string()));
            }
        }

        let extracted = extract_and_cache_artwork(Path::new(&track_path), &artwork_dir)
            .map_err(|e| {
                SpotError::new(
                    SpotErrorCode::MetadataReadError,
                    "Spot could not extract artwork from this audio file.",
                    e,
                    "The audio track itself remains playable.",
                    true,
                )
            })?;

        if let Some((hash, cached_path)) = extracted {
            let db = db_arc.lock();
            let _ = db.set_track_artwork_hash(&track_id, &hash);
            return Ok(Some(cached_path.to_string_lossy().to_string()));
        }

        Ok(None)
    })
    .await
    .map_err(|e| {
        SpotError::new(
            SpotErrorCode::InternalError,
            "Artwork lookup task failed unexpectedly.",
            e.to_string(),
            "Refresh your library view.",
            true,
        )
    })?
}

#[tauri::command]
pub fn remove_track_from_library(
    app: AppHandle,
    state: State<'_, AppState>,
    track_id: String,
) -> Result<(), SpotError> {
    {
        let mut db = state.db.lock();
        db.remove_track_from_library(&track_id)?;
    }
    state.playback.reconcile_queue_with_db();
    let _ = app.emit(
        EVENT_LIBRARY_CHANGED,
        serde_json::json!({ "reason": "track_removed" }),
    );
    Ok(())
}

#[tauri::command]
pub fn reveal_track_in_folder(state: State<'_, AppState>, track_id: String) -> Result<(), SpotError> {
    let track = {
        let db = state.db.lock();
        db.get_track_by_id(&track_id)?.ok_or_else(|| {
            SpotError::not_found(
                "Track not found in Spot's library index.",
                "The requested track is no longer indexed.",
                "Rescan your Song Space folders.",
            )
        })?
    };
    reveal_path_in_file_manager(Path::new(&track.path))
}

#[tauri::command]
pub fn clear_artwork_cache_cmd(state: State<'_, AppState>) -> Result<usize, SpotError> {
    clear_artwork_cache(&state.artwork_dir).map_err(|e| {
        SpotError::new(
            SpotErrorCode::IoError,
            "Spot could not clear the artwork cache.",
            e,
            "Close any conflicting apps and try again.",
            true,
        )
    })
}

#[tauri::command]
pub fn toggle_favorite(
    app: AppHandle,
    state: State<'_, AppState>,
    track_id: String,
) -> Result<bool, SpotError> {
    let fav = {
        let db = state.db.lock();
        db.toggle_favorite(&track_id)?
    };
    let _ = app.emit(
        EVENT_LIBRARY_CHANGED,
        serde_json::json!({ "reason": "favorite_toggled" }),
    );
    Ok(fav)
}

#[tauri::command]
pub fn update_track_db_metadata(
    app: AppHandle,
    state: State<'_, AppState>,
    track_id: String,
    edit: TrackDbMetadataEdit,
) -> Result<TrackRow, SpotError> {
    let updated = {
        let mut db = state.db.lock();
        db.update_track_db_metadata(&track_id, &edit)?
    };
    let _ = app.emit(
        EVENT_LIBRARY_CHANGED,
        serde_json::json!({ "reason": "track_metadata_updated" }),
    );
    Ok(updated)
}

#[tauri::command]
pub fn verify_library_availability(
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<AvailabilityReconcileResult, SpotError> {
    let result = {
        let mut db = state.db.lock();
        db.reconcile_library_availability()?
    };
    if result.changed {
        state.playback.reconcile_queue_with_db();
        let _ = app.emit(
            EVENT_LIBRARY_CHANGED,
            serde_json::json!({
                "reason": "availability_reconcile",
                "markedUnavailable": result.marked_unavailable,
                "restored": result.restored,
            }),
        );
    }
    Ok(result)
}

#[tauri::command]
pub async fn relocate_track_file(
    app: AppHandle,
    state: State<'_, AppState>,
    track_id: String,
) -> Result<Option<TrackRow>, SpotError> {
    let (tx, mut rx) = tauri::async_runtime::channel::<Option<String>>(1);
    app.dialog()
        .file()
        .add_filter(
            "Audio Files",
            &["mp3", "flac", "wav", "m4a", "aac", "ogg", "opus"],
        )
        .pick_file(move |path| {
            let _ = tx.blocking_send(path.map(|p| p.to_string()));
        });

    let Some(picked) = rx.recv().await.flatten() else {
        return Ok(None);
    };

    state.session_paths.register(Path::new(&picked));
    let updated = {
        let mut db = state.db.lock();
        db.relocate_track_path(&track_id, Path::new(&picked))?
    };
    state.playback.reconcile_queue_with_db();
    let _ = app.emit(
        EVENT_LIBRARY_CHANGED,
        serde_json::json!({ "reason": "track_relocated", "trackId": track_id }),
    );
    Ok(Some(updated))
}
