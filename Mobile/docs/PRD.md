# Product Requirements Document — Spot Desktop

## 1. Executive summary

Spot Desktop is an offline-first local music player and music-library manager. It provides a familiar, polished, Spotify-inspired desktop listening experience while giving users direct control over their music collection through Song Space and Smart Sort.

Spot is for users who already own audio files and want a dependable player plus a thoughtful way to organize those files. It is not a streaming service.

## 2. Vision and principles

**Vision:** Make managing and listening to locally owned music feel as good as using Spotify.

Principles:
1. Local ownership first.
2. Playback reliability before decorative polish.
3. Familiar interaction patterns over novelty.
4. User control over file operations.
5. No fabricated metadata.
6. Offline core functionality.
7. One coherent product across both themes.
8. Progressive disclosure: advanced controls should not clutter everyday listening.

## 3. Goals

- Import music from files and folders.
- Establish a user-selected Song Space.
- Index local audio metadata and artwork.
- Browse/search a large library quickly.
- Play music with queue, seek, repeat and shuffle.
- Continue playback when the window is minimized or another app is active.
- Integrate OS media keys/system media controls where supported.
- Create and manage PlayCards.
- Organize files safely using Smart Sort.
- Offer Spot Music and Spot Studio themes.
- Provide consistent format badges and technical details.
- Recover from interrupted operations and unavailable files.

## 4. Non-goals

- Streaming music catalog.
- Online discovery/recommendation engine.
- Account registration or cloud identity.
- Social profiles, followers, comments or sharing feed.
- Advertising or subscriptions.
- Mandatory cloud sync.
- Automatic deletion or merging of files.
- Requiring Composer, SyncD, Mage or any external project at runtime.

## 5. Users and primary jobs

### Local music listener
Wants to point Spot at a music folder, browse by artist/album, search and play immediately.

### Collection curator
Wants to normalize messy metadata, detect duplicates and arrange files in a predictable directory structure without losing originals.

### Playlist/collection maker
Wants to create PlayCards, curate tracks, reorder them and play them as a collection.

### Audio-detail enthusiast
Wants to see actual codec/container and verified technical properties such as bitrate, sample rate and bit depth.

## 6. Product scope and modules

### 6.1 Onboarding and local profile
- Welcome and concise explanation of local-first operation.
- Create/select Song Space.
- Optional display name and local profile image if retained for desktop.
- Scan/index initial library.
- Explain permission/access requirements.
- Persist onboarding completion.
- Provide recovery when Song Space is moved, disconnected or inaccessible.

### 6.2 Song Space
- User selects the root folder using native desktop folder picker.
- User can change the root later.
- App records the canonical location and validates access.
- Filesystem remains the source of truth for audio bytes.
- Database stores indexed metadata and relationships.
- Reconcile missing, moved or inaccessible files.
- Avoid silently relocating user files.

### 6.3 Import
- Import individual files and folders.
- Support drag-and-drop where feasible.
- Detect supported audio formats.
- Show import progress, skipped files and errors.
- Distinguish Add to Library from Move/Copy into Song Space.
- Default behavior must be explicit and visible; do not silently move files.
- If moving is the chosen behavior, preview and verify destination before considering source removal complete.

### 6.4 Library
Browse:
- Songs
- Albums
- Artists
- Genres
- Folders
- PlayCards
- Recently Played
- Recently Added

Provide list/grid/card presentation where appropriate. Persist user display preferences. Support sorting, filtering, multi-selection and context actions.

### 6.5 Search
Search the indexed local catalog:
- Track title
- Artist
- Album
- Album artist
- Genre
- Folder/path
- PlayCard
- Relevant metadata fields where useful

Search must not trigger a full filesystem scan per keystroke. Include recent searches only if useful and locally stored. Provide empty, loading and no-results states.

### 6.6 Playback
- Play/pause, previous/next, seek.
- Queue management.
- Shuffle and repeat modes.
- Playback history and resume behavior where configured.
- Persistent playback bar.
- Expanded Now Playing screen/view.
- Output device selection only where platform/framework support exists.
- Lyrics, credits and detailed metadata only when available.
- Background/minimized playback.
- OS media keys and system integration where supported.

### 6.7 PlayCards
- Create, rename, edit, delete.
- Add/remove tracks.
- Reorder tracks.
- Optional artwork selection or generated collage from available artwork.
- Play all and shuffle.
- Search within a PlayCard.
- Duplicate PlayCard only if the interaction is clearly useful.
- Deletion removes the collection record, not the underlying audio files.

### 6.8 Smart Sort
Workflow:
1. Select source files/folder.
2. Scan audio files.
3. Extract metadata and artwork.
4. Normalize fields without inventing facts.
5. Generate destination plan.
6. Detect exact and probable duplicates.
7. Present preview.
8. Allow corrections/exclusions.
9. Confirm Move or Copy operation.
10. Execute with progress and interruption handling.
11. Verify destination.
12. Update index/database.
13. Save operation history and recovery information.

