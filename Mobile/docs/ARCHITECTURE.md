# Spot Desktop — Architecture

## 1. Architecture goals

- Keep Spot independent from SyncD, Composer and Mage.
- Keep UI separate from filesystem mutation, metadata parsing and playback internals.
- Make local files the source of audio truth; database is a rebuildable index plus user-authored collection data.
- Isolate OS-specific integration behind interfaces.
- Make long-running work cancellable, observable and recoverable.
- Support offline operation without remote services.

## 2. Technology decision status

**TBD:** The final desktop framework/language was not explicitly fixed in the available source. Do not assume the Android Kotlin/Jetpack Compose stack applies to desktop.

The implementation agent must first inspect the actual Spot repository and the reference codebases:
- `F:\Code Projects\Syncd\Desktop`
- `F:\Code Projects\Composer`

Then prepare a short architecture decision record comparing viable options against:
- Target OS support.
- Native file dialogs and drag/drop.
- Audio playback quality and format support.
- Media-key/system media integration.
- UI fidelity and animation.
- Packaging/update complexity.
- Local database and filesystem support.
- Maintainability and developer familiarity.

No framework is mandated by this document. Select one and record why before broad implementation.

## 3. Logical layers

```mermaid
flowchart TB
  UI[Presentation: Screens, Components, Themes]
  VM[Application State / View Models]
  UC[Domain Use Cases]
  REPO[Repository Interfaces]
  DB[(Local Database)]
  FS[File System / Song Space]
  META[Metadata & Artwork Engine]
  PLAYER[Playback Engine]
  OS[OS Integration Adapter]
  WORK[Background Job Coordinator]

  UI --> VM --> UC --> REPO
  REPO --> DB
  REPO --> FS
  UC --> META
  UC --> PLAYER
  PLAYER --> OS
  UC --> WORK
  WORK --> FS
  WORK --> META
  WORK --> DB
```

### Presentation
- Renders screens and reusable components.
- Owns transient view state and user interaction.
- Sends intents to application/domain layer.
- Does not mutate files or parse media metadata directly.

### Application/domain
Use cases and policies:
- `SelectSongSpace`
- `ValidateSongSpace`
- `ImportAudio`
- `ScanLibrary`
- `ExtractTrackMetadata`
- `SearchLibrary`
- `CreatePlayCard`
- `UpdatePlayCard`
- `AddTrackToPlayCard`
- `ReorderPlayCardTracks`
- `PlayTrack`
- `UpdateQueue`
- `BuildSmartSortPlan`
- `DetectDuplicates`
- `ExecuteFileOperation`
- `VerifyFileOperation`
- `UndoOrRecoverOperation`
- `ReconcileLibrary`
- `UpdateSettings`

### Data
- Database repositories.
- Filesystem adapter.
- Metadata reader.
- Artwork cache.
- Settings store.
- Playback adapter.
- OS integration adapter.

## 4. Proposed module boundaries

```text
spot/
├── app/                     # entry point, dependency wiring, window shell
├── core/
│   ├── common/              # result types, errors, utilities
│   ├── database/            # schema, migrations, DAOs
│   ├── settings/            # preferences and local profile
│   ├── storage/             # Song Space and safe file operations
│   ├── metadata/            # tags, duration, artwork, format detection
│   ├── library/             # indexing and reconciliation
│   ├── playback/            # player abstraction, queue, state
│   ├── os-integration/      # media keys, notifications/tray as supported
│   ├── sorting/             # Smart Sort planning and duplicate analysis
│   └── design/              # tokens, themes and shared components
├── feature/
│   ├── onboarding/
│   ├── home/
│   ├── search/
│   ├── library/
│   ├── playcards/
│   ├── player/
│   ├── smartsort/
│   └── settings/
└── docs/
```

This is a logical structure; adapt syntax to the selected framework. Do not create needless module overhead if a clean package boundary is sufficient.

## 5. Data ownership

- Audio bytes: filesystem.
- Song Space root: persisted setting plus validated access reference.
- Track metadata: local index; refreshable from file tags.
- PlayCards and ordering: database-owned user data.
- Playback queue/history: local database or durable state as appropriate.
- Theme/preferences: local settings store.
- Sort transactions: durable operation journal.
- Artwork: cache with source reference and invalidation policy.

## 6. Proposed data model

```mermaid
erDiagram
  ARTIST ||--o{ ALBUM : has
  ALBUM ||--o{ TRACK : contains
  ARTIST ||--o{ TRACK : performs
  TRACK ||--o{ PLAYCARD_TRACK : appears_in
  PLAYCARD ||--o{ PLAYCARD_TRACK : contains
  TRACK ||--o{ PLAYBACK_EVENT : played
  SORT_JOB ||--o{ SORT_OPERATION : records
  TRACK ||--o{ SORT_OPERATION : affected_by
```

Entities (fields are proposals; finalize during implementation):
- `Track`: id, canonicalPath/URI, fileName, title, artistId, albumId, albumArtist, genre, year, trackNumber, duration, format, bitrate, sampleRate, bitDepth, fileSize, modifiedAt, contentHash, artworkRef, availabilityStatus.
- `Artist`: id, normalizedName, displayName, artworkRef.
- `Album`: id, normalizedTitle, displayTitle, artistId, year, artworkRef.
- `PlayCard`: id, title, description, artworkRef, createdAt, updatedAt, sortOrder.
- `PlayCardTrack`: playCardId, trackId, position, addedAt.
- `PlaybackEvent`: id, trackId, playedAt, listenedDuration.
- `SortJob`: id, status, createdAt, sourceRoot, destinationRoot, operationMode.
- `SortOperation`: id, jobId, source, destination, status, checksum, error, rollbackData.
- `Settings`: key/value or typed preference records.

