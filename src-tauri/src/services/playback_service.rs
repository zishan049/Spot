use crate::audio::decoder::DecoderEvent;
use crate::audio::engine::AudioEngine;
use crate::domain::library_source::TrackAvailability;
use crate::domain::playback::{AudioDeviceDescriptor, PlaybackState, PlaybackStatus, RepeatMode};
use crate::domain::track::TrackRow;
use crate::errors::{SpotError, SpotErrorCode};
use crate::events::{
    PlaybackPositionPayload, EVENT_LIBRARY_CHANGED, EVENT_PLAYBACK_POSITION,
    EVENT_PLAYBACK_STATE, EVENT_PLAYBACK_TRACK_CHANGED, EVENT_QUEUE_CHANGED,
};
use crate::persistence::database::Database;
use crate::persistence::playback_repo::PlaybackResumeState;
use parking_lot::Mutex;
use std::path::Path;
use std::sync::{Arc, Weak};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter};

#[derive(Debug, Clone)]
pub struct QueueStateModel {
    pub queue: Vec<String>,
    pub queue_explicit: Vec<bool>,
    pub current_index: Option<usize>,
    pub state: PlaybackState,
    pub repeat_mode: RepeatMode,
    pub shuffle: bool,
    pub active_generation: u64,
    pub error_message: Option<String>,
}

impl Default for QueueStateModel {
    fn default() -> Self {
        Self {
            queue: Vec::new(),
            queue_explicit: Vec::new(),
            current_index: None,
            state: PlaybackState::Idle,
            repeat_mode: RepeatMode::Off,
            shuffle: false,
            active_generation: 0,
            error_message: None,
        }
    }
}

impl QueueStateModel {
    pub fn sync_explicit_len(&mut self) {
        self.queue_explicit.resize(self.queue.len(), false);
    }

    pub fn set_queue_with_explicit(
        &mut self,
        items: Vec<(String, bool)>,
        current_index: Option<usize>,
    ) {
        self.queue.clear();
        self.queue_explicit.clear();
        for (id, exp) in items {
            self.queue.push(id);
            self.queue_explicit.push(exp);
        }
        self.current_index = current_index;
    }

    pub fn extract_preserved_explicit(&self, exclude_track_id: &str) -> Vec<String> {
        let start = self.current_index.map(|i| i + 1).unwrap_or(0);
        let mut out = Vec::new();
        for (idx, id) in self.queue.iter().enumerate().skip(start) {
            if self.queue_explicit.get(idx).copied().unwrap_or(false) && id != exclude_track_id {
                out.push(id.clone());
            }
        }
        out
    }

    pub fn explicit_indices(&self) -> Vec<usize> {
        self.queue_explicit
            .iter()
            .enumerate()
            .filter_map(|(idx, &exp)| if exp { Some(idx) } else { None })
            .collect()
    }

    pub fn current_track_id(&self) -> Option<String> {
        self.current_index
            .and_then(|idx| self.queue.get(idx).cloned())
    }

    pub fn next_index(&self, manual: bool) -> Option<usize> {
        if self.queue.is_empty() {
            return None;
        }
        let cur = match self.current_index {
            Some(i) => i,
            None => return Some(0),
        };

        if !manual && self.repeat_mode == RepeatMode::One {
            return Some(cur);
        }

        if self.shuffle && self.queue.len() > 1 {
            // Deterministic pseudo-random hop avoiding immediate repeat of current index
            let seed = std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .map(|d| d.subsec_nanos() as usize)
                .unwrap_or(1);
            let step = 1 + (seed % (self.queue.len() - 1));
            return Some((cur + step) % self.queue.len());
        }

        if cur + 1 < self.queue.len() {
            Some(cur + 1)
        } else if self.repeat_mode == RepeatMode::All {
            Some(0)
        } else {
            None
        }
    }

    pub fn prev_index(&self) -> Option<usize> {
        if self.queue.is_empty() {
            return None;
        }
        let cur = self.current_index.unwrap_or(0);
        if cur > 0 {
            Some(cur - 1)
        } else if self.repeat_mode == RepeatMode::All {
            Some(self.queue.len() - 1)
        } else {
            Some(0)
        }
    }
}

pub struct PlaybackService {
    engine: Arc<AudioEngine>,
    db: Arc<Mutex<Database>>,
    inner: Arc<Mutex<QueueStateModel>>,
    app_handle: Arc<Mutex<Option<AppHandle>>>,
}

impl PlaybackService {
    pub fn new(db: Arc<Mutex<Database>>) -> Arc<Self> {
        let (engine, event_rx) = AudioEngine::new();
        Self::new_with_engine(db, engine, event_rx)
    }

    #[cfg(test)]
    pub(crate) fn new_headless(db: Arc<Mutex<Database>>) -> Arc<Self> {
        let (engine, event_rx) = AudioEngine::new_headless();
        Self::new_with_engine(db, engine, event_rx)
    }

