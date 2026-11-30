# Spot Mobile — Product Requirements Document (PRD)

**Document Status:** Authoritative Functional & Non-Functional Requirements  
**Applies To:** Spot Mobile (Native Android & Native iOS)  
**Cross-References:** [CONTEXT.md](./CONTEXT.md) · [MVP.md](./MVP.md) · [GLOSSARY.md](./GLOSSARY.md) · [OPEN_DECISIONS.md](./OPEN_DECISIONS.md) · [SPOT_APP_FLOW.md](../UX-Design/SPOT_APP_FLOW.md) · [DESIGN.md](../UX-Design/DESIGN.md) · [ARCHITECTURE.md](../Architecture/ARCHITECTURE.md) · [QA.md](../Quality/QA.md)

---

## 1. Product Overview

### 1.1 What Spot Mobile Is
**Spot Mobile** is an independent, offline-first, local music player and personal library manager implemented natively on **Android (Kotlin + Jetpack Compose)** and **iOS (Swift + SwiftUI)**. It delivers the intuitive listening ergonomics of modern music apps while serving users who own and manage local audio files.

### 1.2 Target Audience & Problems Solved
- **Listeners with personal offline libraries** (FLAC, ALAC, MP3, AAC, WAV, OPUS, OGG, AIFF) stored on internal storage, SD cards, or Files providers.
- **Privacy-conscious and offline-first users** who reject mandatory accounts, telemetry, subscriptions, and cloud dependency.
- **Collectors & audio enthusiasts** who care about verified codec/technical metadata, safe folder organization (**Smart Sort**), and flexible curation (**PlayCards**) without turning their player into a cluttered file manager.

### 1.3 Why Local-First Matters & Contrast vs Streaming
Streaming apps optimize for cloud catalogs, algorithmic feeds, and server accounts. Spot Mobile makes the user's **device storage** the authoritative source of music, guarantees **100% offline core operation**, preserves **user control** over files (never mutating without explicit confirmation), and avoids non-music sprawl.

### 1.4 Two Themes & Dual-Native Approach
- **Spot Music** (dark, immersive, artwork-first, green accent) and **Spot Studio** (light, editorial, structured, high information density) provide identical features and functionality ([DESIGN.md](../UX-Design/DESIGN.md)).
- Android and iOS are separate native applications sharing product rules, terminology, domain concepts, and acceptance criteria ([PLATFORM_IMPLEMENTATION.md](../Platform/PLATFORM_IMPLEMENTATION.md)).

---

## 2. Product Goals

1. **Reliable Local Playback:** Zero-network, uninterrupted audio playback inside and outside the app.
2. **Fast Library Browsing:** Instant cached browsing across tracks, albums, artists, genres, folders, formats, and PlayCards.
3. **Offline Search:** Sub-100ms local full-text search across all indexed library metadata.
4. **Safe Music Organization:** Strictly read-only scanning separated from preview-first, journal-verified Smart Sort.
5. **Persistent Global Playback:** Seamless Mini Player, Full Player, Queue, and OS system controls independent of navigation.
6. **Intuitive Local Discovery:** Quick access to Recently Played, Recently Added, and PlayCards on Home without dashboard bloat.
7. **Consistent Theme Experience:** Live switching between Spot Music and Spot Studio without altering state or playback.
8. **User-Controlled File Access:** OS-authorized storage scopes with clear recovery when permissions are denied or revoked.

---

## 3. Non-Goals

Spot Mobile explicitly excludes:
- Mandatory account creation, email registration, passwords, or social logins.
- Cloud-dependent playback, streaming catalogs, or unapproved cloud sync.
- Social feeds, public profiles, follower counts, stories, or server recommendation engines.
- Podcasts, audiobooks, advertising, or full multi-track DAW audio production.
- Automatic destructive file organization, silent tag rewriting, or unconfirmed file deletion.
- Cross-platform UI runtimes (Flutter, React Native, Ionic, Capacitor).

---

## 4. Functional Requirements Catalogue (`FR-01` – `FR-46`)

> **Open Decisions Note:** Where a requirement's exact scope or mechanism is pending Product Owner sign-off, the relevant `OD-XX` ID in [OPEN_DECISIONS.md](./OPEN_DECISIONS.md) is referenced explicitly rather than inventing an unapproved decision.

---

### FR-01: First Launch
- **Requirement ID:** `FR-01`
- **Description:** Determine first-run vs returning-user launch state and route smoothly without account walls or network checks.
- **User Value:** Immediate zero-friction launch offline.
- **Expected Behaviour:** Fresh installs enter Onboarding; returning users load cached Library Index and resumable `PlaybackState` directly into Home.
- **Preconditions:** Application installed on supported Android or iOS device (`OD-08`).
- **Main Flow:** Launch app → check `onboardingCompleted` flag in local preferences → route to Welcome (`FR-02`) if `false` or Home (`FR-26`) if `true`.
- **Alternative Flows:** If returning user's authorized `MusicSource` permission was revoked, load Home/Library safely with a non-destructive access-recovery banner (`FR-05`).
- **Error Cases:** Corrupt local preference flag falls back cleanly to onboarding without wiping existing database files unless user resets.
- **Platform Considerations:** Android reads `DataStore`; iOS reads `UserDefaults`/`AppStorage` and resolves saved security-scoped bookmarks.
- **Priority:** `P0`
- **Acceptance Criteria:** App launches offline in under target startup budget (`NFR-01`); zero login prompts appear; returning state loads without mandatory full filesystem re-scan.

---

### FR-02: Onboarding
- **Requirement ID:** `FR-02`
- **Description:** Short, practical first-run walkthrough introducing Spot Mobile, explaining local access, authorizing initial `MusicSource`/`Song Space`, and running the first read-only scan.
- **User Value:** Users understand Spot's local-first file-safety guarantee before granting OS permissions.
- **Expected Behaviour:** Guides user through Welcome → [Optional Local Profile (`FR-03` / `OD-03`)] → Source Explanation → OS Picker → Read-Only Scan Summary → Home ([ONBOARDING.md](./ONBOARDING.md)).
- **Preconditions:** First launch (`onboardingCompleted == false`).
- **Main Flow:** Tap `Get Started` → select `Song Space`/folder → approve OS permission → view live scan count → tap `Continue` to Home.
- **Alternative Flows:** User skips optional profile (`OD-03`) or skips initial folder selection (`Continue Empty`) to add music later.
- **Error Cases:** OS picker cancelled/denied → clear explanation + `[Retry]` + `[Choose Another Folder]` + `[Continue Empty]`.
- **Platform Considerations:** Android invokes SAF `OpenDocumentTree` (`OD-10`); iOS invokes `.fileImporter` (`UTType.folder`) and persists `.minimalBookmark`.
- **Priority:** `P0`
- **Acceptance Criteria:** Onboarding completes 100% offline; zero unrelated permissions requested; `onboardingCompleted` persists across app kills.

---

### FR-03: Local Profile *(Subject to `OD-03`)*
- **Requirement ID:** `FR-03`
- **Description:** Optional on-device personalization (display name and optional avatar photo) shown in the Home header / Settings profile sheet (`SPOT_APP_FLOW.md` §08, §19).
- **User Value:** Personalizes the local music space without creating an online identity.
- **Expected Behaviour:** Strictly local storage; clearly labeled non-account; completely optional and skippable (`OD-03`).
- **Preconditions:** Feature enabled per `OD-03`.
- **Main Flow:** Enter display name → optionally choose photo via privacy-safe system picker → save to app-private storage → display avatar/name on Home header & Settings.
- **Alternative Flows:** User skips during onboarding and edits later in Settings, or leaves default avatar/name.
- **Error Cases:** Selected image unreadable/too large → reject gracefully with fallback monogram/icon.
- **Platform Considerations:** Android uses `PickVisualMedia` Photo Picker; iOS uses `PhotosPicker` (neither requires broad storage/gallery permissions).
- **Priority:** `P1` / Conditional (`OD-03`)
- **Acceptance Criteria:** Zero network transmission; zero login UI; works offline; clearing/skipping profile never blocks playback.

---

### FR-04: Music Source Selection
- **Requirement ID:** `FR-04`
- **Description:** Allow users to select and manage authorized music folder(s) / `Song Space` (`OD-01`, `OD-10`) from onboarding or Settings.
- **User Value:** Keeps Spot strictly scoped to directories the user explicitly chooses.
- **Expected Behaviour:** Records `MusicSource` with display name, locator, role (`SONG_SPACE` vs `SECONDARY_SOURCE` per `OD-01`), and permission status.
- **Preconditions:** User triggers Add Source / Select Song Space.
- **Main Flow:** Tap change/add source → OS folder picker → persist authorization → trigger read-only scan (`FR-06`).
- **Alternative Flows:** Changing `Song Space` location offers `[Move Library]`, `[Keep Files Where They Are]`, or `[Rebuild Library]` (`SPOT_APP_FLOW.md` §52-55).
- **Error Cases:** Restricted system folder selected (e.g., Android internal root/Downloads root) → explain OS restriction and guide user to a subfolder.
- **Platform Considerations:** Android SAF `OpenDocumentTree` (`takePersistableUriPermission`); iOS `.fileImporter` folder bookmark + optional app `Documents` container.
- **Priority:** `P0`
- **Acceptance Criteria:** Selected source persists across device reboots; changing location without `Move` leaves physical files untouched.

