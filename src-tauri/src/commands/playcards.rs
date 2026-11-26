use crate::app_state::AppState;
use crate::domain::playcard::{PlayCard, PlayCardArtworkMode};
use crate::domain::track::TrackRow;
use crate::errors::SpotError;
use crate::events::EVENT_LIBRARY_CHANGED;
use tauri::{AppHandle, Emitter, State};

#[tauri::command]
pub fn list_playcards(state: State<'_, AppState>) -> Result<Vec<PlayCard>, SpotError> {
    let db = state.db.lock();
    db.list_playcards()
}

#[tauri::command]
pub fn create_playcard(
    app: AppHandle,
    state: State<'_, AppState>,
    name: String,
    description: Option<String>,
    artwork_mode: Option<PlayCardArtworkMode>,
) -> Result<PlayCard, SpotError> {
    let pc = {
        let db = state.db.lock();
        db.create_playcard(
            &name,
            description.as_deref(),
            artwork_mode.unwrap_or(PlayCardArtworkMode::Collage),
        )?
    };
    let _ = app.emit(
        EVENT_LIBRARY_CHANGED,
        serde_json::json!({ "reason": "playcard_created" }),
    );
    Ok(pc)
}

#[tauri::command]
pub fn update_playcard(
    app: AppHandle,
    state: State<'_, AppState>,
    playcard_id: String,
    name: String,
    description: Option<String>,
    artwork_mode: Option<PlayCardArtworkMode>,
) -> Result<PlayCard, SpotError> {
    let pc = {
        let db = state.db.lock();
        db.update_playcard(
            &playcard_id,
            &name,
            description.as_deref(),
            artwork_mode.unwrap_or(PlayCardArtworkMode::Collage),
        )?
    };
    let _ = app.emit(
        EVENT_LIBRARY_CHANGED,
        serde_json::json!({ "reason": "playcard_updated" }),
    );
    Ok(pc)
}

#[tauri::command]
pub fn duplicate_playcard(
    app: AppHandle,
    state: State<'_, AppState>,
    playcard_id: String,
) -> Result<PlayCard, SpotError> {
    let pc = {
        let mut db = state.db.lock();
        db.duplicate_playcard(&playcard_id)?
    };
    let _ = app.emit(
        EVENT_LIBRARY_CHANGED,
        serde_json::json!({ "reason": "playcard_duplicated" }),
    );
    Ok(pc)
}

#[tauri::command]
pub fn delete_playcard(
    app: AppHandle,
    state: State<'_, AppState>,
    playcard_id: String,
) -> Result<(), SpotError> {
    {
        let db = state.db.lock();
        db.delete_playcard(&playcard_id)?;
    }
    let _ = app.emit(
        EVENT_LIBRARY_CHANGED,
        serde_json::json!({ "reason": "playcard_deleted" }),
    );
    Ok(())
}

#[tauri::command]
pub fn get_playcard_tracks(
    state: State<'_, AppState>,
    playcard_id: String,
) -> Result<Vec<TrackRow>, SpotError> {
    let db = state.db.lock();
    db.get_playcard_tracks(&playcard_id)
}

#[tauri::command]
pub fn add_tracks_to_playcard(
    app: AppHandle,
    state: State<'_, AppState>,
    playcard_id: String,
    track_ids: Vec<String>,
) -> Result<usize, SpotError> {
    let count = {
        let mut db = state.db.lock();
        db.add_tracks_to_playcard(&playcard_id, &track_ids)?
    };
    let _ = app.emit(
        EVENT_LIBRARY_CHANGED,
        serde_json::json!({ "reason": "playcard_tracks_added" }),
    );
    Ok(count)
}

#[tauri::command]
pub fn remove_playcard_track(
    app: AppHandle,
    state: State<'_, AppState>,
    playcard_id: String,
    position: i64,
) -> Result<(), SpotError> {
    {
        let mut db = state.db.lock();
        db.remove_playcard_track_at(&playcard_id, position)?;
    }
    let _ = app.emit(
        EVENT_LIBRARY_CHANGED,
        serde_json::json!({ "reason": "playcard_track_removed" }),
    );
    Ok(())
}

#[tauri::command]
pub fn reorder_playcard_track(
    app: AppHandle,
    state: State<'_, AppState>,
    playcard_id: String,
    from_pos: usize,
    to_pos: usize,
) -> Result<(), SpotError> {
    {
        let mut db = state.db.lock();
        db.reorder_playcard_track(&playcard_id, from_pos, to_pos)?;
    }
    let _ = app.emit(
        EVENT_LIBRARY_CHANGED,
        serde_json::json!({ "reason": "playcard_reordered" }),
    );
    Ok(())
}
