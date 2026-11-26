use crate::domain::playcard::{PlayCard, PlayCardArtworkMode};
use crate::domain::track::TrackRow;
use crate::errors::{SpotError, SpotErrorCode};
use crate::persistence::database::Database;
use rusqlite::{params, OptionalExtension};
use serde::Deserialize;
use uuid::Uuid;

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TrackDbMetadataEdit {
    pub title: Option<String>,
    pub artist: Option<String>,
    pub album: Option<String>,
    pub album_artist: Option<String>,
    pub genre: Option<String>,
    pub year: Option<u32>,
    pub comment: Option<String>,
}

impl Database {
    pub fn list_playcards(&self) -> Result<Vec<PlayCard>, SpotError> {
        let mut stmt = self
            .conn()
            .prepare(
                "SELECT
                    p.id,
                    p.name,
                    p.description,
                    p.artwork_mode,
                    p.custom_artwork_path,
                    p.created_at,
                    p.updated_at,
                    COUNT(pt.track_id) AS track_count,
                    COALESCE(SUM(COALESCE(t.duration_ms, 0)), 0) AS total_duration_ms
                 FROM playcards p
                 LEFT JOIN playcard_tracks pt ON pt.playcard_id = p.id
                 LEFT JOIN tracks t ON t.id = pt.track_id
                 GROUP BY p.id
                 ORDER BY p.updated_at DESC, p.created_at DESC;",
            )
            .map_err(SpotError::db)?;

        let rows = stmt
            .query_map([], |r| {
                let mode_str: String = r.get(3)?;
                Ok(PlayCard {
                    id: r.get(0)?,
                    name: r.get(1)?,
                    description: r.get(2)?,
                    artwork_mode: PlayCardArtworkMode::from_db(&mode_str),
                    custom_artwork_path: r.get(4)?,
                    created_at: r.get(5)?,
                    updated_at: r.get(6)?,
                    track_count: r.get(7)?,
                    total_duration_ms: r.get(8)?,
                })
            })
            .map_err(SpotError::db)?;

        rows.collect::<Result<Vec<_>, _>>().map_err(SpotError::db)
    }

    pub fn get_playcard(&self, playcard_id: &str) -> Result<Option<PlayCard>, SpotError> {
        self.conn()
            .query_row(
                "SELECT
                    p.id, p.name, p.description, p.artwork_mode, p.custom_artwork_path,
                    p.created_at, p.updated_at,
                    COUNT(pt.track_id) AS track_count,
                    COALESCE(SUM(COALESCE(t.duration_ms, 0)), 0) AS total_duration_ms
                 FROM playcards p
                 LEFT JOIN playcard_tracks pt ON pt.playcard_id = p.id
                 LEFT JOIN tracks t ON t.id = pt.track_id
                 WHERE p.id = ?1
                 GROUP BY p.id;",
                params![playcard_id],
                |r| {
                    let mode_str: String = r.get(3)?;
                    Ok(PlayCard {
                        id: r.get(0)?,
                        name: r.get(1)?,
                        description: r.get(2)?,
                        artwork_mode: PlayCardArtworkMode::from_db(&mode_str),
                        custom_artwork_path: r.get(4)?,
                        created_at: r.get(5)?,
                        updated_at: r.get(6)?,
                        track_count: r.get(7)?,
                        total_duration_ms: r.get(8)?,
                    })
                },
            )
            .optional()
            .map_err(SpotError::db)
    }

    pub fn create_playcard(
        &self,
        name: &str,
        description: Option<&str>,
        artwork_mode: PlayCardArtworkMode,
    ) -> Result<PlayCard, SpotError> {
        let trimmed = name.trim();
        if trimmed.is_empty() {
            return Err(SpotError::new(
                SpotErrorCode::ValidationError,
                "PlayCard name cannot be empty.",
                "An empty name was submitted.",
                "Enter a name for your PlayCard and try again.",
                true,
            ));
        }

        let id = Uuid::new_v4().to_string();
        self.conn()
            .execute(
                "INSERT INTO playcards (id, name, description, artwork_mode)
                 VALUES (?1, ?2, ?3, ?4);",
                params![&id, trimmed, description, artwork_mode.as_str()],
            )
            .map_err(SpotError::db)?;

        self.get_playcard(&id)?
            .ok_or_else(|| SpotError::db("Created PlayCard could not be loaded"))
    }