---

### FR-05: Permission Management
- **Requirement ID:** `FR-05`
- **Description:** Request OS permissions contextually, monitor persistent grant validity, and guide non-destructive recovery when access is denied or revoked.
- **User Value:** Users understand why permissions are needed and never lose PlayCards/history due to temporary OS revocations.
- **Expected Behaviour:** Validates source permissions on scan/playback; preserves DB index on revocation; surfaces actionable recovery UI.
- **Preconditions:** Existing `MusicSource` or permission-gated action.
- **Main Flow:** Detect `PERMISSION_REVOKED` → mark affected tracks unavailable without deleting rows → show `[Grant Access]` / `[Change Source]` -> revalidate upon re-grant.
- **Alternative Flows:** User declines notification permission (`POST_NOTIFICATIONS` on Android 13+) → playback continues silently without crashing.
- **Error Cases:** Permanent denial ("Don't ask again" on Android) → offer direct deep link to OS App Settings.
- **Platform Considerations:** Android tracks `persistedUriPermissions` & runtime `READ_MEDIA_AUDIO`/`POST_NOTIFICATIONS`; iOS tracks stale/invalidated security-scoped bookmarks (`bookmarkDataIsStale`).
- **Priority:** `P0`
- **Acceptance Criteria:** Denying or revoking permissions never crashes Spot and never deletes user PlayCards or `AudioTrack` rows automatically.

---

### FR-06: Library Scanning (Read-Only)
- **Requirement ID:** `FR-06`
- **Description:** Incrementally discover supported audio files inside authorized `MusicSource` locations without mutating files.
- **User Value:** Safely brings large personal collections into Spot without risking file corruption or unintended folder changes.
- **Expected Behaviour:** Enumerates files, skips unchanged timestamps when incremental, logs `ScanSession`/`ScanResult`, supports cancel, and **never** moves/renames/deletes/rewrites files.
- **Preconditions:** At least one granted `MusicSource`.
- **Main Flow:** Validate source access → enumerate audio candidates → inspect headers & tags (`FR-07`) → update DB (`FR-08`) → show summary.
- **Alternative Flows:** User triggers manual `[Scan Now]` in Settings or cancels an in-progress initial scan.
- **Error Cases:** One unreadable/corrupt file logs `ERROR_CORRUPT` in `ScanResult` and continues scanning remaining files; ejected volume aborts source cleanly and marks missing/unavailable.
- **Platform Considerations:** Android uses fast `DocumentsContract` cursors (or `MediaStore` per `OD-10`) + optional `WorkManager`; iOS wraps enumeration in balanced `startAccessingSecurityScopedResource()` + `NSFileCoordinator`.
- **Priority:** `P0`
- **Acceptance Criteria:** SHA-256 checksums and directory paths of all physical audio files remain 100% identical before and after scanning; active playback continues uninterrupted during scans.

---

### FR-07: Metadata Extraction
- **Requirement ID:** `FR-07`
- **Description:** Extract descriptive tags (`title`, `artist`, `album`, `albumArtist`, `genre`, `trackNumber`, `discNumber`, `year`), technical properties (`duration`, `bitrate`, `sampleRate`, `bitDepth`, `channels`), actual container/codec format, and embedded artwork/credits.
- **User Value:** Rich, truthful track display and accurate grouping without manual tagging.
- **Expected Behaviour:** Treats metadata as untrusted input; applies filename/`Unknown Artist`/`Unknown Album` fallbacks when missing; detects actual codec/container (`AUDIO_COMPATIBILITY.md`).
- **Preconditions:** Accessible audio file discovered by scanner.
- **Main Flow:** Inspect magic bytes/headers -> parse tags -> extract/downsample artwork (`FR-35`) -> normalize strings -> emit `AudioTrack` record.
- **Alternative Flows:** Untagged `.wav` or `.mp3` receives cleaned filename as `title` and `metadataStatus = FILENAME_ONLY`.
- **Error Cases:** Oversized `APIC` artwork (>cap) skipped safely (`SECURITY.md`); malformed ID3/Vorbis frames caught per file without crashing scan.
- **Platform Considerations:** Android uses `MediaMetadataRetriever` + format/tag reader; iOS uses `AVAsset` (`load(.metadata)`, `formatDescriptions`) + custom header/Vorbis inspection where `AVAsset` omits bit depth.
- **Priority:** `P0`
- **Acceptance Criteria:** Tracks with missing tags appear cleanly in Library; malformed files do not crash app or cause OOM.

---

### FR-08: Library Indexing & Reconciliation
- **Requirement ID:** `FR-08`
- **Description:** Maintain a fast relational + FTS local Library Index and reconcile moved, duplicate, or vanished files safely.
- **User Value:** Instant app opens and searches without waiting for filesystem walks, while preserving PlayCards across internal moves.
- **Expected Behaviour:** Batched DB transactions update `AudioTrack`, `Album`, `Artist`, and FTS tables; prevents duplicate records for identical locators; reconciles moved files by size/hash without resetting `dateAdded` or `PlayCardEntry` links.
- **Preconditions:** Scanner output batches available.
- **Main Flow:** Compare scanned locators vs DB → insert new tracks → update changed tracks → match missing locators against moved candidates → mark unmatched absent files `MISSING`.
- **Alternative Flows:** User explicitly locates a missing file (`[Locate File]`) to re-link its `platform_locator`.
- **Error Cases:** DB transaction failure rolls back batch cleanly without leaving orphaned album/artist references.
- **Platform Considerations:** Android Room `@Fts4`/FTS5 WAL transactions; iOS SwiftData `@ModelActor` / Core Data `NSBatchInsertRequest` (`OD-09`).
- **Priority:** `P0`
- **Acceptance Criteria:** Re-scanning an unchanged folder creates zero duplicate `AudioTrack` records; externally moved matching files preserve PlayCard memberships.

---

### FR-09: Library Browsing & Presentation
- **Requirement ID:** `FR-09`
- **Description:** Browse indexed music across `Songs` (All Tracks), `Albums`, `Artists`, `PlayCards`, `Genres`, `Folders`, and `Formats`, with sortable/switchable List and Grid views.
- **User Value:** Familiar, fast collection exploration scaled from 50 to 10,000+ tracks.
- **Expected Behaviour:** Queries SQLite index exclusively; remembers List vs Grid layout preference; supports sort orders (A–Z, Recently Added, Artist, Duration) and lazy scrolling.
- **Preconditions:** App on Library screen (`Home` shortcuts also feed Library views).
- **Main Flow:** Select category chip/tab → scroll lazy list or grid → tap track to play or container (`Album`/`Artist`/`Folder`) to drill down → toggle List/Grid.
- **Alternative Flows:** Empty Library state offers `[Add Music]` / `[Select Song Space]`; optional P1 filters filter by codec/lossless (`AUDIO_COMPATIBILITY.md`).
- **Error Cases:** Unavailable/missing tracks show subtle unavailable state rather than vanishing or crashing on tap.
- **Platform Considerations:** Android `LazyColumn`/`LazyVerticalGrid` + `WindowSizeClass` column count; iOS `List`/`LazyVGrid` + iPad multi-column adaptation.
- **Priority:** `P0` (Advanced filters `P1`)
- **Acceptance Criteria:** Layout preference persists across restart; back navigation restores exact category tab and scroll position.

---

### FR-10: Track Details & Technical Information
- **Requirement ID:** `FR-10`
- **Description:** Display comprehensive descriptive, technical (`Format Badge`, bit depth, sample rate, bitrate, channels, size), and file-location details for a track alongside direct track actions.
- **User Value:** Audio enthusiasts inspect verified technical details and locate/manage tracks without cluttering main listening screens.
- **Expected Behaviour:** Accessible from Track Context Menu (`Track information`) and Full Player secondary area (`OD-01` clarifies naming vs `Song Space`).
- **Preconditions:** Valid indexed `AudioTrack`.
- **Main Flow:** Tap `Track information` / info action → open detail sheet/screen → view artwork, tags, Format Badge + technical specs, source folder/relative path, and quick actions (`Play`, `Play Next`, `Add to PlayCard`, `Edit Metadata`, `Locate File`).
- **Alternative Flows:** If technical fields (`bitDepth`, `bitrate`) are unavailable, omit unknown fields instead of displaying zeroes or dashes as facts.
- **Error Cases:** File currently `MISSING` highlights status and exposes `[Locate File]` / `[Remove from Library]`.
- **Platform Considerations:** Android `ModalBottomSheet` or navigation route; iOS `.sheet` / `NavigationStack` destination.
- **Priority:** `P0` / `P1` (`OD-01`, `OD-05`)
- **Acceptance Criteria:** Displays only verified metadata; never duplicates full-screen player transport clutter unnecessarily.

