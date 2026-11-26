# Spot Desktop --- Architecture

## 1. Architecture goals

-   Keep the product offline-first.
-   Separate UI, domain logic, persistence, filesystem access and audio
    playback.
-   Keep playback independent from navigation and library scans.
-   Make file operations explicit, transactional where practical, and
    recoverable.
-   Keep platform-specific integration behind adapters.
-   Use typed frontend/native contracts.
-   Support Windows first without making the domain model Windows-only.

## 2. Intended stack

  -----------------------------------------------------------------------
  Layer                   Direction               Notes
  ----------------------- ----------------------- -----------------------
  Desktop shell           Tauri 2                 Native window,
                                                  filesystem access,
                                                  dialogs, OS integration

  Frontend                React + TypeScript +    Component-driven UI
                          Vite                    

  Styling                 Tailwind CSS /          Shared theme tokens
                          token-driven CSS        

  Icons                   Lucide React            Consistent icon
                                                  language

  Native core             Rust                    Domain services,
                                                  scanning, playback
                                                  orchestration

  Database                SQLite                  Local index and
                                                  application state

  Filesystem watcher      Rust native watcher     Debounced source
                                                  reconciliation

  Audio engine            To be selected after    Must meet codec,
                          audit                   gapless, seek and
                                                  platform requirements

  Communication           Tauri commands + events Typed payloads,
                                                  validated inputs
  -----------------------------------------------------------------------

Do not select an audio engine only because it is popular. Build a
codec/platform capability matrix and test real files before committing.

## 3. High-level system diagram

``` mermaid
flowchart TB
  subgraph Desktop["Spot Desktop"]
    UI["React + TypeScript UI"]
    Shell["Tauri 2 Shell"]
    Bridge["Typed Commands / Events"]
    UI <--> Bridge
    Bridge <--> Shell
  end

  subgraph Core["Rust Core"]
    App["Application / Domain Services"]
    Library["Library Service"]
    Scanner["Scanner + Reconciler"]
    Metadata["Metadata / Artwork Service"]
    Playback["Playback Controller"]
    Queue["Queue Service"]
    Sort["Smart Sort Planner + Executor"]
    Watcher["Filesystem Watcher"]
    OS["OS Integration Adapter"]
    App --> Library
    Library --> Scanner
    Library --> Metadata
    App --> Playback
    Playback --> Queue
    App --> Sort
    Watcher --> Library
    App --> OS
  end

  subgraph Local["Local Resources"]
    DB[("SQLite Database")]
    FS[("User Music Folders")]
    Cache[("Artwork / Analysis Cache")]
    Output["Audio Output Device"]
    Media["OS Media Keys / Session"]
  end

  Bridge <--> App
  Scanner <--> FS
  Metadata <--> FS
  Library <--> DB
  Scanner --> DB
  Metadata --> Cache
  Playback --> FS
  Playback --> Output
  OS <--> Media
  Sort <--> FS
  Sort --> DB
```

## 4. Frontend architecture

Suggested feature-oriented structure:

``` text
src/
  app/
    App.tsx
    router/
    providers/
    state/
  components/
    layout/
    player/
    library/
    badges/
    dialogs/
    menus/
    feedback/
  features/
    home/
    search/
    library/
    playcards/
    queue/
    song-space/
    settings/
    track-details/
    smart-sort/
  hooks/
  services/
    commands/
    events/
  styles/
    tokens/
    themes/
  types/
  utils/
```

Principles: - Components render state and dispatch user intent; they do
not directly manipulate music files. - Domain behavior belongs in Rust
services or testable frontend domain modules, not arbitrary UI
components. - Keep the global playback state separate from route/page
state. - Keep theme state global and persisted. - Avoid a monolithic
`App.tsx`. - Use stable IDs for tracks, albums, artists, PlayCards and
library sources.

## 5. Rust core module boundaries

Suggested structure (adapt after repository audit):

``` text
src-tauri/src/
  main.rs
  lib.rs
  commands/
    library.rs
    playback.rs
    playcards.rs
    settings.rs
    song_space.rs
    smart_sort.rs
  domain/
    track.rs
    album.rs
    artist.rs
    playlist.rs
    audio_properties.rs
    library_source.rs
  services/
    library_service.rs
    scan_service.rs
    metadata_service.rs
    artwork_service.rs
    playback_service.rs
    queue_service.rs
    smart_sort_service.rs
    backup_service.rs
  audio/
    engine.rs
    decoder.rs
    output.rs
    formats.rs
  persistence/
    database.rs
    migrations/
    repositories/
  filesystem/
    watcher.rs
    identity.rs
    operations.rs
  platform/
    media_controls.rs
    file_reveal.rs
    window.rs
  events/
    app_events.rs
  errors/
```

The exact file layout is a recommendation. Reuse sound patterns from
SyncD and Composer only after examining their current implementation and
dependency versions.

## 6. Domain model

### Core entities