    fn new_with_engine(
        db: Arc<Mutex<Database>>,
        engine: AudioEngine,
        event_rx: std::sync::mpsc::Receiver<DecoderEvent>,
    ) -> Arc<Self> {
        let engine = Arc::new(engine);

        let (initial_queue, resume) = {
            let guard = db.lock();
            let q = guard.load_queue_ids().unwrap_or_default();
            let r = guard.load_playback_resume_state().unwrap_or_default();
            (q, r)
        };

        engine.set_volume(resume.volume);
        engine.set_muted(resume.is_muted);

        let initial_index = resume.queue_index.filter(|&i| i < initial_queue.len()).or_else(|| {
            resume
                .current_track_id
                .as_ref()
                .and_then(|tid| initial_queue.iter().position(|q| q == tid))
        });

        let mut initial_explicit = resume.queue_explicit.clone();
        initial_explicit.resize(initial_queue.len(), false);

        let model = QueueStateModel {
            queue: initial_queue,
            queue_explicit: initial_explicit,
            current_index: initial_index,
            state: if initial_index.is_some() {
                PlaybackState::Paused
            } else {
                PlaybackState::Idle
            },
            repeat_mode: resume.repeat_mode,
            shuffle: resume.shuffle,
            active_generation: 0,
            error_message: None,
        };

        let service = Arc::new(Self {
            engine,
            db,
            inner: Arc::new(Mutex::new(model)),
            app_handle: Arc::new(Mutex::new(None)),
        });

        Self::spawn_coordinator(Arc::downgrade(&service), event_rx);
        service
    }

    pub fn attach_app(&self, app: AppHandle) {
        *self.app_handle.lock() = Some(app);
    }

    fn emit_state(&self) {
        if let Some(ref app) = *self.app_handle.lock() {
            let status = self.status();
            let _ = app.emit(EVENT_PLAYBACK_STATE, &status);
        }
    }

    fn emit_track_changed(&self, track: Option<&TrackRow>) {
        if let Some(ref app) = *self.app_handle.lock() {
            let _ = app.emit(EVENT_PLAYBACK_TRACK_CHANGED, &track);
        }
    }

    fn emit_queue_changed(&self) {
        if let Some(ref app) = *self.app_handle.lock() {
            let tracks = self.queue_tracks();
            let _ = app.emit(EVENT_QUEUE_CHANGED, &tracks);
        }
    }

    fn emit_library_changed(&self, reason: &str, track_id: &str) {
        if let Some(ref app) = *self.app_handle.lock() {
            let _ = app.emit(
                EVENT_LIBRARY_CHANGED,
                serde_json::json!({
                    "reason": reason,
                    "trackId": track_id,
                }),
            );
        }
    }

    fn verify_track_playable_or_mark_missing(&self, track: &TrackRow) -> Result<(), SpotError> {
        let file_missing = !Path::new(&track.path).is_file();
        if file_missing {
            let changed = {
                let mut db = self.db.lock();
                db.mark_track_path_missing(
                    &track.id,
                    "Track file was moved, renamed, or deleted from its indexed location.",
                )
                .unwrap_or(false)
            };
            if changed {
                self.emit_library_changed("track_unavailable", &track.id);
                self.emit_queue_changed();
            }
        }

        if file_missing || track.availability == TrackAvailability::Missing {
            return Err(SpotError::new(
                SpotErrorCode::PathNotFound,
                "Spot cannot play this unavailable track.",
                format!("The audio file is missing or moved: {}", track.path),
                "Locate the moved file or rescan your Song Space folders.",
                true,
            ));
        }

        if track.availability == TrackAvailability::UnsupportedCodec {
            return Err(SpotError::new(
                SpotErrorCode::UnsupportedCodec,
                "Spot cannot decode this audio codec.",
                "This track uses an unsupported codec. The rest of your library is unaffected.",
                "Play another track or convert the file to FLAC, WAV, MP3, AAC, or Vorbis.",
                true,
            ));
        }

        Ok(())
    }

    fn persist_resume(&self) {
        let model = self.inner.lock().clone();
        let state = PlaybackResumeState {
            current_track_id: model.current_track_id(),
            position_ms: self.engine.position_ms(),
            volume: self.engine.volume(),
            is_muted: self.engine.is_muted(),
            repeat_mode: model.repeat_mode,
            shuffle: model.shuffle,
            queue_index: model.current_index,
            queue_explicit: model.queue_explicit.clone(),
        };
        let guard = self.db.lock();
        let _ = guard.save_playback_resume_state(&state);
    }

    fn persist_queue(&self) {
        let q = self.inner.lock().queue.clone();
        let mut guard = self.db.lock();
        let _ = guard.save_queue(&q);
    }