---

### FR-11: Albums Browsing
- **Requirement ID:** `FR-11`
- **Description:** Group indexed tracks into Albums (using `album` + `albumArtist` key) with artwork-first cards and Album Detail tracklists.
- **User Value:** Classic album-oriented listening for users who curate full releases.
- **Expected Behaviour:** Displays album artwork, title, album artist, year (if known), track count; tapping opens Album Detail with `[Play]`, `[Shuffle]`, and track-number-sorted tracklist.
- **Preconditions:** Indexed tracks with `Album` associations.
- **Main Flow:** Open Albums → tap Album → tap `[Play]` or specific track → loads album tracks into Queue and begins playback.
- **Alternative Flows:** Compilation albums sharing album title but different track artists stay grouped cleanly via `AlbumArtist`; unknown albums group under `Unknown Album`.
- **Error Cases:** Missing album art falls back cleanly to theme placeholder.
- **Platform Considerations:** Multi-column grid on tablets/iPad (`DESIGN.md`).
- **Priority:** `P0`
- **Acceptance Criteria:** Multi-disc albums sort cleanly by `(discNumber, trackNumber, title)`; tapping track queues album context cleanly.

---

### FR-12: Artists Browsing
- **Requirement ID:** `FR-12`
- **Description:** Group tracks and albums by normalized Artist with Artist Detail view showing albums and songs.
- **User Value:** Fast artist discography navigation inside personal libraries.
- **Expected Behaviour:** Lists normalized artists with track/album counts; tapping opens Artist Detail showing Albums carousel/grid and All Songs list plus `[Play]`/`[Shuffle]`.
- **Preconditions:** Indexed `Artist` entities.
- **Main Flow:** Open Artists → select Artist → browse Albums or tap track to play.
- **Alternative Flows:** Tracks missing artist tag aggregate safely under `Unknown Artist`.
- **Error Cases:** Case/whitespace variants normalized cleanly where consistent without inventing tags.
- **Platform Considerations:** Platform-native fast scrolling / section indexers for large artist counts.
- **Priority:** `P0`
- **Acceptance Criteria:** Artist detail reflects accurate track/album counts and updates cleanly after scans or edits.

---

### FR-13: Local Search
- **Requirement ID:** `FR-13`
- **Description:** Instant, offline search across indexed tracks, artists, albums, PlayCards, genres, folders, and audio formats ([USER_QUERIES.md](./USER_QUERIES.md)).
- **User Value:** Locate any track in seconds regardless of collection size or connectivity.
- **Expected Behaviour:** Debounced live query against SQLite/FTS index; case- and diacritic-insensitive; supports category filter chips (`All`, `Songs`, `Albums`, `Artists`, `PlayCards`, `Genres`, `Folders`); deduplicates results; preserves query and scroll state on Back.
- **Preconditions:** Library Index initialized.
- **Main Flow:** Open Search (tab or Home Search Pill) → type query → view categorized/ranked hits → tap track to play (showing Mini Player) or tap Album/Artist/PlayCard to inspect.
- **Alternative Flows:** Long-press result opens Context Menu; tap format chip/query `"FLAC"` surfaces matching format tracks.
- **Error Cases:** Empty result renders *"Nothing found"* state without DB error text; empty library shows helpful prompt.
- **Platform Considerations:** Android Room FTS4/5; iOS normalized token query or FTS5 (`OD-09`).
- **Priority:** `P0`
- **Acceptance Criteria:** Works 100% offline; zero duplicate track entries; Back navigation from opened result restores query and filter state.

---

### FR-14: Search History
- **Requirement ID:** `FR-14`
- **Description:** Persist recent local search queries in `search_history` for quick re-execution when search bar is empty.
- **User Value:** Reduces repeated typing on mobile keyboards.
- **Expected Behaviour:** Displays recent queries on empty search screen; allows tapping to re-run, deleting individual entries, or clearing all history.
- **Preconditions:** User selected/submitted a search result or query.
- **Main Flow:** Open Search with empty input → see `Recent Searches` → tap item to populate & execute query, or tap remove `✕`.
- **Alternative Flows:** First use shows clean empty state with no fake recommendations.
- **Error Cases:** Duplicate query updates timestamp rather than duplicating list rows.
- **Platform Considerations:** Stored locally in `search_history`; redacted from system logs (`SECURITY.md`).
- **Priority:** `P0` / `P1`
- **Acceptance Criteria:** Clearing search history persists across restarts and never leaves device.

---

### FR-15: Playlists / Collections *(See `OD-02`)*
- **Requirement ID:** `FR-15`
- **Description:** Create, rename, edit description/artwork, add/remove/reorder tracks, play, shuffle, and delete personal track collections.
- **User Value:** Curate custom listening mixes without altering physical folders.
- **Expected Behaviour:** Stored locally in `play_cards` / `play_card_entries` (`OD-02`); deleting a collection **never** deletes physical audio files (explicit confirmation explains this).
- **Preconditions:** Library initialized (collections can also start empty).
- **Main Flow:** Tap `+` -> `Create PlayCard` (or `Playlists` new) → enter name/description/artwork → add tracks → open detail -> Play/Shuffle/Reorder.
- **Alternative Flows:** Create collection inline while adding a track (`SPOT_APP_FLOW.md` §59); track deleted from library updates collection cleanly.
- **Error Cases:** Empty name prevented with clear inline validation; unavailable track inside playlist displays subtle unavailable state without breaking remaining tracks.
- **Platform Considerations:** Native drag-to-reorder handles (Compose `Reorderable` / SwiftUI `EditMode` `.onMove`) plus accessible move-up/down menu actions.
- **Priority:** `P0`
- **Acceptance Criteria:** Deleting a playlist leaves 100% of physical audio files intact; duplicate track addition policy works predictably; reorder persists immediately.

---

### FR-16: PlayCards
- **Requirement ID:** `FR-16`
- **Description:** Spot Mobile's signature playlist/collection concept (`OD-02`), supporting custom artwork, first-track artwork, or automatic 4-cover collage generation (`SPOT_APP_FLOW.md` §56-62).
- **User Value:** Visually distinctive, artwork-first personal collections aligned with Spot's identity.
- **Expected Behaviour:** Backs onto the single canonical `PlayCard` data model; generates 4-cover collages locally from distinct constituent track covers without cloud calls.
- **Preconditions:** `PlayCard` created (`FR-15`).
- **Main Flow:** View PlayCards on Home or Library → tap to inspect details, play, shuffle, edit artwork/order, or switch presentation (`FR-17`).
- **Alternative Flows:** Less than 4 distinct track artworks falls back smoothly to single cover or theme placeholder.
- **Error Cases:** Missing/corrupt track artwork skips cleanly during collage rendering without crashing.
- **Platform Considerations:** Off-main-thread bitmap/CGImage collage composition cached to app cache dir.
- **Priority:** `P0` / `P1` (`OD-02`, `OD-05`)
- **Acceptance Criteria:** PlayCards reflect track edits immediately; collage updates cleanly when first 4 distinct tracks change.

---

### FR-17: List and Card Presentation Switching
- **Requirement ID:** `FR-17`
- **Description:** Allow users to switch Playlists / PlayCards between List view and Card/Grid view seamlessly.
- **User Value:** Supports both dense catalog scanning (`Spot Studio` / large libraries) and visual browsing (`Spot Music`).
- **Expected Behaviour:** Persists `preferred_view_mode` (`LIST` vs `CARD`); switching views mutates **only UI layout** over the exact same underlying collection data.
- **Preconditions:** Viewing PlayCards list or Library PlayCards tab.
- **Main Flow:** Tap view toggle (`List` <-> `Card`) → animate smoothly into alternate layout preserving selection, contents, track order, and active playback.
- **Alternative Flows:** Global default List/Grid preference configurable in Interface Settings (`FR-43`).
- **Error Cases:** Rapid toggling does not trigger redundant DB writes or duplicate entries.
- **Platform Considerations:** Compose `AnimatedContent` / SwiftUI layout switch (respecting Reduce Motion).
- **Priority:** `P0` / `P1` (`OD-05`)
- **Acceptance Criteria:** Switching views never duplicates PlayCards, never alters track order, and never interrupts playback.

---