-   `LibrarySource`: a user-selected root folder.
-   `Track`: a logical library record associated with a physical file.
-   `TrackLocation`: current path, source ID, file identity/stat data
    and availability.
-   `Album`, `Artist`, `Genre`: normalized metadata entities or indexed
    relationships.
-   `PlayCard`: user-created ordered track collection.
-   `QueueEntry`: a playback queue item, separate from permanent
    PlayCard order.
-   `PlaybackState`: current track, position, state, volume and
    repeat/shuffle configuration.
-   `PlaybackHistoryEntry`: actual playback event.
-   `Favorite`: user favorite relationship.
-   `AudioProperties`: container, codec, bitrate, sample rate, bit
    depth, channels, duration.
-   `SmartSortOperation`: planned and executed file changes with status
    and recovery data.
-   `AppSettings`: theme, layout, scan and playback preferences.

### Relationship diagram

``` mermaid
erDiagram
  LIBRARY_SOURCE ||--o{ TRACK_LOCATION : contains
  TRACK ||--o{ TRACK_LOCATION : located_at
  TRACK }o--o{ ARTIST : credited_to
  ALBUM ||--o{ TRACK : contains
  PLAYCARD ||--o{ PLAYCARD_TRACK : orders
  TRACK ||--o{ PLAYCARD_TRACK : included_in
  TRACK ||--o{ PLAYBACK_HISTORY : played_as
  TRACK ||--o| FAVORITE : favorited
  SMART_SORT_OPERATION ||--o{ FILE_OPERATION : records
```

Avoid duplicating a track record merely because overlapping sources
discover the same physical file. Identity strategy should combine
canonicalized path and file identity/stat data where available; path
alone is not sufficient for robust move detection. Hashing entire files
is expensive and should not be the default scan behavior.

## 7. SQLite responsibilities

SQLite stores Spot's index and user state, not the user's music files.

Suggested tables: - `library_sources` - `tracks` - `track_locations` -
`artists` - `albums` - `genres` - `track_artists` - `playcards` -
`playcard_tracks` - `favorites` - `playback_history` - `queue_state` -
`app_settings` - `scan_jobs` - `smart_sort_operations` -
`smart_sort_file_operations` - `schema_migrations`

Database requirements: - Foreign keys enabled. - Migrations versioned
and tested. - Transactions for multi-record updates. - WAL mode may be
considered after testing platform and backup implications. - Search
indexes for common title/artist/album queries. - Never store large
artwork blobs in the main track row by default; store cache references
and metadata. - Do not store raw file bytes in SQLite. - Keep schema
evolution explicit.

## 8. Scan and reconciliation sequence

``` mermaid
sequenceDiagram
  actor User
  participant UI
  participant Core
  participant Scanner
  participant FS as File System
  participant Meta as Metadata Reader
  participant DB as SQLite

  User->>UI: Add folder
  UI->>Core: add_library_source(path)
  Core->>FS: Validate access
  FS-->>Core: Accessible
  Core->>DB: Create source record
  Core->>Scanner: Start scan job
  Scanner->>FS: Enumerate files
  FS-->>Scanner: Candidate audio paths
  loop Each candidate
    Scanner->>FS: Read file identity/stat
    Scanner->>Meta: Extract tags/properties/artwork
    Meta-->>Scanner: Parsed metadata or partial error
    Scanner->>DB: Upsert track/location
  end
  Scanner->>DB: Reconcile missing locations
  Scanner-->>Core: Progress + summary
  Core-->>UI: scan progress/completed events
```

-   Scans run in background tasks.
-   UI receives progress events with job ID, source ID, counts and
    status.
-   Cancellation must stop safely and persist an accurate job state.
-   Incremental scans compare file identity/stat data and only reprocess
    changed candidates.
-   Watcher events are hints to reconcile; they are not trusted as a
    complete record of filesystem truth.
-   Avoid holding database transactions open during slow file I/O.

## 9. Playback architecture

Playback must be a long-lived application service, not a React
component.

``` mermaid
stateDiagram-v2
  [*] --> Idle
  Idle --> Loading: play(track)
  Loading --> Playing: decoder + output ready
  Loading --> Error: open/decode/output failure
  Playing --> Paused: pause
  Paused --> Playing: resume
  Playing --> Loading: next / previous
  Paused --> Loading: next / previous
  Playing --> Completed: end of track
  Completed --> Loading: queue advances
  Error --> Loading: retry / next
  Playing --> Idle: stop
  Paused --> Idle: stop
```

Playback service responsibilities: - Resolve track location and validate
accessibility. - Open decoder and audio output. - Control
play/pause/seek/volume. - Manage queue progression, repeat and
shuffle. - Emit playback events. - Persist resume state at safe
intervals and on lifecycle transitions. - Integrate system media keys
where supported. - Avoid blocking the UI thread. - Continue unaffected
by scanning, theme changes, navigation or Smart Sort planning.

### Audio engine evaluation matrix