    pub fn update_playcard(
        &self,
        playcard_id: &str,
        name: &str,
        description: Option<&str>,
        artwork_mode: PlayCardArtworkMode,
    ) -> Result<PlayCard, SpotError> {
        let trimmed = name.trim();
        if trimmed.is_empty() {
            return Err(SpotError::new(
                SpotErrorCode::ValidationError,
                "PlayCard name cannot be empty.",
                "An empty name was submitted.",
                "Enter a valid PlayCard name.",
                true,
            ));
        }

        let affected = self
            .conn()
            .execute(
                "UPDATE playcards
                 SET name = ?1, description = ?2, artwork_mode = ?3, updated_at = datetime('now')
                 WHERE id = ?4;",
                params![trimmed, description, artwork_mode.as_str(), playcard_id],
            )
            .map_err(SpotError::db)?;

        if affected == 0 {
            return Err(SpotError::not_found(
                "PlayCard not found.",
                format!("No PlayCard exists with ID {}.", playcard_id),
                "Refresh PlayCards.",
            ));
        }

        self.get_playcard(playcard_id)?
            .ok_or_else(|| SpotError::db("Updated PlayCard could not be loaded"))
    }

    pub fn duplicate_playcard(&mut self, playcard_id: &str) -> Result<PlayCard, SpotError> {
        let existing = self.get_playcard(playcard_id)?.ok_or_else(|| {
            SpotError::not_found(
                "PlayCard not found.",
                "The PlayCard you tried to duplicate no longer exists.",
                "Refresh PlayCards.",
            )
        })?;
        let tracks = self.get_playcard_tracks(playcard_id)?;
        let new_id = Uuid::new_v4().to_string();
        let copy_name = format!("{} (Copy)", existing.name);

        let tx = self.conn_mut().transaction().map_err(SpotError::db)?;
        tx.execute(
            "INSERT INTO playcards (id, name, description, artwork_mode, custom_artwork_path)
             VALUES (?1, ?2, ?3, ?4, ?5);",
            params![
                &new_id,
                &copy_name,
                &existing.description,
                existing.artwork_mode.as_str(),
                &existing.custom_artwork_path
            ],
        )
        .map_err(SpotError::db)?;

        for (idx, t) in tracks.iter().enumerate() {
            tx.execute(
                "INSERT INTO playcard_tracks (playcard_id, track_id, position)
                 VALUES (?1, ?2, ?3);",
                params![&new_id, &t.id, idx as i64],
            )
            .map_err(SpotError::db)?;
        }
        tx.commit().map_err(SpotError::db)?;

        self.get_playcard(&new_id)?
            .ok_or_else(|| SpotError::db("Duplicated PlayCard could not be loaded"))
    }

    /// Deletes a PlayCard from SQLite. Never touches physical music files or library tracks.
    pub fn delete_playcard(&self, playcard_id: &str) -> Result<(), SpotError> {
        self.conn()
            .execute("DELETE FROM playcards WHERE id = ?1;", params![playcard_id])
            .map_err(SpotError::db)?;
        Ok(())
    }

    pub fn get_playcard_tracks(&self, playcard_id: &str) -> Result<Vec<TrackRow>, SpotError> {
        let mut stmt = self
            .conn()
            .prepare(
                "SELECT track_id FROM playcard_tracks
                 WHERE playcard_id = ?1
                 ORDER BY position ASC;",
            )
            .map_err(SpotError::db)?;
        let ids: Vec<String> = stmt
            .query_map(params![playcard_id], |r| r.get(0))
            .map_err(SpotError::db)?
            .collect::<Result<Vec<_>, _>>()
            .map_err(SpotError::db)?;

        let mut tracks = Vec::with_capacity(ids.len());
        for id in ids {
            if let Some(track) = self.get_track_by_id(&id)? {
                tracks.push(track);
            }
        }
        Ok(tracks)
    }

    pub fn add_tracks_to_playcard(
        &mut self,
        playcard_id: &str,
        track_ids: &[String],
    ) -> Result<usize, SpotError> {
        let tx = self.conn_mut().transaction().map_err(SpotError::db)?;
        let mut next_pos: i64 = tx
            .query_row(
                "SELECT COALESCE(MAX(position) + 1, 0) FROM playcard_tracks WHERE playcard_id = ?1;",
                params![playcard_id],
                |r| r.get(0),
            )
            .unwrap_or(0);

        let mut added = 0usize;
        for tid in track_ids {
            tx.execute(
                "INSERT INTO playcard_tracks (playcard_id, track_id, position)
                 VALUES (?1, ?2, ?3);",
                params![playcard_id, tid, next_pos],
            )
            .map_err(SpotError::db)?;
            next_pos += 1;
            added += 1;
        }

        tx.execute(
            "UPDATE playcards SET updated_at = datetime('now') WHERE id = ?1;",
            params![playcard_id],
        )
        .map_err(SpotError::db)?;
        tx.commit().map_err(SpotError::db)?;
        Ok(added)
    }