### FR-18: Mini Player
- **Requirement ID:** `FR-18`
- **Description:** Persistent compact playback control bar floating cleanly above transparent bottom navigation across primary browsing screens.
- **User Value:** Instant one-tap control and track visibility while continuing to browse Home, Search, Library, or Settings.
- **Expected Behaviour:** Visible whenever `PlaybackState` has an active or resumable track (`Loading`, `Playing`, `Paused`, `Buffering`, `Error`); displays artwork, title, artist, play/pause button, progress bar, and optional quick actions (`+`, output indicator); tapping body opens Full Player; swipe left/right skips tracks (with button parity in Full Player).
- **Preconditions:** Active or resumable `QueueEntry`.
- **Main Flow:** Tap any track → Mini Player slides in above transparent nav → tap Play/Pause to toggle → tap Mini Player body to expand smoothly into Full Player.
- **Alternative Flows:** Swipe left = Next, Swipe right = Previous, Long press = Track Context Menu; hides cleanly when Queue cleared (`Idle`).
- **Error Cases:** Track `Error` state displays subtle error indicator inside Mini Player linking to Full Player/error recovery sheet.
- **Platform Considerations:** Respects Android system gesture bar & `WindowInsets`; respects iOS Home Indicator safe area.
- **Priority:** `P0`
- **Acceptance Criteria:** Remains visible and synchronized across all primary tabs/screens; never forces opaque black box over transparent bottom nav.

---

### FR-19: Full Player
- **Requirement ID:** `FR-19`
- **Description:** Full-screen Now Playing surface expanding continuously from the Mini Player (`SPOT_APP_FLOW.md` §71-79).
- **User Value:** Immersive playback experience with complete transport, queue, output routing, lyrics, credits, and technical info.
- **Expected Behaviour:** Displays context header, prominent square artwork, title, artist, add-to-PlayCard `+`/heart, seek bar with elapsed/duration timestamps, Shuffle, Previous, Play/Pause, Next, Repeat, output device trigger, Queue button, and expandable/tabbed Lyrics, Credits, and Track Information. Dismisses via swipe down or Back without stopping audio.
- **Preconditions:** Active track in global `PlaybackController`.
- **Main Flow:** Tap Mini Player → artwork expands into Full Player → control playback/seek/queue/lyrics → swipe down or press Back → return seamlessly to exact prior browsing screen & scroll position.
- **Alternative Flows:** Optional dynamic artwork-derived darkened background gradient in Spot Music (must guarantee WCAG AA control contrast); rotates into two-column layout in landscape/tablets.
- **Error Cases:** Missing artwork uses high-resolution theme placeholder; missing lyrics/credits hide cleanly.
- **Platform Considerations:** Android shared-element / vertical drag dismissal + predictive back; iOS `.sheet` / `matchedGeometryEffect` full-screen drag dismissal.
- **Priority:** `P0`
- **Acceptance Criteria:** Opening or closing Full Player never restarts audio or loses prior screen state; all controls meet 48dp/44pt touch target minimums.

---

### FR-20: Queue Management
- **Requirement ID:** `FR-20`
- **Description:** Global, inspectable, mutable upcoming track list accessible from Full Player ([PLAYBACK_ENGINE.md](../Architecture/PLAYBACK_ENGINE.md)).
- **User Value:** Full control over what plays next without editing permanent PlayCards.
- **Expected Behaviour:** Shows Now Playing + Up Next tracks; supports drag-reorder, individual removal, tap-to-jump, and Clear Queue; persists across restarts.
- **Preconditions:** Active Queue (`>= 1` entries).
- **Main Flow:** Open Queue bottom sheet from Full Player → drag track to reorder / swipe or tap menu to remove / tap upcoming track to jump → close Queue.
- **Alternative Flows:** Removing current track advances cleanly to next item; clearing entire queue stops playback and hides Mini Player.
- **Error Cases:** Rapid reorder or deleting missing track keeps queue indices consistent without crashes.
- **Platform Considerations:** Synchronizes queue metadata/timeline with Android `MediaSession` and iOS `AVQueuePlayer` / `MPNowPlayingInfoCenter`.
- **Priority:** `P0`
- **Acceptance Criteria:** Queue mutations reflect immediately in active playback sequence and survive app kill/relaunch.

---

### FR-21: Play Next
- **Requirement ID:** `FR-21`
- **Description:** Insert a selected track immediately after the currently playing track without interrupting current playback.
- **User Value:** Queue up an immediate next song while listening without losing the rest of the session queue.
- **Expected Behaviour:** Inserts `QueueEntry` (`insertionSource = PLAY_NEXT`) at `currentIndex + 1` and shows subtle confirmation toast/snackbar.
- **Preconditions:** Active queue exists (if idle, starts playing or initializes queue cleanly).
- **Main Flow:** Long-press track / tap `⋮` → select `Play next` → track appears at top of `Up Next` in Queue.
- **Alternative Flows:** Triggered from Home, Search, Library, Album, Artist, or PlayCard details.
- **Error Cases:** Track unavailable (`MISSING`) warns user before queuing or handles cleanly if skipped.
- **Platform Considerations:** Inserts seamlessly into Media3 timeline / `AVQueuePlayer` queue buffer.
- **Priority:** `P0`
- **Acceptance Criteria:** Distinct from `Add to Queue` (`FR-22`); current track continues playing uninterrupted; Next button plays the inserted track immediately.

---

### FR-22: Add to Queue
- **Requirement ID:** `FR-22`
- **Description:** Append a selected track (or collection) after all existing queued items.
- **User Value:** Build up a listening session gradually while browsing.
- **Expected Behaviour:** Appends `QueueEntry` (`insertionSource = ADD_TO_QUEUE`) to the end of the active queue (after any `Play Next` tracks).
- **Preconditions:** Track or collection selected.
- **Main Flow:** Long-press or swipe-left track (per Gesture System) → `Add to queue` → appended to end of Queue with confirmation feedback.
- **Alternative Flows:** If Queue is empty, behaves cleanly by initializing queue and preparing/starting track consistently.
- **Error Cases:** Target file missing notifies user safely.
- **Platform Considerations:** Updates Media3 `Player.addMediaItem` / `AVQueuePlayer` tail cleanly.
- **Priority:** `P0`
- **Acceptance Criteria:** Track is placed strictly after existing `Play Next` and session items; visible button alternative exists alongside swipe gesture.

---

### FR-23: Shuffle
- **Requirement ID:** `FR-23`
- **Description:** Toggle randomized ordering of upcoming queue items without restarting the currently playing track.
- **User Value:** Fresh listening order across large libraries or PlayCards.
- **Expected Behaviour:** Turning Shuffle ON locks `currentEntry` at index `0` and randomizes remaining entries (`shuffledPosition`); turning Shuffle OFF restores `originalPosition` around `currentEntry`.
- **Preconditions:** Queue with `>= 1` entries.
- **Main Flow:** Tap Shuffle icon in Full Player (or `Shuffle` CTA on Album/PlayCard) → Shuffle badge toggles active state → upcoming Queue updates immediately.
- **Alternative Flows:** Tapping `Shuffle` CTA on a PlayCard/Album header starts a shuffled session immediately from a random first track.
- **Error Cases:** Single-track queue toggles preference cleanly without error.
- **Platform Considerations:** Syncs shuffle state with `MediaSession` / `MPRemoteCommandCenter.changeShuffleModeCommand`.
- **Priority:** `P0`
- **Acceptance Criteria:** Toggling Shuffle mid-track never restarts or glitches audio; turning Shuffle OFF restores exact original order.

---

### FR-24: Repeat
- **Requirement ID:** `FR-24`
- **Description:** Cycle global playback repeat state across `Repeat OFF`, `Repeat ALL`, and `Repeat ONE`.
- **User Value:** Loop favorite tracks or continuous PlayCard playback.
- **Expected Behaviour:** `OFF` stops at queue end (`Ended`); `ALL` loops from last track back to first; `ONE` loops current track on natural completion (explicit Next still advances).
- **Preconditions:** Playback controller initialized.
- **Main Flow:** Tap Repeat icon in Full Player → cycles `OFF -> ALL -> ONE -> OFF` with distinct visual & accessibility indicator.
- **Alternative Flows:** Controlled from Bluetooth/system repeat command where supported.
- **Error Cases:** `Repeat ONE` on a failing/corrupted track transitions to `Error` rather than infinite rapid error loop!
- **Platform Considerations:** Syncs with Media3 `repeatMode` / `MPRemoteCommandCenter.changeRepeatModeCommand` and iOS `AVQueuePlayer` loop observer.
- **Priority:** `P0`
- **Acceptance Criteria:** State persists across restarts; `Repeat ONE` never causes infinite crash/skip loops if a file vanishes.

---