Evaluate at least: - Windows/macOS/Linux output support. - MP3, FLAC,
WAV/PCM, AAC/M4A, Ogg Vorbis, Opus, ALAC, AIFF, WMA and optional
DSF/DFF. - Seeking accuracy. - Gapless playback. - ReplayGain support
(optional). - Sample-rate handling and output device changes. -
Memory/CPU use. - Licensing and redistribution. - Error recovery and
decoder isolation.

Do not promise a format in the UI until it is implemented and tested.
Container and codec support must be tested separately.

## 10. Audio format metadata model

Use explicit fields rather than one ambiguous `format` string:

``` ts
type AudioProperties = {
  fileExtension?: string;   // e.g. "m4a"
  container?: string;       // e.g. "MPEG-4"
  codec?: string;           // e.g. "AAC" or "ALAC"
  bitrateBps?: number;
  sampleRateHz?: number;
  bitDepth?: number;
  channels?: number;
  durationMs?: number;
  isLossless?: boolean;     // nullable/unknown if not confidently determined
};
```

Badge policy: - Primary compact badge should use the chosen
human-readable format label consistently. - Track details show container
and codec separately when they differ. - Technical property badges are
separate from format identity. - Do not infer Hi-Res from FLAC/WAV
extensions. - Do not infer lossless from extension alone when codec data
is available. - Do not equate bitrate with source fidelity.

## 11. Tauri command and event contract

Commands are request/response operations. Events are for progress and
state changes.

Illustrative commands: - `get_app_state` - `add_library_source` -
`remove_library_source` - `scan_source` - `rescan_all` - `cancel_scan` -
`search_library` - `get_track` - `play_track` - `pause_playback` -
`resume_playback` - `seek_playback` - `next_track` - `previous_track` -
`set_volume` - `get_queue` - `reorder_queue` - `add_to_queue` -
`create_playcard` - `update_playcard` - `add_tracks_to_playcard` -
`plan_smart_sort` - `execute_smart_sort` - `cancel_smart_sort` -
`export_backup` - `restore_backup`

Illustrative events: - `scan://progress` - `scan://completed` -
`scan://failed` - `playback://state` - `playback://track-changed` -
`playback://position` - `library://changed` - `smart-sort://progress` -
`smart-sort://completed` - `smart-sort://recovery-required`

Contracts must be typed, version-conscious, validated and documented. Do
not send arbitrary filesystem paths from untrusted UI state without
native validation.

## 12. File safety and Smart Sort transaction model

All physical file changes follow:

``` text
PLAN → VALIDATE → PREVIEW → CONFIRM → EXECUTE → VERIFY → INDEX → HISTORY
```

Where possible: - Build an operation manifest before touching files. -
Detect destination collisions before execution. - Use temporary/staging
paths where appropriate. - Keep a journal of completed and pending
steps. - Verify destination existence and source state after each
operation. - Recover or present a clear recovery UI after
interruption. - Never silently overwrite or delete. - Keep library DB
updates coordinated with filesystem outcomes, but do not pretend a DB
transaction can make filesystem operations atomic.

## 13. Caching and performance

-   Cache resized artwork variants and metadata parsing results.
-   Use bounded cache sizes and clear-cache controls.
-   Virtualize large lists and grids.
-   Debounce search input while keeping it responsive.
-   Use indexed SQL queries.
-   Avoid loading full-resolution artwork for every visible row.
-   Keep scan/metadata/thumbnail work off the UI thread.
-   Prioritize active playback over background work.
-   Do not decode audio merely to display a track row.

## 14. Security and privacy

-   No account or remote service required.
-   Restrict filesystem access to user-selected paths and necessary app
    data.
-   Validate paths in Rust, not only in the frontend.
-   Avoid shell command construction from user-controlled strings.
-   Use Tauri capabilities/permissions narrowly.
-   No telemetry by default unless a future explicit opt-in is designed.
-   Optional online services must be isolated and must not be called by
    core flows.

## 15. Testing strategy

-   Unit tests: parsers, identity, queue logic, sort planning, metadata
    normalization.
-   Integration tests: SQLite repositories, scan reconciliation,
    backup/restore.
-   Audio tests: codec matrix, seek, end-of-track, missing file, output
    failure.
-   UI tests: theme parity, keyboard navigation, responsive panels,
    empty/error states.
-   Safety tests: collision, interrupted move, permission failure,
    duplicate detection.
-   Performance tests: large library, artwork-heavy library, scan while
    playing.
-   Manual OS tests: Windows media keys, file reveal, drive
    disconnect/reconnect, app relaunch.

## 16. Architecture decision record checklist

Before implementation, record: 1. What SyncD patterns/components can be
reused? 2. What Composer patterns/components are relevant? 3. What audio
engine and codec stack is selected, and why? 4. What file identity
strategy is used? 5. How are file moves journaled and recovered? 6. How
are Tauri capabilities restricted? 7. What is the minimum supported
Windows version? 8. Which macOS/Linux capabilities are in scope for the
first release?