Use stable IDs. Add database migrations. Never make a database path the only way to locate audio if the underlying file can move; reconcile using path, file identity and hashes carefully.

## 7. Library scanning

```mermaid
flowchart TD
  A[Choose source] --> B[Enumerate candidate files]
  B --> C[Filter supported audio]
  C --> D[Extract metadata]
  D --> E[Normalize known values]
  E --> F[Persist index]
  F --> G[Cache artwork]
  G --> H[Report summary]
  H --> I[Reconcile stale entries]
```

Requirements:
- Run off the UI thread.
- Support cancellation and progress.
- Avoid duplicate DB rows for the same file identity.
- Handle corrupt tags and unreadable files per-file; do not abort the entire scan.
- Do not follow symlinks/reparse points recursively without a clear policy; avoid cycles.
- Respect exclusions and hidden/system folders as configured.
- Provide incremental scan based on file metadata, with optional hash verification.
- Do not infer missing tags.

## 8. Smart Sort pipeline

```mermaid
flowchart TD
  A[Select source] --> B[Scan files]
  B --> C[Read metadata]
  C --> D[Normalize fields]
  D --> E[Build destination plan]
  E --> F[Duplicate analysis]
  F --> G[Preview source to destination]
  G --> H{User confirms?}
  H -- No --> X[Discard plan]
  H -- Yes --> I[Execute copy or move]
  I --> J[Verify destination]
  J --> K[Update library index]
  K --> L[Write transaction history]
  J -->|Failure| R[Recovery / rollback workflow]
```

### File-operation safety contract
1. Build and persist a plan before changing files.
2. Display every source and destination path.
3. Resolve collisions before execution.
4. Never overwrite silently.
5. For move, copy to destination first where technically possible, verify size/hash, then remove source.
6. Journal each operation and status.
7. On interruption, reconcile actual source/destination state before retrying.
8. Never delete a probable duplicate automatically.
9. Provide recovery/undo when the operation is reversible.
10. Preserve original metadata unless user explicitly edits it.

## 9. Duplicate analysis

Stages:
- Exact: cryptographic content hash match.
- Strong candidate: same duration and normalized metadata, possibly different encoding.
- Similar candidate: audio fingerprint/similarity if implemented.
- Not equivalent: live/studio, edit/remaster, explicit/clean, different mixes or materially different duration.

Only exact hash equality is a deterministic byte-identical match. Other categories must be presented as candidates, with evidence and user decision. No automatic deletion.

## 10. Playback architecture

```mermaid
stateDiagram-v2
  [*] --> Idle
  Idle --> Loading: play(track)
  Loading --> Playing: ready
  Loading --> Error: failure
  Playing --> Paused: pause
  Paused --> Playing: resume
  Playing --> Loading: next / previous
  Playing --> Ended: completed
  Ended --> Loading: repeat or next
  Playing --> Stopped: stop
  Error --> Loading: retry
```

Playback service/engine owns:
- Current media item.
- Queue and current index.
- Playback state and position.
- Shuffle/repeat.
- Audio focus/device handling where supported.
- Media metadata/artwork publication to OS.
- Media key routing.
- Playback lifecycle independent of visible screen/window.

OS integration must be implemented per target OS. Android MediaSession is not a desktop API and must not be used as a desktop implementation assumption.

## 11. Search architecture

- Query local indexed data only.
- Debounce input.
- Normalize case/diacritics carefully while preserving display values.
- Rank exact title/artist matches above prefix/substring matches.
- Search track, artist, album, genre, folder and PlayCard.
- Use pagination/virtualization for large result sets.
- Keep query semantics deterministic and testable.
- Search must remain offline.

## 12. Error model

Errors should be typed and actionable:
- `SongSpaceUnavailable`
- `PermissionOrAccessDenied`
- `UnsupportedAudioFormat`
- `MetadataReadFailed`
- `FileReadFailed`
- `DestinationCollision`
- `InsufficientStorage`
- `OperationInterrupted`
- `ChecksumMismatch`
- `DatabaseWriteFailed`
- `PlaybackInitializationFailed`
- `DecoderUnsupported`

Every user-facing error should explain:
1. What failed.
2. Whether source files remain safe.
3. What Spot completed before failure.
4. How to retry, choose another location or recover.

## 13. Performance and scalability

- Never block the UI on scanning, hashing, decoding or file operations.
- Use bounded concurrency for metadata and hash work.
- Virtualize long lists.
- Cache artwork and invalidate on source change.
- Avoid loading full-resolution artwork for every visible card.
- Paginate large library views.
- Test with small, medium and very large libraries.

## 14. Architecture decision records

Create `docs/adr/` and record:
- Desktop framework and language.
- Playback engine and codec support.
- Database choice.
- Metadata/tag library.
- OS media integration per platform.
- Packaging/update mechanism.
- File identity and duplicate strategy.

No technology should be treated as selected until validated against target platforms and repository audit.