### FR-25: Seeking & Scrubbing
- **Requirement ID:** `FR-25`
- **Description:** Seek accurately within playing or paused audio via tap-to-seek or drag scrubbing, plus Lock Screen / system scrubber support.
- **User Value:** Jump immediately to favorite sections of tracks or long mixes.
- **Expected Behaviour:** Dragging previews target timestamp smoothly without audio stutter; releasing commits single `seekTo(ms)` and updates `MPNowPlayingInfoCenter` / `MediaSession`.
- **Preconditions:** Loaded track with valid `durationMs > 0`.
- **Main Flow:** Drag seek slider thumb -> preview timestamp updates live -> release -> engine seeks -> playback continues at new timestamp.
- **Alternative Flows:** Seek from Lock Screen / Notification scrubber (`changePlaybackPositionCommand` / `MediaSession.seekTo`).
- **Error Cases:** Tracks with unknown/malformed seek tables or `durationMs == 0` disable scrubbing gracefully instead of jumping randomly or crashing.
- **Platform Considerations:** Media3 `ExoPlayer.seekTo`; iOS `AVPlayer.seek(to:toleranceBefore:.zero, toleranceAfter:.zero)` (or balanced tolerance for VBR MP3 stability).
- **Priority:** `P0`
- **Acceptance Criteria:** Seeking works while playing and while paused; elapsed timestamp syncs within ±500ms on lock screen controls.

---

### FR-26: Playback Restoration
- **Requirement ID:** `FR-26`
- **Description:** Persist current track, queue, shuffle/repeat modes, and playback position so Spot restores the listening session after app closure or OS process termination.
- **User Value:** Resume right where you left off days later offline.
- **Expected Behaviour:** Throttled persistence writes (`PlaybackState` + `QueueEntry`) restore session into `Paused` state at `positionMs` on next launch (when `resumePlayback` enabled in Settings).
- **Preconditions:** Previously active session + `resumePlayback` preference enabled.
- **Main Flow:** User closes app -> OS terminates process -> user reopens Spot -> Mini Player appears with last track & position ready to resume on tap.
- **Alternative Flows:** If `resumePlayback` is disabled, launch into clean `Idle` state.
- **Error Cases:** If last track was deleted or permission revoked before relaunch, fail safely without crashing app startup and show recovery/unavailable state when user taps Play.
- **Platform Considerations:** Android `MediaLibraryService` playback resumption / Room state; iOS `UserDefaults` + DB `PlaybackState` + bookmark resolution.
- **Priority:** `P0`
- **Acceptance Criteria:** Restores track, position, queue, and shuffle/repeat modes without automatically playing audio loudly on launch.

---

### FR-27: Background Playback
- **Requirement ID:** `FR-27`
- **Description:** Continue local audio playback seamlessly when user switches apps, returns to OS home screen, or locks the screen.
- **User Value:** Essential music-player behaviour during commutes, workouts, and multitasking.
- **Expected Behaviour:** Audio engine remains alive under OS background audio guarantees with zero gaps or premature termination on supported devices.
- **Preconditions:** Active playback started by user.
- **Main Flow:** Start playback → press Home / switch apps / lock screen → audio continues uninterrupted → reopen Spot → UI attaches seamlessly to live state.
- **Alternative Flows:** Long scans or Smart Sort running concurrently must not stall background audio threads.
- **Error Cases:** Aggressive OEM Android battery-kill scenarios handled gracefully via foreground service + state restoration (`FR-26`).
- **Platform Considerations:** Android `MediaSessionService` foreground service (`foregroundServiceType="mediaPlayback"`); iOS `UIBackgroundModes: audio` + `AVAudioSession.setCategory(.playback)` + active security-scoped URL token during playback.
- **Priority:** `P0`
- **Acceptance Criteria:** Continuous playback verified for ≥ 30 minutes locked/backgrounded on real Android and iOS devices without dropping or restarting.

---

### FR-28: Lock-Screen Controls
- **Requirement ID:** `FR-28`
- **Description:** Expose artwork, track metadata, elapsed progress, and transport actions (Play/Pause, Next, Previous, Seek) on the device lock screen.
- **User Value:** Control playback effortlessly without unlocking the phone.
- **Expected Behaviour:** Reflects exact global `PlaybackState`; all lock-screen actions mutate the single central `PlaybackController` and update in-app UI instantly.
- **Preconditions:** Active/paused playback session with active OS media session.
- **Main Flow:** Play track → lock screen → view artwork/title/artist/progress → tap Next / Pause / Scrub → audio and in-app state update simultaneously.
- **Alternative Flows:** Missing artwork omits blank crashes and shows clean default/fallback artwork.
- **Error Cases:** Metadata oversized bitmap downscaled safely for Binder/IPC limits (prevent `TransactionTooLargeException` on Android!).
- **Platform Considerations:** Android `MediaSession`; iOS `MPNowPlayingInfoCenter` + `MPRemoteCommandCenter` + Control Center widget.
- **Priority:** `P0`
- **Acceptance Criteria:** Lock-screen artwork, title, elapsed time, and Play/Pause state match Full Player state on both Android and iOS.

---

### FR-29: Notification & System Playback Controls
- **Requirement ID:** `FR-29`
- **Description:** Integrate with Android System Media Player notification / Quick Settings and iOS Control Center / Dynamic Island (Now Playing).
- **User Value:** Native OS-level listening experience matching flagship music players.
- **Expected Behaviour:** Supplies compliant media metadata, artwork, and actions so OS renders native system media cards cleanly.
- **Preconditions:** Active `MediaSession` (Android) / active `AVAudioSession` + `MPNowPlayingInfoCenter` (iOS).
- **Main Flow:** Start playback → pull down Android notification shade / iOS Control Center → inspect controls → tap Play/Pause/Next/Output.
- **Alternative Flows:** Swipe away paused Android notification when allowed by OS ends foreground service gracefully while preserving resumable DB state.
- **Error Cases:** `POST_NOTIFICATIONS` denied on Android 13+ must not crash foreground playback service.
- **Platform Considerations:** Android `MediaStyle` via Media3 `MediaSessionService`; iOS `MPNowPlayingInfoCenter` + system Now Playing UI.
- **Priority:** `P0`
- **Acceptance Criteria:** System media card reflects live track changes, seek updates, and pause/resume accurately across OS shades.

---

### FR-30: Audio Interruptions
- **Requirement ID:** `FR-30`
- **Description:** Handle incoming phone calls, alarms, voice assistants, navigation prompts, and competing media apps cleanly.
- **User Value:** Respects device audio etiquette and never talks over phone calls or loses place.
- **Expected Behaviour:** Pauses or ducks according to interruption type and user preference; resumes cleanly after transient interruptions only if previously playing and OS grants resume signal.
- **Preconditions:** Playback currently `Playing`.
- **Main Flow:** Incoming call / Siri / Assistant triggers interruption → Spot pauses (or ducks for brief nav prompt) → call ends -> Spot resumes (if `shouldResume` / `AUDIOFOCUS_GAIN`) or remains paused safely.
- **Alternative Flows:** User manually starts YouTube/Spotify -> permanent focus loss -> Spot pauses cleanly and does not fight for focus.
- **Error Cases:** Interruption while `Paused` must **not** auto-start audio when interruption finishes!
- **Platform Considerations:** Android `AudioFocusRequest` (`AUDIOFOCUS_GAIN`, `LOSS_TRANSIENT`, `LOSS_TRANSIENT_CAN_DUCK`); iOS `AVAudioSession.interruptionNotification` (`began`/`ended` + `.shouldResume`).
- **Priority:** `P0`
- **Acceptance Criteria:** Incoming call pauses music reliably; paused user tracks never unpause spontaneously after transient notifications.

---

### FR-31: Bluetooth, Headset Events & Output Routing *(See `OD-17`)*
- **Requirement ID:** `FR-31`
- **Description:** Respond immediately to wired/Bluetooth disconnect/connect events, hardware media buttons (Play/Pause/Next/Prev), and expose OS-supported output routing.
- **User Value:** Prevents accidental speaker playback when headphones unplug and enables hands-free controls.
- **Expected Behaviour:** Headphone/Bluetooth disconnect pauses playback immediately (`Paused`); Bluetooth AVRCP / headset buttons dispatch to global `PlaybackController`; Full/Mini Player output trigger opens platform-native route picker (`OD-17`).
- **Preconditions:** Active playback or active media session.
- **Main Flow (Disconnect):** Playing over headphones → unplug / disconnect Bluetooth → immediately transition to `Paused`. **Main Flow (Output):** Tap output indicator → open iOS `AVRoutePickerView` or Android Media Output Switcher (`OD-17`).
- **Alternative Flows:** Reconnecting Bluetooth does not blindly auto-blare music unless OS/user explicitly presses Play.
- **Error Cases:** Rapid Bluetooth connect/disconnect cycles never crash audio session or leave ghost UI state.
- **Platform Considerations:** Android `ACTION_AUDIO_BECOMING_NOISY` + `MediaButtonReceiver` + `MediaRouter2`; iOS `AVAudioSession.routeChangeNotification` (`.oldDeviceUnavailable`) + `MPRemoteCommandCenter` + `AVRoutePickerView`.
- **Priority:** `P0`
- **Acceptance Criteria:** Unplugging wired or Bluetooth audio pauses playback in `< 300ms` with zero speaker bleed; hardware Next/Prev/Play-Pause work while screen locked.

---

