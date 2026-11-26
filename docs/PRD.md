# Spot Desktop --- Product Requirements Document

**Product:** Spot Desktop\
**Tagline:** Your music. Your device. Nothing else.\
**Product category:** Offline-first local music library and desktop
player\
**Platforms:** Windows first; architecture should allow macOS and Linux\
**Status:** Product specification / implementation baseline

------------------------------------------------------------------------

## 1. Product vision

Spot is a desktop application for people who own local music files. It
combines a polished everyday music player with a capable local-library
manager. It should feel familiar and effortless to listen to, while
providing deeper control when users want to organize, inspect, and
maintain their collection.

**Spot should feel like Spotify if Spotify were designed specifically
for people who own their music --- without becoming a streaming
service.**

The product must not feel like a file manager with a player attached.
File operations and library intelligence should support the listening
experience, not dominate it.

## 2. Problem statement

Local music collections are often scattered across drives and folders.
Existing players can be functional but visually dated, while modern
streaming interfaces assume a server catalogue, account, network, and
subscription. Users need a local-first application that provides:

-   Fast discovery and browsing across owned files.
-   Reliable playback that continues while navigating the app.
-   Useful metadata and artwork presentation.
-   Playlists / Spot's PlayCards, queue, favorites and history.
-   Safe scanning and optional organization workflows.
-   A high-quality interface that works for casual listening and
    detailed library management.

## 3. Product goals

### Primary goals

1.  Play supported local audio files reliably, offline.
2.  Index user-selected folders without moving or copying files by
    default.
3.  Present a cohesive Home, Search, Library, Player, Queue and
    PlayCards experience.
4.  Preserve playback state across navigation and normal app restarts.
5.  Provide two polished themes using the same underlying application.
6.  Make file operations transparent, reversible where possible, and
    safe.
7.  Scale to large libraries through indexing, caching, virtualization
    and background work.

### Secondary goals

-   Read embedded metadata and artwork.
-   Detect and display audio format and technical properties accurately.
-   Provide local lyrics and credits when actually available.
-   Monitor selected folders for changes.
-   Export and restore Spot's library metadata and app state.
-   Offer optional integrations later without making them dependencies.

### Non-goals

Spot is not intended to become: - A streaming platform or streaming
catalogue client. - A download manager. - A social network,
artist-following feed, or recommendation marketplace. - A podcast or
audiobook application. - An advertising or subscription product. - An AI
DJ or cloud-dependent music assistant. - A destructive automatic file
organizer.

## 4. Target users and jobs to be done

  -----------------------------------------------------------------------
  User                                Need
  ----------------------------------- -----------------------------------
  Everyday listener                   Open the app, find a track, play
                                      it, and keep browsing

  Collector                           Browse a large local library by
                                      artist, album, genre, folder,
                                      format and metadata

  Music enthusiast                    Inspect codec, bitrate, sample
                                      rate, bit depth, channels and file
                                      details

  Producer / power user               Keep original files safe, inspect
                                      technical properties, organize
                                      selected collections deliberately

  Privacy-conscious user              Use the complete core application
                                      without an account or network
                                      connection
  -----------------------------------------------------------------------

**Primary job:** "When I open Spot, I want my own music to be
immediately available and easy to play, without needing a service or
connection."

## 5. Product principles and invariants

-   Local files are the user's property and remain at their existing
    paths unless the user explicitly requests a file operation.
-   A library record is an index/reference to a file, not a replacement
    for that file.
-   Scanning means READ → ANALYZE → INDEX. It does not imply moving or
    renaming.
-   Smart Sort is separate: PLAN → VALIDATE → PREVIEW → CONFIRM →
    EXECUTE → VERIFY → INDEX → HISTORY.
-   Playback is global application state, not owned by Home, Search,
    Library or Settings.
-   A theme switch changes presentation only.
-   Missing or unreadable files remain diagnosable; they are not
    silently erased from the database.
-   Unknown metadata stays unknown. Do not invent lyrics, credits,
    artwork, tags or quality classifications.
-   Core features must work without internet access.

