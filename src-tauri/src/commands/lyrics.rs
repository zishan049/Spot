use crate::app_state::AppState;
use crate::domain::lyrics::{LyricsDocument, TranscriberModelId, TranscriberStatus};
use crate::errors::{SpotError, SpotErrorCode};
use crate::events::{
    BatchTranscribeProgressPayload, TranscriberProgressPayload, EVENT_TRANSCRIBER_BATCH_PROGRESS,
    EVENT_TRANSCRIBER_PROGRESS,
};
use crate::library::lyrics::transcriber::models::{
    build_transcriber_status, delete_whisper_model, ensure_whisper_engine, ensure_whisper_model,
    is_model_installed, parse_model_id_str, prune_unused_whisper_models,
    resolve_effective_model_id,
};
use crate::library::lyrics::transcriber::runner::{
    kill_process_by_pid, ERR_TRANSCRIPTION_CANCELLED,
};
use crate::library::lyrics::transcriber::{
    transcribe_audio_to_lyric_track, TranscribeAudioOutcome,
};
use crate::library::lyrics::transcriber::waveform::{
    build_waveform_cache_key, clear_waveform_cache, extract_audio_waveform, load_cached_waveform,
    save_cached_waveform,
};
use crate::persistence::library_repo::TrackQueryFilter;
use crate::services::lyrics_service::{
    export_track_lyrics_to_lrc, get_or_resolve_track_lyrics, save_no_lyrics_detected,
    save_transcribed_track_lyrics, update_track_lyrics_offset,
};
use parking_lot::Mutex;
use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::atomic::Ordering;
use std::sync::OnceLock;
use std::time::Duration;
use tauri::{AppHandle, Emitter, State};

static WAVEFORM_CACHE: OnceLock<Mutex<HashMap<String, Vec<f32>>>> = OnceLock::new();

fn waveform_cache() -> &'static Mutex<HashMap<String, Vec<f32>>> {
    WAVEFORM_CACHE.get_or_init(|| Mutex::new(HashMap::new()))
}

pub(crate) fn clear_waveform_memory_cache() {
    waveform_cache().lock().clear();
}

#[tauri::command]
pub async fn get_track_waveform(
    state: State<'_, AppState>,
    track_id: String,
    bins: Option<usize>,
) -> Result<Vec<f32>, SpotError> {
    let target_bins = bins.unwrap_or(128).clamp(16, 256);

    let audio_path: PathBuf = {
        let db = state.db.lock();
        let track = db.get_track_by_id(&track_id)?.ok_or_else(|| {
            SpotError::not_found(
                "Track not found in Spot's library index.",
                format!("No indexed track exists with ID {}.", track_id),
                "Rescan your Song Space folders if the file was moved.",
            )
        })?;
        PathBuf::from(track.path)
    };

    let cache_key = build_waveform_cache_key(&track_id, &audio_path, target_bins);
    if let Some(cached) = waveform_cache().lock().get(&cache_key).cloned() {
        return Ok(cached);
    }

    let waveforms_dir = state.waveforms_dir.clone();
    let disk_key = cache_key.clone();
    let peaks = tauri::async_runtime::spawn_blocking(move || -> Result<Vec<f32>, String> {
        if let Some(disk_cached) = load_cached_waveform(&waveforms_dir, &disk_key, target_bins) {
            return Ok(disk_cached);
        }
        let computed = extract_audio_waveform(&audio_path, target_bins)?;
        let _ = save_cached_waveform(&waveforms_dir, &disk_key, &computed);
        Ok(computed)
    })
    .await
    .map_err(|e| {
        SpotError::new(
            SpotErrorCode::InternalError,
            "Waveform extraction task failed.",
            e.to_string(),
            "Try reloading the track.",
            true,
        )
    })?
    .map_err(|e| {
        SpotError::new(
            SpotErrorCode::MetadataReadError,
            "Could not extract waveform for this audio file.",
            e,
            "Verify the audio file is readable.",
            true,
        )
    })?;

    let mut cache = waveform_cache().lock();
    if cache.len() >= 64 {
        cache.clear();
    }
    cache.insert(cache_key, peaks.clone());
    Ok(peaks)
}