    fn spawn_coordinator(
        weak_service: Weak<Self>,
        event_rx: std::sync::mpsc::Receiver<DecoderEvent>,
    ) {
        let _ = std::thread::Builder::new()
            .name("spot-playback-coordinator".to_string())
            .spawn(move || {
                let mut last_pos_emit = Instant::now();
                let mut last_persist = Instant::now();

                loop {
                    let first_evt = match event_rx.recv_timeout(Duration::from_millis(60)) {
                        Ok(evt) => Some(evt),
                        Err(std::sync::mpsc::RecvTimeoutError::Timeout) => None,
                        Err(std::sync::mpsc::RecvTimeoutError::Disconnected) => break,
                    };

                    let Some(service) = weak_service.upgrade() else {
                        break;
                    };

                    for evt in first_evt.into_iter().chain(event_rx.try_iter()) {
                        match evt {
                            DecoderEvent::Loaded {
                                generation,
                                duration_sec,
                            } => {
                                let track_id = {
                                    let mut m = service.inner.lock();
                                    if m.active_generation != generation {
                                        None
                                    } else {
                                        m.state = PlaybackState::Playing;
                                        m.error_message = None;
                                        m.current_track_id()
                                    }
                                };

                                if let Some(tid) = track_id {
                                    let dur_ms = (duration_sec * 1000.0).round() as u64;
                                    {
                                        let guard = service.db.lock();
                                        let _ = guard.update_track_duration_if_missing(&tid, dur_ms);
                                        let _ = guard.record_playback_history(&tid, 0, false);
                                    }
                                    let track = {
                                        let guard = service.db.lock();
                                        guard.get_track_by_id(&tid).ok().flatten()
                                    };
                                    service.emit_track_changed(track.as_ref());
                                    service.emit_state();
                                    service.persist_resume();
                                }
                            }
                            DecoderEvent::Failed { generation, reason } => {
                                let missing_tid = {
                                    let m = service.inner.lock();
                                    if m.active_generation == generation {
                                        m.current_track_id()
                                    } else {
                                        None
                                    }
                                };
                                if let Some(ref tid) = missing_tid {
                                    let track = {
                                        let guard = service.db.lock();
                                        guard.get_track_by_id(tid).ok().flatten()
                                    };
                                    if let Some(t) = track {
                                        if !Path::new(&t.path).is_file() {
                                            let changed = {
                                                let mut guard = service.db.lock();
                                                guard
                                                    .mark_track_path_missing(
                                                        &t.id,
                                                        "Track file became unavailable on disk.",
                                                    )
                                                    .unwrap_or(false)
                                            };
                                            if changed {
                                                service.emit_library_changed("track_unavailable", &t.id);
                                                service.emit_queue_changed();
                                            }
                                        }
                                    }
                                }

                                let should_emit = {
                                    let mut m = service.inner.lock();
                                    if m.active_generation == generation {
                                        m.state = PlaybackState::Error;
                                        m.error_message = Some(reason);
                                        true
                                    } else {
                                        false
                                    }
                                };
                                if should_emit {
                                    service.emit_state();
                                }
                            }
                            DecoderEvent::Ended { generation } => {
                                let (matches, completed_tid, has_next) = {
                                    let m = service.inner.lock();
                                    if m.active_generation != generation {
                                        (false, None, false)
                                    } else {
                                        (true, m.current_track_id(), m.next_index(false).is_some())
                                    }
                                };

                                if matches {
                                    if let Some(tid) = completed_tid {
                                        let pos_ms = service.engine.duration_ms();
                                        let guard = service.db.lock();
                                        let _ = guard.record_playback_history(&tid, pos_ms, true);
                                    }

                                    if has_next {
                                        let _ = service.advance_to_available(true, false);
                                    } else {
                                        {
                                            let mut m = service.inner.lock();
                                            m.state = PlaybackState::Completed;
                                        }
                                        service.engine.pause();
                                        service.emit_state();
                                        service.persist_resume();
                                    }
                                }
                            }
                        }
                    }

                    let is_playing = { service.inner.lock().state == PlaybackState::Playing };
                    if is_playing && last_pos_emit.elapsed() >= Duration::from_millis(250) {
                        if let Some(ref app) = *service.app_handle.lock() {
                            let _ = app.emit(
                                EVENT_PLAYBACK_POSITION,
                                PlaybackPositionPayload {
                                    position_ms: service.engine.position_ms(),
                                    duration_ms: service.engine.duration_ms(),
                                },
                            );
                        }
                        last_pos_emit = Instant::now();
                    }

                    if is_playing && last_persist.elapsed() >= Duration::from_secs(5) {
                        service.persist_resume();
                        last_persist = Instant::now();
                    }
                }
            });
    }

    pub fn status(&self) -> PlaybackStatus {
        let m = self.inner.lock();
        let dur = self.engine.duration_ms();
        let fallback_dur = if dur == 0 {
            m.current_track_id()
                .and_then(|id| self.db.lock().get_track_by_id(&id).ok().flatten())
                .and_then(|t| t.audio.duration_ms)
                .unwrap_or(0)
        } else {
            dur
        };

        PlaybackStatus {
            state: m.state,
            current_track_id: m.current_track_id(),
            queue_index: m.current_index,
            explicit_queue_indices: m.explicit_indices(),
            position_ms: self.engine.position_ms(),
            duration_ms: fallback_dur,
            volume: self.engine.volume(),
            is_muted: self.engine.is_muted(),
            repeat_mode: m.repeat_mode,
            shuffle: m.shuffle,
            output_sample_rate_hz: self.engine.output_sample_rate_hz(),
            output_channels: self.engine.output_channels(),
            error_message: m.error_message.clone().or_else(|| self.engine.output_error()),
        }
    }

    pub fn queue_tracks(&self) -> Vec<TrackRow> {
        let ids = self.inner.lock().queue.clone();
        let db = self.db.lock();
        ids.into_iter()
            .filter_map(|id| db.get_track_by_id(&id).ok().flatten())
            .collect()
    }