## 6. Desktop information architecture

### Main application areas

1.  **Home** --- quick-access listening surface.
2.  **Search** --- fast indexed search across the local library.
3.  **Library** --- full collection browser with views and filters.
4.  **PlayCards** --- Spot's named local collection / playlist concept.
5.  **Queue** --- current and upcoming playback order.
6.  **Song Space** --- selected music workspace and monitored folder
    locations.
7.  **Settings** --- appearance, playback, library, scanning, file
    handling, keyboard and backup options.
8.  **Player** --- persistent mini-player and expanded full-player
    surface.
9.  **Track details** --- metadata, technical properties, file location,
    lyrics and credits when available.

### Desktop shell layout

The desktop shell should use a conventional resizable application
window:

``` text
┌─────────────────────────────────────────────────────────────────────────────┐
│ Window chrome / app controls / optional compact top bar                    │
├──────────────┬───────────────────────────────────────────┬──────────────────┤
│ Sidebar      │ Main content                              │ Optional panel   │
│              │ Home / Search / Library / PlayCards       │ Queue / Details  │
│ Home         │                                           │                  │
│ Search       │                                           │                  │
│ Library      │                                           │                  │
│ PlayCards    │                                           │                  │
│              │                                           │                  │
│ Song Space   │                                           │                  │
│ Settings     │                                           │                  │
├──────────────┴───────────────────────────────────────────┴──────────────────┤
│ Persistent bottom player: artwork • track • progress • transport • queue   │
└─────────────────────────────────────────────────────────────────────────────┘
```

-   Sidebar and optional right panel should be resizable/collapsible.
-   The central content area owns scrolling.
-   Player remains persistent and independent of route changes.
-   Avoid mobile bottom-navigation behavior on desktop. The supplied
    transparent bottom navigation is a visual reference for translucency
    and layering, not a literal desktop navigation requirement.
-   Support compact window sizes gracefully.

## 7. Themes and visual requirements

### Theme 01 --- Spot Music

Purpose: everyday listening.

Visual language: - Dark, immersive, artwork-first. - Near-black base
with layered charcoal surfaces. - Bright green accent and restrained
accent gradients. - White primary text and muted grey secondary text. -
Artwork may subtly influence background ambience, but never compromise
legibility. - Motion should be smooth and purposeful, not distracting.

Reference palette (from supplied image): \| Token \| Value \|
\|---\|---\| \| Background \| `#0B0B0B` \| \| Surface \| `#171717` \| \|
Elevated \| `#222222` \| \| Accent \| `#1ED760` \| \| Primary text \|
`#FFFFFF` \| \| Secondary text \| `#A7A7A7` \|

### Theme 02 --- Spot Studio

Purpose: professional local-library management.

Visual language: - Light, editorial, structured, high information
density. - Off-white background, white surfaces, black typography. -
Neutral grey borders and restrained black accent. - Strong typographic
hierarchy and clear data alignment. - Less decorative artwork ambience;
focus on structure and information.

Reference palette: \| Token \| Value \| \|---\|---\| \| Background \|
`#F5F5F2` \| \| Surface \| `#FFFFFF` \| \| Primary text \| `#111111` \|
\| Secondary text \| `#6F6F6F` \| \| Borders \| `#D9D9D6` \| \| Accent
(subtle) \| `#111111` \|

### Typography reference

Spot Music uses a modern sans-serif system. Spot Studio uses an
editorial display face for prominent headings, paired with a readable
sans-serif for controls and data. The reference image names Inter and
Neue Montreal; use locally available/licensed fonts or suitable
fallbacks. Never make the app depend on downloading fonts at runtime.

### Shared design-system requirements

-   Theme tokens, not duplicated theme-specific components.
-   Consistent spacing, radii, elevation, focus, hover, disabled and
    selected states.
-   Accessible contrast and keyboard focus.
-   Responsive behavior at narrow and wide window sizes.
-   Motion respects OS reduced-motion preferences.
-   Artwork backgrounds must be subtle and not impair text/control
    contrast.

## 8. Functional requirements