#[tauri::command]
pub fn clear_waveform_cache_cmd(state: State<'_, AppState>) -> Result<usize, SpotError> {
    waveform_cache().lock().clear();
    clear_waveform_cache(&state.waveforms_dir).map_err(|e| {
        SpotError::new(
            SpotErrorCode::IoError,
            "Spot could not clear the waveform cache.",
            e,
            "Close any conflicting apps and try again.",
            true,
        )
    })
}

#[tauri::command]
pub fn get_track_lyrics(
    state: State<'_, AppState>,
    track_id: String,
) -> Result<LyricsDocument, SpotError> {
    let db = state.db.lock();
    let ldb = state.lyrics_db.lock();
    get_or_resolve_track_lyrics(&db, &ldb, &track_id, false)
}

#[tauri::command]
pub fn rescan_track_lyrics(
    state: State<'_, AppState>,
    track_id: String,
) -> Result<LyricsDocument, SpotError> {
    let db = state.db.lock();
    let ldb = state.lyrics_db.lock();
    get_or_resolve_track_lyrics(&db, &ldb, &track_id, true)
}

#[tauri::command]
pub fn set_lyrics_offset(
    state: State<'_, AppState>,
    track_id: String,
    offset_ms: i64,
) -> Result<LyricsDocument, SpotError> {
    let db = state.db.lock();
    let ldb = state.lyrics_db.lock();
    update_track_lyrics_offset(&db, &ldb, &track_id, offset_ms)
}

#[tauri::command]
pub fn export_lyrics_lrc(
    state: State<'_, AppState>,
    track_id: String,
) -> Result<String, SpotError> {
    let db = state.db.lock();
    let ldb = state.lyrics_db.lock();
    export_track_lyrics_to_lrc(&db, &ldb, &track_id)
}

pub(crate) fn preempt_transcription_flags(
    transcribe_generation: &std::sync::atomic::AtomicU64,
    active_transcribe_pid: &Mutex<Option<u32>>,
    is_transcribing: &std::sync::atomic::AtomicBool,
    batch_transcribe_cancel: &std::sync::atomic::AtomicBool,
    batch_transcribe_pid: &Mutex<Option<u32>>,
    is_batch_transcribing: &std::sync::atomic::AtomicBool,
) {
    transcribe_generation.fetch_add(1, Ordering::SeqCst);
    if let Some(pid) = active_transcribe_pid.lock().take() {
        kill_process_by_pid(pid);
    }
    batch_transcribe_cancel.store(true, Ordering::SeqCst);
    if let Some(pid) = batch_transcribe_pid.lock().take() {
        kill_process_by_pid(pid);
    }

    for _ in 0..25 {
        if !is_transcribing.load(Ordering::SeqCst)
            && !is_batch_transcribing.load(Ordering::SeqCst)
        {
            break;
        }
        std::thread::sleep(Duration::from_millis(20));
    }
    is_transcribing.store(false, Ordering::SeqCst);
}

fn preempt_active_transcription(state: &AppState) {
    preempt_transcription_flags(
        &state.transcribe_generation,
        &state.active_transcribe_pid,
        &state.is_transcribing,
        &state.batch_transcribe_cancel,
        &state.batch_transcribe_pid,
        &state.is_batch_transcribing,
    );
}

#[tauri::command]
pub fn get_transcriber_status(state: State<'_, AppState>) -> TranscriberStatus {
    let busy = state.is_preparing_model.load(Ordering::SeqCst)
        || state.is_transcribing.load(Ordering::SeqCst);
    build_transcriber_status(&state.models_dir, busy)
}

#[tauri::command]
pub fn cancel_track_transcription(state: State<'_, AppState>) {
    state.transcribe_generation.fetch_add(1, Ordering::SeqCst);
    if let Some(pid) = state.active_transcribe_pid.lock().take() {
        kill_process_by_pid(pid);
    }
    state.is_transcribing.store(false, Ordering::SeqCst);
}

