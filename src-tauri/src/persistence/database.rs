use crate::domain::settings::AppSettings;
use crate::errors::{SpotError, SpotErrorCode};
use crate::persistence::migrations::run_migrations;
use rusqlite::{params, Connection};
use std::path::Path;

pub struct Database {
    conn: Connection,
}

impl Database {
    pub fn open(path: &Path) -> Result<Self, SpotError> {
        if let Some(parent) = path.parent() {
            std::fs::create_dir_all(parent).map_err(|e| {
                SpotError::new(
                    SpotErrorCode::IoError,
                    "Spot could not create its local data directory.",
                    e.to_string(),
                    "Verify write permissions for your user AppData directory and restart Spot.",
                    false,
                )
            })?;
        }

        let mut conn = Connection::open(path).map_err(SpotError::db)?;
        run_migrations(&mut conn).map_err(SpotError::db)?;
        Ok(Self { conn })
    }

    pub fn open_in_memory() -> Result<Self, SpotError> {
        let mut conn = Connection::open_in_memory().map_err(SpotError::db)?;
        run_migrations(&mut conn).map_err(SpotError::db)?;
        Ok(Self { conn })
    }

    pub fn conn(&self) -> &Connection {
        &self.conn
    }

    pub fn conn_mut(&mut self) -> &mut Connection {
        &mut self.conn
    }

    pub fn get_setting_raw(&self, key: &str) -> Result<Option<String>, SpotError> {
        let mut stmt = self
            .conn
            .prepare("SELECT value FROM app_settings WHERE key = ?1;")
            .map_err(SpotError::db)?;
        let mut rows = stmt.query(params![key]).map_err(SpotError::db)?;
        if let Some(row) = rows.next().map_err(SpotError::db)? {
            let value: String = row.get(0).map_err(SpotError::db)?;
            Ok(Some(value))
        } else {
            Ok(None)
        }
    }

    pub fn set_setting_raw(&self, key: &str, value: &str) -> Result<(), SpotError> {
        self.conn
            .execute(
                "INSERT INTO app_settings (key, value, updated_at)
                 VALUES (?1, ?2, datetime('now'))
                 ON CONFLICT(key) DO UPDATE SET
                   value = excluded.value,
                   updated_at = datetime('now');",
                params![key, value],
            )
            .map_err(SpotError::db)?;
        Ok(())
    }

    pub fn load_app_settings(&self) -> Result<AppSettings, SpotError> {
        match self.get_setting_raw("app_settings")? {
            Some(json) => serde_json::from_str(&json).map_err(|e| {
                SpotError::new(
                    SpotErrorCode::DatabaseError,
                    "Spot found unreadable saved settings and fell back to defaults.",
                    e.to_string(),
                    "Re-save your preferences in Settings.",
                    true,
                )
            }),
            None => Ok(AppSettings::default()),
        }
    }

    pub fn save_app_settings(&self, settings: &AppSettings) -> Result<(), SpotError> {
        let json = serde_json::to_string(settings).map_err(|e| {
            SpotError::new(
                SpotErrorCode::InternalError,
                "Spot could not serialize settings.",
                e.to_string(),
                "Try changing the setting again.",
                true,
            )
        })?;
        self.set_setting_raw("app_settings", &json)
    }

    pub fn schema_version(&self) -> Result<i64, SpotError> {
        self.conn
            .query_row(
                "SELECT COALESCE(MAX(version), 0) FROM schema_migrations;",
                [],
                |row| row.get(0),
            )
            .map_err(SpotError::db)
    }