### 8.1 First launch and setup

Desktop setup should be short: 1. Welcome / product introduction. 2.
Optional local profile name and avatar (skip allowed). 3. Select one or
more music folders / Song Space roots using a native folder picker. 4.
Explain that Spot indexes files in place and does not move or copy them
during scanning. 5. Initial scan with progress and counts. 6. Enter Home
when ready.

No login, registration, subscription or network setup.

### 8.2 Song Space and folder sources

Song Space represents the user's selected music workspace. On desktop,
support one or more configured root folders rather than assuming a fixed
path.

Requirements: - Add folder through native folder picker. - Remove a
source from Spot without deleting its contents. - Rescan a source or all
sources. - Display source path, scan status, last scan and accessibility
state. - Optionally monitor sources for changes. - Handle external
drives that are disconnected and later reconnected. - Make it clear
whether a folder is indexed, unavailable, or permission-restricted. - Do
not require users to move all existing music into a new Spot-managed
folder.

### 8.3 Scanning and indexing

Scanning pipeline:

``` mermaid
flowchart TD
  A[User selects folder] --> B[Validate folder access]
  B --> C[Enumerate supported audio files]
  C --> D[Read file identity and stat data]
  D --> E[Extract tags, duration and artwork]
  E --> F[Detect container, codec and audio properties]
  F --> G[Upsert library records]
  G --> H[Build search and relationships]
  H --> I[Report results]
  I --> J[Library ready]
```

-   Scan must not move, rename, rewrite or delete audio files.
-   Support incremental scans and full reconciliation.
-   Avoid duplicate records when the same file is found through
    overlapping roots.
-   Continue playback during scans.
-   Show progress, errors and skipped/unreadable files.
-   A failed metadata read should not make a file disappear without
    explanation.
-   File watching should debounce bursts and reconcile safely.
-   Scanning should be cancellable where safe; cancellation must leave
    the database consistent.

### 8.4 Home

Home is a listening dashboard, not the entire database browser.

Possible sections: - Greeting / local profile. - Recently Played (based
on real playback events). - Recently Added (based on first indexed
timestamp). - PlayCards. - Albums and artists. - Quick access to library
views. - Current player remains persistent.

Do not populate empty sections with fake or invented recommendations.

### 8.5 Search

-   Search indexed local tracks, albums, artists, genres and PlayCards.
-   Search should feel immediate for normal libraries.
-   Support keyboard shortcut to focus search.
-   Support clear query, filters and empty state.
-   No fake results or remote catalogue dependency.
-   Search should tolerate missing metadata and partial matches.

### 8.6 Library

Provide useful views such as: - All tracks. - Albums. - Artists. -
Genres (when metadata exists). - Folders / Song Space. - Recently
Added. - Favorites. - Format / technical properties filters where
supported.

Requirements: - Grid and list/table modes. - Sort by title, artist,
album, duration, date added, file size and other valid fields. - Column
visibility and density preferences for Studio. - Context menu for play,
queue, PlayCard, favorite, details, reveal in file manager and safe
library removal. - Virtualized lists/grids for large libraries. -
Selection model for multi-select actions. - Do not confuse removing an
index entry with deleting the physical file.

### 8.7 PlayCards

PlayCards are Spot's local playlist/collection concept.

Requirements: - Create, rename, reorder, duplicate and delete a
PlayCard. - Add/remove tracks. - Preserve track order. - Play all /
shuffle / add to queue. - Support empty state and missing-file state. -
Persist locally in SQLite. - Deleting a PlayCard must not delete audio
files. - Define whether a PlayCard is an ordered playlist or a flexible
collection in implementation; default product behavior is ordered
playlist semantics.

### 8.8 Playback and queue

Playback is a global service.

States: `Idle → Loading → Playing ↔ Paused → Completed`, with `Error`
reachable from loading or playing.