    pub fn play_track(
        &self,
        track_id: &str,
        queue_track_ids: Option<Vec<String>>,
    ) -> Result<PlaybackStatus, SpotError> {
        let clicked_track = {
            let db = self.db.lock();
            db.get_track_by_id(track_id)?
        };
        let Some(clicked_track) = clicked_track else {
            return Err(SpotError::not_found(
                "Track not found in library.",
                "This track was removed from Spot's local index.",
                "Choose another track or rescan your Song Space folders.",
            ));
        };

        self.verify_track_playable_or_mark_missing(&clicked_track)?;

        let filtered_queue_ids = queue_track_ids.map(|ids| {
            let db = self.db.lock();
            ids.into_iter()
                .filter(|id| {
                    if id == track_id {
                        return true;
                    }
                    db.get_track_by_id(id)
                        .ok()
                        .flatten()
                        .map(|t| t.availability == TrackAvailability::Available && Path::new(&t.path).is_file())
                        .unwrap_or(false)
                })
                .collect::<Vec<String>>()
        });

        let active_idx = {
            let mut m = self.inner.lock();
            m.sync_explicit_len();
            let preserved_explicit = m.extract_preserved_explicit(track_id);

            let (combined, idx) = if let Some(new_q) = filtered_queue_ids {
                if let Some(pos) = new_q.iter().position(|id| id == track_id) {
                    let mut items = Vec::with_capacity(new_q.len() + preserved_explicit.len());
                    for id in &new_q[..pos] {
                        items.push((id.clone(), false));
                    }
                    let cur_idx = items.len();
                    items.push((track_id.to_string(), false));
                    for id in preserved_explicit {
                        items.push((id, true));
                    }
                    for id in &new_q[pos + 1..] {
                        items.push((id.clone(), false));
                    }
                    (items, cur_idx)
                } else {
                    let mut items = Vec::with_capacity(1 + preserved_explicit.len() + new_q.len());
                    items.push((track_id.to_string(), false));
                    for id in preserved_explicit {
                        items.push((id, true));
                    }
                    for id in new_q {
                        items.push((id, false));
                    }
                    (items, 0)
                }
            } else {
                let mut items = Vec::with_capacity(1 + preserved_explicit.len());
                items.push((track_id.to_string(), false));
                for id in preserved_explicit {
                    items.push((id, true));
                }
                (items, 0)
            };

            m.set_queue_with_explicit(combined, Some(idx));
            idx
        };

        self.persist_queue();
        self.persist_resume();
        self.emit_queue_changed();
        self.play_index(active_idx, 0)
    }

    pub fn play_index(&self, index: usize, start_pos_ms: u64) -> Result<PlaybackStatus, SpotError> {
        let track_id = {
            let mut m = self.inner.lock();
            if index >= m.queue.len() {
                return Err(SpotError::not_found(
                    "Queue item not found.",
                    format!("Queue index {} is out of range.", index),
                    "Select another track from your library.",
                ));
            }
            m.sync_explicit_len();
            m.queue_explicit[index] = false;
            m.queue[index].clone()
        };

        let track = {
            let db = self.db.lock();
            db.get_track_by_id(&track_id)?
        };
        let Some(track) = track else {
            self.reconcile_queue_with_db();
            return Err(SpotError::not_found(
                "Track not found in library.",
                "This track was removed from Spot's local index.",
                "Choose another track or rescan your Song Space folders.",
            ));
        };

        if let Err(err) = self.verify_track_playable_or_mark_missing(&track) {
            return Err(err);
        }

        // Commit active index & playing state only after verifying the file is available
        {
            let mut m = self.inner.lock();
            m.current_index = Some(index);
            m.state = PlaybackState::Playing;
            m.error_message = None;
            let gen = self.engine.play_file(Path::new(&track.path), start_pos_ms, false);
            m.active_generation = gen;
        }
        self.emit_track_changed(Some(&track));
        self.emit_state();

        Ok(self.status())
    }

    pub fn pause(&self) -> PlaybackStatus {
        self.engine.pause();
        {
            let mut m = self.inner.lock();
            if m.state == PlaybackState::Playing || m.state == PlaybackState::Loading {
                m.state = PlaybackState::Paused;
            }
        }
        self.persist_resume();
        self.emit_state();
        self.status()
    }

    pub fn resume(&self) -> Result<PlaybackStatus, SpotError> {
        let (idx, state, current_tid) = {
            let m = self.inner.lock();
            (m.current_index, m.state, m.current_track_id())
        };

        let (Some(index), Some(tid)) = (idx, current_tid) else {
            return Err(SpotError::not_found(
                "No track is loaded to play.",
                "The playback queue has no active track.",
                "Pick any track from Home, Search, or Library.",
            ));
        };

        let current_track = { self.db.lock().get_track_by_id(&tid)? };
        let Some(track) = current_track else {
            self.reconcile_queue_with_db();
            return Err(SpotError::not_found(
                "Track not found in library.",
                "This track was removed from Spot's local index.",
                "Choose another track or rescan your Song Space folders.",
            ));
        };

        if let Err(err) = self.verify_track_playable_or_mark_missing(&track) {
            self.engine.stop();
            self.reconcile_queue_with_db();
            return Err(err);
        }

        if self.engine.duration_ms() == 0 || state == PlaybackState::Idle || state == PlaybackState::Completed {
            let pos = if state == PlaybackState::Completed {
                0
            } else {
                let db = self.db.lock();
                db.load_playback_resume_state()
                    .map(|r| r.position_ms)
                    .unwrap_or(0)
            };
            return self.play_index(index, pos);
        }

        self.engine.resume();
        {
            let mut m = self.inner.lock();
            m.state = PlaybackState::Playing;
            m.error_message = None;
        }
        self.emit_state();
        Ok(self.status())
    }

    pub fn toggle_play_pause(&self) -> Result<PlaybackStatus, SpotError> {
        let state = self.inner.lock().state;
        if state == PlaybackState::Playing {
            Ok(self.pause())
        } else {
            self.resume()
        }
    }

    pub fn stop(&self) -> PlaybackStatus {
        self.engine.stop();
        {
            let mut m = self.inner.lock();
            m.state = PlaybackState::Idle;
            m.error_message = None;
        }
        self.persist_resume();
        self.emit_state();
        self.status()
    }

    pub fn seek(&self, position_ms: u64) -> Result<PlaybackStatus, SpotError> {
        if self.inner.lock().current_index.is_none() {
            return Err(SpotError::not_found(
                "No track is loaded to seek.",
                "Start playing a track first.",
                "Select a track from your library.",
            ));
        }
        self.engine.seek_ms(position_ms);
        self.persist_resume();
        self.emit_state();
        Ok(self.status())
    }

