# Spot Mobile — Database & Local Persistence Specification

**Document Status:** Authoritative Data & Persistence Specification  
**Applies To:** Spot Mobile (Android Room + DataStore / iOS SwiftData or Core Data per [OD-09](../Product/OPEN_DECISIONS.md#od-09-ios-persistence-framework-swiftdata-vs-core-data))  
**Cross-References:** [ARCHITECTURE.md](./ARCHITECTURE.md) · [CONTEXT.md](../Product/CONTEXT.md) · [OPEN_DECISIONS.md](../Product/OPEN_DECISIONS.md) · [SECURITY.md](../Security/SECURITY.md) · [PLATFORM_IMPLEMENTATION.md](../Platform/PLATFORM_IMPLEMENTATION.md)

---

## 1. Database Responsibility & Core Invariants

Spot Mobile's local database is a **fast, offline-first metadata index and application state store** — it is **never** the authoritative owner of physical audio file bytes.

1. **Filesystem vs Index Separation:** Physical audio files belong to user-controlled storage accessed via Android SAF/MediaStore (`OD-10`) or iOS Document Picker security-scoped bookmarks. The database stores indexed track metadata, relationships (`PlayCard` entries, `QueueEntry` order), scan sessions, and Smart Sort operation journals.
2. **Never Silently Purge Unavailable Files:** If a file disappears, an SD card is ejected, or OS permissions are revoked, Spot marks `availabilityStatus` (`MISSING`, `PERMISSION_REVOKED`, or `UNREADABLE`) rather than deleting user library records, PlayCard memberships, or playback history.
3. **Read-Only Scan Boundary:** Library scanning writes only to index tables (`music_sources`, `audio_tracks`, `albums`, `artists`, `scan_sessions`, `scan_results`, `artwork_references`, `lyrics_references`). Scanning never creates `sort_plans` or mutates file paths.
4. **Zero Cloud Coupling:** No remote user IDs, server sync timestamps, or authentication tokens exist in the schema.
5. **Transaction Safety:** Multi-row updates (scan batch upserts, PlayCard reordering, Smart Sort journal transitions) execute inside explicit atomic database transactions.

---

## 2. Entity-Relationship Overview

```mermaid
erDiagram
    MUSIC_SOURCE ||--o{ AUDIO_TRACK : "provides"
    MUSIC_SOURCE ||--o{ SCAN_SESSION : "scanned by"
    SCAN_SESSION ||--o{ SCAN_RESULT : "logs"
    ARTIST ||--o{ AUDIO_TRACK : "credited on"
    ALBUM ||--o{ AUDIO_TRACK : "contains"
    ARTIST ||--o{ ALBUM : "primary artist"
    AUDIO_TRACK ||--o| ARTWORK_REFERENCE : "primary artwork"
    AUDIO_TRACK ||--o| LYRICS_REFERENCE : "lyrics source"
    AUDIO_TRACK ||--o| METADATA_OVERRIDE : "local edits"
    PLAY_CARD ||--o{ PLAY_CARD_ENTRY : "contains"
    AUDIO_TRACK ||--o{ PLAY_CARD_ENTRY : "referenced by"
    AUDIO_TRACK ||--o{ QUEUE_ENTRY : "queued in"
    PLAYBACK_STATE ||--o| QUEUE_ENTRY : "current item"
    AUDIO_TRACK ||--o{ PLAYBACK_HISTORY : "played in"
    SORT_PLAN ||--o{ SORT_OPERATION : "plans"
    SORT_OPERATION ||--o{ SORT_OPERATION_JOURNAL : "audits"
    AUDIO_TRACK ||--o{ SORT_OPERATION : "target track"
```

---

## 3. Entity Phase Classification & Justification

| Entity | Phase | Justification |
|---|---|---|
| `MusicSource` | **P0 (MVP)** | Required to persist user-authorized folders/Song Space locators, permission states, and scan timestamps. |
| `AudioTrack` | **P0 (MVP)** | Core catalog record holding display tags, detected format/codec metadata, content locator, and availability state. |
| `Album` | **P0 (MVP)** | Required for Library Albums view, Home Albums carousel, and fast grouped queries without full table scans. |
| `Artist` | **P0 (MVP)** | Required for Library Artists view, Home Artists carousel, and AlbumArtist normalization. |
| `PlayCard` & `PlayCardEntry` | **P0 / P1 (`OD-02`, `OD-05`)** | Ordered playlist/collection storage supporting both List and Card views from one canonical data set (`PlayCard` vs `Playlist` pending `OD-02`). |
| `QueueEntry` & `PlaybackState` | **P0 (MVP)** | Persists global queue order (original & shuffled) and resume position across process death without relying on UI state. |
| `ScanSession` & `ScanResult` | **P0 (MVP)** | Tracks read-only scan progress, summary counters, and per-file unreadable/skipped diagnostics without crashing scans. |
| `ArtworkReference` | **P0 (MVP)** | Decouples artwork decoding/cache keys from `AudioTrack` rows so missing/shared album art does not bloat track queries. |
| `AppPreference` | **P0 (MVP)** | Stores theme (`Spot Music` / `Spot Studio`), library view mode, resume settings, and optional Local Profile (`OD-03`). |
| `PlaybackHistory` | **P0 (MVP)** | Powers Home "Recently Played" cleanly from actual playback completions/starts rather than display impressions. |
| `SearchHistory` | **P0 / P1** | Stores recent local search terms cleanly with clear-history support. |
| `LyricsReference` | **P1 (`OD-14`)** | Stores embedded vs local `.lrc` sidecar locator and sync flag; deferred if lyrics are P1. |
| `MetadataOverride` | **P1 (`OD-15`)** | Stores non-destructive local tag edits separately from file-extracted tags so re-scans never silently wipe user edits. |
| `SortPlan`, `SortOperation`, `SortOperationJournal` | **P1 (`OD-05`, `OD-12`)** | Mandatory for preview-first Smart Sort, duplicate/conflict resolution, verification, and crash-safe interrupted operation recovery. |

---

## 4. Detailed Entity & Field Specifications

Logical field types are specified platform-neutrally: `UUID` (`TEXT`/`UUID`), `Int64` (`INTEGER`/`Int64`), `Int32` (`INTEGER`/`Int32`), `String` (`TEXT`/`String`), `Bool` (`INTEGER 0/1`/`Bool`), `Blob` (`BLOB`/`Data`).

### 4.1 `MusicSource` (`music_sources`)

Represents an authorized storage root (including the canonical `Song Space` directory per [OD-01](../Product/OPEN_DECISIONS.md#od-01-song-space-definition-and-scope)).

| Column | Type | Null | Constraints / Index | Description |
|---|---|---|---|---|
| `id` | `UUID` | NO | **PK** | Stable internal source identifier. |
| `display_name` | `String` | NO | — | User-friendly folder/source label (e.g., `"Song Space"`). |
| `source_role` | `String` | NO | CHECK (`SONG_SPACE`, `SECONDARY_SOURCE`, `MEDIA_STORE`) | Role in workspace hierarchy (`OD-01`, `OD-10`). |
| `platform_locator` | `String` | NO | UNIQUE | Android persistable SAF URI string, MediaStore root token, or iOS Bookmark ID reference. |
| `bookmark_blob` | `Blob` | YES | — | iOS Security-Scoped Bookmark `Data`; `NULL` on Android. |
| `permission_status` | `String` | NO | INDEX (`GRANTED`, `REVOKED`, `MISSING`, `UNAVAILABLE`) | Last verified OS access state. |
| `last_scan_at` | `Int64` | YES | — | Epoch millis of last completed scan. |
| `created_at` | `Int64` | NO | — | Epoch millis when source was added. |

### 4.2 `AudioTrack` (`audio_tracks`)

Represents one indexed local audio file.

| Column | Type | Null | Constraints / Index | Description |
|---|---|---|---|---|
| `id` | `UUID` | NO | **PK** | Internal stable track ID (survives moves when matched!). |
| `source_id` | `UUID` | NO | **FK** -> `music_sources.id` (RESTRICT/CASCADE via explicit flow), INDEX | Authorizing source. |
| `platform_locator` | `String` | NO | UNIQUE (`source_id`, `platform_locator`) | File URI (Android) or relative path / bookmark ref (iOS). |
| `relative_path` | `String` | NO | INDEX | Path relative to source root (never logged raw in crash logs). |
| `filename` | `String` | NO | — | Basename with extension. |
| `title` | `String` | NO | INDEX | Extracted title, or cleaned filename fallback if tag absent. |
| `artist_id` | `UUID` | YES | **FK** -> `artists.id` (SET NULL), INDEX | Normalized primary artist reference. |
| `artist_name` | `String` | NO | INDEX | Display artist string (`"Unknown Artist"` fallback if absent). |
| `album_id` | `UUID` | YES | **FK** -> `albums.id` (SET NULL), INDEX | Normalized album reference. |
| `album_name` | `String` | NO | INDEX | Display album string (`"Unknown Album"` fallback if absent). |
| `album_artist` | `String` | YES | — | Raw Album Artist tag when distinct from Track Artist. |
| `genre` | `String` | YES | INDEX | Genre tag if present. |
| `track_number` | `Int32` | YES | — | Track index within disc. |
| `disc_number` | `Int32` | YES | — | Disc index. |
| `release_year` | `Int32` | YES | — | Release year integer if valid. |
| `duration_ms` | `Int64` | NO | — | Verified duration in milliseconds (`>= 0`). |
| `container_format` | `String` | NO | — | Detected container (e.g., `FLAC`, `MP4`, `MPEG`, `RIFF`, `OGG`). |
| `codec_name` | `String` | NO | — | Detected stream codec (e.g., `FLAC`, `ALAC`, `AAC`, `MP3`, `OPUS`, `PCM`). |
| `detected_format` | `String` | NO | INDEX | Normalized badge label (`FLAC`, `ALAC`, `MP3`, `AAC`, `WAV`, `OPUS`, `OGG`, `AIFF`, `UNKNOWN`). |
| `is_lossless` | `Bool` | NO | — | True only when verified lossless codec/container. |
| `bitrate_kbps` | `Int32` | YES | — | Stream bitrate in kbps (`NULL` if unknown). |
| `sample_rate_hz` | `Int32` | YES | — | Sample rate (e.g., `44100`, `96000`). |
| `bit_depth` | `Int32` | YES | — | Bits per sample (`16`, `24`, etc. for PCM/lossless). |
| `channel_count` | `Int32` | YES | — | Mono (`1`), Stereo (`2`), etc. |
| `file_size_bytes` | `Int64` | NO | — | Physical file size. |
| `file_modified_at` | `Int64` | YES | — | OS last-modified timestamp for incremental scan skipping. |
| `content_hash` | `String` | YES | INDEX | Lazy or Smart-Sort-computed SHA-256 hex digest for Exact Duplicate detection (`OD-13`). |
| `metadata_status` | `String` | NO | — | `COMPLETE`, `PARTIAL`, `FILENAME_ONLY`, `CORRUPTED`. |
| `availability_status` | `String` | NO | INDEX | `AVAILABLE`, `MISSING`, `PERMISSION_REVOKED`, `UNREADABLE`, `UNSUPPORTED_FORMAT`. |
| `artwork_id` | `UUID` | YES | **FK** -> `artwork_references.id` (SET NULL) | Cached artwork key. |
| `composer` | `String` | YES | — | Extracted composer credit if present. |
| `credits_json` | `String` | YES | — | Structured extracted local credits (lyricist, producer, etc.; nullable). |
| `date_added` | `Int64` | NO | INDEX | First discovery timestamp (preserved across internal Smart Sort moves!). |
| `last_scanned_at` | `Int64` | NO | — | Last scan verification timestamp. |

### 4.3 `Artist` (`artists`) & `Album` (`albums`)

- **`artists`**: `id (PK)`, `name (NO, INDEX)`, `sort_name (NO, INDEX)`, `normalized_key (NO, UNIQUE)`, `artwork_id (FK, YES)`, `track_count (Int32)`, `album_count (Int32)`.
- **`albums`**: `id (PK)`, `title (NO, INDEX)`, `album_artist_id (FK -> artists.id, YES, INDEX)`, `album_artist_name (NO)`, `normalized_key (NO, UNIQUE)` (e.g., `normalizedAlbumTitle + "::" + normalizedAlbumArtist`), `release_year (Int32, YES)`, `artwork_id (FK, YES)`, `track_count (Int32)`.

### 4.4 `PlayCard` (`play_cards`) & `PlayCardEntry` (`play_card_entries`)

Supports Spot's playlist/collection system with synchronized List and Card views (`OD-02`).

- **`play_cards`**:
  - `id (UUID, PK)`
  - `name (String, NO, INDEX)`
  - `description (String, YES)`
  - `artwork_mode (String, NO)` — `CUSTOM`, `FIRST_TRACK`, `COLLAGE_4`
  - `custom_artwork_id (UUID, FK -> artwork_references.id, YES)`
  - `preferred_view_mode (String, NO)` — `LIST`, `CARD` (persisted per PlayCard; switching never alters contents!)
  - `created_at (Int64, NO)`
  - `updated_at (Int64, NO)`
- **`play_card_entries`**:
  - `id (UUID, PK)`
  - `play_card_id (UUID, FK -> play_cards.id ON DELETE CASCADE, INDEX)`
  - `track_id (UUID, FK -> audio_tracks.id ON DELETE CASCADE, INDEX)`
  - `position (Int32, NO)` — Explicit 0-based order (`INDEX(play_card_id, position)`).
  - `added_at (Int64, NO)`

### 4.5 `QueueEntry` (`queue_entries`) & `PlaybackState` (`playback_state`)

- **`queue_entries`**:
  - `id (UUID, PK)`
  - `track_id (UUID, FK -> audio_tracks.id ON DELETE CASCADE, INDEX)`
  - `original_position (Int32, NO)` — Deterministic order when Shuffle is turned OFF (`INDEX`).
  - `shuffled_position (Int32, YES)` — Deterministic shuffled sequence when Shuffle is ON (`INDEX`).
  - `insertion_source (String, NO)` — `QUEUE_CONTEXT`, `PLAY_NEXT`, `ADD_TO_QUEUE`.
  - `added_at (Int64, NO)`
- **`playback_state`** (Singleton row `id = 1`):
  - `id (Int32, PK, CHECK id = 1)`
  - `current_entry_id (UUID, FK -> queue_entries.id ON DELETE SET NULL, YES)`
  - `position_ms (Int64, NO)`
  - `shuffle_enabled (Bool, NO)`
  - `repeat_mode (String, NO)` — `OFF`, `ALL`, `ONE`
  - `playback_context_label (String, YES)` — e.g., PlayCard or Album title for Full Player header.
  - `updated_at (Int64, NO)`

### 4.6 `ScanSession` (`scan_sessions`) & `ScanResult` (`scan_results`)

- **`scan_sessions`**: `id (PK)`, `source_id (FK -> music_sources.id, YES)`, `scan_type (INITIAL, MANUAL, INCREMENTAL, RECONCILE)`, `started_at (Int64)`, `completed_at (Int64, YES)`, `status (RUNNING, COMPLETED, CANCELLED, FAILED, PARTIAL)`, `files_enumerated (Int32)`, `tracks_added (Int32)`, `tracks_updated (Int32)`, `tracks_missing (Int32)`, `error_count (Int32)`.
- **`scan_results`**: `id (PK)`, `session_id (FK -> scan_sessions.id ON DELETE CASCADE, INDEX)`, `track_id (FK, YES)`, `file_label (String, NO)`, `outcome (ADDED, UPDATED, UNCHANGED, SKIPPED_UNSUPPORTED, MARKED_MISSING, ERROR_CORRUPT, ERROR_PERMISSION)`, `error_code (String, YES)`, `created_at (Int64)`.

### 4.7 `SortPlan`, `SortOperation`, & `SortOperationJournal` (Smart Sort P1 / `OD-05`, `OD-12`)

Transaction-aware persistence for preview-first organization and crash recovery:
- **`sort_plans`**: `id (PK)`, `source_id (FK, YES)`, `destination_root_id (FK -> music_sources.id, NO)`, `operation_mode (MOVE, COPY)`, `template_id (String, NO)`, `collision_policy (SKIP, KEEP_BOTH, ASK, REPLACE)`, `review_status (ANALYZING, PREVIEW_READY, APPROVED, CANCELLED)`, `execution_status (IDLE, EXECUTING, PAUSED_INTERRUPTED, VERIFYING, COMPLETED, FAILED_PARTIAL)`, `total_operations (Int32)`, `completed_operations (Int32)`, `failed_operations (Int32)`, `created_at (Int64)`, `completed_at (Int64, YES)`.
- **`sort_operations`**: `id (PK)`, `plan_id (FK -> sort_plans.id ON DELETE CASCADE, INDEX)`, `track_id (FK -> audio_tracks.id, YES)`, `source_locator (String, NO)`, `destination_relative_path (String, NO)`, `confidence_level (HIGH, REVIEW_RECOMMENDED, NEEDS_ATTENTION)`, `duplicate_state (NONE, EXACT_DUPLICATE, POSSIBLE_DUPLICATE, NAME_COLLISION)`, `matched_existing_track_id (UUID, YES)`, `user_decision (EXECUTE, SKIP, KEEP_BOTH, REPLACE)`, `execution_state (PROPOSED, APPROVED, SKIPPED, COPYING, COPIED_UNVERIFIED, VERIFIED, DELETING_SOURCE, COMPLETED, FAILED, ROLLED_BACK)`.
- **`sort_operation_journal`**: Append-only crash-recovery log per operation step (`id (PK)`, `operation_id (FK -> sort_operations.id ON DELETE CASCADE, INDEX)`, `step_state (String)`, `destination_temp_locator (String, YES)`, `destination_checksum (String, YES)`, `error_code (String, YES)`, `recorded_at (Int64, NO)`). On app relaunch after OS termination, Spot inspects incomplete `sort_plans` and offers `[Resume]`, `[Undo Completed]`, or `[Keep Current State]` safely.

### 4.8 Supporting Entities (`ArtworkReference`, `LyricsReference`, `MetadataOverride`, `PlaybackHistory`, `SearchHistory`, `AppPreference`)

- **`artwork_references`**: `id (PK)`, `cache_key (String, UNIQUE)`, `source_type (EMBEDDED, SIDECAR_FOLDER, CUSTOM_PLAYCARD)`, `local_cache_path (String, YES)`, `hash (String, YES, INDEX)`, `width (Int32, YES)`, `height (Int32, YES)`.
- **`lyrics_references`** (P1/`OD-14`): `id (PK)`, `track_id (FK -> audio_tracks.id ON DELETE CASCADE, UNIQUE)`, `source_type (EMBEDDED_TAG, SIDECAR_LRC, SIDECAR_TXT)`, `is_synced (Bool)`, `sidecar_locator (String, YES)`, `cached_text (String, YES)`.
- **`metadata_overrides`** (P1/`OD-15`): `track_id (PK, FK -> audio_tracks.id ON DELETE CASCADE)`, `override_title (String, YES)`, `override_artist (String, YES)`, `override_album (String, YES)`, `override_album_artist (String, YES)`, `override_genre (String, YES)`, `override_track_number (Int32, YES)`, `override_year (Int32, YES)`, `updated_at (Int64, NO)`. UI displays `COALESCE(override_*, extracted_*)` cleanly without losing original tags.
- **`playback_history`**: `id (PK)`, `track_id (FK -> audio_tracks.id ON DELETE CASCADE, INDEX)`, `played_at (Int64, NO, INDEX)`, `duration_played_ms (Int64, NO)` (written only once threshold reached, e.g. >10s or track completion).
- **`search_history`**: `id (PK)`, `query_text (String, NO, UNIQUE)`, `last_searched_at (Int64, NO, INDEX)`.
- **`app_preferences`**: Key-value preferences (`DataStore` on Android; `UserDefaults` / `AppStorage` + `AppPreference` snapshot for backups on iOS), keeping binary settings fast and type-safe.

---

## 5. Query Patterns & Full-Text Search Indexing

### Critical Query Patterns
1. **Home Quick Access:** Top N distinct `playback_history` ordered by `played_at DESC` joined with `audio_tracks` (`availability_status = 'AVAILABLE'`); Top N `audio_tracks` ordered by `date_added DESC`; recent `play_cards`.
2. **Library Browsing:** Paginated/keyset-friendly queries over `audio_tracks` indexed by `title`, `artist_id`, `album_id`, `detected_format`, `genre`, and `relative_path`.
3. **Search (`USER_QUERIES.md`):** Sub-50ms local search across tracks, artists, albums, PlayCards, genres, and formats without touching disk.
   - **Android (Room):** Maintain an `FTS4` or `FTS5` virtual table (`audio_tracks_fts`) synchronized via Room `@Fts4(contentEntity = AudioTrackEntity::class)` or database triggers, allowing fast prefix queries (`MATCH "alan*"`) plus fallback `LIKE` for special characters and format badges (`detected_format = :format`).
   - **iOS (`OD-09`):** If **Core Data** or **SwiftData** is used without raw SQLite FTS5, store normalized lowercase/diacritic-stripped search token fields (`searchTokens: String`) with compound indexes, OR pair SwiftData/Core Data with a lightweight auxiliary SQLite FTS5 index (via `libsqlite3` built into iOS) for libraries exceeding 5,000 tracks.

---

## 6. Migrations, Integrity & Recovery

1. **Versioning & Migrations:** Room uses explicit `Migration(from, to)` objects with exported JSON schemas checked into source control (`room.schemaLocation`) and automated `MigrationTestHelper` tests. Core Data uses versioned `.xcdatamodeld` models (`NSMappingModel` where lightweight migration is insufficient); SwiftData uses `VersionedSchema` + `SchemaMigrationPlan`.
2. **Crash & Interrupted Write Recovery:**
   - Scan inserts batch tracks in chunks (e.g., 100–250 records per transaction) so UI remains responsive and partial scans don't corrupt existing records.
   - Smart Sort writes `SortOperationJournal` state *before* and *after* each OS file call inside synchronous WAL transactions (`PRAGMA journal_mode = WAL`).
3. **Moved/Deleted File Reconciliation:**
   - During reconciliation, if a `platform_locator` no longer resolves, Spot checks newly discovered unindexed files for matching `(file_size_bytes, content_hash)` or `(filename, file_size_bytes, duration_ms)`. If a unique match is found within authorized sources, Spot updates `platform_locator` while preserving `id`, `date_added`, `PlayCardEntry` links, and `MetadataOverride`!
   - If not found, Spot sets `availability_status = 'MISSING'` (or `'PERMISSION_REVOKED'` if the parent `MusicSource` lost OS access).
4. **Backup & Restore Implications (`OD-16`):**
   - Portable backups export `PlayCard` definitions, `PlayCardEntry` track fingerprints (`title`, `artist`, `album`, `duration_ms`, `content_hash`, `relative_path`), `MetadataOverride`, and `AppPreference` — **never** platform-specific `content://` URIs or iOS security-scoped bookmark blobs, which are invalid on other devices or reinstalls.

---

## 7. Platform Persistence Mapping (`OD-09`)

| Concept | Android (Room + DataStore) | iOS (SwiftData — iOS 17+) | iOS (Core Data — iOS 16+) |
|---|---|---|---|
| **Primary Engine** | SQLite via AndroidX Room | SQLite via SwiftData `@Model` | SQLite via `NSPersistentContainer` |
| **Background Concurrency** | `suspend` DAOs + `Flow` on `Dispatchers.IO` | `@ModelActor` serial background executor | `container.newBackgroundContext()` + `NSBatchInsertRequest` |
| **Full-Text Search** | `@Fts4` / FTS5 virtual table | Normalized search tokens or `sqlite3` FTS5 helper | Indexed normalized attributes or `sqlite3` FTS5 helper |
| **Preferences** | Jetpack Proto/Preferences `DataStore` | `UserDefaults` / `@AppStorage` | `UserDefaults` / `@AppStorage` |
| **Selection Status** | **Confirmed Baseline** | **Candidate A (`OD-09`)** | **Candidate B (`OD-09`)** |