Requirements: - Play, pause, previous, next, seek, volume and mute. -
Repeat off / repeat one / repeat all. - Shuffle. - Queue view with
reorder, remove and clear. - Add next / add to queue. - Preserve queue
while navigating. - Persist last track and position according to
settings. - Handle missing/unreadable files gracefully and explain skip
behavior. - Keep playback independent of scanning, metadata work, theme
switching and library browsing. - Provide OS media key integration where
supported. - Provide system media controls / media-session integration
where supported by target OS. - Device/output selection only if
supported reliably by the chosen audio backend; do not fake a control.

### 8.9 Mini-player and full player

Mini-player: - Artwork, title, artist. - Play/pause and progress. -
Previous/next where space permits. - Queue / expand player access. -
Context actions.

Full player: - Large artwork. - Track and artist metadata. -
Seek/progress and transport. - Shuffle/repeat. - Queue access. -
Favorite and PlayCard actions. - Lyrics and credits tabs/panels only
when local data exists. - Technical details secondary to the listening
surface.

### 8.10 Audio format and technical badges

Build a reusable shared component family: - `AudioFormatBadge` ---
identifies the file extension/container or codec according to a
documented label policy. - `AudioQualityBadge` --- shows factual
technical properties, not subjective quality grades.

Suggested display examples: - Format: `FLAC`, `WAV`, `MP3`, `AAC`,
`M4A`, `OGG`, `OPUS`, `AIFF`, `ALAC`, `WMA`. - Properties: `24-bit`,
`96 kHz`, `320 kbps`, `Stereo`, `Lossless`.

Important distinction: - Container / file format and codec are not
always the same thing. - M4A is a container/extension; it can contain
AAC or ALAC. - OGG is a container; Vorbis and Opus are codecs commonly
carried in Ogg. - WAV often contains PCM but can carry other
encodings. - FLAC is both a format and codec. - A file extension alone
must not be used to infer codec or lossless status when metadata can
identify the codec. - Do not label WAV as Hi-Res automatically. - Do not
label every FLAC as Hi-Res. FLAC can be CD quality or lower. - Bitrate
alone does not prove source quality. - Only show values actually
detected; unknown values remain absent.

Badge placement: - Library table: compact format indicator or dedicated
format column. - Artwork card: optional small overlay, never dominant. -
Mini-player: only when it fits without clutter. - Track details: full
technical information. - Avoid repeating all properties in every row.

### 8.11 Metadata, artwork, lyrics and credits

-   Read embedded tags and artwork.
-   Cache artwork derivatives, not copies of the original music.
-   Handle malformed tags and large artwork without blocking UI.
-   Local sidecar lyrics may be supported when their association is
    clear.
-   Never fabricate lyrics or credits.
-   Allow manual metadata correction only with clear save semantics and
    backup/undo strategy; avoid silently rewriting original files.
-   Distinguish editing Spot's database metadata from writing tags into
    the physical file.

### 8.12 Smart Sort and safe organization

Smart Sort is an optional organization workflow, not part of scanning.

``` mermaid
flowchart TD
  A[Choose files or folder] --> B[Analyze metadata]
  B --> C[Generate proposed structure and names]
  C --> D[Validate conflicts and permissions]
  D --> E[Preview every planned change]
  E --> F{User confirms?}
  F -- No --> G[Cancel without file changes]
  F -- Yes --> H[Execute staged operations]
  H --> I[Verify destination and source state]
  I --> J[Update library index]
  J --> K[Write operation history]
```

Rules: - Preview exact source and destination paths. - Detect
duplicates, collisions, missing tags, unsupported paths and permission
errors. - Never overwrite silently. - Offer skip, rename, merge only
where safe, or cancel. - Use staging/transaction strategy where
practical. - Record operation history and recovery details. -
Interrupted operations must be detected on next launch. - Never delete
original files unless a separately confirmed action explicitly requests
it.

### 8.13 Track details

Show when available: - Title, artist, album, album artist, genre, year,
track number. - Duration, file size, file path. - Container/extension
and codec. - Bitrate, sample rate, bit depth, channels. - Lossless/lossy
classification only when confidently known. - Embedded artwork. - Lyrics
/ credits if locally present.

### 8.14 Settings

