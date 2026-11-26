use crate::filesystem::identity::SessionPaths;
use crate::library::scanner::LibraryScanner;
use crate::persistence::database::Database;
use crate::services::playback_service::PlaybackService;
use parking_lot::Mutex;
use std::path::PathBuf;
use std::sync::atomic::AtomicBool;
use std::sync::Arc;

pub struct AppState {
    pub db: Arc<Mutex<Database>>,
    pub data_dir: PathBuf,
    pub db_dir: PathBuf,
    pub cache_dir: PathBuf,
    pub artwork_dir: PathBuf,
    pub session_paths: SessionPaths,
    pub scanner: Arc<LibraryScanner>,
    pub is_scanning: Arc<AtomicBool>,
    pub playback: Arc<PlaybackService>,
}

impl AppState {
    pub fn new(
        db: Database,
        data_dir: PathBuf,
        db_dir: PathBuf,
        cache_dir: PathBuf,
        artwork_dir: PathBuf,
    ) -> Self {
        let db_arc = Arc::new(Mutex::new(db));
        let playback = PlaybackService::new(db_arc.clone());
        Self {
            db: db_arc,
            data_dir,
            db_dir,
            cache_dir,
            artwork_dir,
            session_paths: SessionPaths::default(),
            scanner: Arc::new(LibraryScanner::new()),
            is_scanning: Arc::new(AtomicBool::new(false)),
            playback,
        }
    }
}