    fn advance_to_available(
        &self,
        step_forward: bool,
        manual: bool,
    ) -> Result<PlaybackStatus, SpotError> {
        let candidate_indices: Vec<usize> = {
            let m = self.inner.lock();
            if m.queue.is_empty() {
                return Ok(if manual { self.status() } else { self.stop() });
            }

            if step_forward {
                let first = match m.next_index(manual) {
                    Some(idx) => idx,
                    None => return Ok(if manual { self.stop() } else { self.stop() }),
                };
                if !manual && m.repeat_mode == RepeatMode::One {
                    vec![first]
                } else {
                    let len = m.queue.len();
                    let cur = m.current_index;
                    let mut order = Vec::with_capacity(len);
                    order.push(first);
                    if m.repeat_mode == RepeatMode::All || m.shuffle {
                        for offset in 1..len {
                            let idx = (first + offset) % len;
                            if Some(idx) != cur {
                                order.push(idx);
                            }
                        }
                    } else {
                        for idx in (first + 1)..len {
                            order.push(idx);
                        }
                    }
                    order
                }
            } else {
                let cur = m.current_index.unwrap_or(0);
                let mut order = Vec::with_capacity(m.queue.len());
                for idx in (0..cur).rev() {
                    order.push(idx);
                }
                if m.repeat_mode == RepeatMode::All {
                    for idx in (cur + 1..m.queue.len()).rev() {
                        order.push(idx);
                    }
                }
                if order.is_empty() && cur == 0 {
                    order.push(0);
                }
                order
            }
        };

        for idx in candidate_indices {
            if let Ok(status) = self.play_index(idx, 0) {
                return Ok(status);
            }
        }

        // No playable tracks remained in the queue direction
        self.engine.stop();
        {
            let mut m = self.inner.lock();
            m.state = if manual {
                PlaybackState::Idle
            } else {
                PlaybackState::Completed
            };
            m.error_message = Some(
                "Skipped unavailable tracks; no playable tracks remain in queue.".to_string(),
            );
        }
        self.persist_resume();
        self.emit_state();
        Ok(self.status())
    }

    pub fn next(&self) -> Result<PlaybackStatus, SpotError> {
        self.advance_to_available(true, true)
    }

    pub fn previous(&self) -> Result<PlaybackStatus, SpotError> {
        // If more than 3 seconds into track, restart track instead of jumping back
        if self.engine.position_ms() > 3000 {
            return self.seek(0);
        }
        self.advance_to_available(false, true)
    }

    pub fn set_volume(&self, volume: f32) -> PlaybackStatus {
        self.engine.set_volume(volume);
        self.persist_resume();
        self.emit_state();
        self.status()
    }

    pub fn toggle_mute(&self) -> PlaybackStatus {
        self.engine.set_muted(!self.engine.is_muted());
        self.persist_resume();
        self.emit_state();
        self.status()
    }

    pub fn set_repeat_mode(&self, mode: RepeatMode) -> PlaybackStatus {
        self.inner.lock().repeat_mode = mode;
        self.persist_resume();
        self.emit_state();
        self.status()
    }

    pub fn set_shuffle(&self, shuffle: bool) -> PlaybackStatus {
        self.inner.lock().shuffle = shuffle;
        self.persist_resume();
        self.emit_state();
        self.status()
    }

    pub fn list_devices(&self) -> Vec<AudioDeviceDescriptor> {
        self.engine.list_devices()
    }

    pub fn add_to_queue(&self, track_id: &str, play_next: bool) -> Result<(), SpotError> {
        let track = {
            let db = self.db.lock();
            db.get_track_by_id(track_id)?
        };
        let Some(track) = track else {
            return Err(SpotError::not_found(
                "Track not found in library.",
                "This track is not in Spot's local index.",
                "Rescan your Song Space folders.",
            ));
        };

        self.verify_track_playable_or_mark_missing(&track)?;

        {
            let mut m = self.inner.lock();
            m.sync_explicit_len();
            if play_next {
                let insert_at = m.current_index.map(|i| (i + 1).min(m.queue.len())).unwrap_or(0);
                m.queue.insert(insert_at, track_id.to_string());
                m.queue_explicit.insert(insert_at, true);
            } else if let Some(cur) = m.current_index {
                let mut insert_at = (cur + 1).min(m.queue.len());
                while insert_at < m.queue.len() && m.queue_explicit[insert_at] {
                    insert_at += 1;
                }
                m.queue.insert(insert_at, track_id.to_string());
                m.queue_explicit.insert(insert_at, true);
            } else {
                m.queue.push(track_id.to_string());
                m.queue_explicit.push(true);
            }
        }
        self.persist_queue();
        self.persist_resume();
        self.emit_queue_changed();
        self.emit_state();
        Ok(())
    }

    pub fn remove_from_queue(&self, index: usize) {
        {
            let mut m = self.inner.lock();
            m.sync_explicit_len();
            if index < m.queue.len() {
                m.queue.remove(index);
                m.queue_explicit.remove(index);
                if let Some(cur) = m.current_index {
                    if index < cur {
                        m.current_index = Some(cur - 1);
                    } else if index == cur {
                        if m.queue.is_empty() {
                            m.current_index = None;
                        } else if cur >= m.queue.len() {
                            m.current_index = Some(m.queue.len() - 1);
                        }
                    }
                }
            }
        }
        self.persist_queue();
        self.persist_resume();
        self.emit_queue_changed();
        self.emit_state();
    }