    /// Wipes all user data, indexed metadata, PlayCards, history, queue, and settings
    /// while preserving `schema_migrations`.
    pub fn reset_all_data(&mut self) -> Result<(), SpotError> {
        let tx = self.conn.transaction().map_err(SpotError::db)?;
        tx.execute_batch(
            "DELETE FROM playcard_tracks;
             DELETE FROM playcards;
             DELETE FROM favorites;
             DELETE FROM playback_history;
             DELETE FROM track_locations;
             DELETE FROM track_lyrics;
             DELETE FROM tracks;
             DELETE FROM tracks_fts;
             DELETE FROM library_sources;
             DELETE FROM queue_state;
             DELETE FROM scan_jobs;
             DELETE FROM smart_sort_file_operations;
             DELETE FROM smart_sort_operations;
             DELETE FROM app_settings;",
        )
        .map_err(SpotError::db)?;
        tx.commit().map_err(SpotError::db)?;
        let _ = self
            .conn
            .execute_batch("PRAGMA wal_checkpoint(TRUNCATE); VACUUM;");
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::domain::settings::{DensityMode, NavLayout, SpotTheme};
    use crate::persistence::migrations::LATEST_SCHEMA_VERSION;

    #[test]
    fn migrations_are_idempotent_and_enforce_foreign_keys() {
        let mut db = Database::open_in_memory().expect("in-memory db should initialize");
        assert_eq!(db.schema_version().unwrap(), LATEST_SCHEMA_VERSION);

        // Re-running migrations should be safe and keep the same version.
        run_migrations(db.conn_mut()).expect("re-running migrations should succeed");
        assert_eq!(db.schema_version().unwrap(), LATEST_SCHEMA_VERSION);

        let fk_enabled: i64 = db
            .conn()
            .query_row("PRAGMA foreign_keys;", [], |r| r.get(0))
            .unwrap();
        assert_eq!(fk_enabled, 1);

        // Inserting a favorite referencing a nonexistent track must fail FK check.
        let invalid_fav = db.conn().execute(
            "INSERT INTO favorites (track_id) VALUES ('nonexistent_track');",
            [],
        );
        assert!(invalid_fav.is_err());
    }

    #[test]
    fn app_settings_round_trip() {
        let db = Database::open_in_memory().unwrap();
        let initial = db.load_app_settings().unwrap();
        assert_eq!(initial.theme, SpotTheme::Music);
        assert!(!initial.onboarding_completed);

        let updated = AppSettings {
            theme: SpotTheme::Studio,
            density: DensityMode::Compact,
            nav_layout: NavLayout::Topbar,
            reduced_motion: true,
            artwork_ambience: false,
            resume_playback_on_launch: false,
            watch_sources: true,
            default_library_view: "albums".to_string(),
            profile_name: Some("Zishan".to_string()),
            profile_avatar_path: None,
            onboarding_completed: true,
            active_route: "library".to_string(),
            library_layout: "grid".to_string(),
            library_sort_by: "date_added".to_string(),
            library_sort_order: "desc".to_string(),
            library_format_filter: "FLAC".to_string(),
            sidebar_width: 280,
            sidebar_collapsed: true,
            right_panel: "queue".to_string(),
            right_panel_width: 390,
            mini_player_override: "shown".to_string(),
            selected_playcard_id: Some("pc-1".to_string()),
            full_player_tab: "lyrics".to_string(),
            smart_sort_target_root: "D:/Music".to_string(),
            smart_sort_source_filter_id: "src-1".to_string(),
            auto_check_updates: true,
            auto_transcribe_lyrics: false,
            gpu_only_transcription: false,
            transcribe_language: "ja".to_string(),
            transcribe_model: Some("large-v3-turbo-q5_0".to_string()),
            last_seen_version: Some("0.1.4".to_string()),
        };
        db.save_app_settings(&updated).unwrap();

        let reloaded = db.load_app_settings().unwrap();
        assert_eq!(reloaded.theme, SpotTheme::Studio);
        assert_eq!(reloaded.library_layout, "grid");
        assert_eq!(reloaded.sidebar_width, 280);
        assert!(reloaded.sidebar_collapsed);
        assert_eq!(reloaded.active_route, "library");
        assert_eq!(reloaded.library_sort_by, "date_added");
        assert_eq!(reloaded.smart_sort_target_root, "D:/Music");
        assert!(!reloaded.auto_transcribe_lyrics);
        assert!(!reloaded.gpu_only_transcription);
        assert_eq!(reloaded.transcribe_language, "ja");
        assert_eq!(
            reloaded.transcribe_model.as_deref(),
            Some("large-v3-turbo-q5_0")
        );
        assert_eq!(reloaded.last_seen_version.as_deref(), Some("0.1.4"));

        // Backward-compatibility check: partial legacy JSON fills sensible defaults
        db.set_setting_raw("app_settings", r#"{"theme":"studio"}"#).unwrap();
        let legacy = db.load_app_settings().unwrap();
        assert_eq!(legacy.theme, SpotTheme::Studio);
        assert_eq!(legacy.sidebar_width, 236);
        assert_eq!(legacy.library_layout, "list");
        assert!(legacy.artwork_ambience);
        assert!(!legacy.auto_transcribe_lyrics);
        assert!(legacy.gpu_only_transcription);
        assert_eq!(legacy.transcribe_language, "auto");
        assert_eq!(legacy.transcribe_model, None);
        assert_eq!(legacy.last_seen_version, None);
        assert_eq!(reloaded.density, DensityMode::Compact);
        assert_eq!(reloaded.nav_layout, NavLayout::Topbar);
        assert_eq!(reloaded.profile_name.as_deref(), Some("Zishan"));
        assert!(reloaded.onboarding_completed);
    }
}
