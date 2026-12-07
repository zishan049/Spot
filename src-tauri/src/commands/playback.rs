use crate::app_state::AppState;
use crate::domain::playback::{AudioDeviceDescriptor, PlaybackStatus, RepeatMode};
use crate::domain::track::TrackRow;
use crate::errors::SpotError;
use crate::persistence::playback_repo::PlaybackHistoryItem;
use tauri::State;

#[tauri::command]
pub fn playback_get_status(state: State<'_, AppState>) -> PlaybackStatus {
    state.playback.status()
}

#[tauri::command]
pub fn playback_play_track(
    state: State<'_, AppState>,
    track_id: String,
    queue_track_ids: Option<Vec<String>>,
) -> Result<PlaybackStatus, SpotError> {
    state.playback.play_track(&track_id, queue_track_ids)
}

#[tauri::command]
pub fn playback_pause(state: State<'_, AppState>) -> PlaybackStatus {
    state.playback.pause()
}

#[tauri::command]
pub fn playback_resume(state: State<'_, AppState>) -> Result<PlaybackStatus, SpotError> {
    state.playback.resume()
}

#[tauri::command]
pub fn playback_toggle(state: State<'_, AppState>) -> Result<PlaybackStatus, SpotError> {
    state.playback.toggle_play_pause()
}

#[tauri::command]
pub fn playback_stop(state: State<'_, AppState>) -> PlaybackStatus {
    state.playback.stop()
}

#[tauri::command]
pub fn playback_seek(
    state: State<'_, AppState>,
    position_ms: u64,
) -> Result<PlaybackStatus, SpotError> {
    state.playback.seek(position_ms)
}

#[tauri::command]
pub fn playback_next(state: State<'_, AppState>) -> Result<PlaybackStatus, SpotError> {
    state.playback.next()
}

#[tauri::command]
pub fn playback_previous(state: State<'_, AppState>) -> Result<PlaybackStatus, SpotError> {
    state.playback.previous()
}

#[tauri::command]
pub fn playback_set_volume(state: State<'_, AppState>, volume: f32) -> PlaybackStatus {
    state.playback.set_volume(volume)
}

#[tauri::command]
pub fn playback_toggle_mute(state: State<'_, AppState>) -> PlaybackStatus {
    state.playback.toggle_mute()
}

#[tauri::command]
pub fn playback_set_repeat(
    state: State<'_, AppState>,
    repeat_mode: RepeatMode,
) -> PlaybackStatus {
    state.playback.set_repeat_mode(repeat_mode)
}

#[tauri::command]
pub fn playback_set_shuffle(state: State<'_, AppState>, shuffle: bool) -> PlaybackStatus {
    state.playback.set_shuffle(shuffle)
}

#[tauri::command]
pub fn playback_list_devices(state: State<'_, AppState>) -> Vec<AudioDeviceDescriptor> {
    state.playback.list_devices()
}

#[tauri::command]
pub fn queue_get(state: State<'_, AppState>) -> Vec<TrackRow> {
    state.playback.queue_tracks()
}

#[tauri::command]
pub fn queue_play_index(
    state: State<'_, AppState>,
    index: usize,
) -> Result<PlaybackStatus, SpotError> {
    state.playback.play_index(index, 0)
}

#[tauri::command]
pub fn queue_add(
    state: State<'_, AppState>,
    track_id: String,
    play_next: bool,
) -> Result<Vec<TrackRow>, SpotError> {
    state.playback.add_to_queue(&track_id, play_next)?;
    Ok(state.playback.queue_tracks())
}

#[tauri::command]
pub fn queue_remove(state: State<'_, AppState>, index: usize) -> Vec<TrackRow> {
    state.playback.remove_from_queue(index);
    state.playback.queue_tracks()
}

#[tauri::command]
pub fn queue_reorder(
    state: State<'_, AppState>,
    from_index: usize,
    to_index: usize,
) -> Vec<TrackRow> {
    state.playback.reorder_queue(from_index, to_index);
    state.playback.queue_tracks()
}

#[tauri::command]
pub fn queue_clear(state: State<'_, AppState>) -> PlaybackStatus {
    state.playback.clear_queue();
    state.playback.status()
}

#[tauri::command]
pub fn get_playback_history(
    state: State<'_, AppState>,
    limit: Option<u32>,
) -> Result<Vec<PlaybackHistoryItem>, SpotError> {
    let db = state.db.lock();
    db.list_playback_history(limit.unwrap_or(50))
}