    pub fn reorder_queue(&self, from_index: usize, to_index: usize) {
        {
            let mut m = self.inner.lock();
            m.sync_explicit_len();
            if from_index < m.queue.len() && to_index < m.queue.len() && from_index != to_index {
                let item = m.queue.remove(from_index);
                let exp = m.queue_explicit.remove(from_index);
                m.queue.insert(to_index, item);
                m.queue_explicit.insert(to_index, exp);
                if let Some(cur) = m.current_index {
                    m.current_index = if cur == from_index {
                        Some(to_index)
                    } else if from_index < cur && to_index >= cur {
                        Some(cur - 1)
                    } else if from_index > cur && to_index <= cur {
                        Some(cur + 1)
                    } else {
                        Some(cur)
                    };
                }
            }
        }
        self.persist_queue();
        self.persist_resume();
        self.emit_queue_changed();
        self.emit_state();
    }

    /// Clears queued Up Next tracks while preserving the currently playing/paused track cleanly.
    pub fn clear_queue(&self) {
        let cleared_to_empty = {
            let mut m = self.inner.lock();
            if let Some(cur_id) = m.current_track_id() {
                if m.state != PlaybackState::Idle {
                    m.queue = vec![cur_id];
                    m.queue_explicit = vec![false];
                    m.current_index = Some(0);
                    false
                } else {
                    m.queue.clear();
                    m.queue_explicit.clear();
                    m.current_index = None;
                    m.error_message = None;
                    true
                }
            } else {
                m.queue.clear();
                m.queue_explicit.clear();
                m.current_index = None;
                m.state = PlaybackState::Idle;
                m.error_message = None;
                true
            }
        };

        if cleared_to_empty {
            self.engine.stop();
        }
        self.persist_queue();
        self.persist_resume();
        self.emit_queue_changed();
        if cleared_to_empty {
            self.emit_track_changed(None);
        }
        self.emit_state();
    }

    /// Stops playback and resets queue, current track, repeat, shuffle, and active generation
    /// without persisting state (used when wiping the app profile).
    pub fn reset_for_profile_clear(&self) {
        self.engine.stop();
        {
            let mut m = self.inner.lock();
            m.queue.clear();
            m.queue_explicit.clear();
            m.current_index = None;
            m.state = PlaybackState::Idle;
            m.repeat_mode = RepeatMode::Off;
            m.shuffle = false;
            m.active_generation = m.active_generation.wrapping_add(1);
            m.error_message = None;
        }
        self.emit_queue_changed();
        self.emit_track_changed(None);
        self.emit_state();
    }

