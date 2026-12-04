use crate::domain::lyrics::LyricsDocument;
use crate::errors::{SpotError, SpotErrorCode};
use crate::persistence::database::Database;
use rusqlite::{params, Connection, OptionalExtension};
use std::path::Path;

#[derive(Debug, Clone)]
pub struct CachedLyricsEntry {
    pub mtime_signature: String,
    pub document_json: String,
    pub user_offset_ms: i64,
    pub has_transcribed: bool,
}

/// Dedicated local SQLite store (`db/lyrics.db`) holding parsed & transcribed lyrics
/// independently from the main track catalog (`spot.db`).
pub struct LyricsDatabase {
    conn: Connection,
}

impl LyricsDatabase {
    pub fn open(path: &Path) -> Result<Self, SpotError> {
        if let Some(parent) = path.parent() {
            std::fs::create_dir_all(parent).map_err(|e| {
                SpotError::new(
                    SpotErrorCode::IoError,
                    "Spot could not create its local lyrics database directory.",
                    e.to_string(),
                    "Verify write permissions for Spot's db directory and restart.",
                    false,
                )
            })?;
        }
        let conn = Connection::open(path).map_err(SpotError::db)?;
        Self::init_schema(&conn)?;
        Ok(Self { conn })
    }

    pub fn open_in_memory() -> Result<Self, SpotError> {
        let conn = Connection::open_in_memory().map_err(SpotError::db)?;
        Self::init_schema(&conn)?;
        Ok(Self { conn })
    }

    fn init_schema(conn: &Connection) -> Result<(), SpotError> {
        conn.execute_batch(
            "PRAGMA journal_mode = WAL;
             CREATE TABLE IF NOT EXISTS lyrics_entries (
                 track_id TEXT PRIMARY KEY,
                 normalized_path TEXT NOT NULL,
                 mtime_signature TEXT NOT NULL,
                 document_json TEXT NOT NULL,
                 user_offset_ms INTEGER NOT NULL DEFAULT 0,
                 has_transcribed INTEGER NOT NULL DEFAULT 0,
                 updated_at TEXT NOT NULL DEFAULT (datetime('now'))
             );
             CREATE INDEX IF NOT EXISTS idx_lyrics_entries_norm_path
                 ON lyrics_entries(normalized_path);",
        )
        .map_err(SpotError::db)?;
        Ok(())
    }