Sections: - Appearance: Spot Music, Spot Studio, System default; motion;
artwork ambience; density. - Playback: startup/resume behavior,
repeat/shuffle defaults, audio focus/device behavior where relevant,
gapless/crossfade only if supported. - Library: folder sources, file
types, scan schedule/monitoring, rescan controls. - Organization: Smart
Sort rules, naming templates, conflict handling. - Interface: default
grid/list, sidebar, optional right panel, compact mode, keyboard
shortcuts. - Data: backup/export, restore, clear cache, diagnostics. -
About: version, licenses, support links.

### 8.15 Backup and restore

Back up Spot-owned data separately from music files: - Library
metadata/index. - PlayCards. - Favorites. - History. - Queue / playback
resume state if configured. - Settings and theme. - Smart Sort operation
history.

A metadata backup must not imply that physical music files are included.
If file copying is ever offered, it must be an explicit separate
operation with a clear scope and preview.

## 9. Quality attributes

  -----------------------------------------------------------------------
  Attribute                           Requirement
  ----------------------------------- -----------------------------------
  Offline behavior                    Core features work with network
                                      disconnected

  Reliability                         No silent data loss; database
                                      transactions and recovery

  Performance                         Fast launch, search, navigation and
                                      playback start

  Scalability                         Virtualization, incremental
                                      indexing, artwork cache

  Privacy                             No account; no telemetry by default
                                      unless explicitly opted in

  Accessibility                       Keyboard operation, focus states,
                                      readable contrast

  Portability                         Core abstractions avoid unnecessary
                                      OS lock-in

  Maintainability                     Typed boundaries, modular Rust
                                      services, testable domain logic
  -----------------------------------------------------------------------

## 10. Error and empty states

Every error answers: 1. What happened? 2. Why does it matter? 3. What
can the user do next?

Examples: - "Spot can't access this folder. Check that the drive is
connected and try again." - "This file is in your library, but its
location is unavailable." - "Spot couldn't read this file's metadata.
You can still inspect the file or remove its library entry." - "This
track uses an unsupported codec. The rest of your library is
unaffected."

Empty states: - Empty library: explain how to add a folder. - Empty
PlayCards: create a PlayCard. - Empty search: try another title, artist
or album. - No lyrics: "No local lyrics found." - No credits: omit or
state unavailable; never invent.

## 11. MVP and phased delivery

### Phase 0 --- Foundation

-   Audit SyncD and Composer.
-   Confirm Tauri/React/Rust architecture.
-   Confirm audio engine and codec support matrix.
-   Establish design tokens, app shell, database migrations and typed
    command/event contracts.

### Phase 1 --- Playable local library MVP

-   First launch and folder selection.
-   Initial scan and incremental rescan.
-   SQLite index and metadata extraction.
-   Home, Search, Library.
-   Core playback, queue, mini-player and full player.
-   Both themes.
-   Favorites and PlayCards.
-   Basic format badge and track details.

### Phase 2 --- Desktop power features

-   File watching.
-   Rich library table, multi-select, context menus.
-   Advanced filters and sorting.
-   Keyboard shortcuts.
-   OS media keys / system media integration.
-   Artwork caching and performance tuning.
-   Backup/export and restore.

### Phase 3 --- Organization and advanced metadata

-   Smart Sort preview/execute/history/recovery.
-   Advanced codec/property inspection.
-   Local lyrics and credits.
-   More robust metadata editing.
-   Optional integrations, isolated from core.

## 12. Acceptance criteria

The MVP is acceptable when: - The app launches and remains useful with
the network disabled. - A user can add a local folder and index
supported files without moving them. - Re-scanning does not create
duplicate tracks. - A user can search, browse and play indexed tracks. -
Playback continues while navigating between all main screens. - Queue,
favorites and PlayCards persist after restart. - Theme switching does
not reset playback or data. - Missing files are shown as unavailable and
can be reconciled. - No operation silently overwrites or deletes
music. - The UI uses the supplied Spot Music and Spot Studio visual
direction. - Audio format labels and technical properties are factually
grounded.