### FR-32: Song Space *(Subject to `OD-01` & `OD-05`)*
- **Requirement ID:** `FR-32`
- **Description:** Clarify and deliver the **Song Space** capability: canonical user-selected music workspace/storage root (`SPOT_APP_FLOW.md` §09, §48, §52-55) and/or dedicated track workspace (`PRD` / `WIREFRAME` §11.6) per **[OD-01](./OPEN_DECISIONS.md#od-01-song-space-definition-and-scope)**.
- **User Value:** Gives users an intentional home for their local library instead of dumping files across chaotic folders.
- **Expected Behaviour:** Displays current Song Space location, track/album/artist summary, last scan timestamp, `[Scan Now]`, and `[Change Location]` (`Move Library`, `Keep Files`, `Rebuild Index`); if per-track workspace meaning is retained (`OD-01`), presents detailed track inspector & actions cleanly.
- **Preconditions:** `MusicSource` configured (or selected during onboarding).
- **Main Flow:** Open Settings -> Library & Song Space → inspect stats / trigger read-only `[Scan Now]` / or migrate Song Space with explicit impact preview & confirmation.
- **Alternative Flows:** Interrupted `Move Library` migration recovers via `SortOperationJournal`.
- **Error Cases:** Location becomes inaccessible -> non-destructive recovery banner (`FR-05`).
- **Platform Considerations:** Android SAF persisted directory tree; iOS security-scoped folder bookmark (`Documents` or Files directory).
- **Priority:** `P0` (Storage selection/scan) / `P1` (Migration & Track Workspace per `OD-01`, `OD-05`)
- **Acceptance Criteria:** `Scan Now` never modifies physical files; changing Song Space with `Keep Files` leaves disk untouched; `Move Library` verifies destinations before deleting originals.

---

### FR-33: Smart Sort *(Subject to `OD-05`, `OD-12`, `OD-13`)*
- **Requirement ID:** `FR-33`
- **Description:** Explicit, user-initiated, preview-first music file organization workflow: select source -> analyze tags -> detect exact/possible duplicates -> generate deterministic destinations -> preview with confidence & conflict resolution -> require confirmation -> revalidate permissions -> execute verified moves/copies via `SortOperationJournal` -> update Library Index.
- **User Value:** Organizes messy `Downloads/` or mixed folders into clean Artist/Album structures safely without manual file management.
- **Expected Behaviour:** Completely separate from Read-Only Scanning (`FR-06`); defaults to safe non-overwrite (`Skip` / `Keep Existing`); supports Move vs Copy (`OD-12`); recovers gracefully if interrupted mid-batch.
- **Preconditions:** Authorized source & destination root (`Song Space`); user explicitly launches Smart Sort (`+` menu or Settings).
- **Main Flow:** Open Smart Sort → select files/folder → analyze & preview proposed paths + confidence (`High Confidence`, `Review Recommended`, `Needs Attention`) + resolve any duplicates/collisions → confirm → execute verified copy/move → update Library Index → show completion report.
- **Alternative Flows:** User cancels at Preview (zero files touched); user excludes specific files or edits destination metadata before confirming; crash mid-run triggers `[Resume]`, `[Undo Completed]`, or `[Keep Current State]` on relaunch.
- **Error Cases:** Path traversal tags (`../`) sanitized (`SECURITY.md`); insufficient storage or permission loss aborts affected file cleanly in `SortOperationJournal` without deleting original!
- **Platform Considerations:** Android `WorkManager` + SAF `moveDocument`/copy-verify-delete; iOS `NSFileCoordinator` + `beginBackgroundTask` + security-scoped write bookmarks.
- **Priority:** `P1` (`OD-05`)
- **Acceptance Criteria:** Preview screen always precedes mutation; existing destination files are never silently overwritten; original file is never deleted before destination verification succeeds.

---

### FR-34: Audio Format Badges (`AudioFormatBadge`)
- **Requirement ID:** `FR-34`
- **Description:** Custom reusable pill-shaped badge displaying the verified audio format (`FLAC`, `ALAC`, `MP3`, `AAC`, `WAV`, `OPUS`, `OGG`, `AIFF`, etc.) across Library rows, Search results, Track Details, and Smart Sort previews ([AUDIO_COMPATIBILITY.md](../Architecture/AUDIO_COMPATIBILITY.md)).
- **User Value:** Immediate technical clarity (e.g., distinguishing `ALAC` vs `AAC` inside `.m4a`) without audio clutter.
- **Expected Behaviour:** Derived from inspected stream/container detection (`OD-19`), not naive filename extensions; rendered consistently across both themes without glowing effects or false quality labels.
- **Preconditions:** `AudioTrack.detectedFormat` populated during metadata extraction.
- **Main Flow:** Browse Library/Search/Track Info → `AudioFormatBadge` renders compact normalized uppercase label with WCAG AA contrast and spoken accessibility label.
- **Alternative Flows:** Unknown/unverified format displays neutral `AUDIO` / `UNKNOWN` or `UNSUPPORTED` badge.
- **Error Cases:** Corrupt/mismatched extension (e.g., `.mp3` containing AAC) displays actual detected format or flags unreadable safely.
- **Platform Considerations:** Shared Compose `@Composable AudioFormatBadge` / SwiftUI `AudioFormatBadge` view (`AUDIO_COMPATIBILITY.md`).
- **Priority:** `P0`
- **Acceptance Criteria:** Distinguishes `ALAC` from `AAC` in `.m4a` containers; never misrepresents lossy codecs as lossless; announces accessible description in TalkBack/VoiceOver.

---

### FR-35: Artwork Handling & Fallbacks
- **Requirement ID:** `FR-35`
- **Description:** Extract embedded or local folder artwork safely, downsample/cache for smooth scrolling, compose PlayCard 4-cover collages, and display clean fallbacks when artwork is missing.
- **User Value:** Signature artwork-first Spot visual quality without stuttering or OOM crashes on large libraries.
- **Expected Behaviour:** Missing artwork never blocks indexing or playback; oversized embedded images bounded and downsampled; optional Full Player dynamic color extraction preserves control contrast.
- **Preconditions:** Audio track or PlayCard rendered in UI.
- **Main Flow:** Load thumbnail via memory/disk LRU image cache -> if absent, inspect embedded `APIC`/`covr`/`PICTURE` -> fallback to sibling folder `cover.jpg` (if folder access granted) -> fallback to theme placeholder.
- **Alternative Flows:** Custom user image or 4-cover collage on PlayCards (`FR-16`).
- **Error Cases:** Corrupt/giant image header caught safely and replaced with fallback placeholder.
- **Platform Considerations:** Android Coil custom `Fetcher` + `Palette` (optional dynamic background); iOS `NSCache`/disk cache + `ImageIO` thumbnail downsampling (`CGImageSource`).
- **Priority:** `P0`
- **Acceptance Criteria:** Scrolling 1,000+ track Library maintains smooth frame rate with zero OOM crashes; missing artwork renders gracefully in both themes.

---

### FR-36: Lyrics *(Subject to `OD-14`)*
- **Requirement ID:** `FR-36`
- **Description:** Display embedded lyrics (`USLT`/`SYLT`/Vorbis/MP4) or local sibling `.lrc`/`.txt` lyrics inside the Full Player when locally available (`SPOT_APP_FLOW.md` §77).
- **User Value:** Sing-along / lyric reading completely offline without network lookups.
- **Expected Behaviour:** Shows synchronized scrolling lyrics for `.lrc`/`SYLT` timestamps or static text for unsynchronized lyrics; shows clean `"Lyrics unavailable"` when absent; **never** fabricates lyrics or calls remote lyric APIs.
- **Preconditions:** Track playing in Full Player; feature enabled (`OD-14`).
- **Main Flow:** Open Full Player -> expand/tap Lyrics -> parse cached/local lyrics -> sync highlight to `positionMs` (tap line to seek if synced).
- **Alternative Flows:** Plain static lyrics render cleanly in scrollable reader.
- **Error Cases:** Oversized (>1MB) or malformed encoding file skipped safely; missing parent-folder access for sidecar `.lrc` on iOS handled cleanly.
- **Platform Considerations:** On iOS, `.lrc` sidecars require folder-level security-scoped access (single-file `.fileImporter` only grants audio file access!).
- **Priority:** `P1` (`OD-14`)
- **Acceptance Criteria:** Zero network requests; never fabricates text; synced lines follow playback seek accurately.

---

### FR-37: Credits *(Subject to `OD-14`)*
- **Requirement ID:** `FR-37`
- **Description:** Display verified local track credits (`Artist`, `Album Artist`, `Composer`, `Lyricist`, `Producer`, `Conductor`, `Publisher`, `Year`) in Full Player / Track Info (`SPOT_APP_FLOW.md` §78).
- **User Value:** Rich liner-note context for enthusiasts owning well-tagged releases.
- **Expected Behaviour:** Displays only fields genuinely present in local tags or `MetadataOverride`; omits missing fields rather than guessing `"Unknown Producer"`.
- **Preconditions:** Track selected or playing.
- **Main Flow:** Open Full Player -> Credits section -> read extracted structured credits.
- **Alternative Flows:** If no extra credits exist beyond Artist/Album, show concise message or hide optional Credits card cleanly.
- **Error Cases:** Malformed multi-value delimiter tags parsed safely without crashes.
- **Platform Considerations:** Both platforms normalize common ID3v2 (`TCOM`, `TEXT`, `TPE3`, `TPUB`), Vorbis (`COMPOSER`, `PRODUCER`), and MP4 atoms.
- **Priority:** `P1` (`OD-14`)
- **Acceptance Criteria:** Unknown credits never fabricated; works 100% offline.

---

### FR-38: Metadata Editing *(Subject to `OD-15`)*
- **Requirement ID:** `FR-38`
- **Description:** Allow users to edit track display metadata (`title`, `artist`, `album`, `albumArtist`, `genre`, `trackNumber`, `year`) cleanly from Track Context Menu -> `Edit metadata` (`SPOT_APP_FLOW.md` §122).
- **User Value:** Fix messy filenames or missing tags without needing a desktop tag editor.
- **Expected Behaviour:** Saves edits safely into `MetadataOverride` local database table by default (`OD-15` clarifies whether physical file tag rewriting is ever added as opt-in P2); re-indexes Search, Albums, Artists, and PlayCards immediately; never silently moves the physical file unless user explicitly runs Smart Sort afterwards.
- **Preconditions:** Track exists in Library Index.
- **Main Flow:** Track `⋮` -> `Edit metadata` -> modify fields -> `[Save]` -> update `MetadataOverride` & normalized Artist/Album/FTS tables -> if `Song Space` Smart Sort destination changed, optionally offer `[Organize with Smart Sort]`.
- **Alternative Flows:** `[Reset to File Tags]` clears `MetadataOverride` cleanly.
- **Error Cases:** Blank title validation error; re-scanning source preserves `MetadataOverride` cleanly.
- **Platform Considerations:** Android Room & iOS SwiftData/Core Data `MetadataOverride` join; avoids risky binary file tag writes unless `OD-15` explicitly approves an audited tagger later.
- **Priority:** `P1` (`OD-15`)
- **Acceptance Criteria:** Original physical audio file checksum remains untouched (under DB-override mode); Search and Library reflect edits instantaneously.

---

### FR-39: Missing & Unreadable Files Handling
- **Requirement ID:** `FR-39`
- **Description:** Detect missing, moved, corrupted, or unsupported audio files during scanning, reconciliation, or playback without crashing or silently purging user collections.
- **User Value:** Protects PlayCard curation and provides actionable recovery when files move outside Spot.
- **Expected Behaviour:** Marks track `MISSING`, `UNREADABLE`, or `UNSUPPORTED_FORMAT`; offers `[Locate File]`, `[Skip Track]` (during playback), or `[Remove from Library]`.
- **Preconditions:** Indexed `AudioTrack` fails OS existence check or decoder init.
- **Main Flow (Playback):** Attempt to play missing file -> transition safely to `Error` -> display user-friendly alert -> offer `[Locate File]` or `[Skip Track]`, keeping Queue intact.
- **Alternative Flows:** During rescan (`FR-08`), auto-relinks moved file if size/hash matches within authorized sources.
- **Error Cases:** Unsupported format (e.g., `.ogg` on iOS under `OD-11`) explains device/platform limitation honestly.
- **Platform Considerations:** iOS checks bookmark resolution & file reachability; Android checks `ContentResolver` openFileDescriptor / `DocumentFile.exists()`.
- **Priority:** `P0`
- **Acceptance Criteria:** Zero crashes on vanished or corrupt files; PlayCard entries remain intact until user explicitly fixes or removes them.

---

### FR-40: External Storage & Removable Media
- **Requirement ID:** `FR-40`
- **Description:** Handle SD cards, USB OTG drives, external Files providers, and unmounted volumes safely.
- **User Value:** Mobile audiophiles often store huge lossless collections on microSD cards or external USB drives.
- **Expected Behaviour:** Treats temporarily unmounted/disconnected external sources as `UNAVAILABLE` / `MISSING` rather than wiping indexed library entries and PlayCards; refreshes availability automatically once reconnected.
- **Preconditions:** `MusicSource` points to removable/external provider.
- **Main Flow:** External storage disconnected -> playback pauses safely if active track lived there; Library retains cached records marked unavailable -> storage reconnects -> re-validate source -> tracks return `AVAILABLE`.
- **Alternative Flows:** User explicitly removes disconnected source via Settings (`FR-41`).
- **Error Cases:** Attempting Smart Sort onto disconnected/read-only SD card aborts safely prior to execution with clear message.
- **Platform Considerations:** Android SAF handles SD card tree URIs cleanly (`DocumentFile`); iOS supports external USB/Files app folders via Security-Scoped Bookmarks (`iCloud Drive` downloaded vs evicted `.icloud` placeholder files handled cleanly!).
- **Priority:** `P0`
- **Acceptance Criteria:** Ejecting an SD card or USB drive never wipes PlayCards or playback history.

---

### FR-41: Source Removal & Physical Deletion Distinction
- **Requirement ID:** `FR-41`
- **Description:** Enforce crystal-clear separation between **Remove from Library** (index-only), **Remove Music Source**, and **Delete Physical File** (permanent disk removal) (`SPOT_APP_FLOW.md` §30, §106).
- **User Value:** Prevents accidental permanent deletion of irreplaceable personal audio files.
- **Expected Behaviour:**
  - `Remove from library` deletes only DB index + PlayCard/Queue references; leaves physical file untouched.
  - `Delete file` requires explicit destructive confirmation warning (*"This permanently removes the file from your device"*), executes OS delete, verifies deletion, and then removes DB index.
- **Preconditions:** Track Context Menu or Settings -> Sources.
- **Main Flow (Delete File):** Track `⋮` -> visually separated `Delete file` -> destructive confirmation modal -> OS delete (`DocumentsContract.deleteDocument` / `FileManager.removeItem` + `NSFileCoordinator`) -> verify gone -> remove DB row.
- **Alternative Flows:** User removes an entire `MusicSource` from Settings (removes Spot index entries for that source; leaves physical folder intact).
- **Error Cases:** OS read-only permission denies physical delete -> inform user cleanly and leave file & DB consistent.
- **Platform Considerations:** Android `MediaStore.createTrashRequest` (API 30+) or SAF `DocumentsContract.deleteDocument`; iOS `FileManager.trashItem` (where supported) or `removeItem`. Never claim Trash recoverability unless confirmed supported.
- **Priority:** `P0`
- **Acceptance Criteria:** Visually separated destructive action; zero scenarios where removing a playlist, PlayCard, or library entry deletes a physical file.

---

### FR-42: Backup & Restore *(Subject to `OD-16`)*
- **Requirement ID:** `FR-42`
- **Description:** Export and restore user organization state (`PlayCards`, `MetadataOverrides`, `PlaybackHistory`, `AppPreferences`, `SortHistory`) via portable local archive files (`SPOT_APP_FLOW.md` §100).
- **User Value:** Protect years of playlist curation and tag overrides when changing phones or reinstalling.
- **Expected Behaviour:** Explicitly distinguishes metadata/PlayCards backup from physical audio file backup; validates backup integrity (`SECURITY.md`); rematches restored PlayCard tracks against locally scanned audio via `(contentHash, filename, title/artist/duration)` without importing invalid absolute URIs.
- **Preconditions:** Settings -> Backup & Restore (`OD-16`).
- **Main Flow:** Export → choose destination via OS file creator → write checksummed JSON/archive. Restore → choose backup file → validate schema/checksum → restore PlayCards/settings & match tracks against local library → report matched vs unmatched tracks.
- **Alternative Flows:** Restore before scanning music saves unmatched references cleanly for matching once source is scanned.
- **Error Cases:** Malformed/tampered backup rejected safely before altering live DB (`TM-06`).
- **Platform Considerations:** Android `ACTION_CREATE_DOCUMENT` / `ACTION_OPEN_DOCUMENT`; iOS `.fileExporter` / `.fileImporter`.
- **Priority:** `P1` / `P2` (`OD-16`)
- **Acceptance Criteria:** Clear notice that physical audio files are not copied into metadata backups; restores PlayCards accurately onto matching local files.

---

### FR-43: Settings & Preferences
- **Requirement ID:** `FR-43`
- **Description:** Grouped, structured Settings covering `Library & Song Space`, `Playback`, `Appearance`, `Audio`, `Smart Sort`, `Backup & Restore`, `Interface` (incl. Center `+` action `OD-06`), and `About` (`SPOT_APP_FLOW.md` §91-99).
- **User Value:** Complete user control over Spot without cluttering listening screens.
- **Expected Behaviour:** Changes apply immediately and persist locally; grouped cleanly rather than an unstructured list.
- **Preconditions:** User opens Settings.
- **Main Flow:** Tap Settings (`OD-06`) → select category → toggle preference (`Resume Playback`, `Theme`, `Default View`, `Center + Action`, `Audio Focus`, `Diagnostics`) → persists immediately.
- **Alternative Flows:** `About` provides version, build info, open-source licenses, and redacted local diagnostics export (`SECURITY.md`).
- **Error Cases:** Invalid preference state falls back safely to defaults.
- **Platform Considerations:** Android `DataStore`; iOS `UserDefaults` / `@AppStorage`.
- **Priority:** `P0` (Core groups) / `P1` (Smart Sort / Backup / Advanced Audio groups)
- **Acceptance Criteria:** Settings changes persist across app restarts and apply cleanly without stopping playback.

---

### FR-44: Theme Switching (`Spot Music` & `Spot Studio`)
- **Requirement ID:** `FR-44`
- **Description:** Switch seamlessly between **Spot Music** (dark, artwork-first, `#1ED760` accent) and **Spot Studio** (light, editorial, high density), plus optional System Default (`SPOT_APP_FLOW.md` §94-97, [DESIGN.md](../UX-Design/DESIGN.md)).
- **User Value:** Tailor visual atmosphere to casual listening vs focused library curation.
- **Expected Behaviour:** Changes only visual design tokens (`SpotTheme`). Must **never** stop/reset playback, clear Queue, clear Search, alter PlayCards/Library, reset navigation stack, or change Smart Sort settings.
- **Preconditions:** Settings -> Appearance -> Theme.
- **Main Flow:** Select `Spot Music` / `Spot Studio` / `System Default` → save preference → live recompose/redraw entire UI cleanly -> continue current session untouched.
- **Alternative Flows:** `System Default` maps OS Dark -> `Spot Music` and OS Light -> `Spot Studio`.
- **Error Cases:** Status bar and navigation bar icon contrast updates immediately on switch.
- **Platform Considerations:** Android updates `SpotTheme` + `WindowCompat.getInsetsController` light/dark system bars; iOS updates custom theme environment + `.preferredColorScheme`. Note `OD-04` tracks whether Spot Studio ships in MVP or P1.
- **Priority:** `P0` / Conditional (`OD-04`)
- **Acceptance Criteria:** Feature parity 100% identical across both themes; switching mid-track preserves exact millisecond playback, queue, and navigation state.

---

### FR-45: Error Handling & Recovery UX
- **Requirement ID:** `FR-45`
- **Description:** Consistent, calm, non-technical error presentation answering (1) What happened, (2) Why it matters, and (3) What the user can do (`SPOT_APP_FLOW.md` §101).
- **User Value:** Users resolve storage/playback hiccups themselves without cryptic error codes or silent failures.
- **Expected Behaviour:** Never displays raw stack traces, SQLite exceptions, or HTTP-style codes (`Error 403`). Every failure offers safe recovery (`Retry`, `Grant Access`, `Locate File`, `Skip Track`, `Review`).
- **Preconditions:** Any domain error (`PermissionRevoked`, `FileMissing`, `CorruptFile`, `UnsupportedFormat`, `SortInterrupted`, `StorageFull`).
- **Main Flow:** Error occurs -> Domain maps exception to `DomainError` -> UI renders inline banner, dialog, or error card with clear action buttons.
- **Alternative Flows:** Transient errors (single corrupt file during batch scan) summarize non-intrusively after scan completion.
- **Error Cases:** Cascading failure during Smart Sort pauses execution and persists exact journal state (`FR-33`).
- **Platform Considerations:** Android & iOS map native OS `SecurityException`/`NSError`/`AVError` codes into shared domain error taxonomy.
- **Priority:** `P0`
- **Acceptance Criteria:** Zero raw OS exception dumps shown to users; every recoverable error exposes at least one working user action.

---

### FR-46: Offline Operation
- **Requirement ID:** `FR-46`
- **Description:** Guarantee full usability of all core Spot Mobile capabilities with Airplane Mode enabled / zero internet connectivity.
- **User Value:** Zero interruptions on flights, subways, rural travel, or strictly private devices.
- **Expected Behaviour:** Launch, onboarding, source selection, scanning, browsing, FTS search, PlayCards, playback, background controls, themes, and Smart Sort all run 100% locally without checking network reachability or displaying "Offline Mode" degraded warnings.
- **Preconditions:** Device offline (Wi-Fi and Cellular disabled).
- **Main Flow:** Enable Airplane Mode → open Spot → scan/browse/search/edit PlayCards/play/Smart Sort normally.
- **Alternative Flows:** iOS iCloud Drive tracks that were *evicted* from device by iOS storage optimization (not downloaded locally) are flagged clearly as *"Not downloaded on this device (iCloud)"* when offline rather than hanging playback!
- **Error Cases:** Zero network timeout spinners or silent failures.
- **Platform Considerations:** Android `AndroidManifest.xml` omits `INTERNET` permission altogether (`RELEASE_DEPLOYMENT.md`); iOS handles `NSURLUbiquitousItemDownloadingStatusKey` gracefully when external Files folders reside in iCloud Drive.
- **Priority:** `P0`
- **Acceptance Criteria:** 100% of P0 & P1 workflows pass end-to-end QA in strict Airplane Mode.

---

## 5. Non-Functional Requirements (`NFR-01` – `NFR-12`)

> **Targets Notice:** All numerical performance figures below are **Proposed Targets Requiring Validation** via real-device profiling ([QA.md](../Quality/QA.md)), not already-measured guarantees.

| ID | Category | Requirement | Proposed Target / Verification Standard |
|---|---|---|---|
| **NFR-01** | **Performance** | Cold launch to interactive cached Home; instant local Search & smooth scrolling at 10,000+ tracks. | **Proposed Targets:** Cold start `< 1.5s`; Search query `< 100ms`; Playback tap-to-audio `< 300ms`; UI scrolling 60/120fps without dropped frames (`QA.md`). |
| **NFR-02** | **Reliability** | Zero unrecovered crashes across playback interruptions, corrupt files, permission revocations, and configuration changes. | 99.9%+ crash-free sessions; zero `fallbackToDestructiveMigration()` in production DBs. |
| **NFR-03** | **Offline Operation** | 100% offline execution for all P0/P1 workflows with zero network dependencies. | Verified in Airplane Mode on real hardware; Android manifest contains no `INTERNET` permission. |
| **NFR-04** | **Privacy** | Strictly local storage, zero silent analytics/telemetry, redacted logs (`SECURITY.md`). | Automated static scan & log inspection confirming zero paths/titles/PII in release logs. |
| **NFR-05** | **File Safety** | Read-only scanning; preview-verified Smart Sort; zero silent overwrites or deletions (`RULES.md`). | Automated file-hash & timestamp invariance tests before/after scanning & PlayCard deletion. |
| **NFR-06** | **Accessibility** | Full TalkBack (Android) & VoiceOver (iOS) support, WCAG AA contrast (`≥ 4.5:1` normal text, `≥ 3:1` UI/large text), `48dp`/`44pt` touch targets, Dynamic Type / 200% font scaling, Reduce Motion, and non-gesture button parity for every swipe action. | Automated + manual screen-reader & 200% font-scale audits ([QA.md](../Quality/QA.md)). |
| **NFR-07** | **Maintainability** | Strict inward dependencies (`UI -> Domain <- Data`), centralized tokens (`DESIGN.md`), independent Android & iOS codebases. | Clean package boundaries; zero business/file IO code inside Compose/SwiftUI Views. |
| **NFR-08** | **Battery Efficiency** | Hardware-accelerated audio decoding, incremental scan timestamp skipping, no continuous background filesystem polling. | Background audio drain benchmarked within native player norms; zero unnecessary wake locks when paused. |
| **NFR-09** | **Memory Efficiency** | Bounded artwork subsampling & LRU caching; chunked DB writes and hash streams. | Zero OOM crashes scanning libraries with oversized embedded album art (`TM-03`). |
| **NFR-10** | **Large-Library Handling** | Paginated/lazy UI lists, batched scan commits (100–250 tracks), background FTS updates without stalling active playback. | Verified with ≥ 10,000-track test corpus (`QA.md`). |
| **NFR-11** | **Lifecycle Resilience** | Survives Android screen rotation, process recreation, Doze/background limits; survives iOS `scenePhase` suspension & security-scoped bookmark refresh. | Process-death & backgrounding integration tests pass cleanly. |
| **NFR-12** | **Platform Compatibility** | Native Kotlin/Compose (Android) & native Swift/SwiftUI (iOS) adhering to confirmed `minSdk` / iOS target (`OD-08`) and honest codec compatibility (`AUDIO_COMPATIBILITY.md`). | Real-device test matrix pass across low/mid/high Android and supported iPhone/iPad models. |