    /// Synchronizes live playback queue and active track against indexed tracks.
    /// Any track deleted from the database is stripped from the queue; if the active
    /// playing/paused track was deleted, playback stops and current_track resets to None.
    pub fn reconcile_queue_with_db(&self) {
        let (old_queue, prev_current_id) = {
            let m = self.inner.lock();
            (m.queue.clone(), m.current_track_id())
        };

        let (existing_ids, active_became_unavailable) = {
            let db = self.db.lock();
            let mut set = std::collections::HashSet::new();
            for id in &old_queue {
                if db.get_track_by_id(id).ok().flatten().is_some() {
                    set.insert(id.clone());
                }
            }
            let mut active_bad = false;
            if let Some(ref cur) = prev_current_id {
                if let Some(cur_row) = db.get_track_by_id(cur).ok().flatten() {
                    set.insert(cur.clone());
                    if cur_row.availability != TrackAvailability::Available
                        || !Path::new(&cur_row.path).is_file()
                    {
                        active_bad = true;
                    }
                }
            }
            (set, active_bad)
        };

        let new_queue: Vec<String> = old_queue
            .iter()
            .filter(|id| existing_ids.contains(*id))
            .cloned()
            .collect();

        let queue_changed = new_queue != old_queue;
        let active_removed = prev_current_id
            .as_ref()
            .map(|id| !existing_ids.contains(id))
            .unwrap_or(false)
            || active_became_unavailable;

        if !queue_changed && !active_removed {
            if !new_queue.is_empty() {
                self.emit_queue_changed();
            }
            return;
        }

        if active_removed {
            self.engine.stop();
        }

        {
            let mut m = self.inner.lock();
            m.sync_explicit_len();
            let old_cur_idx = m.current_index;
            let mut paired = Vec::with_capacity(new_queue.len());
            let mut new_cur_idx = None;
            for (idx, id) in m.queue.iter().enumerate() {
                if existing_ids.contains(id) {
                    if old_cur_idx == Some(idx) {
                        new_cur_idx = Some(paired.len());
                    }
                    let exp = m.queue_explicit.get(idx).copied().unwrap_or(false);
                    paired.push((id.clone(), exp));
                }
            }
            if active_removed {
                m.set_queue_with_explicit(paired, None);
                m.state = PlaybackState::Idle;
                m.error_message = None;
                m.active_generation = m.active_generation.wrapping_add(1);
            } else {
                m.set_queue_with_explicit(paired, new_cur_idx);
            }
        }

        if queue_changed || !new_queue.is_empty() {
            self.persist_queue();
            self.emit_queue_changed();
        }
        self.persist_resume();
        if active_removed {
            self.emit_track_changed(None);
        }
        if queue_changed || active_removed {
            self.emit_state();
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::library::scanner::LibraryScanner;
    use crate::persistence::database::Database;
    use std::collections::HashMap;
    use std::sync::Arc;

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
        std::fs::write(path, buf).unwrap();
    }

    #[test]
    fn reconcile_queue_with_db_removes_deleted_tracks_and_stops_active() {
        let root = std::env::temp_dir().join("spot_playback_reconcile_test");
        let _ = std::fs::remove_dir_all(&root);
        std::fs::create_dir_all(&root).unwrap();
        let f1 = root.join("One.wav");
        let f2 = root.join("Two.wav");
        write_wav(&f1);
        write_wav(&f2);

        let mut db = Database::open_in_memory().unwrap();
        let src = db.add_library_source(&root).unwrap();
        let scanner = LibraryScanner::new();
        let out = scanner.scan_sources(&[(src.id.clone(), root.clone())], &HashMap::new(), |_| {});
        db.apply_scan_outcome("job1", &[src.id], &out).unwrap();

        let tracks = db
            .query_tracks(&crate::persistence::library_repo::TrackQueryFilter {
                sort_by: Some("title".to_string()),
                order: Some("asc".to_string()),
                availability: None,
                source_id: None,
                format: None,
                favorites_only: None,
                limit: None,
                offset: None,
            })
            .unwrap();
        let t1_id = tracks[0].id.clone();
        let t2_id = tracks[1].id.clone();
        let shared_db = Arc::new(Mutex::new(db));
        let svc = PlaybackService::new_headless(shared_db.clone());

        {
            let mut m = svc.inner.lock();
            m.queue = vec![t1_id.clone(), t2_id.clone()];
            m.current_index = Some(0);
            m.state = PlaybackState::Playing;
        }

        // Delete active track t1 from library index
        shared_db.lock().remove_track_from_library(&t1_id).unwrap();
        svc.reconcile_queue_with_db();

        let status = svc.status();
        assert_eq!(status.state, PlaybackState::Idle);
        assert_eq!(status.current_track_id, None);
        assert_eq!(svc.queue_tracks().len(), 1);
        assert_eq!(svc.queue_tracks()[0].id, t2_id);
        assert!(svc.resume().is_err());

        drop(svc);
        let _ = std::fs::remove_dir_all(&root);
    }

    #[test]
    fn queue_model_handles_repeat_modes_and_bounds() {
        let mut model = QueueStateModel {
            queue: vec!["a".into(), "b".into(), "c".into()],
            current_index: Some(2),
            repeat_mode: RepeatMode::Off,
            ..Default::default()
        };
        assert_eq!(model.next_index(false), None);

        model.repeat_mode = RepeatMode::All;
        assert_eq!(model.next_index(false), Some(0));

        model.repeat_mode = RepeatMode::One;
        model.current_index = Some(0);
        assert_eq!(model.next_index(false), Some(0));
        assert_eq!(model.next_index(true), Some(1)); // manual next advances past Repeat One!
    }

    #[test]
    fn clear_queue_preserves_now_playing_and_drops_up_next() {
        let root = std::env::temp_dir().join("spot_clear_queue_preserve_test");
        let _ = std::fs::remove_dir_all(&root);
        std::fs::create_dir_all(&root).unwrap();
        let f1 = root.join("One.wav");
        let f2 = root.join("Two.wav");
        write_wav(&f1);
        write_wav(&f2);

        let mut db = Database::open_in_memory().unwrap();
        let src = db.add_library_source(&root).unwrap();
        let scanner = LibraryScanner::new();
        let out = scanner.scan_sources(&[(src.id.clone(), root.clone())], &HashMap::new(), |_| {});
        db.apply_scan_outcome("job_clear", &[src.id], &out).unwrap();

        let tracks = db
            .query_tracks(&crate::persistence::library_repo::TrackQueryFilter {
                sort_by: Some("title".to_string()),
                order: Some("asc".to_string()),
                availability: None,
                source_id: None,
                format: None,
                favorites_only: None,
                limit: None,
                offset: None,
            })
            .unwrap();
        let t1_id = tracks[0].id.clone();
        let t2_id = tracks[1].id.clone();
        let shared_db = Arc::new(Mutex::new(db));
        let svc = PlaybackService::new_headless(shared_db);

        {
            let mut m = svc.inner.lock();
            m.queue = vec![t1_id.clone(), t2_id.clone()];
            m.current_index = Some(0);
            m.state = PlaybackState::Playing;
        }

        svc.clear_queue();

        let status = svc.status();
        assert_eq!(status.state, PlaybackState::Playing);
        assert_eq!(status.current_track_id, Some(t1_id.clone()));
        assert_eq!(status.queue_index, Some(0));
        assert!(status.explicit_queue_indices.is_empty());
        assert_eq!(svc.queue_tracks().len(), 1);
        assert_eq!(svc.queue_tracks()[0].id, t1_id);

        drop(svc);
        let _ = std::fs::remove_dir_all(&root);
    }

    #[test]
    fn priority_explicit_queue_stays_ahead_of_context_and_exposes_exact_index() {
        let root = std::env::temp_dir().join("spot_priority_queue_context_test");
        let _ = std::fs::remove_dir_all(&root);
        std::fs::create_dir_all(&root).unwrap();
        let f1 = root.join("01_Alpha.wav");
        let f2 = root.join("02_Beta.wav");
        let f3 = root.join("03_Gamma.wav");
        let f4 = root.join("04_Delta.wav");
        write_wav(&f1);
        write_wav(&f2);
        write_wav(&f3);
        write_wav(&f4);

        let mut db = Database::open_in_memory().unwrap();
        let src = db.add_library_source(&root).unwrap();
        let scanner = LibraryScanner::new();
        let out = scanner.scan_sources(&[(src.id.clone(), root.clone())], &HashMap::new(), |_| {});
        db.apply_scan_outcome("job_prio", &[src.id], &out).unwrap();

        let tracks = db
            .query_tracks(&crate::persistence::library_repo::TrackQueryFilter {
                sort_by: Some("title".to_string()),
                order: Some("asc".to_string()),
                availability: None,
                source_id: None,
                format: None,
                favorites_only: None,
                limit: None,
                offset: None,
            })
            .unwrap();
        let id1 = tracks[0].id.clone();
        let id2 = tracks[1].id.clone();
        let id3 = tracks[2].id.clone();
        let id4 = tracks[3].id.clone();

        let shared_db = Arc::new(Mutex::new(db));
        let svc = PlaybackService::new_headless(shared_db);

        // Start context playback on [id1, id2, id3]
        svc.play_track(&id1, Some(vec![id1.clone(), id2.clone(), id3.clone()]))
            .unwrap();
        // Add to Queue (id4) and Play Next (id3): explicit tracks go ahead of context [id2, id3]
        svc.add_to_queue(&id4, false).unwrap();
        svc.add_to_queue(&id3, true).unwrap();

        let q_ids: Vec<String> = svc.queue_tracks().into_iter().map(|t| t.id).collect();
        assert_eq!(q_ids, vec![id1.clone(), id3.clone(), id4.clone(), id2.clone(), id3.clone()]);
        let st = svc.status();
        assert_eq!(st.queue_index, Some(0));
        assert_eq!(st.explicit_queue_indices, vec![1, 2]);

        // Switching context to play id2 keeps preserved explicit [id3, id4] ahead of context [id3]
        svc.play_track(&id2, Some(vec![id2.clone(), id3.clone()]))
            .unwrap();
        let q_after_ctx: Vec<String> = svc.queue_tracks().into_iter().map(|t| t.id).collect();
        assert_eq!(q_after_ctx, vec![id2.clone(), id3.clone(), id4.clone(), id3.clone()]);
        let st2 = svc.status();
        assert_eq!(st2.queue_index, Some(0));
        assert_eq!(st2.explicit_queue_indices, vec![1, 2]);

        // Advance to explicit index 1 (duplicate id3): status tracks exact index 1 & clears its explicit flag
        let st3 = svc.play_index(1, 0).unwrap();
        assert_eq!(st3.queue_index, Some(1));
        assert_eq!(st3.explicit_queue_indices, vec![2]);

        drop(svc);
        let _ = std::fs::remove_dir_all(&root);
    }

    #[test]
    fn headless_playback_service_drops_cleanly_without_audio_hardware() {
        let db = Arc::new(Mutex::new(Database::open_in_memory().unwrap()));
        let svc = PlaybackService::new_headless(db);
        let weak = Arc::downgrade(&svc);
        assert_eq!(svc.status().state, PlaybackState::Idle);
        drop(svc);
        assert!(weak.upgrade().is_none());
    }

    #[test]
    fn unavailable_tracks_cannot_play_or_queue_and_next_auto_skips() {
        let root = std::env::temp_dir().join("spot_unavailable_playback_guard_test");
        let _ = std::fs::remove_dir_all(&root);
        std::fs::create_dir_all(&root).unwrap();
        let f1 = root.join("01_Keep.wav");
        let f2 = root.join("02_Gone.wav");
        let f3 = root.join("03_NextKeep.wav");
        write_wav(&f1);
        write_wav(&f2);
        write_wav(&f3);

        let mut db = Database::open_in_memory().unwrap();
        let src = db.add_library_source(&root).unwrap();
        let scanner = LibraryScanner::new();
        let out = scanner.scan_sources(&[(src.id.clone(), root.clone())], &HashMap::new(), |_| {});
        db.apply_scan_outcome("job_unavail", &[src.id], &out).unwrap();

        let tracks = db
            .query_tracks(&crate::persistence::library_repo::TrackQueryFilter {
                sort_by: Some("title".to_string()),
                order: Some("asc".to_string()),
                availability: None,
                source_id: None,
                format: None,
                favorites_only: None,
                limit: None,
                offset: None,
            })
            .unwrap();
        let id1 = tracks[0].id.clone();
        let id2 = tracks[1].id.clone();
        let id3 = tracks[2].id.clone();

        let shared_db = Arc::new(Mutex::new(db));
        let svc = PlaybackService::new_headless(shared_db.clone());

        // Queue [id1, id2, id3] starting at id1
        svc.play_track(&id1, Some(vec![id1.clone(), id2.clone(), id3.clone()]))
            .unwrap();

        // Delete id2 on disk while it sits next in Queue
        std::fs::remove_file(&f2).unwrap();

        // Trying to queue deleted id2 must fail AND mark id2 Missing in DB
        assert!(svc.add_to_queue(&id2, false).is_err());
        assert_eq!(
            shared_db.lock().get_track_by_id(&id2).unwrap().unwrap().availability,
            TrackAvailability::Missing
        );

        // Trying to directly play id2 must also be refused
        assert!(svc.play_track(&id2, None).is_err());

        // Calling next() skips unavailable id2 and plays id3 seamlessly
        let next_status = svc.next().unwrap();
        assert_eq!(next_status.current_track_id.as_deref(), Some(id3.as_str()));
        assert_eq!(next_status.state, PlaybackState::Playing);

        // Deleting currently active id3 and reconciling stops active playback cleanly
        std::fs::remove_file(&f3).unwrap();
        shared_db.lock().reconcile_library_availability().unwrap();
        svc.reconcile_queue_with_db();
        assert_eq!(svc.status().state, PlaybackState::Idle);
        assert!(svc.resume().is_err());

        drop(svc);
        let _ = std::fs::remove_dir_all(&root);
    }
}
