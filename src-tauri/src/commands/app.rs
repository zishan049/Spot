use crate::app_state::AppState;
use crate::commands::lyrics::{clear_waveform_memory_cache, preempt_transcription_flags};
use crate::domain::settings::AppSettings;
use crate::domain::track::LibraryStats;
use crate::errors::{SpotError, SpotErrorCode};
use crate::events::BatchTranscribeProgressPayload;
use crate::library::scanner::LibraryScanner;
use crate::persistence::database::Database;
use crate::persistence::lyrics_db::LyricsDatabase;
use parking_lot::Mutex;
use serde::Serialize;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::Arc;
use std::time::Duration;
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

#[derive(Debug, Clone)]
struct AppStorageDirs {
    data_dir: PathBuf,
    db_dir: PathBuf,
    cache_dir: PathBuf,
    artwork_dir: PathBuf,
    waveforms_dir: PathBuf,
    models_dir: PathBuf,
}

impl AppStorageDirs {
    fn from_state(state: &AppState) -> Self {
        Self {
            data_dir: state.data_dir.clone(),
            db_dir: state.db_dir.clone(),
            cache_dir: state.cache_dir.clone(),
            artwork_dir: state.artwork_dir.clone(),
            waveforms_dir: state.waveforms_dir.clone(),
            models_dir: state.models_dir.clone(),
        }
    }
}

fn collect_app_bootstrap(db: &Database, dirs: &AppStorageDirs) -> Result<AppBootstrap, SpotError> {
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
        data_dir: dirs.data_dir.to_string_lossy().to_string(),
        db_dir: dirs.db_dir.to_string_lossy().to_string(),
        cache_dir: dirs.cache_dir.to_string_lossy().to_string(),
        artwork_dir: dirs.artwork_dir.to_string_lossy().to_string(),
        waveforms_dir: dirs.waveforms_dir.to_string_lossy().to_string(),
        models_dir: dirs.models_dir.to_string_lossy().to_string(),
        offline_mode: true,
        os: std::env::consts::OS.to_string(),
    };

    Ok(AppBootstrap {
        settings,
        stats,
        health,
    })
}

fn wipe_directory_contents(dir: &Path) -> Result<(), SpotError> {
    if !dir.exists() {
        return Ok(());
    }
    let entries = std::fs::read_dir(dir).map_err(|e| {
        SpotError::new(
            SpotErrorCode::IoError,
            format!("Spot could not read directory {}.", dir.display()),
            e.to_string(),
            "Close any apps using Spot's data files and try resetting again.",
            true,
        )
    })?;

    for entry in entries.flatten() {
        let path = entry.path();
        let res = if path.is_dir() {
            std::fs::remove_dir_all(&path)
        } else {
            std::fs::remove_file(&path)
        };
        if let Err(err) = res {
            if err.kind() != std::io::ErrorKind::NotFound {
                return Err(SpotError::new(
                    SpotErrorCode::IoError,
                    "Spot could not clear its local cache or model storage.",
                    format!("{}: {}", path.display(), err),
                    "Wait for active downloads or scans to stop and try again.",
                    true,
                ));
            }
        }
    }
    Ok(())
}

struct ProfileResetContext {
    db: Arc<Mutex<Database>>,
    lyrics_db: Arc<Mutex<LyricsDatabase>>,
    scanner: Arc<LibraryScanner>,
    is_scanning: Arc<AtomicBool>,
    transcribe_generation: Arc<AtomicU64>,
    active_transcribe_pid: Arc<Mutex<Option<u32>>>,
    is_transcribing: Arc<AtomicBool>,
    batch_transcribe_cancel: Arc<AtomicBool>,
    batch_transcribe_pid: Arc<Mutex<Option<u32>>>,
    is_batch_transcribing: Arc<AtomicBool>,
    batch_transcribe_status: Arc<Mutex<Option<BatchTranscribeProgressPayload>>>,
    dirs: AppStorageDirs,
}

