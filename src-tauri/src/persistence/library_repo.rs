use crate::domain::audio_properties::AudioProperties;
use crate::domain::library_source::{LibrarySource, SourceStatus, TrackAvailability};
use crate::domain::track::TrackRow;
use crate::errors::{SpotError, SpotErrorCode};
use crate::filesystem::identity::{canonicalize_best_effort, normalize_path_key};
use crate::library::scanner::{ExistingLocationSig, ScanOutcome};
use crate::persistence::database::Database;
use rusqlite::{params, OptionalExtension, Row};
use serde::{Deserialize, Serialize};
use std::collections::{HashMap, HashSet};
use std::path::Path;
use uuid::Uuid;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TrackQueryFilter {
    pub sort_by: Option<String>,
    pub order: Option<String>,
    pub availability: Option<String>,
    pub source_id: Option<String>,
    pub format: Option<String>,
    pub favorites_only: Option<bool>,
    pub limit: Option<u32>,
    pub offset: Option<u32>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AlbumSummary {
    pub album: String,
    pub artist: String,
    pub track_count: i64,
    pub total_duration_ms: i64,
    pub artwork_hash: Option<String>,
    pub representative_track_id: String,
    pub has_artwork: bool,
    pub year: Option<u32>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ArtistSummary {
    pub artist: String,
    pub track_count: i64,
    pub album_count: i64,
    pub representative_track_id: String,
    pub has_artwork: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AvailabilityReconcileResult {
    pub changed: bool,
    pub marked_unavailable: usize,
    pub restored: usize,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ScanResultSummary {
    pub job_id: String,
    pub cancelled: bool,
    pub total_discovered: usize,
    pub added: usize,
    pub updated: usize,
    pub skipped_unchanged: usize,
    pub marked_missing: usize,
}

fn map_track_row(row: &Row<'_>) -> rusqlite::Result<TrackRow> {
    let availability_str: String = row.get("availability")?;
    let is_lossless_int: Option<i64> = row.get("is_lossless")?;

    Ok(TrackRow {
        id: row.get("id")?,
        source_id: row.get("source_id")?,
        path: row.get("path")?,
        title: row.get("title")?,
        artist: row.get("artist")?,
        album: row.get("album")?,
        album_artist: row.get("album_artist")?,
        genre: row.get("genre")?,
        year: row.get("year")?,
        track_number: row.get("track_number")?,
        track_total: row.get("track_total")?,
        disc_number: row.get("disc_number")?,
        disc_total: row.get("disc_total")?,
        comment: row.get("comment")?,
        lyrics: row.get("lyrics")?,
        credits: row.get("credits")?,
        audio: AudioProperties {
            file_extension: row.get("file_extension")?,
            container: row.get("container")?,
            codec: row.get("codec")?,
            bitrate_bps: row.get::<_, Option<i64>>("bitrate_bps")?.map(|v| v as u64),
            sample_rate_hz: row.get::<_, Option<i64>>("sample_rate_hz")?.map(|v| v as u32),
            bit_depth: row.get::<_, Option<i64>>("bit_depth")?.map(|v| v as u8),
            channels: row.get::<_, Option<i64>>("channels")?.map(|v| v as u8),
            duration_ms: row.get::<_, Option<i64>>("duration_ms")?.map(|v| v as u64),
            is_lossless: is_lossless_int.map(|v| v != 0),
        },
        file_size_bytes: row.get::<_, i64>("file_size_bytes")? as u64,
        has_artwork: row.get::<_, i64>("has_artwork")? != 0,
        artwork_hash: row.get("artwork_hash")?,
        is_favorite: row.get::<_, i64>("is_favorite")? != 0,
        availability: TrackAvailability::from_db(&availability_str),
        date_added: row.get("date_added")?,
        date_modified: row.get("date_modified")?,
        last_error: row.get("last_error")?,
    })
}

const TRACK_SELECT_SQL: &str = "
SELECT
  t.id,
  tl.source_id,
  tl.path,
  t.title,
  t.artist,
  t.album,
  t.album_artist,
  t.genre,
  t.year,
  t.track_number,
  t.track_total,
  t.disc_number,
  t.disc_total,
  t.comment,
  t.lyrics,
  t.credits,
  t.file_extension,
  t.container,
  t.codec,
  t.bitrate_bps,
  t.sample_rate_hz,
  t.bit_depth,
  t.channels,
  t.duration_ms,
  t.is_lossless,
  t.file_size_bytes,
  t.has_artwork,
  t.artwork_hash,
  t.date_added,
  t.date_modified,
  tl.availability,
  tl.last_error,
  CASE WHEN f.track_id IS NOT NULL THEN 1 ELSE 0 END AS is_favorite
FROM tracks t
JOIN track_locations tl ON tl.track_id = t.id
LEFT JOIN favorites f ON f.track_id = t.id
";

impl Database {
    pub fn add_library_source(&self, path: &Path) -> Result<LibrarySource, SpotError> {
        let canonical = canonicalize_best_effort(path);
        if !canonical.exists() || !canonical.is_dir() {
            return Err(SpotError::new(
                SpotErrorCode::PathNotFound,
                "Spot could not find the selected folder.",
                format!("Path does not exist or is not a directory: {}", canonical.display()),
                "Choose an existing music folder using the native folder picker.",
                true,
            ));
        }
        if std::fs::read_dir(&canonical).is_err() {
            return Err(SpotError::new(
                SpotErrorCode::PermissionDenied,
                "Spot does not have permission to read this folder.",
                format!("Access denied for {}", canonical.display()),
                "Grant read permissions to the folder or choose another Song Space location.",
                true,
            ));
        }

        let norm = normalize_path_key(&canonical);
        let display_path = canonical.to_string_lossy().to_string();
        let label = canonical
            .file_name()
            .and_then(|n| n.to_str())
            .filter(|s| !s.trim().is_empty())
            .unwrap_or(&display_path)
            .to_string();

        if let Some(existing) = self.get_library_source_by_normalized(&norm)? {
            return Ok(existing);
        }

        let id = Uuid::new_v4().to_string();
        self.conn()
            .execute(
                "INSERT INTO library_sources (id, path, normalized_path, label, status)
                 VALUES (?1, ?2, ?3, ?4, 'pending');",
                params![&id, &display_path, &norm, &label],
            )
            .map_err(SpotError::db)?;

        self.get_library_source_by_id(&id)?
            .ok_or_else(|| SpotError::db("Inserted library source could not be reloaded"))
    }

    pub fn get_library_source_by_id(&self, id: &str) -> Result<Option<LibrarySource>, SpotError> {
        self.conn()
            .query_row(
                "SELECT id, path, label, status, watch_enabled, date_added, last_scanned, track_count, last_error
                 FROM library_sources WHERE id = ?1;",
                params![id],
                |r| {
                    let status_str: String = r.get(3)?;
                    Ok(LibrarySource {
                        id: r.get(0)?,
                        path: r.get(1)?,
                        label: r.get(2)?,
                        status: SourceStatus::from_db(&status_str),
                        watch_enabled: r.get::<_, i64>(4)? != 0,
                        date_added: r.get(5)?,
                        last_scanned: r.get(6)?,
                        track_count: r.get(7)?,
                        last_error: r.get(8)?,
                    })
                },
            )
            .optional()
            .map_err(SpotError::db)
    }

    fn get_library_source_by_normalized(
        &self,
        norm: &str,
    ) -> Result<Option<LibrarySource>, SpotError> {
        self.conn()
            .query_row(
                "SELECT id, path, label, status, watch_enabled, date_added, last_scanned, track_count, last_error
                 FROM library_sources WHERE normalized_path = ?1;",
                params![norm],
                |r| {
                    let status_str: String = r.get(3)?;
                    Ok(LibrarySource {
                        id: r.get(0)?,
                        path: r.get(1)?,
                        label: r.get(2)?,
                        status: SourceStatus::from_db(&status_str),
                        watch_enabled: r.get::<_, i64>(4)? != 0,
                        date_added: r.get(5)?,
                        last_scanned: r.get(6)?,
                        track_count: r.get(7)?,
                        last_error: r.get(8)?,
                    })
                },
            )
            .optional()
            .map_err(SpotError::db)
    }

    pub fn list_library_sources(&self) -> Result<Vec<LibrarySource>, SpotError> {
        let mut stmt = self
            .conn()
            .prepare(
                "SELECT id, path, label, status, watch_enabled, date_added, last_scanned, track_count, last_error
                 FROM library_sources ORDER BY date_added ASC;",
            )
            .map_err(SpotError::db)?;

        let rows = stmt
            .query_map([], |r| {
                let status_str: String = r.get(3)?;
                let path_str: String = r.get(1)?;
                let p = Path::new(&path_str);
                let live_status = if !p.exists() || !p.is_dir() {
                    SourceStatus::Unavailable
                } else {
                    SourceStatus::from_db(&status_str)
                };

                Ok(LibrarySource {
                    id: r.get(0)?,
                    path: path_str,
                    label: r.get(2)?,
                    status: live_status,
                    watch_enabled: r.get::<_, i64>(4)? != 0,
                    date_added: r.get(5)?,
                    last_scanned: r.get(6)?,
                    track_count: r.get(7)?,
                    last_error: r.get(8)?,
                })
            })
            .map_err(SpotError::db)?;

        rows.collect::<Result<Vec<_>, _>>().map_err(SpotError::db)
    }

    /// Lightweight pure-SQL query for background folder watching (avoids disk I/O while holding DB lock).
    pub fn list_watched_source_paths(&self) -> Result<Vec<(String, String)>, SpotError> {
        let mut stmt = self
            .conn()
            .prepare("SELECT id, path FROM library_sources WHERE watch_enabled != 0;")
            .map_err(SpotError::db)?;
        let rows = stmt
            .query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?)))
            .map_err(SpotError::db)?;
        rows.collect::<Result<Vec<_>, _>>().map_err(SpotError::db)
    }

    /// Removes a Song Space source from Spot's index without deleting any physical files.
    pub fn remove_library_source(&mut self, source_id: &str) -> Result<(), SpotError> {
        let tx = self.conn_mut().transaction().map_err(SpotError::db)?;
        tx.execute("DELETE FROM library_sources WHERE id = ?1;", params![source_id])
            .map_err(SpotError::db)?;
        // Clean up logical tracks that no longer have any location in any source.
        tx.execute(
            "DELETE FROM tracks WHERE id NOT IN (SELECT DISTINCT track_id FROM track_locations);",
            [],
        )
        .map_err(SpotError::db)?;
        tx.execute(
            "DELETE FROM tracks_fts WHERE track_id NOT IN (SELECT id FROM tracks);",
            [],
        )
        .map_err(SpotError::db)?;
        tx.commit().map_err(SpotError::db)?;
        Ok(())
    }

    pub fn load_existing_location_sigs(
        &self,
        source_ids: &[String],
    ) -> Result<HashMap<String, ExistingLocationSig>, SpotError> {
        let mut map = HashMap::new();
        let mut stmt = self
            .conn()
            .prepare(
                "SELECT source_id, normalized_path, track_id, file_size_bytes, modified_at
                 FROM track_locations;",
            )
            .map_err(SpotError::db)?;
        let source_set: HashSet<&str> = source_ids.iter().map(String::as_str).collect();
        let rows = stmt
            .query_map([], |r| {
                Ok((
                    r.get::<_, String>(0)?,
                    r.get::<_, String>(1)?,
                    r.get::<_, String>(2)?,
                    r.get::<_, i64>(3)? as u64,
                    r.get::<_, String>(4)?,
                ))
            })
            .map_err(SpotError::db)?;

        for row in rows {
            let (src_id, norm, track_id, size, modified_at) = row.map_err(SpotError::db)?;
            if source_set.is_empty() || source_set.contains(src_id.as_str()) {
                map.insert(
                    norm,
                    ExistingLocationSig {
                        track_id,
                        file_size_bytes: size,
                        modified_at,
                    },
                );
            }
        }
        Ok(map)
    }

    pub fn apply_scan_outcome(
        &mut self,
        job_id: &str,
        scanned_source_ids: &[String],
        outcome: &ScanOutcome,
    ) -> Result<ScanResultSummary, SpotError> {
        let tx = self.conn_mut().transaction().map_err(SpotError::db)?;
        let mut added = 0usize;
        let mut updated = 0usize;
        let mut marked_missing = 0usize;

        let unavailable_map: HashMap<&str, &str> = outcome
            .unavailable_sources
            .iter()
            .map(|(id, err)| (id.as_str(), err.as_str()))
            .collect();

        // 1. Reconcile missing locations first (so moved-file detection can match them)
        if !outcome.cancelled {
            for src_id in scanned_source_ids {
                if let Some(err_msg) = unavailable_map.get(src_id.as_str()) {
                    tx.execute(
                        "UPDATE library_sources SET status = 'unavailable', last_error = ?1 WHERE id = ?2;",
                        params![err_msg, src_id],
                    )
                    .map_err(SpotError::db)?;
                    let changed = tx
                        .execute(
                            "UPDATE track_locations
                             SET availability = 'missing', last_error = ?1
                             WHERE source_id = ?2 AND availability = 'available';",
                            params![err_msg, src_id],
                        )
                        .map_err(SpotError::db)?;
                    marked_missing += changed;
                } else {
                    let mut loc_stmt = tx
                        .prepare(
                            "SELECT id, normalized_path, availability FROM track_locations WHERE source_id = ?1;",
                        )
                        .map_err(SpotError::db)?;
                    let locs: Vec<(String, String, String)> = loc_stmt
                        .query_map(params![src_id], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)))
                        .map_err(SpotError::db)?
                        .collect::<Result<Vec<_>, _>>()
                        .map_err(SpotError::db)?;

                    for (loc_id, norm_path, prev_avail) in locs {
                        if !outcome.seen_normalized_paths.contains(&norm_path)
                            && prev_avail == "available"
                        {
                            tx.execute(
                                "UPDATE track_locations
                                 SET availability = 'missing',
                                     last_error = 'File is no longer present at its indexed location.'
                                 WHERE id = ?1;",
                                params![&loc_id],
                            )
                            .map_err(SpotError::db)?;
                            marked_missing += 1;
                        }
                    }
                }
            }
        }

        // 2. Upsert scanned candidates (with overlapping-root dedup & moved-file reconciliation)
        for cand in &outcome.extracted {
            let m = &cand.metadata;
            let path_str = cand.path.to_string_lossy().to_string();

            // Check if this normalized path already exists
            let existing_by_path: Option<String> = tx
                .query_row(
                    "SELECT track_id FROM track_locations WHERE normalized_path = ?1;",
                    params![&cand.normalized_path],
                    |r| r.get(0),
                )
                .optional()
                .map_err(SpotError::db)?;

            let track_id = if let Some(tid) = existing_by_path {
                updated += 1;
                tid
            } else {
                // Moved-file reconciliation: check if a missing track has matching size + title (+ duration if known)
                let moved_match: Option<String> = tx
                    .query_row(
                        "SELECT t.id FROM tracks t
                         JOIN track_locations tl ON tl.track_id = t.id
                         WHERE tl.availability = 'missing'
                           AND t.file_size_bytes = ?1
                           AND t.title = ?2
                         LIMIT 1;",
                        params![m.file_size_bytes as i64, &m.title],
                        |r| r.get(0),
                    )
                    .optional()
                    .map_err(SpotError::db)?;

                if let Some(tid) = moved_match {
                    tx.execute(
                        "DELETE FROM track_locations WHERE track_id = ?1 AND availability = 'missing';",
                        params![&tid],
                    )
                    .map_err(SpotError::db)?;
                    updated += 1;
                    tid
                } else {
                    added += 1;
                    Uuid::new_v4().to_string()
                }
            };

            let is_lossless_int: Option<i64> = m.audio.is_lossless.map(|b| if b { 1 } else { 0 });

            tx.execute(
                "INSERT INTO tracks (
                    id, canonical_key, title, artist, album, album_artist, genre, year,
                    track_number, track_total, disc_number, disc_total, comment, lyrics, credits,
                    file_extension, container, codec, bitrate_bps, sample_rate_hz, bit_depth,
                    channels, duration_ms, is_lossless, file_size_bytes, has_artwork,
                    date_modified, last_indexed
                ) VALUES (
                    ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8,
                    ?9, ?10, ?11, ?12, ?13, ?14, ?15,
                    ?16, ?17, ?18, ?19, ?20, ?21,
                    ?22, ?23, ?24, ?25, ?26,
                    ?27, datetime('now')
                )
                ON CONFLICT(id) DO UPDATE SET
                    canonical_key = excluded.canonical_key,
                    title = excluded.title,
                    artist = excluded.artist,
                    album = excluded.album,
                    album_artist = excluded.album_artist,
                    genre = excluded.genre,
                    year = excluded.year,
                    track_number = excluded.track_number,
                    track_total = excluded.track_total,
                    disc_number = excluded.disc_number,
                    disc_total = excluded.disc_total,
                    comment = excluded.comment,
                    lyrics = COALESCE(excluded.lyrics, tracks.lyrics),
                    credits = COALESCE(excluded.credits, tracks.credits),
                    file_extension = excluded.file_extension,
                    container = excluded.container,
                    codec = excluded.codec,
                    bitrate_bps = excluded.bitrate_bps,
                    sample_rate_hz = excluded.sample_rate_hz,
                    bit_depth = excluded.bit_depth,
                    channels = excluded.channels,
                    duration_ms = excluded.duration_ms,
                    is_lossless = excluded.is_lossless,
                    file_size_bytes = excluded.file_size_bytes,
                    has_artwork = excluded.has_artwork,
                    artwork_hash = CASE
                        WHEN excluded.has_artwork = 0 THEN NULL
                        WHEN tracks.file_size_bytes != excluded.file_size_bytes
                          OR COALESCE(tracks.date_modified, '') != COALESCE(excluded.date_modified, '') THEN NULL
                        ELSE tracks.artwork_hash
                    END,
                    date_modified = excluded.date_modified,
                    last_indexed = datetime('now');",
                params![
                    &track_id,
                    &cand.normalized_path,
                    &m.title,
                    &m.artist,
                    &m.album,
                    &m.album_artist,
                    &m.genre,
                    &m.year,
                    &m.track_number,
                    &m.track_total,
                    &m.disc_number,
                    &m.disc_total,
                    &m.comment,
                    &m.lyrics,
                    &m.credits,
                    &m.audio.file_extension,
                    &m.audio.container,
                    &m.audio.codec,
                    m.audio.bitrate_bps.map(|v| v as i64),
                    m.audio.sample_rate_hz.map(|v| v as i64),
                    m.audio.bit_depth.map(|v| v as i64),
                    m.audio.channels.map(|v| v as i64),
                    m.audio.duration_ms.map(|v| v as i64),
                    is_lossless_int,
                    m.file_size_bytes as i64,
                    if m.has_artwork { 1i64 } else { 0i64 },
                    &m.date_modified,
                ],
            )
            .map_err(SpotError::db)?;

            let loc_id = Uuid::new_v4().to_string();
            tx.execute(
                "INSERT INTO track_locations (
                    id, track_id, source_id, path, normalized_path,
                    file_size_bytes, modified_at, availability, last_seen_at, last_error
                ) VALUES (
                    ?1, ?2, ?3, ?4, ?5,
                    ?6, ?7, ?8, datetime('now'), ?9
                )
                ON CONFLICT(normalized_path) DO UPDATE SET
                    track_id = excluded.track_id,
                    source_id = excluded.source_id,
                    path = excluded.path,
                    file_size_bytes = excluded.file_size_bytes,
                    modified_at = excluded.modified_at,
                    availability = excluded.availability,
                    last_seen_at = datetime('now'),
                    last_error = excluded.last_error;",
                params![
                    &loc_id,
                    &track_id,
                    &cand.source_id,
                    &path_str,
                    &cand.normalized_path,
                    m.file_size_bytes as i64,
                    &m.date_modified,
                    m.availability.as_str(),
                    &m.last_error,
                ],
            )
            .map_err(SpotError::db)?;

            // Update FTS5 entry
            tx.execute("DELETE FROM tracks_fts WHERE track_id = ?1;", params![&track_id])
                .map_err(SpotError::db)?;
            tx.execute(
                "INSERT INTO tracks_fts (track_id, title, artist, album, album_artist, genre)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6);",
                params![
                    &track_id,
                    &m.title,
                    &m.artist,
                    &m.album,
                    m.album_artist.as_deref().unwrap_or(""),
                    m.genre.as_deref().unwrap_or(""),
                ],
            )
            .map_err(SpotError::db)?;
        }

        // 3. Re-mark any previously missing files that were seen again as available
        if !outcome.cancelled {
            for seen_norm in &outcome.seen_normalized_paths {
                tx.execute(
                    "UPDATE track_locations
                     SET availability = 'available', last_seen_at = datetime('now'), last_error = NULL
                     WHERE normalized_path = ?1 AND availability = 'missing';",
                    params![seen_norm],
                )
                .map_err(SpotError::db)?;
            }

            // Refresh source status & counts
            for src_id in scanned_source_ids {
                if !unavailable_map.contains_key(src_id.as_str()) {
                    let count: i64 = tx
                        .query_row(
                            "SELECT COUNT(*) FROM track_locations WHERE source_id = ?1;",
                            params![src_id],
                            |r| r.get(0),
                        )
                        .unwrap_or(0);
                    tx.execute(
                        "UPDATE library_sources
                         SET status = 'indexed', last_scanned = datetime('now'),
                             track_count = ?1, last_error = NULL
                         WHERE id = ?2;",
                        params![count, src_id],
                    )
                    .map_err(SpotError::db)?;
                }
            }
        }

        // 4. Record scan job history
        let status = if outcome.cancelled { "cancelled" } else { "completed" };
        tx.execute(
            "INSERT INTO scan_jobs (
                id, source_id, status, files_total, files_processed,
                files_added, files_updated, files_missing, files_skipped, finished_at
            ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, datetime('now'));",
            params![
                job_id,
                if scanned_source_ids.len() == 1 {
                    Some(scanned_source_ids[0].as_str())
                } else {
                    None
                },
                status,
                outcome.total_discovered as i64,
                outcome.extracted.len() as i64,
                added as i64,
                updated as i64,
                marked_missing as i64,
                outcome.skipped_unchanged as i64,
            ],
        )
        .map_err(SpotError::db)?;

        tx.commit().map_err(SpotError::db)?;

        Ok(ScanResultSummary {
            job_id: job_id.to_string(),
            cancelled: outcome.cancelled,
            total_discovered: outcome.total_discovered,
            added,
            updated,
            skipped_unchanged: outcome.skipped_unchanged,
            marked_missing,
        })
    }

    pub fn query_tracks(&self, filter: &TrackQueryFilter) -> Result<Vec<TrackRow>, SpotError> {
        let sort_col = match filter.sort_by.as_deref() {
            Some("artist") => "t.artist COLLATE NOCASE",
            Some("album") => "t.album COLLATE NOCASE",
            Some("date_added") => "t.date_added",
            Some("duration") => "COALESCE(t.duration_ms, 0)",
            Some("file_size") => "t.file_size_bytes",
            _ => "t.title COLLATE NOCASE",
        };
        let sort_dir = match filter.order.as_deref() {
            Some("desc") => "DESC",
            _ => "ASC",
        };

        let mut where_clauses: Vec<String> = Vec::new();
        let mut bind_values: Vec<rusqlite::types::Value> = Vec::new();

        if let Some(ref avail) = filter.availability {
            where_clauses.push("tl.availability = ?".to_string());
            bind_values.push(avail.clone().into());
        }
        if let Some(ref source_id) = filter.source_id {
            where_clauses.push("tl.source_id = ?".to_string());
            bind_values.push(source_id.clone().into());
        }
        if let Some(ref fmt) = filter.format {
            where_clauses.push(
                "(UPPER(COALESCE(t.codec, '')) = UPPER(?) OR UPPER(COALESCE(t.file_extension, '')) = UPPER(?))".to_string()
            );
            bind_values.push(fmt.clone().into());
            bind_values.push(fmt.clone().into());
        }
        if filter.favorites_only.unwrap_or(false) {
            where_clauses.push("f.track_id IS NOT NULL".to_string());
        }

        let where_sql = if where_clauses.is_empty() {
            String::new()
        } else {
            format!("WHERE {}", where_clauses.join(" AND "))
        };

        let limit = filter.limit.unwrap_or(2000).min(10000);
        let offset = filter.offset.unwrap_or(0);

        let sql = format!(
            "{} {} ORDER BY {} {} LIMIT {} OFFSET {};",
            TRACK_SELECT_SQL, where_sql, sort_col, sort_dir, limit, offset
        );

        let mut stmt = self.conn().prepare(&sql).map_err(SpotError::db)?;
        let rows = stmt
            .query_map(rusqlite::params_from_iter(bind_values.iter()), map_track_row)
            .map_err(SpotError::db)?;
        rows.collect::<Result<Vec<_>, _>>().map_err(SpotError::db)
    }

    pub fn search_tracks(&self, query: &str, limit: u32) -> Result<Vec<TrackRow>, SpotError> {
        let trimmed = query.trim();
        if trimmed.is_empty() {
            return Ok(Vec::new());
        }

        let like_pattern = format!("%{}%", trimmed);
        let lim = limit.min(500);

        // Combine FTS prefix tokens with LIKE fallback for punctuation/partial tolerance
        let fts_tokens: Vec<String> = trimmed
            .split_whitespace()
            .filter_map(|tok| {
                let clean: String = tok.chars().filter(|c| c.is_alphanumeric()).collect();
                if clean.is_empty() {
                    None
                } else {
                    Some(format!("{}*", clean))
                }
            })
            .collect();

        if !fts_tokens.is_empty() {
            let fts_query = fts_tokens.join(" ");
            let sql = format!(
                "{} WHERE t.id IN (SELECT track_id FROM tracks_fts WHERE tracks_fts MATCH ?1 LIMIT ?2)
                 ORDER BY t.title COLLATE NOCASE ASC LIMIT ?2;",
                TRACK_SELECT_SQL
            );
            if let Ok(mut stmt) = self.conn().prepare(&sql) {
                if let Ok(rows) = stmt.query_map(params![&fts_query, lim], map_track_row) {
                    let collected: Vec<TrackRow> = rows.filter_map(Result::ok).collect();
                    if !collected.is_empty() {
                        return Ok(collected);
                    }
                }
            }
        }

        let fallback_sql = format!(
            "{} WHERE t.title LIKE ?1 OR t.artist LIKE ?1 OR t.album LIKE ?1 OR COALESCE(t.genre, '') LIKE ?1
             ORDER BY t.title COLLATE NOCASE ASC LIMIT ?2;",
            TRACK_SELECT_SQL
        );
        let mut stmt = self.conn().prepare(&fallback_sql).map_err(SpotError::db)?;
        let rows = stmt
            .query_map(params![&like_pattern, lim], map_track_row)
            .map_err(SpotError::db)?;
        rows.collect::<Result<Vec<_>, _>>().map_err(SpotError::db)
    }

    pub fn get_track_by_id(&self, track_id: &str) -> Result<Option<TrackRow>, SpotError> {
        let sql = format!("{} WHERE t.id = ?1 LIMIT 1;", TRACK_SELECT_SQL);
        self.conn()
            .query_row(&sql, params![track_id], map_track_row)
            .optional()
            .map_err(SpotError::db)
    }

    /// Removes a track entry from Spot's local index ONLY. Never deletes the physical file.
    pub fn remove_track_from_library(&mut self, track_id: &str) -> Result<(), SpotError> {
        let tx = self.conn_mut().transaction().map_err(SpotError::db)?;
        tx.execute("DELETE FROM tracks WHERE id = ?1;", params![track_id])
            .map_err(SpotError::db)?;
        tx.execute("DELETE FROM tracks_fts WHERE track_id = ?1;", params![track_id])
            .map_err(SpotError::db)?;
        tx.commit().map_err(SpotError::db)?;
        Ok(())
    }

    /// Marks an indexed track location unavailable in SQLite when its file disappears or moves away.
    pub fn mark_track_path_missing(
        &mut self,
        track_id: &str,
        reason: &str,
    ) -> Result<bool, SpotError> {
        let changed = self
            .conn()
            .execute(
                "UPDATE track_locations
                 SET availability = 'missing',
                     last_error = ?1
                 WHERE track_id = ?2 AND availability != 'missing';",
                params![reason, track_id],
            )
            .map_err(SpotError::db)?;
        Ok(changed > 0)
    }

    /// Fast OS-level reconciliation across all configured Song Space folders and indexed track paths.
    /// Marks deleted/moved/renamed tracks or missing folders unavailable and restores returned paths.
    pub fn reconcile_library_availability(&mut self) -> Result<AvailabilityReconcileResult, SpotError> {
        let tx = self.conn_mut().transaction().map_err(SpotError::db)?;
        let mut changed = false;
        let mut marked_unavailable = 0usize;
        let mut restored = 0usize;

        let sources: Vec<(String, String, String)> = {
            let mut stmt = tx
                .prepare("SELECT id, path, status FROM library_sources;")
                .map_err(SpotError::db)?;
            let rows = stmt
                .query_map([], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)))
                .map_err(SpotError::db)?;
            rows.collect::<Result<Vec<_>, _>>().map_err(SpotError::db)?
        };

        for (src_id, src_path, src_status) in sources {
            let root = Path::new(&src_path);
            let root_exists = root.is_dir();

            if !root_exists {
                let err_msg = format!("Folder is unavailable: {}", root.display());
                if src_status != "unavailable" {
                    tx.execute(
                        "UPDATE library_sources SET status = 'unavailable', last_error = ?1 WHERE id = ?2;",
                        params![&err_msg, &src_id],
                    )
                    .map_err(SpotError::db)?;
                    changed = true;
                }
                let updated = tx
                    .execute(
                        "UPDATE track_locations
                         SET availability = 'missing',
                             last_error = ?1
                         WHERE source_id = ?2 AND availability != 'missing';",
                        params![
                            "The folder containing this track was moved, renamed, or deleted.",
                            &src_id
                        ],
                    )
                    .map_err(SpotError::db)?;
                if updated > 0 {
                    marked_unavailable += updated;
                    changed = true;
                }
                continue;
            }

            if src_status == "unavailable" {
                tx.execute(
                    "UPDATE library_sources SET status = 'indexed', last_error = NULL WHERE id = ?1;",
                    params![&src_id],
                )
                .map_err(SpotError::db)?;
                changed = true;
            }

            let locs: Vec<(String, String, String)> = {
                let mut stmt = tx
                    .prepare(
                        "SELECT id, path, availability
                         FROM track_locations
                         WHERE source_id = ?1;",
                    )
                    .map_err(SpotError::db)?;
                let rows = stmt
                    .query_map(params![&src_id], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)))
                    .map_err(SpotError::db)?;
                rows.collect::<Result<Vec<_>, _>>().map_err(SpotError::db)?
            };

            for (loc_id, file_path, prev_avail) in locs {
                let exists = Path::new(&file_path).is_file();
                if !exists {
                    if prev_avail != "missing" {
                        tx.execute(
                            "UPDATE track_locations
                             SET availability = 'missing',
                                 last_error = 'Track file was deleted or moved from its indexed location.'
                             WHERE id = ?1;",
                            params![&loc_id],
                        )
                        .map_err(SpotError::db)?;
                        marked_unavailable += 1;
                        changed = true;
                    }
                } else if prev_avail == "missing" {
                    tx.execute(
                        "UPDATE track_locations
                         SET availability = 'available',
                             last_seen_at = datetime('now'),
                             last_error = NULL
                         WHERE id = ?1;",
                        params![&loc_id],
                    )
                    .map_err(SpotError::db)?;
                    restored += 1;
                    changed = true;
                }
            }
        }

        tx.commit().map_err(SpotError::db)?;

        Ok(AvailabilityReconcileResult {
            changed,
            marked_unavailable,
            restored,
        })
    }

    /// Relocates an unavailable track to a user-selected file path on disk and restores availability.
    pub fn relocate_track_path(
        &mut self,
        track_id: &str,
        new_path: &Path,
    ) -> Result<TrackRow, SpotError> {
        if !new_path.is_file() {
            return Err(SpotError::invalid_path(
                &new_path.to_string_lossy(),
                "The selected path is not an existing audio file.",
            ));
        }

        if !crate::library::metadata::is_supported_audio_extension(new_path) {
            return Err(SpotError::new(
                SpotErrorCode::UnsupportedCodec,
                "Unsupported audio file extension.",
                format!("Spot cannot play '{}'.", new_path.display()),
                "Pick a FLAC, MP3, WAV, M4A, AAC, OGG, or OPUS file.",
                true,
            ));
        }

        let canonical = canonicalize_best_effort(new_path);
        let norm_new = normalize_path_key(&canonical);
        let new_path_str = canonical.to_string_lossy().to_string();

        let existing_owner: Option<String> = self
            .conn()
            .query_row(
                "SELECT track_id FROM track_locations WHERE normalized_path = ?1 AND track_id != ?2 LIMIT 1;",
                params![&norm_new, track_id],
                |r| r.get(0),
            )
            .optional()
            .map_err(SpotError::db)?;

        if existing_owner.is_some() {
            return Err(SpotError::new(
                SpotErrorCode::ConflictError,
                "That audio file is already indexed under another track entry.",
                format!("{} is already tracked in your library.", canonical.display()),
                "Play the existing entry or remove the duplicate unavailable item.",
                true,
            ));
        }

        let meta = std::fs::metadata(&canonical).map_err(|e| {
            SpotError::new(
                SpotErrorCode::IoError,
                "Spot could not inspect the selected audio file.",
                e.to_string(),
                "Verify read permissions and try again.",
                true,
            )
        })?;
        let file_size = meta.len() as i64;
        let modified_at = meta
            .modified()
            .ok()
            .map(|m| {
                let dt: chrono::DateTime<chrono::Utc> = m.into();
                dt.to_rfc3339()
            })
            .unwrap_or_else(|| chrono::Utc::now().to_rfc3339());

        let sources = self.list_library_sources()?;
        let matched_source = sources
            .into_iter()
            .filter(|s| canonical.starts_with(Path::new(&s.path)))
            .max_by_key(|s| s.path.len());

        let target_source_id = match matched_source {
            Some(s) => s.id,
            None => {
                let parent = canonical.parent().ok_or_else(|| {
                    SpotError::invalid_path(
                        &canonical.to_string_lossy(),
                        "Selected audio file has no parent folder.",
                    )
                })?;
                self.add_library_source(parent)?.id
            }
        };

        let tx = self.conn_mut().transaction().map_err(SpotError::db)?;
        let loc_id: Option<String> = tx
            .query_row(
                "SELECT id FROM track_locations WHERE track_id = ?1 LIMIT 1;",
                params![track_id],
                |r| r.get(0),
            )
            .optional()
            .map_err(SpotError::db)?;

        if let Some(id) = loc_id {
            tx.execute(
                "UPDATE track_locations
                 SET source_id = ?1,
                     path = ?2,
                     normalized_path = ?3,
                     file_size_bytes = ?4,
                     modified_at = ?5,
                     availability = 'available',
                     last_seen_at = datetime('now'),
                     last_error = NULL
                 WHERE id = ?6;",
                params![
                    &target_source_id,
                    &new_path_str,
                    &norm_new,
                    file_size,
                    &modified_at,
                    &id
                ],
            )
            .map_err(SpotError::db)?;
        } else {
            let new_loc_id = Uuid::new_v4().to_string();
            tx.execute(
                "INSERT INTO track_locations (
                    id, track_id, source_id, path, normalized_path,
                    file_size_bytes, modified_at, availability, last_seen_at, last_error
                 ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, 'available', datetime('now'), NULL);",
                params![
                    &new_loc_id,
                    track_id,
                    &target_source_id,
                    &new_path_str,
                    &norm_new,
                    file_size,
                    &modified_at
                ],
            )
            .map_err(SpotError::db)?;
        }

        tx.execute(
            "UPDATE library_sources
             SET status = 'indexed',
                 last_error = NULL,
                 track_count = (SELECT COUNT(*) FROM track_locations WHERE source_id = ?1)
             WHERE id = ?1;",
            params![&target_source_id],
        )
        .map_err(SpotError::db)?;

        tx.commit().map_err(SpotError::db)?;

        self.get_track_by_id(track_id)?.ok_or_else(|| {
            SpotError::not_found(
                "Track not found after relocating path.",
                format!("No track exists with ID {track_id}."),
                "Rescan your Song Space folders.",
            )
        })
    }

    pub fn list_albums(&self) -> Result<Vec<AlbumSummary>, SpotError> {
        let mut stmt = self
            .conn()
            .prepare(
                "SELECT
                    t.album,
                    COALESCE(MAX(t.album_artist), MIN(t.artist)) AS album_artist,
                    COUNT(*) AS track_count,
                    COALESCE(SUM(t.duration_ms), 0) AS total_duration_ms,
                    MAX(t.artwork_hash) AS artwork_hash,
                    COALESCE(MAX(CASE WHEN t.has_artwork = 1 THEN t.id END), MIN(t.id)) AS rep_id,
                    MAX(t.has_artwork) != 0 AS has_artwork,
                    MAX(t.year) AS year
                 FROM tracks t
                 GROUP BY t.album
                 ORDER BY t.album COLLATE NOCASE ASC;",
            )
            .map_err(SpotError::db)?;
        let rows = stmt
            .query_map([], |r| {
                Ok(AlbumSummary {
                    album: r.get(0)?,
                    artist: r.get(1)?,
                    track_count: r.get(2)?,
                    total_duration_ms: r.get(3)?,
                    artwork_hash: r.get(4)?,
                    representative_track_id: r.get(5)?,
                    has_artwork: r.get::<_, i64>(6)? != 0,
                    year: r.get(7)?,
                })
            })
            .map_err(SpotError::db)?;
        rows.collect::<Result<Vec<_>, _>>().map_err(SpotError::db)
    }

    pub fn list_artists(&self) -> Result<Vec<ArtistSummary>, SpotError> {
        let mut stmt = self
            .conn()
            .prepare(
                "SELECT
                    t.artist,
                    COUNT(*) AS track_count,
                    COUNT(DISTINCT t.album) AS album_count,
                    COALESCE(MAX(CASE WHEN t.has_artwork = 1 THEN t.id END), MIN(t.id)) AS rep_id,
                    MAX(t.has_artwork) != 0 AS has_artwork
                 FROM tracks t
                 GROUP BY t.artist
                 ORDER BY t.artist COLLATE NOCASE ASC;",
            )
            .map_err(SpotError::db)?;
        let rows = stmt
            .query_map([], |r| {
                Ok(ArtistSummary {
                    artist: r.get(0)?,
                    track_count: r.get(1)?,
                    album_count: r.get(2)?,
                    representative_track_id: r.get(3)?,
                    has_artwork: r.get::<_, i64>(4)? != 0,
                })
            })
            .map_err(SpotError::db)?;
        rows.collect::<Result<Vec<_>, _>>().map_err(SpotError::db)
    }

    pub fn get_recently_added(&self, limit: u32) -> Result<Vec<TrackRow>, SpotError> {
        let sql = format!(
            "{} WHERE tl.availability = 'available' ORDER BY t.date_added DESC LIMIT ?1;",
            TRACK_SELECT_SQL
        );
        let mut stmt = self.conn().prepare(&sql).map_err(SpotError::db)?;
        let rows = stmt
            .query_map(params![limit.min(100)], map_track_row)
            .map_err(SpotError::db)?;
        rows.collect::<Result<Vec<_>, _>>().map_err(SpotError::db)
    }

    pub fn set_track_artwork_hash(&self, track_id: &str, hash: &str) -> Result<(), SpotError> {
        self.conn()
            .execute(
                "UPDATE tracks SET artwork_hash = ?1, has_artwork = 1 WHERE id = ?2;",
                params![hash, track_id],
            )
            .map_err(SpotError::db)?;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::library::scanner::LibraryScanner;
    use std::fs;

    fn make_temp_dir(name: &str) -> std::path::PathBuf {
        let dir = std::env::temp_dir().join(format!("spot_test_{}_{}", name, Uuid::new_v4()));
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    fn write_wav(path: &Path) {
        let mut buf = Vec::new();
        buf.extend_from_slice(b"RIFF");
        buf.extend_from_slice(&(36u32 + 128).to_le_bytes());
        buf.extend_from_slice(b"WAVEfmt ");
        buf.extend_from_slice(&16u32.to_le_bytes());
        buf.extend_from_slice(&1u16.to_le_bytes());
        buf.extend_from_slice(&2u16.to_le_bytes());
        buf.extend_from_slice(&44100u32.to_le_bytes());
        buf.extend_from_slice(&(44100u32 * 4).to_le_bytes());
        buf.extend_from_slice(&4u16.to_le_bytes());
        buf.extend_from_slice(&16u16.to_le_bytes());
        buf.extend_from_slice(b"data");
        buf.extend_from_slice(&128u32.to_le_bytes());
        buf.extend(vec![0u8; 128]);
        fs::write(path, buf).unwrap();
    }

    #[test]
    fn scan_and_rescan_do_not_duplicate_and_never_delete_files() {
        let root = make_temp_dir("no_dup");
        let track_path = root.join("Alpha Track.wav");
        write_wav(&track_path);

        let mut db = Database::open_in_memory().unwrap();
        let src = db.add_library_source(&root).unwrap();
        let scanner = LibraryScanner::new();

        // Initial scan
        let sigs1 = db.load_existing_location_sigs(&[src.id.clone()]).unwrap();
        let out1 = scanner.scan_sources(&[(src.id.clone(), root.clone())], &sigs1, |_| {});
        let sum1 = db.apply_scan_outcome("job1", &[src.id.clone()], &out1).unwrap();
        assert_eq!(sum1.added, 1);
        assert!(track_path.exists());

        // Rescan unchanged
        let sigs2 = db.load_existing_location_sigs(&[src.id.clone()]).unwrap();
        let out2 = scanner.scan_sources(&[(src.id.clone(), root.clone())], &sigs2, |_| {});
        let sum2 = db.apply_scan_outcome("job2", &[src.id.clone()], &out2).unwrap();
        assert_eq!(sum2.added, 0);
        assert_eq!(sum2.skipped_unchanged, 1);

        let tracks = db.query_tracks(&TrackQueryFilter {
            sort_by: None,
            order: None,
            availability: None,
            source_id: None,
            format: None,
            favorites_only: None,
            limit: None,
            offset: None,
        }).unwrap();
        assert_eq!(tracks.len(), 1);
        assert!(track_path.exists());

        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn overlapping_roots_do_not_create_duplicate_tracks() {
        let parent = make_temp_dir("overlap");
        let sub = parent.join("Sub");
        fs::create_dir_all(&sub).unwrap();
        write_wav(&sub.join("Shared.wav"));

        let mut db = Database::open_in_memory().unwrap();
        let s1 = db.add_library_source(&parent).unwrap();
        let s2 = db.add_library_source(&sub).unwrap();

        let scanner = LibraryScanner::new();
        let sigs = db.load_existing_location_sigs(&[]).unwrap();
        let out = scanner.scan_sources(
            &[(s1.id.clone(), parent.clone()), (s2.id.clone(), sub.clone())],
            &sigs,
            |_| {},
        );
        let sum = db
            .apply_scan_outcome("job_overlap", &[s1.id, s2.id], &out)
            .unwrap();
        assert_eq!(sum.added, 1);

        let count: i64 = db
            .conn()
            .query_row("SELECT COUNT(*) FROM tracks;", [], |r| r.get(0))
            .unwrap();
        assert_eq!(count, 1);

        let _ = fs::remove_dir_all(&parent);
    }

    #[test]
    fn missing_file_is_marked_unavailable_and_moved_file_reconciles() {
        let root = make_temp_dir("reconcile");
        let orig = root.join("Song.wav");
        let moved_dir = root.join("Moved");
        fs::create_dir_all(&moved_dir).unwrap();
        let moved = moved_dir.join("Song.wav");
        write_wav(&orig);

        let mut db = Database::open_in_memory().unwrap();
        let src = db.add_library_source(&root).unwrap();
        let scanner = LibraryScanner::new();

        let out1 = scanner.scan_sources(&[(src.id.clone(), root.clone())], &HashMap::new(), |_| {});
        db.apply_scan_outcome("j1", &[src.id.clone()], &out1).unwrap();

        let orig_id = db.query_tracks(&TrackQueryFilter {
            sort_by: None, order: None, availability: None, source_id: None,
            format: None, favorites_only: None, limit: None, offset: None,
        }).unwrap()[0].id.clone();

        // Remove file and scan -> marked missing, NOT erased from tracks
        fs::rename(&orig, &moved).unwrap();
        // First simulate missing scan before moved file existed elsewhere (delete moved briefly)
        let backup = root.join("Song.tmp");
        fs::rename(&moved, &backup).unwrap();
        let sigs2 = db.load_existing_location_sigs(&[src.id.clone()]).unwrap();
        let out2 = scanner.scan_sources(&[(src.id.clone(), root.clone())], &sigs2, |_| {});
        let sum2 = db.apply_scan_outcome("j2", &[src.id.clone()], &out2).unwrap();
        assert_eq!(sum2.marked_missing, 1);
        let after_missing = db.get_track_by_id(&orig_id).unwrap().unwrap();
        assert_eq!(after_missing.availability, TrackAvailability::Missing);

        // Restore at moved location -> reconciles same track ID without adding duplicate!
        fs::rename(&backup, &moved).unwrap();
        let sigs3 = db.load_existing_location_sigs(&[src.id.clone()]).unwrap();
        let out3 = scanner.scan_sources(&[(src.id.clone(), root.clone())], &sigs3, |_| {});
        let sum3 = db.apply_scan_outcome("j3", &[src.id.clone()], &out3).unwrap();
        assert_eq!(sum3.added, 0);
        assert_eq!(sum3.updated, 1);

        let after_moved = db.get_track_by_id(&orig_id).unwrap().unwrap();
        assert_eq!(after_moved.availability, TrackAvailability::Available);
        assert!(after_moved.path.ends_with("Song.wav"));

        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn rescan_preserves_artwork_hash_for_unchanged_tracks_and_resets_when_file_changes() {
        let root = make_temp_dir("artwork_hash_rescan");
        let wav_path = root.join("Track.wav");
        write_wav(&wav_path);

        let mut db = Database::open_in_memory().unwrap();
        let src = db.add_library_source(&root).unwrap();
        let scanner = LibraryScanner::new();

        let out1 = scanner.scan_sources(&[(src.id.clone(), root.clone())], &HashMap::new(), |_| {});
        db.apply_scan_outcome("job1", &[src.id.clone()], &out1).unwrap();

        let track = db.query_tracks(&TrackQueryFilter {
            sort_by: None, order: None, availability: None, source_id: None,
            format: None, favorites_only: None, limit: None, offset: None,
        }).unwrap().into_iter().next().unwrap();

        db.set_track_artwork_hash(&track.id, "abc123").unwrap();
        assert_eq!(
            db.get_track_by_id(&track.id).unwrap().unwrap().artwork_hash.as_deref(),
            Some("abc123")
        );

        // Unchanged file rescan skips extraction and preserves artwork_hash
        let sigs = db.load_existing_location_sigs(&[src.id.clone()]).unwrap();
        let out2 = scanner.scan_sources(&[(src.id.clone(), root.clone())], &sigs, |_| {});
        assert_eq!(out2.skipped_unchanged, 1);
        db.apply_scan_outcome("job2", &[src.id.clone()], &out2).unwrap();
        assert_eq!(
            db.get_track_by_id(&track.id).unwrap().unwrap().artwork_hash.as_deref(),
            Some("abc123")
        );

        // Modified file size/mtime triggers re-extraction and clears stale artwork_hash
        let mut bytes = fs::read(&wav_path).unwrap();
        bytes.extend_from_slice(&[0u8; 64]);
        let mut out_modified = scanner.scan_sources(&[(src.id.clone(), root.clone())], &HashMap::new(), |_| {});
        out_modified.extracted[0].metadata.file_size_bytes = bytes.len() as u64;
        db.apply_scan_outcome("job3", &[src.id.clone()], &out_modified).unwrap();
        assert_eq!(db.get_track_by_id(&track.id).unwrap().unwrap().artwork_hash, None);

        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn reconcile_availability_detects_deleted_files_and_moved_folders_and_relocates() {
        let root = make_temp_dir("avail_reconcile");
        let nested = root.join("NestedAlbum");
        let relocated_dir = make_temp_dir("avail_relocated");
        fs::create_dir_all(&nested).unwrap();

        let track_path = nested.join("Alpha.wav");
        write_wav(&track_path);

        let mut db = Database::open_in_memory().unwrap();
        let src = db.add_library_source(&root).unwrap();
        let scanner = LibraryScanner::new();
        let out = scanner.scan_sources(&[(src.id.clone(), root.clone())], &HashMap::new(), |_| {});
        db.apply_scan_outcome("job1", &[src.id.clone()], &out).unwrap();

        let track = db
            .query_tracks(&TrackQueryFilter {
                sort_by: None,
                order: None,
                availability: None,
                source_id: None,
                format: None,
                favorites_only: None,
                limit: None,
                offset: None,
            })
            .unwrap()
            .into_iter()
            .next()
            .unwrap();
        assert_eq!(track.availability, TrackAvailability::Available);

        // 1. Delete/move file out of watched directory -> instant reconcile marks missing
        let moved_away = relocated_dir.join("AlphaMoved.wav");
        fs::rename(&track_path, &moved_away).unwrap();
        let res1 = db.reconcile_library_availability().unwrap();
        assert!(res1.changed);
        assert_eq!(res1.marked_unavailable, 1);

        let after_move_away = db.get_track_by_id(&track.id).unwrap().unwrap();
        assert_eq!(after_move_away.availability, TrackAvailability::Missing);

        // 2. Relocate to the new file outside original source -> restored & available
        let relocated = db.relocate_track_path(&track.id, &moved_away).unwrap();
        assert_eq!(relocated.availability, TrackAvailability::Available);
        assert!(relocated.path.contains("AlphaMoved.wav"));

        // 3. Remove the relocated folder -> missing again
        let temp_gone = relocated_dir.join("Gone");
        fs::create_dir_all(&temp_gone).unwrap();
        let _ = fs::rename(&moved_away, temp_gone.join("AlphaMoved.wav"));
        let gone_src = db.add_library_source(&temp_gone).unwrap();
        let out_g = scanner.scan_sources(&[(gone_src.id.clone(), temp_gone.clone())], &HashMap::new(), |_| {});
        db.apply_scan_outcome("job_g", &[gone_src.id.clone()], &out_g).unwrap();
        fs::remove_dir_all(&temp_gone).unwrap();
        let res_folder = db.reconcile_library_availability().unwrap();
        assert!(res_folder.changed);
        assert!(res_folder.marked_unavailable >= 1);

        let _ = fs::remove_dir_all(&root);
        let _ = fs::remove_dir_all(&relocated_dir);
    }
}
