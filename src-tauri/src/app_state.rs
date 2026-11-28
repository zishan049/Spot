use crate::events::BatchTranscribeProgressPayload;
use crate::filesystem::identity::SessionPaths;
use crate::library::scanner::LibraryScanner;
use crate::persistence::database::Database;
use crate::persistence::lyrics_db::LyricsDatabase;
use crate::services::playback_service::PlaybackService;
use parking_lot::Mutex;
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, AtomicU64};
use std::sync::Arc;

pub struct AppState {
    pub db: Arc<Mutex<Database>>,
    pub lyrics_db: Arc<Mutex<LyricsDatabase>>,
    pub data_dir: PathBuf,
    pub db_dir: PathBuf,
    pub cache_dir: PathBuf,
    pub artwork_dir: PathBuf,
    pub waveforms_dir: PathBuf,
    pub models_dir: PathBuf,
    pub session_paths: SessionPaths,
    pub scanner: Arc<LibraryScanner>,
    pub is_scanning: Arc<AtomicBool>,
    pub is_preparing_model: Arc<AtomicBool>,
    pub is_transcribing: Arc<AtomicBool>,
    pub transcribe_generation: Arc<AtomicU64>,
    pub active_transcribe_pid: Arc<Mutex<Option<u32>>>,
    pub is_batch_transcribing: Arc<AtomicBool>,
    pub batch_transcribe_cancel: Arc<AtomicBool>,
    pub batch_transcribe_pid: Arc<Mutex<Option<u32>>>,
    pub batch_transcribe_status: Arc<Mutex<Option<BatchTranscribeProgressPayload>>>,
    pub playback: Arc<PlaybackService>,
}

impl AppState {
    pub fn new(
        db: Database,
        lyrics_db: LyricsDatabase,
        data_dir: PathBuf,
        db_dir: PathBuf,
        cache_dir: PathBuf,
        artwork_dir: PathBuf,
        waveforms_dir: PathBuf,
        models_dir: PathBuf,
    ) -> Self {
        let db_arc = Arc::new(Mutex::new(db));
        let playback = PlaybackService::new(db_arc.clone());
        Self {
            db: db_arc,
            lyrics_db: Arc::new(Mutex::new(lyrics_db)),
            data_dir,
            db_dir,
            cache_dir,
            artwork_dir,
            waveforms_dir,
            models_dir,
            session_paths: SessionPaths::default(),
            scanner: Arc::new(LibraryScanner::new()),
            is_scanning: Arc::new(AtomicBool::new(false)),
            is_preparing_model: Arc::new(AtomicBool::new(false)),
            is_transcribing: Arc::new(AtomicBool::new(false)),
            transcribe_generation: Arc::new(AtomicU64::new(0)),
            active_transcribe_pid: Arc::new(Mutex::new(None)),
            is_batch_transcribing: Arc::new(AtomicBool::new(false)),
            batch_transcribe_cancel: Arc::new(AtomicBool::new(false)),
            batch_transcribe_pid: Arc::new(Mutex::new(None)),
            batch_transcribe_status: Arc::new(Mutex::new(None)),
            playback,
        }
    }
}
