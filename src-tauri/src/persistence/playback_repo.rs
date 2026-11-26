use crate::domain::playback::RepeatMode;
use crate::domain::track::TrackRow;
use crate::errors::SpotError;
use crate::persistence::database::Database;
use rusqlite::params;
use serde::{Deserialize, Serialize};
use uuid::Uuid;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PlaybackResumeState {
    pub current_track_id: Option<String>,
    pub position_ms: u64,
    pub volume: f32,
    pub is_muted: bool,
    pub repeat_mode: RepeatMode,
    pub shuffle: bool,
    pub queue_index: Option<usize>,
    #[serde(default)]
    pub queue_explicit: Vec<bool>,
}

impl Default for PlaybackResumeState {
    fn default() -> Self {
        Self {
            current_track_id: None,
            position_ms: 0,
            volume: 0.85,
            is_muted: false,
            repeat_mode: RepeatMode::Off,
            shuffle: false,
            queue_index: None,
            queue_explicit: Vec::new(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PlaybackHistoryItem {
    pub id: String,
    pub track: TrackRow,
    pub played_at: String,
    pub duration_played_ms: u64,
    pub completed: bool,
}

impl Database {
    pub fn save_queue(&mut self, track_ids: &[String]) -> Result<(), SpotError> {
        let tx = self.conn_mut().transaction().map_err(SpotError::db)?;
        tx.execute("DELETE FROM queue_state;", [])
            .map_err(SpotError::db)?;
        for (idx, tid) in track_ids.iter().enumerate() {
            let exists: i64 = tx
                .query_row(
                    "SELECT COUNT(*) FROM tracks WHERE id = ?1;",
                    params![tid],
                    |r| r.get(0),
                )
                .unwrap_or(0);
            if exists > 0 {
                tx.execute(
                    "INSERT INTO queue_state (position, track_id) VALUES (?1, ?2);",
                    params![idx as i64, tid],
                )
                .map_err(SpotError::db)?;
            }
        }
        tx.commit().map_err(SpotError::db)?;
        Ok(())
    }

    pub fn load_queue_ids(&self) -> Result<Vec<String>, SpotError> {
        let mut stmt = self
            .conn()
            .prepare("SELECT track_id FROM queue_state ORDER BY position ASC;")
            .map_err(SpotError::db)?;
        let rows = stmt
            .query_map([], |r| r.get::<_, String>(0))
            .map_err(SpotError::db)?;
        rows.collect::<Result<Vec<_>, _>>().map_err(SpotError::db)
    }

    pub fn save_playback_resume_state(&self, state: &PlaybackResumeState) -> Result<(), SpotError> {
        let json = serde_json::to_string(state).map_err(|e| {
            SpotError::new(
                crate::errors::SpotErrorCode::InternalError,
                "Failed to serialize playback state.",
                e.to_string(),
                "Playback continues normally.",
                true,
            )
        })?;
        self.set_setting_raw("playback_resume_state", &json)
    }

    pub fn load_playback_resume_state(&self) -> Result<PlaybackResumeState, SpotError> {
        match self.get_setting_raw("playback_resume_state")? {
            Some(json) => Ok(serde_json::from_str(&json).unwrap_or_default()),
            None => Ok(PlaybackResumeState::default()),
        }
    }

    pub fn record_playback_history(
        &self,
        track_id: &str,
        duration_played_ms: u64,
        completed: bool,
    ) -> Result<(), SpotError> {
        let id = Uuid::new_v4().to_string();
        self.conn()
            .execute(
                "INSERT INTO playback_history (id, track_id, duration_played_ms, completed)
                 VALUES (?1, ?2, ?3, ?4);",
                params![
                    id,
                    track_id,
                    duration_played_ms as i64,
                    if completed { 1i64 } else { 0i64 }
                ],
            )
            .map_err(SpotError::db)?;
        Ok(())
    }

    pub fn list_playback_history(&self, limit: u32) -> Result<Vec<PlaybackHistoryItem>, SpotError> {
        let mut stmt = self
            .conn()
            .prepare(
                "SELECT id, track_id, played_at, duration_played_ms, completed
                 FROM playback_history
                 ORDER BY played_at DESC
                 LIMIT ?1;",
            )
            .map_err(SpotError::db)?;
        let raw_rows: Vec<(String, String, String, i64, i64)> = stmt
            .query_map(params![limit.min(200)], |r| {
                Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?, r.get(4)?))
            })
            .map_err(SpotError::db)?
            .collect::<Result<Vec<_>, _>>()
            .map_err(SpotError::db)?;

        let mut items = Vec::new();
        for (id, track_id, played_at, dur_ms, completed) in raw_rows {
            if let Some(track) = self.get_track_by_id(&track_id)? {
                items.push(PlaybackHistoryItem {
                    id,
                    track,
                    played_at,
                    duration_played_ms: dur_ms.max(0) as u64,
                    completed: completed != 0,
                });
            }
        }
        Ok(items)
    }

    pub fn update_track_duration_if_missing(
        &self,
        track_id: &str,
        duration_ms: u64,
    ) -> Result<(), SpotError> {
        if duration_ms == 0 {
            return Ok(());
        }
        self.conn()
            .execute(
                "UPDATE tracks SET duration_ms = ?1
                 WHERE id = ?2 AND (duration_ms IS NULL OR duration_ms <= 0);",
                params![duration_ms as i64, track_id],
            )
            .map_err(SpotError::db)?;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::library::scanner::LibraryScanner;
    use std::collections::HashMap;
    use std::fs;
    use std::path::Path;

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
        fs::write(path, buf).unwrap();
    }

    #[test]
    fn queue_and_resume_state_persist_in_sqlite() {
        let root = std::env::temp_dir().join(format!("spot_q_{}", Uuid::new_v4()));
        fs::create_dir_all(&root).unwrap();
        write_wav(&root.join("One.wav"));
        write_wav(&root.join("Two.wav"));

        let mut db = Database::open_in_memory().unwrap();
        let src = db.add_library_source(&root).unwrap();
        let scanner = LibraryScanner::new();
        let out = scanner.scan_sources(&[(src.id.clone(), root.clone())], &HashMap::new(), |_| {});
        db.apply_scan_outcome("j", &[src.id], &out).unwrap();

        let ids: Vec<String> = db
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
            .unwrap()
            .into_iter()
            .map(|t| t.id)
            .collect();

        db.save_queue(&ids).unwrap();
        assert_eq!(db.load_queue_ids().unwrap(), ids);

        let resume = PlaybackResumeState {
            current_track_id: Some(ids[0].clone()),
            position_ms: 42_000,
            volume: 0.72,
            is_muted: false,
            repeat_mode: RepeatMode::All,
            shuffle: true,
            queue_index: Some(0),
            queue_explicit: vec![false, true],
        };
        db.save_playback_resume_state(&resume).unwrap();
        let loaded = db.load_playback_resume_state().unwrap();
        assert_eq!(loaded.position_ms, 42_000);
        assert_eq!(loaded.repeat_mode, RepeatMode::All);
        assert!(loaded.shuffle);

        db.record_playback_history(&ids[0], 42_000, true).unwrap();
        let hist = db.list_playback_history(10).unwrap();
        assert_eq!(hist.len(), 1);
        assert!(hist[0].completed);

        let _ = fs::remove_dir_all(&root);
    }
}
