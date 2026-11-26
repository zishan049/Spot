use crate::domain::settings::AppSettings;
use crate::errors::{SpotError, SpotErrorCode};
use crate::persistence::database::Database;
use serde::{Deserialize, Serialize};
use std::path::Path;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SpotBackupBundle {
    pub version: u32,
    pub created_at: String,
    pub includes_physical_audio_files: bool,
    pub note: String,
    pub settings: AppSettings,
    pub sources_json: Vec<serde_json::Value>,
    pub tracks_json: Vec<serde_json::Value>,
    pub track_locations_json: Vec<serde_json::Value>,
    pub playcards_json: Vec<serde_json::Value>,
    pub playcard_tracks_json: Vec<serde_json::Value>,
    pub favorites_json: Vec<String>,
    pub history_json: Vec<serde_json::Value>,
}

fn query_table_json(db: &Database, sql: &str) -> Result<Vec<serde_json::Value>, SpotError> {
    let mut stmt = db.conn().prepare(sql).map_err(SpotError::db)?;
    let col_count = stmt.column_count();
    let col_names: Vec<String> = (0..col_count)
        .map(|i| stmt.column_name(i).unwrap_or("").to_string())
        .collect();

    let rows = stmt
        .query_map([], |row| {
            let mut map = serde_json::Map::new();
            for (idx, name) in col_names.iter().enumerate() {
                let val = match row.get_ref(idx)? {
                    rusqlite::types::ValueRef::Null => serde_json::Value::Null,
                    rusqlite::types::ValueRef::Integer(i) => serde_json::json!(i),
                    rusqlite::types::ValueRef::Real(f) => serde_json::json!(f),
                    rusqlite::types::ValueRef::Text(t) => {
                        serde_json::json!(String::from_utf8_lossy(t).to_string())
                    }
                    rusqlite::types::ValueRef::Blob(_) => serde_json::Value::Null,
                };
                map.insert(name.clone(), val);
            }
            Ok(serde_json::Value::Object(map))
        })
        .map_err(SpotError::db)?;

    rows.collect::<Result<Vec<_>, _>>().map_err(SpotError::db)
}

pub fn export_backup(db: &Database, destination: &Path) -> Result<SpotBackupBundle, SpotError> {
    let settings = db.load_app_settings()?;
    let sources_json = query_table_json(
        db,
        "SELECT id, path, normalized_path, label, status, watch_enabled, date_added, last_scanned, track_count FROM library_sources;",
    )?;
    let tracks_json = query_table_json(
        db,
        "SELECT id, canonical_key, title, artist, album, album_artist, genre, year, track_number, track_total, disc_number, disc_total, comment, lyrics, credits, file_extension, container, codec, bitrate_bps, sample_rate_hz, bit_depth, channels, duration_ms, is_lossless, file_size_bytes, has_artwork, artwork_hash, date_added, date_modified FROM tracks;",
    )?;
    let track_locations_json = query_table_json(
        db,
        "SELECT id, track_id, source_id, path, normalized_path, file_size_bytes, modified_at, availability FROM track_locations;",
    )?;
    let playcards_json = query_table_json(
        db,
        "SELECT id, name, description, artwork_mode, custom_artwork_path, created_at, updated_at FROM playcards;",
    )?;
    let playcard_tracks_json = query_table_json(
        db,
        "SELECT playcard_id, track_id, position, added_at FROM playcard_tracks;",
    )?;

    let mut fav_stmt = db
        .conn()
        .prepare("SELECT track_id FROM favorites;")
        .map_err(SpotError::db)?;
    let favorites_json = fav_stmt
        .query_map([], |r| r.get::<_, String>(0))
        .map_err(SpotError::db)?
        .collect::<Result<Vec<_>, _>>()
        .map_err(SpotError::db)?;

    let history_json = query_table_json(
        db,
        "SELECT id, track_id, played_at, duration_played_ms, completed FROM playback_history ORDER BY played_at DESC LIMIT 500;",
    )?;

    let bundle = SpotBackupBundle {
        version: 1,
        created_at: chrono::Utc::now().to_rfc3339(),
        includes_physical_audio_files: false,
        note: "Spot library metadata, PlayCards, favorites, playback history, and settings only. Physical music files are NOT included in this backup.".to_string(),
        settings,
        sources_json,
        tracks_json,
        track_locations_json,
        playcards_json,
        playcard_tracks_json,
        favorites_json,
        history_json,
    };

    let json = serde_json::to_string_pretty(&bundle).map_err(|e| {
        SpotError::new(
            SpotErrorCode::InternalError,
            "Failed to serialize Spot backup.",
            e.to_string(),
            "Try exporting again.",
            true,
        )
    })?;
    std::fs::write(destination, json).map_err(|e| {
        SpotError::new(
            SpotErrorCode::IoError,
            "Spot could not write the backup file.",
            e.to_string(),
            "Choose a writable destination folder.",
            true,
        )
    })?;

    Ok(bundle)
}