    /// One-time migration of any legacy rows stored in `spot.db`'s `track_lyrics` table.
    pub fn migrate_from_main_db(&self, main_db: &Database) {
        let Ok(mut stmt) = main_db.conn().prepare(
            "SELECT tl.track_id, COALESCE(loc.normalized_path, ''), tl.mtime_signature, tl.document_json, tl.user_offset_ms
             FROM track_lyrics tl
             LEFT JOIN track_locations loc ON loc.track_id = tl.track_id;",
        ) else {
            return;
        };

        let Ok(rows) = stmt.query_map([], |r| {
            Ok((
                r.get::<_, String>(0)?,
                r.get::<_, String>(1)?,
                r.get::<_, String>(2)?,
                r.get::<_, String>(3)?,
                r.get::<_, i64>(4)?,
            ))
        }) else {
            return;
        };

        for row in rows.flatten() {
            let (tid, norm_path, mtime_sig, doc_json, offset) = row;
            let has_tr = doc_json.contains("\"transcribed\"") as i64;
            let _ = self.conn.execute(
                "INSERT OR IGNORE INTO lyrics_entries
                 (track_id, normalized_path, mtime_signature, document_json, user_offset_ms, has_transcribed)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6);",
                params![tid, norm_path, mtime_sig, doc_json, offset, has_tr],
            );
        }
    }

    pub fn get_entry(
        &self,
        track_id: &str,
        normalized_path: &str,
    ) -> Result<Option<CachedLyricsEntry>, SpotError> {
        let by_id = self
            .conn
            .query_row(
                "SELECT mtime_signature, document_json, user_offset_ms, has_transcribed
                 FROM lyrics_entries WHERE track_id = ?1;",
                params![track_id],
                |r| {
                    Ok(CachedLyricsEntry {
                        mtime_signature: r.get(0)?,
                        document_json: r.get(1)?,
                        user_offset_ms: r.get(2)?,
                        has_transcribed: r.get::<_, i64>(3)? != 0,
                    })
                },
            )
            .optional()
            .map_err(SpotError::db)?;

        if by_id.is_some() || normalized_path.is_empty() {
            return Ok(by_id);
        }

        // Fallback lookup by normalized path so rescans never lose saved transcriptions
        let by_path = self
            .conn
            .query_row(
                "SELECT mtime_signature, document_json, user_offset_ms, has_transcribed
                 FROM lyrics_entries WHERE normalized_path = ?1
                 ORDER BY has_transcribed DESC, updated_at DESC LIMIT 1;",
                params![normalized_path],
                |r| {
                    Ok(CachedLyricsEntry {
                        mtime_signature: r.get(0)?,
                        document_json: r.get(1)?,
                        user_offset_ms: r.get(2)?,
                        has_transcribed: r.get::<_, i64>(3)? != 0,
                    })
                },
            )
            .optional()
            .map_err(SpotError::db)?;

        Ok(by_path)
    }

    pub fn upsert_entry(
        &self,
        track_id: &str,
        normalized_path: &str,
        mtime_signature: &str,
        document: &LyricsDocument,
        has_transcribed: bool,
    ) -> Result<(), SpotError> {
        let json = serde_json::to_string(document).map_err(|e| {
            SpotError::new(
                SpotErrorCode::InternalError,
                "Failed to serialize parsed lyrics.",
                e.to_string(),
                "Try rescanning the track lyrics.",
                true,
            )
        })?;

        self.conn
            .execute(
                "INSERT INTO lyrics_entries
                 (track_id, normalized_path, mtime_signature, document_json, user_offset_ms, has_transcribed, updated_at)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, datetime('now'))
                 ON CONFLICT(track_id) DO UPDATE SET
                   normalized_path = excluded.normalized_path,
                   mtime_signature = excluded.mtime_signature,
                   document_json = excluded.document_json,
                   has_transcribed = excluded.has_transcribed,
                   updated_at = datetime('now');",
                params![
                    track_id,
                    normalized_path,
                    mtime_signature,
                    json,
                    document.user_offset_ms,
                    has_transcribed as i64
                ],
            )
            .map_err(SpotError::db)?;
        Ok(())
    }

    pub fn set_user_offset(&self, track_id: &str, offset_ms: i64) -> Result<(), SpotError> {
        self.conn
            .execute(
                "UPDATE lyrics_entries
                 SET user_offset_ms = ?2, updated_at = datetime('now')
                 WHERE track_id = ?1;",
                params![track_id, offset_ms],
            )
            .map_err(SpotError::db)?;
        Ok(())
    }

    /// Removes all cached and transcribed lyrics rows from `lyrics.db`.
    pub fn clear_all(&self) -> Result<(), SpotError> {
        self.conn
            .execute("DELETE FROM lyrics_entries;", [])
            .map_err(SpotError::db)?;
        let _ = self
            .conn
            .execute_batch("PRAGMA wal_checkpoint(TRUNCATE); VACUUM;");
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::domain::lyrics::{LyricLine, LyricTrack, LyricsMetadata, LyricsSourceKind, SyncType};

    #[test]
    fn persists_and_recovers_transcribed_lyrics_by_id_or_path() {
        let ldb = LyricsDatabase::open_in_memory().unwrap();
        let doc = LyricsDocument {
            track_id: "t-1".to_string(),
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
                    start_ms: Some(1000),
                    end_ms: Some(3000),
                    text: "Test lyric".to_string(),
                    words: Vec::new(),
                    is_instrumental: false,
                }],
            }],
        };

        ldb.upsert_entry("t-1", "c:/music/song.mp3", "a:123", &doc, true)
            .unwrap();

        let loaded = ldb
            .get_entry("t-new-id", "c:/music/song.mp3")
            .unwrap()
            .unwrap();
        assert!(loaded.has_transcribed);
        assert!(loaded.document_json.contains("Test lyric"));

        let no_lyrics_doc = LyricsDocument {
            track_id: "t-inst".to_string(),
            active_index: 0,
            user_offset_ms: 0,
            no_lyrics_detected: true,
            tracks: Vec::new(),
        };
        ldb.upsert_entry("t-inst", "c:/music/inst.mp3", "a:456", &no_lyrics_doc, true)
            .unwrap();
        let inst_loaded = ldb
            .get_entry("t-inst", "c:/music/inst.mp3")
            .unwrap()
            .unwrap();
        let parsed_inst: LyricsDocument =
            serde_json::from_str(&inst_loaded.document_json).unwrap();
        assert!(parsed_inst.no_lyrics_detected);
        assert!(parsed_inst.tracks.is_empty());
    }
}
