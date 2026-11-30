# Spot Desktop — Development Plan

## Phase 0 — Audit and decisions
- Inspect repository and build.
- Inspect SyncD Desktop and Composer references if available.
- Decide desktop framework, OS targets, playback stack, metadata parser, DB and packaging.
- Create architecture decision records.

## Phase 1 — Application foundation
- App shell.
- Navigation.
- Theme tokens.
- Settings persistence.
- Logging/error model.
- Build and test pipeline.

## Phase 2 — Song Space and storage
- Folder selection.
- Validation and recovery.
- Safe filesystem abstraction.
- File identity and path normalization.
- Import intent model.

## Phase 3 — Metadata and indexing
- Format detection.
- Tag extraction.
- Artwork extraction/cache.
- Database schema and migrations.
- Scan progress/cancellation.
- Reconciliation.

## Phase 4 — Playback
- Playback engine.
- Queue and transport.
- Shuffle/repeat.
- Playback state persistence as appropriate.
- OS media keys and integration.
- Minimize/background behavior.

## Phase 5 — Library and Search
- Songs, albums, artists, genres, folders.
- Indexed search.
- List/grid views.
- Context menus and multi-selection.
- Recently Added/Played.

## Phase 6 — PlayCards
- CRUD.
- Track membership and ordering.
- Artwork.
- Play/shuffle.

## Phase 7 — Smart Sort
- Metadata normalization.
- Destination templates.
- Exact duplicate hashing.
- Preview and edits.
- Journaled Move/Copy.
- Verification, recovery and history.

## Phase 8 — Design completion
- Spot Music polish.
- Spot Studio theme.
- Responsive layout.
- Format badges.
- Empty/loading/error states.
- Keyboard and accessibility QA.

## Phase 9 — Extended features
- Lyrics/LRC.
- Credits and technical metadata.
- Backup/restore.
- Advanced duplicate candidates.
- Optional monitoring/automation.
- Equalizer if supported.

## Phase 10 — Release
- Platform packaging.
- Signing and update strategy.
- Privacy/security review.
- Full QA.
- Documentation and release notes.
