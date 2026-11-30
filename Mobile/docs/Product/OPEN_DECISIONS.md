# Spot Mobile — Open Decisions & Future Considerations

**Document Status:** Authoritative Open-Decisions Registry  
**Applies To:** Spot Mobile (Native Android & Native iOS)  
**Cross-References:** [PRD.md](./PRD.md) · [INDEX.md](../INDEX.md) · [CONTEXT.md](./CONTEXT.md)

---

## Purpose

This registry records every unresolved product, UX, architectural, or platform decision discovered during the Spot Mobile documentation audit.

> **Rule:** Developers and AI coding agents **must not** silently invent answers for any item marked **Pending Product Owner Approval**, and **must not** present any *Recommended Option* below as a finalized decision. Where an engineering blocker arises before approval, build behind a clean interface boundary using the smallest reversible default and report the pending decision explicitly.

---

## Summary Index

| ID | Topic | Category | Impact | Status |
|---|---|---|---|---|
| [OD-01](#od-01-song-space-definition-and-scope) | Song Space Definition & Relationship to Library | Product / Domain | High | Pending Product Owner Approval |
| [OD-02](#od-02-playcard-vs-playlist-terminology-and-data-model) | PlayCard vs Playlist Terminology & Data Model | Product / UX | High | Pending Product Owner Approval |
| [OD-03](#od-03-local-profile-in-onboarding-and-home-header) | Local Profile in Onboarding & Home Header | Product / Onboarding | Medium | Pending Product Owner Approval |
| [OD-04](#od-04-spot-studio-theme-mvp-vs-post-mvp-timing) | Spot Studio Theme MVP vs Post-MVP Timing | Product / Scope | Medium | Pending Product Owner Approval |
| [OD-05](#od-05-playcards-song-space-and-smart-sort-mvp-priority) | PlayCards, Song Space & Smart Sort MVP Priority | Product / Scope | High | Pending Product Owner Approval |
| [OD-06](#od-06-bottom-navigation-bar-structure) | Bottom Navigation Bar Tab Count & Center `+` | UX / Navigation | High | Pending Product Owner Approval |
| [OD-07](#od-07-home-search-pill-vs-search-tab-and-header-actions) | Home Search Pill vs Search Tab & Header Actions | UX / Navigation | Medium | Pending Product Owner Approval |
| [OD-08](#od-08-minimum-android-api-level-and-ios-deployment-target) | Minimum Android API Level & iOS Deployment Target | Platform | High | Pending Product Owner Approval |
| [OD-09](#od-09-ios-persistence-framework-swiftdata-vs-core-data) | iOS Persistence Framework (SwiftData vs Core Data) | Platform / Database | High | Pending Product Owner Approval |
| [OD-10](#od-10-android-music-source-discovery-model) | Android Music Source Discovery Model (SAF vs MediaStore) | Platform / Storage | High | Pending Product Owner Approval |
| [OD-11](#od-11-supported-audio-codecs-and-external-decoder-policy) | Supported Audio Codecs & External Decoder Policy | Audio / Platform | High | Pending Product Owner Approval |
| [OD-12](#od-12-smart-sort-operation-semantics-templates-and-collision-policy) | Smart Sort Semantics, Templates & Collision Policy | File Safety / Domain | High | Pending Product Owner Approval |
| [OD-13](#od-13-duplicate-detection-algorithm) | Duplicate Detection Algorithm | Domain / Smart Sort | Medium | Pending Product Owner Approval |
| [OD-14](#od-14-lyrics-and-credits-scope-and-data-sources) | Lyrics & Credits Scope and Data Sources | Product / Audio | Medium | Pending Product Owner Approval |
| [OD-15](#od-15-metadata-editing-scope-local-db-vs-physical-file-tags) | Metadata Editing Scope (Local DB vs File Tags) | File Safety / Domain | High | Pending Product Owner Approval |
| [OD-16](#od-16-backup-and-restore-scope-and-release-phase) | Backup & Restore Scope and Release Phase | Product / Data | Medium | Pending Product Owner Approval |
| [OD-17](#od-17-output-device-picker-behaviour) | Output Device Picker Behaviour | Platform / Playback | Medium | Pending Product Owner Approval |
| [OD-18](#od-18-advanced-audio-playback-features-gapless-crossfade-replaygain-equalizer) | Gapless Playback, Crossfade, ReplayGain & Equalizer | Playback / Scope | Medium | Pending Product Owner Approval |
| [OD-19](#od-19-format-badge-classification-basis-and-colour-palette) | Format Badge Basis & Colour Palette | Design / Audio | Low | Pending Product Owner Approval |
| [OD-20](#od-20-design-token-finalization-and-spot-studio-font-licensing) | Design Token Finalization & Spot Studio Font Licensing | Design | Medium | Pending Product Owner Approval |

---

## Detailed Open Decisions

### OD-01: Song Space Definition and Scope

- **Question:** Does **Song Space** represent (a) the user's canonical physical storage folder/workspace for organized music (as defined in [GLOSSARY.md](./GLOSSARY.md), [SPOT_APP_FLOW.md](../UX-Design/SPOT_APP_FLOW.md), and `PROJECT_SUMMARY.md`), (b) a per-track detail/action workspace screen (as defined in earlier `PRD.md` FR-06 and `WIREFRAME.md` §11.6), or (c) should the storage workspace keep the name **Song Space** while the per-track screen is named **Track Information / Track Workspace**?
- **Why It Matters:** Half of the original documentation used "Song Space" for storage root configuration and Smart Sort destinations, while another part used "Song Space" for an individual song's inspector screen. Conflating these two creates contradictory navigation, database entities, and onboarding flows. Furthermore, it affects whether Spot supports one primary Song Space or multiple `MusicSource` folders, and whether tracks outside Song Space can exist in the Library.
- **Available Options:**
  1. **Storage Workspace Only (Single or Multi-Source):** `Song Space` is the user's canonical managed storage location (`MusicSource`), and the per-track detail view is named **Track Details / Track Information** (matching [SPOT_APP_FLOW.md](../UX-Design/SPOT_APP_FLOW.md) §79).
  2. **Per-Track Workspace Only:** Rename the managed folder to `Music Source` / `Library Folder` and reserve `Song Space` for the track workspace screen.
  3. **Primary Song Space + Additional Read-Only Sources:** One user-designated canonical `Song Space` for Smart Sort output, plus optional additional `MusicSource` folders indexed read-only.
- **Recommended Option:** **Option 1 + Option 3 combined** — designate `Song Space` as the canonical user-selected music storage workspace (supporting multi-source read-only indexing via `MusicSource` if approved) and rename the per-track detail screen to **Track Details / Track Workspace** so onboarding, Smart Sort, and Settings remain coherent.
- **Impact on Android:** Determines whether SAF persists one root tree URI (`Song Space`) or multiple tree URIs (`MusicSource` list) and how Settings & Smart Sort destination pickers work.
- **Impact on iOS:** Determines whether security-scoped bookmarks manage one canonical folder (`Song Space`) or multiple imported folders/files, and how sandboxed local storage vs external Files folders interact.
- **Status:** **Pending Product Owner Approval**

---

### OD-02: PlayCard vs Playlist Terminology and Data Model

- **Question:** Is **PlayCard** Spot's replacement name for all user playlists (as stated in [SPOT_APP_FLOW.md](../UX-Design/SPOT_APP_FLOW.md) §56 and `PROJECT_SUMMARY.md` SP-11), OR is a **Playlist** the underlying entity while **PlayCard** is an alternative card-based visual view (List View vs Card View, as stated in earlier `PRD.md` FR-04/FR-05 and `APP_FLOW.md` §8.5)?
- **Why It Matters:** Directly controls UI copy (e.g., Library tab label `"Playlists"` shown in `Spot Theme System` visual assets vs `"PlayCards"` in `SPOT_APP_FLOW.md`), database naming (`PlaylistEntity` vs `PlayCardEntity`), and whether a dedicated List/Card view switcher is required on playlist collections.
- **Available Options:**
  1. **Unified Brand Entity (`PlayCard` = Playlist):** One entity (`PlayCard`), which supports switching between List and Card visual layouts without duplicating data.
  2. **Conventional Entity (`Playlist`) + `PlayCard` Presentation:** Underlying `Playlist` entity with a card-based `PlayCard` presentation mode.
- **Recommended Option:** **Option 1** — keep one canonical collection entity (`PlayCard` in domain/UX, or clearly aliased in accessibility/documentation as Spot's playlist system) supporting both List and Card visual layouts, eliminating dual-entity redundancy.
- **Impact on Android:** Controls Room schema naming, Compose UI labels, and whether tabs display "PlayCards" or "Playlists".
- **Impact on iOS:** Controls SwiftData/Core Data model naming, SwiftUI view titles, and VoiceOver announcements.
- **Status:** **Pending Product Owner Approval**

---

### OD-03: Local Profile in Onboarding and Home Header

- **Question:** Should Spot retain the optional **Local Profile** step (display name + avatar photo) during onboarding and in the Home header (per [SPOT_APP_FLOW.md](../UX-Design/SPOT_APP_FLOW.md) §08 & §19), move it strictly to Settings as optional personalization, or remove it altogether (per earlier [ONBOARDING.md](./ONBOARDING.md))?
- **Why It Matters:** Affects first-launch time-to-music, photo-picker permission touchpoints during onboarding, and user perception around privacy (users must never mistake a local profile for a cloud account).
- **Available Options:**
  1. Keep optional skippable Local Profile step during onboarding (with clear "Stored locally on this device only" notice).
  2. Omit from onboarding to shorten first launch; offer optional display name/avatar customization in Settings only.
  3. Remove Local Profile entirely and use a fixed Settings/Workspace badge on Home.
- **Recommended Option:** **Option 2** (or Option 1 with an immediate "Skip" action) so first-time users reach music playback in minimum steps while preserving personalization.
- **Impact on Android:** `PhotoPicker` (`PickVisualMedia`) integration and local avatar URI/file copy in app-private storage + DataStore preference.
- **Impact on iOS:** `PhotosPicker` (SwiftUI) integration and local avatar image persistence in Application Support + UserDefaults/SwiftData.
- **Status:** **Pending Product Owner Approval**

---

### OD-04: Spot Studio Theme MVP vs Post-MVP Timing

- **Question:** Must both **Spot Music** (dark) and **Spot Studio** (light editorial) ship in the initial MVP release (as stated in [MVP.md](./MVP.md) and [PRD.md](./PRD.md)), or does **Spot Music** ship in MVP with **Spot Studio** following in P1 (as suggested in `PROJECT_SUMMARY.md` §26.1)?
- **Why It Matters:** Doubles visual QA, token verification, contrast testing, and screenshot regression effort during initial MVP stabilization, even when built atop shared semantic tokens.
- **Available Options:**
  1. **Both in MVP (P0):** Ship Spot Music and Spot Studio together at launch with full theme parity.
  2. **Spot Music in MVP (P0), Spot Studio in P1:** Architect centralized theme tokens in MVP, ship Spot Music first, enable Spot Studio switcher in P1.
- **Recommended Option:** **Option 1** if design tokens are finalized before Phase 1; **Option 2** if accelerating MVP core playback reliability is prioritized — provided the token architecture supports both themes from Day 1.
- **Impact on Android:** Compose `SpotTheme` multi-theme token provider, system bar light/dark contrast flags, and UI theme-switch tests.
- **Impact on iOS:** SwiftUI `EnvironmentValues` theme container, `preferredColorScheme` override synchronization, and Dynamic Type light/dark audits.
- **Status:** **Pending Product Owner Approval**

---

### OD-05: PlayCards, Song Space, and Smart Sort MVP Priority

- **Question:** Which capabilities belong strictly in **P0 (MVP)** versus **P1 (Post-MVP)**? Earlier `MVP.md` marks `Playlists` as P0 and `PlayCards`, `Song Space`, and `Smart Sort` as P1, whereas `SPOT_APP_FLOW.md` and `PROJECT_SUMMARY.md` embed `Song Space` onboarding, `PlayCards`, and basic `Smart Sort` into the core MVP experience.
- **Why It Matters:** Smart Sort involves cross-storage file moves, duplicate hashing, transaction journaling, and recovery logic — significantly increasing MVP complexity and risk compared to a read-only player + library + playlists.
- **Available Options:**
  1. **Lean Playback MVP (Strict P0):** Read-only `MusicSource`/`Song Space` scanning, Library, Search, Playlists, Mini/Full Player, Queue, Background playback; ship Smart Sort and advanced PlayCards views in P1.
  2. **Full Signature MVP:** Include `Song Space` setup, `PlayCards`, and preview-verified `Smart Sort` in P0.
- **Recommended Option:** **Option 1** for engineering risk control (ensuring core playback and read-only scanning are rock solid first), while designing the onboarding `Song Space` selector and `PlayCard` entity in P0 so P1 Smart Sort plugs in without schema rewrites.
- **Impact on Android:** Defers SAF move/copy transaction engine and WorkManager execution in P0 if Option 1 is chosen.
- **Impact on iOS:** Defers cross-bookmark security-scoped move/copy workflows in P0 if Option 1 is chosen.
- **Status:** **Pending Product Owner Approval**

---

### OD-06: Bottom Navigation Bar Structure

- **Question:** Should the primary bottom navigation contain **5 items (`Home | Search | + | Library | Settings`)** (per [SPOT_APP_FLOW.md](../UX-Design/SPOT_APP_FLOW.md) §04/§98 and `SpotAndroidUI.svg`) or **3 tabs (`Home | Search | Library`)** with Settings accessible from the Home top bar / Profile sheet (per earlier [WIREFRAME.md](../UX-Design/WIREFRAME.md) §11.1 and `Spot Theme System` visual preview)?
- **Why It Matters:** Affects top-level navigation graphs on both platforms, bottom-bar crowding above the Mini Player, iOS HIG TabView conventions (center `+` action button vs standard tab items), and discoverability of Settings and `+` Add/Smart Sort actions.
- **Available Options:**
  1. **5-Slot Bottom Bar (`Home | Search | + | Library | Settings`):** Matches `SPOT_APP_FLOW.md` and `SpotAndroidUI.svg`. Note: on iOS, center `+` requires custom tab bar overlay or a dedicated action trigger rather than a standard `TabView` tab.
  2. **3-Tab or 4-Tab Bar + Header Controls (`Home | Search | Library` or `Home | Library | +`):** Cleaner iOS native `TabView` / Android `NavigationBar`; Settings placed in top bar gear icon + Profile sheet; `+` placed in Library / Home header or floating action.
- **Recommended Option:** Confirm via interactive prototype. If 5 slots are retained, implement the center `+` on Android/iOS as a modal action trigger (never a persistent route) so tab state is never lost.
- **Impact on Android:** Custom Compose transparent bottom bar overlay vs `NavigationBar`; tablet `NavigationRail` mapping.
- **Impact on iOS:** Custom SwiftUI floating tab bar overlay vs native `TabView` (`Tab` API on iOS 18+), plus iPad `NavigationSplitView` sidebar.
- **Status:** **Pending Product Owner Approval**

---

### OD-07: Home Search Pill vs Search Tab and Header Actions

- **Question:** How should Search and Top App Bar controls be laid out on Home? `DESIGN.md` §7.7 and `SPOT_APP_FLOW.md` §20 specify a prominent **Home Search Pill** that collapses to top-right on scroll, while `Spot Theme System` PNG shows `Good Evening` + Notification Bell + History Clock + Settings Gear in the top bar alongside a dedicated `Search` bottom tab.
- **Why It Matters:** Combining a prominent collapsing search bar on Home *plus* a dedicated Search bottom tab *plus* top-right utility icons can crowd smaller 360dp/375pt phone headers.
- **Available Options:**
  1. Keep collapsing Home Search Pill as a shortcut that navigates/focuses the Search tab, and limit Home top bar icons to Profile + Settings (removing unused Notification Bell if there are no cloud notifications).
  2. Rely solely on the Search bottom tab (no Home search pill), keeping Home header minimal (`Avatar + Greeting + Recent History + Settings`).
- **Recommended Option:** **Option 1** (removing any notification bell icon that implies server notifications, keeping optional History/Recents + Settings or Profile pill, and ensuring tapping the collapsing Home Search Pill activates the Search experience smoothly).
- **Impact on Android:** Nested scroll behavior (`NestedScrollConnection`) coordinating Home scroll with collapsing search pill above `MiniPlayer`.
- **Impact on iOS:** `GeometryReader` / scroll-offset tracking or `.searchable` placement without fighting SwiftUI navigation bar titles.
- **Status:** **Pending Product Owner Approval**

---

### OD-08: Minimum Android API Level and iOS Deployment Target

- **Question:** What are the exact minimum supported OS versions for Android (`minSdk`) and iOS (`iOS Deployment Target`)?
- **Why It Matters:** Directly determines availability of platform APIs:
  - Android: `READ_MEDIA_AUDIO` (API 33+), Predictive Back (API 34+), Edge-to-edge enforcement (API 35), Photo Picker without storage permission (API 33+ / backport), Media3 Notification / Foreground Service types (`FOREGROUND_SERVICE_MEDIA_PLAYBACK` API 34+).
  - iOS: **SwiftData** strictly requires **iOS 17.0+**; SwiftUI `NavigationStack` requires **iOS 16.0+**; `@Observable` macro requires **iOS 17.0+**; `.fileImporter` multiple-selection & security-scoped bookmarks vary across iOS 15–17+.
- **Available Options:**
  - **Android:** `minSdk 26` (Android 8.0, ~95%+ devices, full notification channels & `AudioFocusRequest`) vs `minSdk 28` (Android 9.0) vs `minSdk 29` (Android 10, Scoped Storage baseline).
  - **iOS:** `iOS 17.0+` (enables SwiftData, `@Observable`, TipKit, modern SwiftUI animations) vs `iOS 16.0+` (requires Core Data + `ObservableObject` instead of SwiftData).
- **Recommended Option:** Android **`minSdk 26` / `targetSdk 35`** (broad device support while cleanly wrapping SAF + Media3); iOS **`iOS 17.0+`** if SwiftData & `@Observable` are chosen, or **`iOS 16.0+`** if broader legacy iPhone support with Core Data is required.
- **Impact on Android:** Determines conditional permission code (`READ_EXTERNAL_STORAGE` <= API 32 vs `READ_MEDIA_AUDIO` >= API 33) and foreground service manifest attributes.
- **Impact on iOS:** Directly decides `OD-09` (SwiftData vs Core Data) and SwiftUI macro availability.
- **Status:** **Pending Product Owner Approval**

---

### OD-09: iOS Persistence Framework (SwiftData vs Core Data)

- **Question:** Should the native iOS app use **SwiftData** or **Core Data** (or SQLite/GRDB)?
- **Why It Matters:** SwiftData offers clean Swift concurrency integration and low boilerplate on iOS 17+, whereas Core Data supports iOS 16 and earlier, mature complex batch operations, NSFetchedResultsController/custom SQLite FTS integration, and battle-tested lightweight/custom migrations for 10,000+ track libraries.
- **Available Options:**
  1. **SwiftData (iOS 17+):** Native SwiftUI `@Model` integration; note batch inserts/updates and FTS search still require careful background `ModelContext` actor design and potentially an auxiliary SQLite FTS index for huge libraries.
  2. **Core Data (iOS 16+):** Mature `NSBatchInsertRequest` / `NSBatchDeleteRequest`, background `NSManagedObjectContext`, deterministic migrations (`NSMappingModel`).
  3. **SQLite / GRDB.swift (if third-party dependency approved):** Full SQLite FTS5 parity with Android Room, fast indexing, explicit SQL migrations.
- **Recommended Option:** **Core Data** (if targeting iOS 16+ or expecting 10k+ track libraries with heavy batch scanning/FTS) OR **SwiftData** (if targeting iOS 17+ exclusively with moderate libraries and strict zero-3rd-party-DB preference). Document schema mapping for both in [DATABASE.md](../Architecture/DATABASE.md).
- **Impact on Android:** None (Android uses Room).
- **Impact on iOS:** Dictates persistence layer implementation, migration testing, and minimum iOS target (`OD-08`).
- **Status:** **Pending Product Owner Approval**

---

### OD-10: Android Music Source Discovery Model

- **Question:** How should Android discover and access local music files: (a) **SAF Tree URIs only** (`Intent.ACTION_OPEN_DOCUMENT_TREE`), (b) **`MediaStore` (`READ_MEDIA_AUDIO`) read-only discovery + SAF for write/Smart Sort**, or (c) **User chooses between scanning device music (`MediaStore`) vs selecting specific `Song Space` folders (SAF)**?
- **Why It Matters:**
  - `MediaStore` provides zero-friction indexing of all device audio (`Music/`, `Downloads/`, SD card) and fast metadata caching, **but** cannot move/reorganize arbitrary folders without user approval dialogs per file (`MediaStore.createWriteRequest` on Android 11+) unless SAF tree permission is granted.
  - SAF (`ACTION_OPEN_DOCUMENT_TREE`) gives persistent tree access (`takePersistableUriPermission`) including moves inside that tree, **but** Android blocks selecting the root of internal storage or `Downloads/` root on Android 11+, and `DocumentFile` traversal is significantly slower than `ContentResolver` queries on large libraries unless using raw `DocumentsContract` cursors.
- **Available Options:**
  1. **SAF Tree Only:** User picks specific folder(s) (e.g., `Music/Song Space`); strict scope, slower recursive enumeration, works with Smart Sort moves inside granted trees.
  2. **Hybrid (`MediaStore` + SAF):** Read-only Library scanning can index `MediaStore` (with `READ_MEDIA_AUDIO`) *or* SAF folders; Smart Sort requires explicit SAF folder tree grants for source/destination moves.
- **Recommended Option:** **Option 2 (Hybrid)** or **Option 1 with optimized `DocumentsContract` cursor queries**, depending on whether onboarding requires selecting a dedicated `Song Space` folder vs scanning all device music automatically.
- **Impact on Android:** Permissions UX, scanner implementation (`ContentResolver` vs `DocumentsContract`), and Smart Sort folder-move feasibility.
- **Impact on iOS:** Minimal — iOS has no system-wide `MediaStore` equivalent for arbitrary local files outside Apple Music (`MPMediaLibrary` is DRM/Apple Music app sandboxed); iOS primarily relies on Document Picker folders/files (security-scoped bookmarks) + app-container Documents import.
- **Status:** **Pending Product Owner Approval**

---

### OD-11: Supported Audio Codecs and External Decoder Policy

- **Question:** Should Spot Mobile rely strictly on **OS-native audio decoders** (Android Media3/ExoPlayer default extractors + iOS `AVFoundation`), OR approve an **embedded decoder library** (e.g., Android Media3 FFmpeg extension; iOS FFmpeg/SFBAudioEngine/Vorbis-Opus wrapper) for formats like OGG Vorbis, Ogg Opus, or high-res FLAC/DSD edge cases?
- **Why It Matters:** **iOS `AVFoundation` does NOT natively play `.ogg` (Ogg Vorbis) or Ogg-encapsulated `.opus` containers** (Apple supports Opus inside `.caf`/`.mp4` only, and supports FLAC/ALAC/WAV/AIFF/MP3/AAC natively on modern iOS). Conversely, Android natively supports OGG Vorbis and Opus in Ogg/Matroska containers. Without clarifying this, cross-platform parity claims for `OGG` and `OPUS` will fail on iOS!
- **Available Options:**
  1. **OS-Native Only:** Document platform differences honestly — iOS marks `.ogg` / Ogg-`.opus` as unsupported unless transcoded/repackaged; Android plays all Media3-supported formats. Zero external native C/FFmpeg binary bloat/licensing issues.
  2. **Platform-Approved Decoder Extensions:** Add approved audio decoding extensions (e.g., Media3 FFmpeg module on Android, `SFBAudioEngine` or FFmpeg LGPL/MIT wrapper on iOS) to achieve near-100% cross-platform codec parity.
- **Recommended Option:** **Option 1 for MVP** (strictly native `Media3` and `AVFoundation` with honest unsupported-format UX), evaluating **Option 2** in P1/P2 with explicit license & binary-size review.
- **Impact on Android:** Gradle dependencies and extractor configuration in Media3.
- **Impact on iOS:** `AVPlayer`/`AVAudioEngine` vs custom PCM decoder pipeline feeding `AVAudioEngine`/`AVAudioPlayerNode`, licensing compliance, and App Store binary size.
- **Status:** **Pending Product Owner Approval**

---

### OD-12: Smart Sort Operation Semantics, Templates, and Collision Policy

- **Question:** Must be finalized before Smart Sort implementation begins:
  1. When importing or running Smart Sort, is the default operation **Move** (with Copy-Verify-Delete fallback across volumes) or **Copy** (preserving originals) or **User-Selected per session**?
  2. What are the exact canonical folder/file naming **templates** (e.g., `{AlbumArtist_or_Artist}/{Album}/{TrackNumber} - {Title}.{ext}` vs `{Artist}/{Album}/{Title}.{ext}`)?
  3. What is the default **file collision policy** (`Skip`, `Keep Both / Auto-Rename`, `Ask Per Conflict`, or `Replace` — never silent overwrite)?
  4. On iOS, when files originate outside the app sandbox via Document Picker, should Smart Sort copy into Spot's `Song Space` or mutate the user's external iCloud/Files folder?
- **Why It Matters:** `SPOT_APP_FLOW.md` §35 says `MOVE, not COPY` for Import Folder, whereas `PROJECT_SUMMARY.md` §13.8 says user chooses Move or Copy, and `SECURITY.md` forbids unapproved destructive moves. Also, iOS external folder security-scoped moves across Files providers can fail or sync conflict with iCloud Drive.
- **Available Options:**
  - **Default Mode:** Safe-default **Copy** (leaves original intact) vs **Move** (with explicit warning modal + destination verification before deleting source).
  - **Templates:** Fixed preset templates (`Artist/Album/Track`, `Album Artist/Album/Disc-Track Title`, `Flat by Artist`) with character sanitization.
  - **Collisions:** `Skip` (safe default) with interactive conflict resolver (`Keep Existing`, `Keep Both (Rename)`, `Replace after confirmation`).
- **Recommended Option:** Require explicit user choice between **Move** and **Copy** in the Smart Sort / Import preview screen (never hidden), default collision handling to **Skip / Keep Existing**, and restrict Smart Sort templates to sanitized deterministic presets.
- **Impact on Android:** SAF `DocumentsContract.moveDocument` availability varies by document provider; must fall back to stream-copy → verify checksum/size → delete source → update journal.
- **Impact on iOS:** `FileManager` + `NSFileCoordinator` within security-scoped directory bookmarks; clearly warn when source resides in an external cloud provider (e.g., iCloud Drive) vs On My iPhone.
- **Status:** **Pending Product Owner Approval**

---

### OD-13: Duplicate Detection Algorithm

- **Question:** How should Spot identify **Exact Duplicates** vs **Possible Duplicates** during scanning and Smart Sort?
- **Why It Matters:** Computing full SHA-256 hashes of every 50MB FLAC file in a 5,000-track library during initial scan degrades battery and scan speed, whereas relying only on filename/tags misses identical copies with different filenames and risks false positives across remasters/live versions.
- **Available Options:**
  1. **Tiered Identity Check:** Fast pre-filter (file size + duration bucket) → partial header/audio-frame hash → full SHA-256 content hash for **Exact Duplicates**; normalized `(Title, Artist, Duration ±2s)` comparison for **Possible Duplicates** (manual review only).
  2. **Tag-Only Matching:** Compare normalized metadata tags only (fast, cannot prove byte identity).
  3. **Acoustic Fingerprinting (Chromaprint):** Requires external C library; higher CPU/battery cost.
- **Recommended Option:** **Option 1 (Tiered Size + Partial/Full SHA-256 for Exact Duplicates + Normalized Metadata/Duration Heuristic for Possible Duplicates)**.
- **Impact on Android:** Background coroutine chunked hashing over SAF `ParcelFileDescriptor` / `InputStream`.
- **Impact on iOS:** Chunked `CryptoKit.SHA256` reading within `startAccessingSecurityScopedResource()` block.
- **Status:** **Pending Product Owner Approval**

---

### OD-14: Lyrics and Credits Scope and Data Sources

- **Question:** Are **Lyrics** and **Credits** in scope for MVP or P1, and which local sources are supported (embedded tags like `USLT`/`SYLT`/Vorbis `LYRICS`, local sidecar `.lrc`/`.txt` files, manual user entry)? Are online lyrics lookups permanently out of scope?
- **Why It Matters:** `SPOT_APP_FLOW.md` §77–78 and `PROJECT_SUMMARY.md` §11.6–11.7 specify Lyrics (including synced `.lrc`) and Credits inside the Full Player, whereas `PRD.md` omitted them and `CONTEXT.md` listed Lyrics as "Confirm whether in scope".
- **Available Options:**
  1. **P1 Local-Only Lyrics & Credits:** Extract embedded `USLT`/Vorbis lyrics and `.lrc` sidecar files matching track filename; extract embedded credits (`Composer`, `Lyricist`, `Producer`, `Conductor`, `Publisher`). Zero network calls.
  2. **MVP Static Embedded Only:** Display unsynchronized embedded lyrics & basic credits if present; defer `.lrc` time-sync karaoke scrolling to P1.
  3. **Defer Completely to P2.**
- **Recommended Option:** **Option 1 (P1)** or **Option 2** (strictly local embedded + `.lrc` sidecar, strictly offline, hiding tabs/sections cleanly when unavailable — never fabricating lyrics/credits).
- **Impact on Android:** Custom tag/sidecar `.lrc` parser + Compose auto-scrolling synced lyrics list.
- **Impact on iOS:** `AVAsset` / custom tag reader + SwiftUI `ScrollViewReader` synced lyrics view; `.lrc` sidecar access requires parent folder security-scoped permission (individual file import only grants access to the audio file, not sibling `.lrc` files!).
- **Status:** **Pending Product Owner Approval**

---

### OD-15: Metadata Editing Scope (Local DB vs Physical File Tags)

- **Question:** When a user edits a track's title, artist, album, or artwork via **Edit Metadata** (`SPOT_APP_FLOW.md` §29, §122), does Spot modify **only Spot's local database (`MetadataOverride`)**, OR does it **rewrite embedded tags inside the physical audio file** (or offer an explicit toggle)?
- **Why It Matters:** Rewriting ID3v2/FLAC/MP4/RIFF binary tags directly inside user audio files carries file-corruption risk, requires format-specific tag-writing libraries (since Android `MediaMetadataRetriever` and iOS `AVFoundation` are primarily **read-only** for tag metadata!), and affects Smart Sort destination paths and Android SAF/iOS bookmark write permissions.
- **Available Options:**
  1. **Local Database Override Only (Safest):** Edits stored in `MetadataOverride` table; original physical audio file remains byte-untouched; re-scans preserve user overrides unless reset.
  2. **Explicit Two-Step Option (DB Override by default, opt-in "Write to File Tags" with backup/verification):** Requires an approved native tag-writing library (e.g., TagLib wrapper / JAudioTagger) and explicit user confirmation.
- **Recommended Option:** **Option 1 for MVP/P1** (zero risk of corrupting rare lossless files, works even on read-only storage), evaluating **Option 2** only after approving and fuzz-testing a tag-writing library.
- **Impact on Android:** `MetadataOverride` Room table vs integrating JAudioTagger/TagLib + SAF write stream copy-modify-verify.
- **Impact on iOS:** `MetadataOverride` entity vs C++/Swift TagLib bridging + `NSFileCoordinator` atomic file rewrite.
- **Status:** **Pending Product Owner Approval**

---

### OD-16: Backup and Restore Scope and Release Phase

- **Question:** What should **Backup & Restore** (`SPOT_APP_FLOW.md` §100) include (`PlayCards`, `MetadataOverrides`, `AppPreferences`, `PlaybackHistory`, `SortHistory` vs physical audio files), what archive format should be used (portable cross-platform JSON/ZIP vs platform database dump), and is it MVP, P1, or P2?
- **Why It Matters:** Users moving devices or reinstalling lose PlayCards and local edits unless backed up. However, backing up physical gigabytes of audio files is fundamentally different from exporting a tiny JSON manifest of library metadata + PlayCards, and restoring path references across Android SAF URIs and iOS security-scoped bookmarks requires matching tracks by metadata/content hash after re-granting folder access!
- **Available Options:**
  1. **P1/P2 Metadata & PlayCards Portable Export (JSON + optional PlayCard artwork ZIP):** Excludes audio files explicitly; warns user; on restore, rematches tracks against newly scanned local files by `(contentHash, filename, title/artist/duration)`.
  2. **Full Archive Export (Metadata + Audio Files):** Extremely large, slow, storage-intensive; P2 only if ever needed.
- **Recommended Option:** **Option 1 in P1/P2** using a versioned, checksummed JSON schema (`SpotBackupManifest`) so backups could even migrate between Android and iOS cleanly.
- **Impact on Android:** SAF `ACTION_CREATE_DOCUMENT` / `ACTION_OPEN_DOCUMENT` for export/import.
- **Impact on iOS:** `.fileExporter` / `.fileImporter` with `UTType.json` or custom `.spotbackup` UTType.
- **Status:** **Pending Product Owner Approval**

---

### OD-17: Output Device Picker Behaviour

- **Question:** How should the **Output Device** button in the Mini Player / Full Player (`SPOT_APP_FLOW.md` §76) behave on Android versus iOS?
- **Why It Matters:** **iOS does NOT allow third-party apps to list or programmatically switch Bluetooth/AirPlay audio output routes** using custom UI lists — Apple mandates `AVRoutePickerView` (AirPlay / Bluetooth system route sheet). Android supports launching the system Media Output Switcher (Android 11+ / MediaRouter2) or listing `AudioDeviceInfo` routes with limitations depending on OEM and Bluetooth routing rules.
- **Available Options:**
  1. **Platform-Native System Route Picker:** Android invokes MediaRouter2 / System Output Switcher (with custom bottom sheet fallback on older APIs if feasible); iOS embeds system `AVRoutePickerView` (`UIViewRepresentable`).
  2. **Read-Only Route Indicator + System Settings Link:** Show currently active output route name/icon (`iPhone`, `AirPods Pro`, `Bluetooth`) and trigger native system route picker on tap.
- **Recommended Option:** **Option 1 / Option 2** — display active output route indicator and open the **platform-native system route picker** (`AVRoutePickerView` on iOS; `MediaRouter2` / system Output Switcher on Android) without promising custom cross-platform Bluetooth pairing UI.
- **Impact on Android:** `AudioManager.getDevices(GET_DEVICES_OUTPUTS)` / `MediaRouter2` / System Output Switcher intent.
- **Impact on iOS:** `AVAudioSession.sharedInstance().currentRoute` observation + `AVRoutePickerView` wrapped in SwiftUI.
- **Status:** **Pending Product Owner Approval**

---

### OD-18: Advanced Audio Playback Features (Gapless, Crossfade, ReplayGain, Equalizer)

- **Question:** Which advanced playback DSP/transition features (`SPOT_APP_FLOW.md` §93, `CONTEXT.md`) belong in MVP versus P1/P2: **Gapless Playback**, **Crossfade**, **ReplayGain / Loudness Normalization**, and **Equalizer**?
- **Why It Matters:**
  - **Gapless Playback** works natively in Media3 (`ExoPlayer` playlist concatenation) and `AVQueuePlayer` (with caveats on some formats), whereas **Crossfade** on iOS requires `AVAudioEngine` dual-player graph instead of simple `AVQueuePlayer`!
  - **Equalizer** requires Android `AudioEffect` (`Equalizer` / `DynamicsProcessing`) vs iOS `AVAudioUnitEQ` inside an `AVAudioEngine` graph — completely changing the iOS playback engine implementation if required in MVP!
- **Available Options:**
  1. **Gapless in MVP (best-effort native), Defer Crossfade / ReplayGain / Equalizer to P1/P2:** Keeps initial `AVQueuePlayer` / Media3 `ExoPlayer` architecture simple and reliable.
  2. **Full `AVAudioEngine` + `DynamicsProcessing` in MVP:** Significantly higher DSP complexity, latency, and battery testing burden before basic playback ships.
- **Recommended Option:** **Option 1** — support Gapless Playback natively where platform engine supports it; defer Crossfade, ReplayGain, and multi-band Equalizer to P1/P2 (designing the `PlaybackEngine` interface so `AVQueuePlayer` can evolve to `AVAudioEngine` cleanly if DSP is approved).
- **Impact on Android:** Media3 `ExoPlayer` supports gapless natively; Equalizer/Normalization require audio session ID hooks.
- **Impact on iOS:** Determines `AVQueuePlayer` (simple, low-power, gapless on AAC/ALAC/MP3) vs `AVAudioEngine` (required for custom EQ, ReplayGain gain node, and crossfade).
- **Status:** **Pending Product Owner Approval**

---

### OD-19: Format Badge Classification Basis and Colour Palette

- **Question:** Should `AudioFormatBadge` represent the **audio codec** (e.g., `AAC`, `ALAC`, `VORBIS`, `OPUS`, `PCM`, `FLAC`, `MP3`) or the **container/common format name** (`M4A`, `OGG`, `WAV`, `AIFF`, `FLAC`, `MP3`, `OPUS`), and what exact colour palette should distinguish formats across `Spot Music` and `Spot Studio`?
- **Why It Matters:** `.m4a` files can contain either **lossy AAC** or **lossless ALAC**. Displaying `M4A` hides the codec distinction, whereas displaying `ALAC` vs `AAC` accurately reflects the detected audio stream! Also `PROJECT_SUMMARY.md` §29 explicitly marks `Exact format color palette` as "To finalize".
- **Available Options:**
  1. **Codec-First Display (with container disambiguation when needed):** Inspect actual stream codec/header bytes — show `ALAC` or `AAC` (not generic `M4A`), `FLAC`, `MP3`, `WAV` (PCM), `AIFF`, `OPUS`, `VORBIS` (`OGG`).
  2. **Container-First Display:** Show `M4A`, `OGG`, `WAV`, etc., with technical info panel clarifying codec.
- **Recommended Option:** **Option 1 (Codec-First detected format)** using muted, high-contrast semantic pills (detailed as *Proposed Tokens* in [DESIGN.md](../UX-Design/DESIGN.md)) that never falsely claim "Hi-Res" or "Lossless" unless bit depth/codec actually verifies it.
- **Impact on Android:** Use Media3 `Format` / `MediaExtractor` mime-type + codec profile inspection.
- **Impact on iOS:** Use `AVAssetTrack.formatDescriptions` (`CMFormatDescriptionGetMediaSubType`) to distinguish `kAudioFormatAppleLossless` (`ALAC`) from `kAudioFormatMPEG4AAC` (`AAC`) inside `.m4a`.
- **Status:** **Pending Product Owner Approval**

---

### OD-20: Design Token Finalization and Spot Studio Font Licensing

- **Question:** Should the exact hex colors and typography observed in the existing visual reference assets (`Mobile/Spot Theme System_ Music and Studio.png` and `Mobile/SpotAndroidUI.svg`, v1.0) be formally approved as the final design-token specification, and how should Spot handle **Neue Montreal** (a commercial font shown in Spot Studio H1/H2) and **Spotty Mix** vs native system/open-source fonts?
- **Why It Matters:** `Spot Theme System_ Music and Studio.png` defines exact hex colors (`#0B0B0B`, `#171717`, `#222222`, `#1ED760`, `#FFFFFF`, `#A7A7A7`, `#F5F5F2`, `#111111`, `#6F6F6F`, `#D9D9D6`) and references `Inter` + `Neue Montreal`, while `SpotAndroidUI.svg` uses `Inter` + `Playfair Display` fallback. Shipping commercial fonts (`Neue Montreal`) requires paid mobile app embedding licenses; otherwise Spot Studio must use an approved open-source/system editorial serif/sans pairing (e.g., `Inter` + `Playfair Display` / `Newsreader` / iOS `New York` / Android `Roboto Serif`). Furthermore, semantic tokens (`Error`, `Success`, `Warning`, spacing grid, corner radii, animation durations) are not yet finalized in any spec.
- **Available Options:**
  1. **Approve Reference v1.0 Color Tokens + Open-Source/Native Editorial Fonts:** Adopt observed v1.0 hex colors, use `Inter` (or system sans `Roboto`/`SF Pro`) + `Playfair Display` / system serif for Spot Studio, and sign off proposed spacing/radius/semantic tokens in [DESIGN.md](../UX-Design/DESIGN.md).
  2. **License Commercial Fonts + Revise Color Tokens:** Acquire mobile font licenses for `Neue Montreal` and update tokens before Phase 1 UI work.
- **Recommended Option:** **Option 1** — adopt the verified v1.0 reference colors from `Spot Theme System` as baseline, substitute licensed-free `Playfair Display` / native platform serif (`New York` on iOS, `Roboto Serif` / `Playfair Display` on Android) unless commercial `Neue Montreal` licensing is provided, and approve the proposed spacing/semantic tokens in [DESIGN.md](../UX-Design/DESIGN.md).
- **Impact on Android:** Bundled font resources in `res/font/` vs system font fallback + Compose `Typography` tokens.
- **Impact on iOS:** `Info.plist` `UIAppFonts` vs native `SF Pro` + Apple `New York` serif (supports Dynamic Type automatically with `.design(.serif)`).
- **Status:** **Pending Product Owner Approval**
