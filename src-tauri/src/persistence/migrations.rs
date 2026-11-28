use rusqlite::{Connection, Result};

pub const LATEST_SCHEMA_VERSION: i64 = 2;

pub fn run_migrations(conn: &mut Connection) -> Result<()> {
    conn.execute_batch(
        "PRAGMA foreign_keys = ON;
         PRAGMA journal_mode = WAL;
         CREATE TABLE IF NOT EXISTS schema_migrations (
             version INTEGER PRIMARY KEY,
             description TEXT NOT NULL,
             applied_at TEXT NOT NULL DEFAULT (datetime('now'))
         );",
    )?;

    let current_version: i64 = conn.query_row(
        "SELECT COALESCE(MAX(version), 0) FROM schema_migrations;",
        [],
        |row| row.get(0),
    )?;

    if current_version < 1 {
        let tx = conn.transaction()?;
        tx.execute_batch(
            "
            -- User-configured root folders (Song Space)
            CREATE TABLE IF NOT EXISTS library_sources (
                id TEXT PRIMARY KEY,
                path TEXT NOT NULL,
                normalized_path TEXT NOT NULL UNIQUE,
                label TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'pending',
                watch_enabled INTEGER NOT NULL DEFAULT 1,
                date_added TEXT NOT NULL DEFAULT (datetime('now')),
                last_scanned TEXT,
                track_count INTEGER NOT NULL DEFAULT 0,
                last_error TEXT
            );

            -- Logical tracks indexed by Spot (never owns or moves physical files during scan)
            CREATE TABLE IF NOT EXISTS tracks (
                id TEXT PRIMARY KEY,
                canonical_key TEXT NOT NULL UNIQUE,
                title TEXT NOT NULL,
                artist TEXT NOT NULL,
                album TEXT NOT NULL,
                album_artist TEXT,
                genre TEXT,
                year INTEGER,
                track_number INTEGER,
                track_total INTEGER,
                disc_number INTEGER,
                disc_total INTEGER,
                comment TEXT,
                lyrics TEXT,
                credits TEXT,
                file_extension TEXT,
                container TEXT,
                codec TEXT,
                bitrate_bps INTEGER,
                sample_rate_hz INTEGER,
                bit_depth INTEGER,
                channels INTEGER,
                duration_ms INTEGER,
                is_lossless INTEGER,
                file_size_bytes INTEGER NOT NULL DEFAULT 0,
                has_artwork INTEGER NOT NULL DEFAULT 0,
                artwork_hash TEXT,
                date_added TEXT NOT NULL DEFAULT (datetime('now')),
                date_modified TEXT NOT NULL DEFAULT (datetime('now')),
                last_indexed TEXT NOT NULL DEFAULT (datetime('now'))
            );

            CREATE INDEX IF NOT EXISTS idx_tracks_title ON tracks(title);
            CREATE INDEX IF NOT EXISTS idx_tracks_artist ON tracks(artist);
            CREATE INDEX IF NOT EXISTS idx_tracks_album ON tracks(album);
            CREATE INDEX IF NOT EXISTS idx_tracks_date_added ON tracks(date_added DESC);

            -- Physical file locations for tracks (supports missing-file state & reconciliation)
            CREATE TABLE IF NOT EXISTS track_locations (
                id TEXT PRIMARY KEY,
                track_id TEXT NOT NULL,
                source_id TEXT NOT NULL,
                path TEXT NOT NULL,
                normalized_path TEXT NOT NULL UNIQUE,
                file_size_bytes INTEGER NOT NULL DEFAULT 0,
                modified_at TEXT NOT NULL,
                file_identity TEXT,
                availability TEXT NOT NULL DEFAULT 'available',
                last_seen_at TEXT NOT NULL DEFAULT (datetime('now')),
                last_error TEXT,
                FOREIGN KEY (track_id) REFERENCES tracks(id) ON DELETE CASCADE,
                FOREIGN KEY (source_id) REFERENCES library_sources(id) ON DELETE CASCADE
            );

            CREATE INDEX IF NOT EXISTS idx_track_locations_track ON track_locations(track_id);
            CREATE INDEX IF NOT EXISTS idx_track_locations_source ON track_locations(source_id);
            CREATE INDEX IF NOT EXISTS idx_track_locations_availability ON track_locations(availability);

            -- PlayCards (ordered local playlists/collections)
            CREATE TABLE IF NOT EXISTS playcards (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                description TEXT,
                artwork_mode TEXT NOT NULL DEFAULT 'collage',
                custom_artwork_path TEXT,
                created_at TEXT NOT NULL DEFAULT (datetime('now')),
                updated_at TEXT NOT NULL DEFAULT (datetime('now'))
            );

            CREATE TABLE IF NOT EXISTS playcard_tracks (
                playcard_id TEXT NOT NULL,
                track_id TEXT NOT NULL,
                position INTEGER NOT NULL,
                added_at TEXT NOT NULL DEFAULT (datetime('now')),
                PRIMARY KEY (playcard_id, position),
                FOREIGN KEY (playcard_id) REFERENCES playcards(id) ON DELETE CASCADE,
                FOREIGN KEY (track_id) REFERENCES tracks(id) ON DELETE CASCADE
            );

            CREATE INDEX IF NOT EXISTS idx_playcard_tracks_track ON playcard_tracks(track_id);

            -- Favorites
            CREATE TABLE IF NOT EXISTS favorites (
                track_id TEXT PRIMARY KEY,
                favorited_at TEXT NOT NULL DEFAULT (datetime('now')),
                FOREIGN KEY (track_id) REFERENCES tracks(id) ON DELETE CASCADE
            );

            -- Actual playback history events
            CREATE TABLE IF NOT EXISTS playback_history (
                id TEXT PRIMARY KEY,
                track_id TEXT NOT NULL,
                played_at TEXT NOT NULL DEFAULT (datetime('now')),
                duration_played_ms INTEGER NOT NULL DEFAULT 0,
                completed INTEGER NOT NULL DEFAULT 0,
                FOREIGN KEY (track_id) REFERENCES tracks(id) ON DELETE CASCADE
            );

            CREATE INDEX IF NOT EXISTS idx_playback_history_played_at ON playback_history(played_at DESC);

            -- Persistent playback queue
            CREATE TABLE IF NOT EXISTS queue_state (
                position INTEGER PRIMARY KEY,
                track_id TEXT NOT NULL,
                added_at TEXT NOT NULL DEFAULT (datetime('now')),
                FOREIGN KEY (track_id) REFERENCES tracks(id) ON DELETE CASCADE
            );

            -- Application settings & persisted playback resume state
            CREATE TABLE IF NOT EXISTS app_settings (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL,
                updated_at TEXT NOT NULL DEFAULT (datetime('now'))
            );

            -- Scan job diagnostics & history
            CREATE TABLE IF NOT EXISTS scan_jobs (
                id TEXT PRIMARY KEY,
                source_id TEXT,
                status TEXT NOT NULL,
                files_total INTEGER NOT NULL DEFAULT 0,
                files_processed INTEGER NOT NULL DEFAULT 0,
                files_added INTEGER NOT NULL DEFAULT 0,
                files_updated INTEGER NOT NULL DEFAULT 0,
                files_missing INTEGER NOT NULL DEFAULT 0,
                files_skipped INTEGER NOT NULL DEFAULT 0,
                error_message TEXT,
                started_at TEXT NOT NULL DEFAULT (datetime('now')),
                finished_at TEXT,
                FOREIGN KEY (source_id) REFERENCES library_sources(id) ON DELETE SET NULL
            );

            -- Smart Sort operations & per-file transaction journal
            CREATE TABLE IF NOT EXISTS smart_sort_operations (
                id TEXT PRIMARY KEY,
                status TEXT NOT NULL,
                mode TEXT NOT NULL,
                target_root TEXT NOT NULL,
                total_files INTEGER NOT NULL DEFAULT 0,
                completed_files INTEGER NOT NULL DEFAULT 0,
                failed_files INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL DEFAULT (datetime('now')),
                updated_at TEXT NOT NULL DEFAULT (datetime('now')),
                completed_at TEXT,
                error_message TEXT
            );

            CREATE TABLE IF NOT EXISTS smart_sort_file_operations (
                id TEXT PRIMARY KEY,
                operation_id TEXT NOT NULL,
                track_id TEXT,
                source_path TEXT NOT NULL,
                destination_path TEXT NOT NULL,
                staging_path TEXT,
                conflict_resolution TEXT NOT NULL DEFAULT 'skip',
                confidence TEXT NOT NULL DEFAULT 'review_recommended',
                status TEXT NOT NULL DEFAULT 'pending',
                error_message TEXT,
                executed_at TEXT,
                FOREIGN KEY (operation_id) REFERENCES smart_sort_operations(id) ON DELETE CASCADE,
                FOREIGN KEY (track_id) REFERENCES tracks(id) ON DELETE SET NULL
            );

            CREATE INDEX IF NOT EXISTS idx_smart_sort_files_op ON smart_sort_file_operations(operation_id);

            -- FTS5 virtual table for instant local search
            CREATE VIRTUAL TABLE IF NOT EXISTS tracks_fts USING fts5(
                track_id UNINDEXED,
                title,
                artist,
                album,
                album_artist,
                genre,
                tokenize = 'unicode61 remove_diacritics 2'
            );

            INSERT INTO schema_migrations (version, description)
            VALUES (1, 'Initial Spot Desktop relational schema');
            ",
        )?;
        tx.commit()?;
    }

    if current_version < 2 {
        let tx = conn.transaction()?;
        tx.execute_batch(
            "
            CREATE TABLE IF NOT EXISTS track_lyrics (
                track_id TEXT PRIMARY KEY,
                mtime_signature TEXT NOT NULL,
                document_json TEXT NOT NULL,
                user_offset_ms INTEGER NOT NULL DEFAULT 0,
                updated_at TEXT NOT NULL DEFAULT (datetime('now')),
                FOREIGN KEY (track_id) REFERENCES tracks(id) ON DELETE CASCADE
            );

            INSERT INTO schema_migrations (version, description)
            VALUES (2, 'Add track_lyrics cache and user timing offset table');
            ",
        )?;
        tx.commit()?;
    }

    Ok(())
}