pub fn restore_backup(db: &mut Database, source_file: &Path) -> Result<SpotBackupBundle, SpotError> {
    let raw = std::fs::read_to_string(source_file).map_err(|e| {
        SpotError::new(
            SpotErrorCode::IoError,
            "Spot could not read the selected backup file.",
            e.to_string(),
            "Verify the file exists and is readable.",
            true,
        )
    })?;

    let bundle: SpotBackupBundle = serde_json::from_str(&raw).map_err(|e| {
        SpotError::new(
            SpotErrorCode::ValidationError,
            "This file is not a valid Spot metadata backup.",
            e.to_string(),
            "Select a .spot-backup.json file exported by Spot.",
            true,
        )
    })?;

    if bundle.version != 1 {
        return Err(SpotError::new(
            SpotErrorCode::ValidationError,
            "Unsupported backup version.",
            format!("Backup version {} is not supported.", bundle.version),
            "Use a backup exported from a compatible version of Spot.",
            true,
        ));
    }

    db.save_app_settings(&bundle.settings)?;

    let tx = db.conn_mut().transaction().map_err(SpotError::db)?;

    for s in &bundle.sources_json {
        if let (Some(id), Some(path), Some(norm), Some(label)) = (
            s.get("id").and_then(|v| v.as_str()),
            s.get("path").and_then(|v| v.as_str()),
            s.get("normalized_path").and_then(|v| v.as_str()),
            s.get("label").and_then(|v| v.as_str()),
        ) {
            let _ = tx.execute(
                "INSERT OR IGNORE INTO library_sources (id, path, normalized_path, label, status)
                 VALUES (?1, ?2, ?3, ?4, 'pending');",
                rusqlite::params![id, path, norm, label],
            );
        }
    }

    for t in &bundle.tracks_json {
        if let (Some(id), Some(key), Some(title), Some(artist), Some(album)) = (
            t.get("id").and_then(|v| v.as_str()),
            t.get("canonical_key").and_then(|v| v.as_str()),
            t.get("title").and_then(|v| v.as_str()),
            t.get("artist").and_then(|v| v.as_str()),
            t.get("album").and_then(|v| v.as_str()),
        ) {
            let _ = tx.execute(
                "INSERT OR IGNORE INTO tracks (
                    id, canonical_key, title, artist, album, album_artist, genre, year,
                    file_extension, container, codec, bitrate_bps, sample_rate_hz,
                    bit_depth, channels, duration_ms, is_lossless, file_size_bytes
                 ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18);",
                rusqlite::params![
                    id,
                    key,
                    title,
                    artist,
                    album,
                    t.get("album_artist").and_then(|v| v.as_str()),
                    t.get("genre").and_then(|v| v.as_str()),
                    t.get("year").and_then(|v| v.as_i64()),
                    t.get("file_extension").and_then(|v| v.as_str()),
                    t.get("container").and_then(|v| v.as_str()),
                    t.get("codec").and_then(|v| v.as_str()),
                    t.get("bitrate_bps").and_then(|v| v.as_i64()),
                    t.get("sample_rate_hz").and_then(|v| v.as_i64()),
                    t.get("bit_depth").and_then(|v| v.as_i64()),
                    t.get("channels").and_then(|v| v.as_i64()),
                    t.get("duration_ms").and_then(|v| v.as_i64()),
                    t.get("is_lossless").and_then(|v| v.as_i64()),
                    t.get("file_size_bytes").and_then(|v| v.as_i64()).unwrap_or(0),
                ],
            );
            let _ = tx.execute(
                "INSERT INTO tracks_fts (track_id, title, artist, album, album_artist, genre)
                 VALUES (?1, ?2, ?3, ?4, '', '');",
                rusqlite::params![id, title, artist, album],
            );
        }
    }

    for loc in &bundle.track_locations_json {
        if let (Some(id), Some(tid), Some(sid), Some(path), Some(norm), Some(mod_at)) = (
            loc.get("id").and_then(|v| v.as_str()),
            loc.get("track_id").and_then(|v| v.as_str()),
            loc.get("source_id").and_then(|v| v.as_str()),
            loc.get("path").and_then(|v| v.as_str()),
            loc.get("normalized_path").and_then(|v| v.as_str()),
            loc.get("modified_at").and_then(|v| v.as_str()),
        ) {
            let _ = tx.execute(
                "INSERT OR IGNORE INTO track_locations (
                    id, track_id, source_id, path, normalized_path, file_size_bytes, modified_at, availability
                 ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, 'available');",
                rusqlite::params![
                    id,
                    tid,
                    sid,
                    path,
                    norm,
                    loc.get("file_size_bytes").and_then(|v| v.as_i64()).unwrap_or(0),
                    mod_at
                ],
            );
        }
    }

    for pc in &bundle.playcards_json {
        if let (Some(id), Some(name)) = (
            pc.get("id").and_then(|v| v.as_str()),
            pc.get("name").and_then(|v| v.as_str()),
        ) {
            let _ = tx.execute(
                "INSERT OR IGNORE INTO playcards (id, name, description, artwork_mode)
                 VALUES (?1, ?2, ?3, ?4);",
                rusqlite::params![
                    id,
                    name,
                    pc.get("description").and_then(|v| v.as_str()),
                    pc.get("artwork_mode").and_then(|v| v.as_str()).unwrap_or("collage"),
                ],
            );
        }
    }

    for pt in &bundle.playcard_tracks_json {
        if let (Some(pid), Some(tid), Some(pos)) = (
            pt.get("playcard_id").and_then(|v| v.as_str()),
            pt.get("track_id").and_then(|v| v.as_str()),
            pt.get("position").and_then(|v| v.as_i64()),
        ) {
            let _ = tx.execute(
                "INSERT OR IGNORE INTO playcard_tracks (playcard_id, track_id, position)
                 VALUES (?1, ?2, ?3);",
                rusqlite::params![pid, tid, pos],
            );
        }
    }

    for fav_tid in &bundle.favorites_json {
        let _ = tx.execute(
            "INSERT OR IGNORE INTO favorites (track_id) VALUES (?1);",
            rusqlite::params![fav_tid],
        );
    }

    tx.commit().map_err(SpotError::db)?;
    Ok(bundle)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::domain::playcard::PlayCardArtworkMode;
    use crate::domain::settings::SpotTheme;
    use uuid::Uuid;

    #[test]
    fn backup_export_and_restore_round_trip() {
        let backup_file =
            std::env::temp_dir().join(format!("spot_backup_{}.spot-backup.json", Uuid::new_v4()));

        let db1 = Database::open_in_memory().unwrap();
        let mut settings = db1.load_app_settings().unwrap();
        settings.theme = SpotTheme::Studio;
        settings.profile_name = Some("Tester".to_string());
        db1.save_app_settings(&settings).unwrap();
        db1.create_playcard("Saved Mix", None, PlayCardArtworkMode::Collage)
            .unwrap();

        let exported = export_backup(&db1, &backup_file).unwrap();
        assert!(!exported.includes_physical_audio_files);

        let mut db2 = Database::open_in_memory().unwrap();
        let restored = restore_backup(&mut db2, &backup_file).unwrap();
        assert_eq!(restored.settings.theme, SpotTheme::Studio);
        assert_eq!(db2.list_playcards().unwrap().len(), 1);
        assert_eq!(db2.list_playcards().unwrap()[0].name, "Saved Mix");

        let _ = std::fs::remove_file(&backup_file);
    }
}