    pub fn remove_playcard_track_at(
        &mut self,
        playcard_id: &str,
        position: i64,
    ) -> Result<(), SpotError> {
        let tx = self.conn_mut().transaction().map_err(SpotError::db)?;
        tx.execute(
            "DELETE FROM playcard_tracks WHERE playcard_id = ?1 AND position = ?2;",
            params![playcard_id, position],
        )
        .map_err(SpotError::db)?;

        // Compact remaining positions cleanly
        let remaining: Vec<String> = {
            let mut stmt = tx
                .prepare(
                    "SELECT track_id FROM playcard_tracks WHERE playcard_id = ?1 ORDER BY position ASC;",
                )
                .map_err(SpotError::db)?;
            let items = stmt
                .query_map(params![playcard_id], |r| r.get(0))
                .map_err(SpotError::db)?
                .collect::<Result<Vec<_>, _>>()
                .map_err(SpotError::db)?;
            items
        };

        tx.execute(
            "DELETE FROM playcard_tracks WHERE playcard_id = ?1;",
            params![playcard_id],
        )
        .map_err(SpotError::db)?;

        for (idx, tid) in remaining.into_iter().enumerate() {
            tx.execute(
                "INSERT INTO playcard_tracks (playcard_id, track_id, position) VALUES (?1, ?2, ?3);",
                params![playcard_id, tid, idx as i64],
            )
            .map_err(SpotError::db)?;
        }

        tx.execute(
            "UPDATE playcards SET updated_at = datetime('now') WHERE id = ?1;",
            params![playcard_id],
        )
        .map_err(SpotError::db)?;
        tx.commit().map_err(SpotError::db)?;
        Ok(())
    }

    pub fn reorder_playcard_track(
        &mut self,
        playcard_id: &str,
        from_pos: usize,
        to_pos: usize,
    ) -> Result<(), SpotError> {
        let tx = self.conn_mut().transaction().map_err(SpotError::db)?;
        let mut items: Vec<String> = {
            let mut stmt = tx
                .prepare(
                    "SELECT track_id FROM playcard_tracks WHERE playcard_id = ?1 ORDER BY position ASC;",
                )
                .map_err(SpotError::db)?;
            let rows = stmt
                .query_map(params![playcard_id], |r| r.get(0))
                .map_err(SpotError::db)?
                .collect::<Result<Vec<_>, _>>()
                .map_err(SpotError::db)?;
            rows
        };

        if from_pos < items.len() && to_pos < items.len() && from_pos != to_pos {
            let item = items.remove(from_pos);
            items.insert(to_pos, item);

            tx.execute(
                "DELETE FROM playcard_tracks WHERE playcard_id = ?1;",
                params![playcard_id],
            )
            .map_err(SpotError::db)?;

            for (idx, tid) in items.into_iter().enumerate() {
                tx.execute(
                    "INSERT INTO playcard_tracks (playcard_id, track_id, position) VALUES (?1, ?2, ?3);",
                    params![playcard_id, tid, idx as i64],
                )
                .map_err(SpotError::db)?;
            }

            tx.execute(
                "UPDATE playcards SET updated_at = datetime('now') WHERE id = ?1;",
                params![playcard_id],
            )
            .map_err(SpotError::db)?;
        }

        tx.commit().map_err(SpotError::db)?;
        Ok(())
    }

    pub fn toggle_favorite(&self, track_id: &str) -> Result<bool, SpotError> {
        let exists: i64 = self
            .conn()
            .query_row(
                "SELECT COUNT(*) FROM favorites WHERE track_id = ?1;",
                params![track_id],
                |r| r.get(0),
            )
            .unwrap_or(0);

        if exists > 0 {
            self.conn()
                .execute("DELETE FROM favorites WHERE track_id = ?1;", params![track_id])
                .map_err(SpotError::db)?;
            Ok(false)
        } else {
            self.conn()
                .execute(
                    "INSERT INTO favorites (track_id) VALUES (?1);",
                    params![track_id],
                )
                .map_err(SpotError::db)?;
            Ok(true)
        }
    }