fn perform_profile_reset(ctx: ProfileResetContext) -> Result<AppBootstrap, SpotError> {
    // 1. Stop any running library scan before clearing database rows.
    ctx.scanner.cancel();
    for _ in 0..100 {
        if !ctx.is_scanning.load(Ordering::SeqCst) {
            break;
        }
        std::thread::sleep(Duration::from_millis(20));
    }

    // 2. Stop single or batch transcription processes cleanly.
    preempt_transcription_flags(
        &ctx.transcribe_generation,
        &ctx.active_transcribe_pid,
        &ctx.is_transcribing,
        &ctx.batch_transcribe_cancel,
        &ctx.batch_transcribe_pid,
        &ctx.is_batch_transcribing,
    );
    *ctx.batch_transcribe_status.lock() = None;

    // 3. Clear in-memory waveform cache and both SQLite databases in-place.
    clear_waveform_memory_cache();
    {
        let mut db = ctx.db.lock();
        db.reset_all_data()?;
    }
    {
        let ldb = ctx.lyrics_db.lock();
        ldb.clear_all()?;
    }

    // 4. Clear cached artwork, cached waveforms, and downloaded Whisper models/binaries.
    wipe_directory_contents(&ctx.dirs.cache_dir)?;
    wipe_directory_contents(&ctx.dirs.models_dir)?;
    for dir in [
        &ctx.dirs.cache_dir,
        &ctx.dirs.artwork_dir,
        &ctx.dirs.waveforms_dir,
        &ctx.dirs.models_dir,
    ] {
        std::fs::create_dir_all(dir).map_err(|e| {
            SpotError::new(
                SpotErrorCode::IoError,
                "Spot could not recreate its empty local cache directories.",
                e.to_string(),
                "Verify write permissions for your user AppData folder.",
                true,
            )
        })?;
    }

    let db = ctx.db.lock();
    collect_app_bootstrap(&db, &ctx.dirs)
}