#[tauri::command]
pub async fn ensure_auto_transcriber_ready(
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<TranscriberStatus, SpotError> {
    let models_dir = state.models_dir.clone();
    let busy = state.is_preparing_model.load(Ordering::SeqCst)
        || state.is_transcribing.load(Ordering::SeqCst);
    let current = build_transcriber_status(&models_dir, busy);
    let (auto_transcribe, gpu_only, preferred_model) = {
        let db = state.db.lock();
        db.load_app_settings()
            .map(|s| {
                (
                    s.auto_transcribe_lyrics,
                    s.gpu_only_transcription,
                    s.transcribe_model
                        .as_deref()
                        .and_then(parse_model_id_str),
                )
            })
            .unwrap_or((false, true, None))
    };
    if !auto_transcribe {
        return Ok(current);
    }
    let target_model = preferred_model.unwrap_or(current.recommended_model);
    let fast_scan_ready = target_model == TranscriberModelId::TinyQ5_1
        || is_model_installed(&models_dir, TranscriberModelId::TinyQ5_1);
    let runtime_matches = !gpu_only || current.gpu_backend == "cuda" || current.gpu_backend == "vulkan";
    if current.engine_installed
        && runtime_matches
        && is_model_installed(&models_dir, target_model)
        && fast_scan_ready
    {
        let pruned = prune_unused_whisper_models(&models_dir, target_model).unwrap_or(0);
        return Ok(if pruned > 0 {
            let busy_now = state.is_preparing_model.load(Ordering::SeqCst)
                || state.is_transcribing.load(Ordering::SeqCst);
            build_transcriber_status(&models_dir, busy_now)
        } else {
            current
        });
    }
    download_transcriber_model(app, state, target_model).await
}

#[tauri::command]
pub async fn download_transcriber_model(
    app: AppHandle,
    state: State<'_, AppState>,
    model_id: TranscriberModelId,
) -> Result<TranscriberStatus, SpotError> {
    if state
        .is_preparing_model
        .compare_exchange(false, true, Ordering::SeqCst, Ordering::SeqCst)
        .is_err()
    {
        return Err(SpotError::new(
            SpotErrorCode::ConflictError,
            "Another model download is already running.",
            "Only one model downloads at a time.",
            "Wait for the current download to finish and try again.",
            true,
        ));
    }

    preempt_active_transcription(&state);

    let gpu_only = {
        let db = state.db.lock();
        db.load_app_settings()
            .map(|s| s.gpu_only_transcription)
            .unwrap_or(true)
    };
    let models_dir = state.models_dir.clone();
    let busy_flag = state.is_preparing_model.clone();
    let app_handle = app.clone();

    let res = tauri::async_runtime::spawn_blocking(move || {
        let emit_prog = |stage: &str, progress: u8, message: &str| {
            let _ = app_handle.emit(
                EVENT_TRANSCRIBER_PROGRESS,
                TranscriberProgressPayload {
                    track_id: None,
                    stage: stage.to_string(),
                    progress,
                    message: message.to_string(),
                },
            );
        };

        ensure_whisper_engine(&models_dir, gpu_only, |pct, msg| {
            emit_prog("downloading_engine", pct, msg)
        })
        .map_err(|e| {
            SpotError::new(
                SpotErrorCode::IoError,
                "Could not set up the fast lyrics engine.",
                e,
                "Make sure your graphics card drivers are up to date, or turn off 'Use graphics card only' in Settings.",
                true,
            )
        })?;

        let needs_fast_scanner = model_id != TranscriberModelId::TinyQ5_1
            && !is_model_installed(&models_dir, TranscriberModelId::TinyQ5_1);
        ensure_whisper_model(&models_dir, model_id, |pct, msg| {
            let mapped = if needs_fast_scanner {
                1 + ((u16::from(pct) * 87) / 100) as u8
            } else {
                pct
            };
            emit_prog("downloading_model", mapped, msg);
        })
        .map_err(|e| {
            SpotError::new(
                SpotErrorCode::IoError,
                "Could not download the lyrics model.",
                e,
                "Check your internet connection and free disk space.",
                true,
            )
        })?;

        if needs_fast_scanner {
            if let Err(err) = ensure_whisper_model(
                &models_dir,
                TranscriberModelId::TinyQ5_1,
                |pct, _| {
                    let mapped = 89 + ((u16::from(pct) * 10) / 100) as u8;
                    emit_prog(
                        "downloading_model",
                        mapped.min(99),
                        "Installing Fast Light scanner (~31 MB)...",
                    );
                },
            ) {
                log::warn!("Optional Fast Light scanner download skipped: {}", err);
            }
        }

        if let Err(err) = prune_unused_whisper_models(&models_dir, model_id) {
            log::warn!("Could not prune unused Whisper models: {}", err);
        }

        emit_prog("done", 100, "Lyrics model ready.");
        Ok::<_, SpotError>(build_transcriber_status(&models_dir, false))
    })
    .await;

    busy_flag.store(false, Ordering::SeqCst);

    match res {
        Ok(inner) => inner,
        Err(e) => Err(SpotError::new(
            SpotErrorCode::InternalError,
            "Model download failed unexpectedly.",
            e.to_string(),
            "Try downloading the model again in Settings.",
            true,
        )),
    }
}

#[tauri::command]
pub fn delete_transcriber_model(
    state: State<'_, AppState>,
    model_id: TranscriberModelId,
) -> Result<TranscriberStatus, SpotError> {
    if state.is_preparing_model.load(Ordering::SeqCst) {
        return Err(SpotError::new(
            SpotErrorCode::ConflictError,
            "Cannot remove model while a download is running.",
            "Wait for the active download to finish.",
            "Try again once complete.",
            true,
        ));
    }
    preempt_active_transcription(&state);
    delete_whisper_model(&state.models_dir, model_id).map_err(|e| {
        SpotError::new(
            SpotErrorCode::IoError,
            "Could not remove lyrics model file.",
            e,
            "Check permissions on the Spot models folder.",
            true,
        )
    })?;
    Ok(build_transcriber_status(&state.models_dir, false))
}

#[tauri::command]
pub async fn transcribe_track_lyrics(
    app: AppHandle,
    state: State<'_, AppState>,
    track_id: String,
    model_id: Option<TranscriberModelId>,
    language: Option<String>,
    force_full_scan: Option<bool>,
) -> Result<LyricsDocument, SpotError> {
    // Switching tracks immediately cancels any prior single-track transcription & kills its GPU child
    let my_gen = state.transcribe_generation.fetch_add(1, Ordering::SeqCst) + 1;
    if let Some(pid) = state.active_transcribe_pid.lock().take() {
        kill_process_by_pid(pid);
    }
    state.is_transcribing.store(true, Ordering::SeqCst);

    let (audio_path, gpu_only, target_lang, preferred_model) = {
        let db = state.db.lock();
        let track = match db.get_track_by_id(&track_id) {
            Ok(Some(t)) => t,
            Ok(None) => {
                if state.transcribe_generation.load(Ordering::SeqCst) == my_gen {
                    state.is_transcribing.store(false, Ordering::SeqCst);
                }
                return Err(SpotError::not_found(
                    "Track not found in Spot's library index.",
                    format!("No indexed track exists with ID {}.", track_id),
                    "Rescan your Song Space folders if the file was moved.",
                ));
            }
            Err(e) => {
                if state.transcribe_generation.load(Ordering::SeqCst) == my_gen {
                    state.is_transcribing.store(false, Ordering::SeqCst);
                }
                return Err(e);
            }
        };
        let settings = db.load_app_settings().unwrap_or_default();
        let target_lang = language
            .filter(|s| !s.trim().is_empty())
            .unwrap_or(settings.transcribe_language);
        let preferred = model_id.or_else(|| {
            settings
                .transcribe_model
                .as_deref()
                .and_then(parse_model_id_str)
        });
        (
            PathBuf::from(track.path),
            settings.gpu_only_transcription,
            target_lang,
            preferred,
        )
    };

    let selected_model = resolve_effective_model_id(&state.models_dir, preferred_model);
    let models_dir = state.models_dir.clone();
    let cache_dir = state.cache_dir.clone();
    let db_arc = state.db.clone();
    let ldb_arc = state.lyrics_db.clone();
    let gen_arc = state.transcribe_generation.clone();
    let active_pid_arc = state.active_transcribe_pid.clone();
    let tid = track_id.clone();
    let app_handle = app.clone();

    let skip_fast_scan = force_full_scan.unwrap_or(false);

    let res = tauri::async_runtime::spawn_blocking(move || {
        let is_cancelled = || gen_arc.load(Ordering::SeqCst) != my_gen;
        let outcome = transcribe_audio_to_lyric_track(
            &audio_path,
            &models_dir,
            &cache_dir,
            selected_model,
            &target_lang,
            gpu_only,
            skip_fast_scan,
            &active_pid_arc,
            is_cancelled,
            |stage, progress, message| {
                if !is_cancelled() {
                    let _ = app_handle.emit(
                        EVENT_TRANSCRIBER_PROGRESS,
                        TranscriberProgressPayload {
                            track_id: Some(tid.clone()),
                            stage: stage.to_string(),
                            progress,
                            message: message.to_string(),
                        },
                    );
                }
            },
        )
        .map_err(|e| {
            if e == ERR_TRANSCRIPTION_CANCELLED {
                SpotError::new(
                    SpotErrorCode::ScanCancelled,
                    "Transcription cleared on track change.",
                    "Track changed before transcription finished.",
                    "Transcription restarted for the new track.",
                    true,
                )
            } else {
                SpotError::new(
                    SpotErrorCode::MetadataReadError,
                    "Could not transcribe vocals on GPU.",
                    e,
                    "Ensure a compatible GPU runtime and model are available.",
                    true,
                )
            }
        })?;

        if is_cancelled() {
            return Err(SpotError::new(
                SpotErrorCode::ScanCancelled,
                "Transcription cleared on track change.",
                "Track changed before transcription finished.",
                "Transcription restarted for the new track.",
                true,
            ));
        }

        let db = db_arc.lock();
        let ldb = ldb_arc.lock();
        match outcome {
            TranscribeAudioOutcome::Lyrics(lyric_track) => {
                save_transcribed_track_lyrics(&db, &ldb, &tid, lyric_track)
            }
            TranscribeAudioOutcome::NoLyrics => save_no_lyrics_detected(&db, &ldb, &tid),
        }
    })
    .await;

    if state.transcribe_generation.load(Ordering::SeqCst) == my_gen {
        state.is_transcribing.store(false, Ordering::SeqCst);
    }

    match res {
        Ok(inner) => inner,
        Err(e) => Err(SpotError::new(
            SpotErrorCode::InternalError,
            "Audio transcription task failed unexpectedly.",
            e.to_string(),
            "Try transcribing the track again.",
            true,
        )),
    }
}

#[tauri::command]
pub fn get_batch_transcribe_status(
    state: State<'_, AppState>,
) -> Option<BatchTranscribeProgressPayload> {
    if !state.is_batch_transcribing.load(Ordering::SeqCst) {
        return None;
    }
    state.batch_transcribe_status.lock().clone()
}

#[tauri::command]
pub fn cancel_batch_transcribe(state: State<'_, AppState>) {
    state.batch_transcribe_cancel.store(true, Ordering::SeqCst);
    if let Some(pid) = state.batch_transcribe_pid.lock().take() {
        kill_process_by_pid(pid);
    }
}

#[tauri::command]
pub fn start_batch_transcribe_library(
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<(), SpotError> {
    if state
        .is_batch_transcribing
        .compare_exchange(false, true, Ordering::SeqCst, Ordering::SeqCst)
        .is_err()
    {
        return Err(SpotError::new(
            SpotErrorCode::ConflictError,
            "Batch library transcription is already running.",
            "Only one background library transcription job runs at a time.",
            "Wait for the current background transcription job to finish or cancel it.",
            true,
        ));
    }

    state.batch_transcribe_cancel.store(false, Ordering::SeqCst);

    let tracks_and_settings = {
        let db = state.db.lock();
        let list = db.query_tracks(&TrackQueryFilter {
            sort_by: Some("title".to_string()),
            order: Some("asc".to_string()),
            availability: Some("available".to_string()),
            source_id: None,
            format: None,
            favorites_only: None,
            limit: Some(10_000),
            offset: Some(0),
        })?;
        let settings = db.load_app_settings().unwrap_or_default();
        let preferred = settings
            .transcribe_model
            .as_deref()
            .and_then(parse_model_id_str);
        (
            list,
            settings.gpu_only_transcription,
            settings.transcribe_language,
            preferred,
        )
    };

    let (tracks, gpu_only, target_lang, preferred_model) = tracks_and_settings;
    let total = tracks.len();

    let db_arc = state.db.clone();
    let ldb_arc = state.lyrics_db.clone();
    let models_dir = state.models_dir.clone();
    let cache_dir = state.cache_dir.clone();
    let is_batch = state.is_batch_transcribing.clone();
    let cancel_flag = state.batch_transcribe_cancel.clone();
    let batch_pid = state.batch_transcribe_pid.clone();
    let batch_status = state.batch_transcribe_status.clone();
    let fg_busy = state.is_transcribing.clone();

    std::thread::Builder::new()
        .name("spot-batch-transcribe".to_string())
        .spawn(move || {
            let model_id = resolve_effective_model_id(&models_dir, preferred_model);
            let mut transcribed = 0usize;
            let mut skipped = 0usize;
            let mut failed = 0usize;

            let emit_batch = |processed: usize, title: &str, status: &str, t: usize, s: usize, f: usize| {
                let payload = BatchTranscribeProgressPayload {
                    processed,
                    total,
                    transcribed: t,
                    skipped: s,
                    failed: f,
                    current_title: title.to_string(),
                    status: status.to_string(),
                };
                *batch_status.lock() = Some(payload.clone());
                let _ = app.emit(EVENT_TRANSCRIBER_BATCH_PROGRESS, &payload);
            };

            emit_batch(0, "Preparing Auto Lyrics...", "running", 0, 0, 0);

            for (idx, track) in tracks.into_iter().enumerate() {
                if cancel_flag.load(Ordering::SeqCst) {
                    emit_batch(idx, "", "cancelled", transcribed, skipped, failed);
                    break;
                }

                // Yield cleanly while a foreground playing-track transcription is active
                while fg_busy.load(Ordering::SeqCst) && !cancel_flag.load(Ordering::SeqCst) {
                    std::thread::sleep(Duration::from_millis(250));
                }
                if cancel_flag.load(Ordering::SeqCst) {
                    emit_batch(idx, "", "cancelled", transcribed, skipped, failed);
                    break;
                }

                let already_processed = {
                    let db = db_arc.lock();
                    let ldb = ldb_arc.lock();
                    match get_or_resolve_track_lyrics(&db, &ldb, &track.id, false) {
                        Ok(doc) => !doc.tracks.is_empty() || doc.no_lyrics_detected,
                        Err(_) => false,
                    }
                };

                if already_processed {
                    skipped += 1;
                    emit_batch(
                        idx + 1,
                        &track.title,
                        "running",
                        transcribed,
                        skipped,
                        failed,
                    );
                    continue;
                }

                emit_batch(
                    idx,
                    &track.title,
                    "running",
                    transcribed,
                    skipped,
                    failed,
                );

                let audio_path = PathBuf::from(&track.path);
                let res = transcribe_audio_to_lyric_track(
                    &audio_path,
                    &models_dir,
                    &cache_dir,
                    model_id,
                    &target_lang,
                    gpu_only,
                    false,
                    &batch_pid,
                    || cancel_flag.load(Ordering::SeqCst),
                    |_, _, _| {},
                );

                match res {
                    Ok(TranscribeAudioOutcome::Lyrics(lyric_track)) => {
                        let db = db_arc.lock();
                        let ldb = ldb_arc.lock();
                        if save_transcribed_track_lyrics(&db, &ldb, &track.id, lyric_track).is_ok() {
                            transcribed += 1;
                        } else {
                            failed += 1;
                        }
                    }
                    Ok(TranscribeAudioOutcome::NoLyrics) => {
                        let db = db_arc.lock();
                        let ldb = ldb_arc.lock();
                        let _ = save_no_lyrics_detected(&db, &ldb, &track.id);
                        skipped += 1;
                    }
                    Err(e) if e == ERR_TRANSCRIPTION_CANCELLED => {
                        emit_batch(idx, "", "cancelled", transcribed, skipped, failed);
                        break;
                    }
                    Err(_) => {
                        failed += 1;
                    }
                }

                emit_batch(
                    idx + 1,
                    &track.title,
                    "running",
                    transcribed,
                    skipped,
                    failed,
                );
            }

            if !cancel_flag.load(Ordering::SeqCst) {
                emit_batch(total, "", "completed", transcribed, skipped, failed);
            }
            *batch_status.lock() = None;
            is_batch.store(false, Ordering::SeqCst);
        })
        .map_err(|e| {
            state.is_batch_transcribing.store(false, Ordering::SeqCst);
            SpotError::new(
                SpotErrorCode::InternalError,
                "Could not start background library transcription.",
                e.to_string(),
                "Try again.",
                true,
            )
        })?;

    Ok(())
}