    /// Updates Spot's indexed metadata ONLY (does not rewrite physical audio tags).
    pub fn update_track_db_metadata(
        &mut self,
        track_id: &str,
        edit: &TrackDbMetadataEdit,
    ) -> Result<TrackRow, SpotError> {
        let current = self.get_track_by_id(track_id)?.ok_or_else(|| {
            SpotError::not_found(
                "Track not found.",
                "No indexed track matches this ID.",
                "Refresh your library.",
            )
        })?;

        let title = edit
            .title
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .unwrap_or(&current.title)
            .to_string();
        let artist = edit
            .artist
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .unwrap_or(&current.artist)
            .to_string();
        let album = edit
            .album
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .unwrap_or(&current.album)
            .to_string();
        let album_artist = edit.album_artist.clone().or(current.album_artist);
        let genre = edit.genre.clone().or(current.genre);
        let year = edit.year.or(current.year);
        let comment = edit.comment.clone().or(current.comment);

        let tx = self.conn_mut().transaction().map_err(SpotError::db)?;
        tx.execute(
            "UPDATE tracks
             SET title = ?1, artist = ?2, album = ?3, album_artist = ?4,
                 genre = ?5, year = ?6, comment = ?7
             WHERE id = ?8;",
            params![
                &title,
                &artist,
                &album,
                &album_artist,
                &genre,
                year,
                &comment,
                track_id
            ],
        )
        .map_err(SpotError::db)?;

        tx.execute("DELETE FROM tracks_fts WHERE track_id = ?1;", params![track_id])
            .map_err(SpotError::db)?;
        tx.execute(
            "INSERT INTO tracks_fts (track_id, title, artist, album, album_artist, genre)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6);",
            params![
                track_id,
                &title,
                &artist,
                &album,
                album_artist.as_deref().unwrap_or(""),
                genre.as_deref().unwrap_or("")
            ],
        )
        .map_err(SpotError::db)?;
        tx.commit().map_err(SpotError::db)?;

        self.get_track_by_id(track_id)?
            .ok_or_else(|| SpotError::db("Updated track could not be reloaded"))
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
    fn playcard_crud_ordering_and_safe_delete() {
        let root = std::env::temp_dir().join(format!("spot_pc_{}", Uuid::new_v4()));
        fs::create_dir_all(&root).unwrap();
        let f1 = root.join("A.wav");
        let f2 = root.join("B.wav");
        write_wav(&f1);
        write_wav(&f2);

        let mut db = Database::open_in_memory().unwrap();
        let src = db.add_library_source(&root).unwrap();
        let scanner = LibraryScanner::new();
        let out = scanner.scan_sources(&[(src.id.clone(), root.clone())], &HashMap::new(), |_| {});
        db.apply_scan_outcome("j", &[src.id], &out).unwrap();

        let tracks = db
            .query_tracks(&crate::persistence::library_repo::TrackQueryFilter {
                sort_by: Some("title".into()),
                order: Some("asc".into()),
                availability: None,
                source_id: None,
                format: None,
                favorites_only: None,
                limit: None,
                offset: None,
            })
            .unwrap();
        assert_eq!(tracks.len(), 2);

        let pc = db
            .create_playcard("Focus Mix", Some("Late night"), PlayCardArtworkMode::Collage)
            .unwrap();
        db.add_tracks_to_playcard(&pc.id, &[tracks[0].id.clone(), tracks[1].id.clone()])
            .unwrap();

        // Reorder B before A
        db.reorder_playcard_track(&pc.id, 1, 0).unwrap();
        let ordered = db.get_playcard_tracks(&pc.id).unwrap();
        assert_eq!(ordered[0].id, tracks[1].id);
        assert_eq!(ordered[1].id, tracks[0].id);

        // Toggle favorite
        assert!(db.toggle_favorite(&tracks[0].id).unwrap());
        assert!(!db.toggle_favorite(&tracks[0].id).unwrap());

        // Delete PlayCard -> physical files and library tracks remain intact
        db.delete_playcard(&pc.id).unwrap();
        assert!(f1.exists());
        assert!(f2.exists());
        assert!(db.get_track_by_id(&tracks[0].id).unwrap().is_some());

        let _ = fs::remove_dir_all(&root);
    }
}