#[tauri::command]
pub fn get_app_bootstrap(state: State<'_, AppState>) -> Result<AppBootstrap, SpotError> {
    let db = state.db.lock();
    let dirs = AppStorageDirs::from_state(&state);
    collect_app_bootstrap(&db, &dirs)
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

#[tauri::command]
pub async fn reset_app_profile(state: State<'_, AppState>) -> Result<AppBootstrap, SpotError> {
    if state.is_preparing_model.load(Ordering::SeqCst) {
        return Err(SpotError::new(
            SpotErrorCode::ConflictError,
            "A lyrics model download is currently running.",
            "Resetting while a model file is actively downloading can leave incomplete files behind.",
            "Wait a moment for the model download to finish, then try Reset App Profile again.",
            true,
        ));
    }

    state.playback.reset_for_profile_clear();
    state.session_paths.clear();

    let ctx = ProfileResetContext {
        db: state.db.clone(),
        lyrics_db: state.lyrics_db.clone(),
        scanner: state.scanner.clone(),
        is_scanning: state.is_scanning.clone(),
        transcribe_generation: state.transcribe_generation.clone(),
        active_transcribe_pid: state.active_transcribe_pid.clone(),
        is_transcribing: state.is_transcribing.clone(),
        batch_transcribe_cancel: state.batch_transcribe_cancel.clone(),
        batch_transcribe_pid: state.batch_transcribe_pid.clone(),
        is_batch_transcribing: state.is_batch_transcribing.clone(),
        batch_transcribe_status: state.batch_transcribe_status.clone(),
        dirs: AppStorageDirs::from_state(&state),
    };

    tauri::async_runtime::spawn_blocking(move || perform_profile_reset(ctx))
        .await
        .map_err(|e| {
            SpotError::new(
                SpotErrorCode::InternalError,
                "App profile reset task failed unexpectedly.",
                e.to_string(),
                "Try running Reset App Profile again.",
                true,
            )
        })?
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::domain::lyrics::{LyricLine, LyricTrack, LyricsDocument, LyricsMetadata, LyricsSourceKind, SyncType};
    use crate::domain::playcard::PlayCardArtworkMode;
    use crate::persistence::migrations::LATEST_SCHEMA_VERSION;
    use std::collections::HashMap;

    #[test]
    fn reset_app_profile_wipes_dbs_caches_and_models_cleanly() {
        let root = std::env::temp_dir().join("spot_reset_app_profile_test");
        let _ = std::fs::remove_dir_all(&root);
        let db_dir = root.join("db");
        let cache_dir = root.join("cache");
        let artwork_dir = cache_dir.join("artwork");
        let waveforms_dir = cache_dir.join("waveforms");
        let models_dir = root.join("models");

        std::fs::create_dir_all(&artwork_dir).unwrap();
        std::fs::create_dir_all(&waveforms_dir).unwrap();
        std::fs::create_dir_all(&models_dir).unwrap();

        // Populate cache and model files on disk
        std::fs::write(artwork_dir.join("deadbeef.jpg"), b"art").unwrap();
        std::fs::write(waveforms_dir.join("track_peaks.json"), b"[0.1,0.2]").unwrap();
        std::fs::write(models_dir.join("ggml-tiny-q5_1.bin"), b"model").unwrap();
        std::fs::create_dir_all(models_dir.join("engine")).unwrap();
        std::fs::write(models_dir.join("engine").join("whisper-cli.exe"), b"bin").unwrap();

        let mut db = Database::open(&db_dir.join("spot.db")).unwrap();
        let src_dir = root.join("music_src");
        std::fs::create_dir_all(&src_dir).unwrap();
        let source = db.add_library_source(&src_dir).unwrap();
        db.conn()
            .execute(
                "INSERT INTO tracks (id, canonical_key, title, artist, album)
                 VALUES ('tr_1', 'key_1', 'Test Song', 'Artist', 'Album');",
                [],
            )
            .unwrap();
        db.conn()
            .execute(
                "INSERT INTO track_locations (id, track_id, source_id, path, normalized_path, modified_at)
                 VALUES ('loc_1', 'tr_1', ?1, 'C:/music/song.mp3', 'c:/music/song.mp3', '2026-01-01T00:00:00Z');",
                [&source.id],
            )
            .unwrap();
        db.conn()
            .execute(
                "INSERT INTO tracks_fts (track_id, title, artist, album, album_artist, genre)
                 VALUES ('tr_1', 'Test Song', 'Artist', 'Album', '', '');",
                [],
            )
            .unwrap();
        let pc = db
            .create_playcard("Favorites Mix", None, PlayCardArtworkMode::Collage)
            .unwrap();
        db.add_tracks_to_playcard(&pc.id, &["tr_1".to_string()])
            .unwrap();
        db.toggle_favorite("tr_1").unwrap();
        let mut custom = AppSettings::default();
        custom.onboarding_completed = true;
        custom.profile_name = Some("Zishan".to_string());
        db.save_app_settings(&custom).unwrap();

        let ldb = LyricsDatabase::open(&db_dir.join("lyrics.db")).unwrap();
        let doc = LyricsDocument {
            track_id: "tr_1".to_string(),
            active_index: 0,
            user_offset_ms: 0,
            no_lyrics_detected: false,
            tracks: vec![LyricTrack {
                id: "transcribed-whisper".to_string(),
                format: "whisper".to_string(),
                source: LyricsSourceKind::Transcribed,
                source_path: None,
                language: Some("en".to_string()),
                sync_type: SyncType::LineSynced,
                offset_ms: 0,
                metadata: LyricsMetadata::default(),
                lines: vec![LyricLine {
                    start_ms: Some(0),
                    end_ms: Some(1000),
                    text: "hello".to_string(),
                    words: Vec::new(),
                    is_instrumental: false,
                }],
            }],
        };
        ldb.upsert_entry("tr_1", "c:/music/song.mp3", "sig1", &doc, true)
            .unwrap();

        let ctx = ProfileResetContext {
            db: Arc::new(Mutex::new(db)),
            lyrics_db: Arc::new(Mutex::new(ldb)),
            scanner: Arc::new(LibraryScanner::new()),
            is_scanning: Arc::new(AtomicBool::new(false)),
            transcribe_generation: Arc::new(AtomicU64::new(0)),
            active_transcribe_pid: Arc::new(Mutex::new(None)),
            is_transcribing: Arc::new(AtomicBool::new(false)),
            batch_transcribe_cancel: Arc::new(AtomicBool::new(false)),
            batch_transcribe_pid: Arc::new(Mutex::new(None)),
            is_batch_transcribing: Arc::new(AtomicBool::new(false)),
            batch_transcribe_status: Arc::new(Mutex::new(None)),
            dirs: AppStorageDirs {
                data_dir: root.clone(),
                db_dir: db_dir.clone(),
                cache_dir: cache_dir.clone(),
                artwork_dir: artwork_dir.clone(),
                waveforms_dir: waveforms_dir.clone(),
                models_dir: models_dir.clone(),
            },
        };

        let db_check = ctx.db.clone();
        let ldb_check = ctx.lyrics_db.clone();
        let bootstrap = perform_profile_reset(ctx).expect("profile reset should succeed");

        assert!(!bootstrap.settings.onboarding_completed);
        assert!(bootstrap.settings.profile_name.is_none());
        assert_eq!(bootstrap.stats.track_count, 0);
        assert_eq!(bootstrap.stats.source_count, 0);
        assert_eq!(bootstrap.stats.playcard_count, 0);
        assert_eq!(bootstrap.stats.favorite_count, 0);
        assert_eq!(bootstrap.health.schema_version, LATEST_SCHEMA_VERSION);

        let guard = db_check.lock();
        assert_eq!(
            guard.search_tracks("Test", 10).unwrap().len(),
            0,
            "FTS index must be cleared"
        );
        drop(guard);

        let ldb_guard = ldb_check.lock();
        assert!(ldb_guard
            .get_entry("tr_1", "c:/music/song.mp3")
            .unwrap()
            .is_none());
        drop(ldb_guard);

        assert!(artwork_dir.exists());
        assert_eq!(std::fs::read_dir(&artwork_dir).unwrap().count(), 0);
        assert!(waveforms_dir.exists());
        assert_eq!(std::fs::read_dir(&waveforms_dir).unwrap().count(), 0);
        assert!(models_dir.exists());
        assert_eq!(std::fs::read_dir(&models_dir).unwrap().count(), 0);

        let _ = HashMap::<String, String>::new();
        let _ = std::fs::remove_dir_all(&root);
    }
}