Suggested configurable directory pattern:
`Song Space / Artist / Album / Track - Title.ext`

Fallbacks:
- Unknown Artist
- Unknown Album
- preserve original filename if title is absent
- Other only when a configured rule calls for it

Duplicate classes:
- Exact byte-identical hash.
- Same recording likely, different filename/metadata.
- Similar audio candidate.
- Different edit/remaster/live version/encoding.
Never auto-delete or merge based only on similarity.

### 6.9 Format badges and audio details
Initial examples: FLAC, MP3, WAV, OPUS, AAC, ALAC, AIFF, OGG. Final support depends on the playback/metadata stack and must be verified.

Badge rules:
- Rounded pill, consistent height and typography.
- Muted format-specific tint; theme-aware contrast.
- Reusable component across track rows, search, album lists, library, Smart Sort preview and technical details.
- Format label represents actual detected format.
- Bit depth/sample rate/bitrate are separate properties.
- Never infer high-resolution audio from a format label alone.

### 6.10 Settings
- Library & Storage: Song Space, import, scanning, reconciliation.
- Playback: queue behavior, resume, shuffle/repeat defaults, audio focus/device integration where supported.
- Appearance: Spot Music / Spot Studio, density and motion options.
- Audio: equalizer or output controls only if implemented and supported.
- Smart Sort: naming templates, Move/Copy, duplicate policy, metadata fallback, preview behavior.
- Backup & Restore: database, PlayCards, settings and operation history; music files are a separate backup concern.
- Interface: list/grid defaults, badge visibility, keyboard shortcuts.
- About: version, licenses, diagnostics and support information.

## 7. Functional requirements

| ID | Requirement | Priority |
|---|---|---|
| SP-01 | Spot is an independent application | Must |
| SP-02 | Core use is offline-capable | Must |
| SP-03 | Song Space is user-controlled | Must |
| SP-04 | Import local audio files/folders | Must |
| SP-05 | Index metadata and artwork | Must |
| SP-06 | Search uses indexed local data | Must |
| SP-07 | Playback queue and transport controls | Must |
| SP-08 | Playback continues when app is minimized | Must |
| SP-09 | OS media keys/system integration where supported | Must |
| SP-10 | Smart Sort preview and safe operation | Must |
| SP-11 | Duplicate detection without unsafe auto-deletion | Must |
| SP-12 | PlayCards CRUD and track ordering | Must |
| SP-13 | Spot Music and Spot Studio themes | Must |
| SP-14 | Reusable audio-format badge | Must |
| SP-15 | UI does not directly perform filesystem mutations | Must |
| SP-16 | Missing metadata is never fabricated | Must |
| SP-17 | Recoverable operation history | Must |
| SP-18 | Desktop keyboard/mouse/file-picker conventions | Must |
| SP-19 | Lyrics and synced LRC support | Should |
| SP-20 | Credits and extended technical metadata | Should |
| SP-21 | Advanced equalizer | Could |
| SP-22 | Automated folder monitoring | Could |
| SP-23 | Backup/restore | Should |
| SP-24 | Tray/global hotkeys | TBD by platform |

## 8. Quality attributes

- Reliability: interrupted playback, scanning and sorting recover predictably.
- Performance: search is indexed; large libraries are paginated/virtualized.
- Accessibility: keyboard navigation, focus visibility, contrast and scalable text.
- Privacy: no required network, telemetry or account.
- Maintainability: UI, domain, storage and playback are separated.
- Portability: OS-specific behavior is isolated behind adapters.
- Observability: actionable local logs without leaking private paths or metadata unnecessarily.

## 9. Core acceptance criteria

- User can choose a Song Space and restart the app without losing the setting.
- User can import and index supported audio files.
- User can browse and search without a full scan on each query.
- User can play, pause, seek, skip and manage queue.
- Playback continues while the main window is minimized.
- Supported OS media keys control playback.
- User can create/edit/delete PlayCards without deleting audio files.
- Smart Sort presents a complete source/destination preview before file changes.
- Interrupted operations do not silently lose source and destination data.
- Both themes cover all major screens and states.
- Unknown metadata is represented honestly.
- No feature is represented as implemented until tested on target platforms.

## 10. Success measures

Measure locally and privacy-preservingly:
- Time from first launch to first successful playback.
- Import success/failure rate.
- Search latency across representative library sizes.
- Playback stability and recovery.
- Smart Sort operation success and rollback/recovery rate.
- Number of unresolved file-access errors.
- UI responsiveness during scans and large-library browsing.

No analytics service is required. If metrics are ever added, they must be opt-in, documented and non-identifying.
