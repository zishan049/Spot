use crate::domain::lyrics::LyricsDocument;
use crate::errors::SpotError;
use crate::persistence::database::Database;
use rusqlite::{params, OptionalExtension};

#[derive(Debug, Clone)]
pub struct CachedLyricsRow {
    pub mtime_signature: String,
    pub document_json: String,
    pub user_offset_ms: i64,
}

impl Database {
    pub fn get_cached_lyrics(&self, track_id: &str) -> Result<Option<CachedLyricsRow>, SpotError> {
        let row = self
            .conn()
            .query_row(
                "SELECT mtime_signature, document_json, user_offset_ms
                 FROM track_lyrics
                 WHERE track_id = ?1;",
                params![track_id],
                |r| {
                    Ok(CachedLyricsRow {
                        mtime_signature: r.get(0)?,
                        document_json: r.get(1)?,
                        user_offset_ms: r.get(2)?,
                    })
                },
            )
            .optional()
            .map_err(SpotError::db)?;
        Ok(row)
    }

    pub fn upsert_cached_lyrics(
        &self,
        track_id: &str,
        mtime_signature: &str,
        document: &LyricsDocument,
    ) -> Result<(), SpotError> {
        let json = serde_json::to_string(document).map_err(|e| {
            SpotError::new(
                crate::errors::SpotErrorCode::InternalError,
                "Failed to serialize parsed lyrics.",
                e.to_string(),
                "Try rescanning the track lyrics.",
                true,
            )
        })?;

        self.conn()
            .execute(
                "INSERT INTO track_lyrics (track_id, mtime_signature, document_json, user_offset_ms, updated_at)
                 VALUES (?1, ?2, ?3, ?4, datetime('now'))
                 ON CONFLICT(track_id) DO UPDATE SET
                   mtime_signature = excluded.mtime_signature,
                   document_json = excluded.document_json,
                   updated_at = datetime('now');",
                params![track_id, mtime_signature, json, document.user_offset_ms],
            )
            .map_err(SpotError::db)?;
        Ok(())
    }

    pub fn set_lyrics_user_offset(&self, track_id: &str, offset_ms: i64) -> Result<(), SpotError> {
        self.conn()
            .execute(
                "UPDATE track_lyrics
                 SET user_offset_ms = ?2, updated_at = datetime('now')
                 WHERE track_id = ?1;",
                params![track_id, offset_ms],
            )
            .map_err(SpotError::db)?;
        Ok(())
    }

    pub fn invalidate_cached_lyrics(&self, track_id: &str) -> Result<(), SpotError> {
        self.conn()
            .execute(
                "DELETE FROM track_lyrics WHERE track_id = ?1;",
                params![track_id],
            )
            .map_err(SpotError::db)?;
        Ok(())
    }
}
