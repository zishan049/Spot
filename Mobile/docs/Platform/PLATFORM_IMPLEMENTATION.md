# Spot Mobile — Native Platform Implementation Plan

**Document Status:** Authoritative Native Engineering Plan  
**Applies To:** Spot Mobile (Android Kotlin + Jetpack Compose / iOS Swift + SwiftUI)  
**Cross-References:** [ARCHITECTURE.md](../Architecture/ARCHITECTURE.md) · [DATABASE.md](../Architecture/DATABASE.md) · [PLAYBACK_ENGINE.md](../Architecture/PLAYBACK_ENGINE.md) · [AUDIO_COMPATIBILITY.md](../Architecture/AUDIO_COMPATIBILITY.md) · [SECURITY.md](../Security/SECURITY.md) · [OPEN_DECISIONS.md](../Product/OPEN_DECISIONS.md)

---

## 1. Shared Engineering Architecture Principles

Android and iOS are built as **two separate native codebases** that share identical product behaviour, state machines, terminology, and safety guarantees:

1. **Strict Layer Boundaries:** Separate **Presentation**, **Domain**, **Data**, **Persistence**, **Playback**, **File Access**, **Permissions**, **Navigation**, **Smart Sort**, and **Search**.
2. **Prohibited Shortcuts:**
   - **Never** place filesystem/SAF/bookmark manipulation directly inside Compose `@Composable` functions or SwiftUI `View` structs.
   - **Never** instantiate or own a playback engine inside a screen or view model; all screens observe the single global playback controller ([PLAYBACK_ENGINE.md](../Architecture/PLAYBACK_ENGINE.md)).
   - **Never** allow repositories to execute unapproved destructive file writes; file mutations occur strictly inside the verified Smart Sort / explicit Delete use cases.
   - **Never** introduce Flutter, React Native, Ionic, Capacitor, or a shared JS/Dart UI runtime.

### 1.1 Shared Conceptual Domain Diagram

```mermaid
flowchart TD
    UC_SCAN["Read-Only Library Scanner"] --> REPO_LIB["Library Repository"]
    UC_SRCH["Local FTS Search"] --> REPO_LIB
    UC_PLAY["Global Playback Controller"] --> REPO_PB["Playback & Queue Repository"]
    UC_PC["PlayCard Manager"] --> REPO_PC["PlayCard Repository"]
    UC_SORT["Preview-First Smart Sort"] --> REPO_SORT["Smart Sort & Operation Journal"]

    REPO_LIB --> DB["Local Metadata Index"]
    REPO_PB --> DB
    REPO_PC --> DB
    REPO_SORT --> DB
    UC_SCAN --> FS["Authorized OS File Access (Read-Only)"]
    UC_SORT --> FS_W["Authorized OS File Ops (Verified)"]
    UC_PLAY --> ENG["Native Audio Engine + System Controls"]
```

### 1.2 Dependency Direction Diagram

```mermaid
flowchart BT
    APP["App Composition Root / DI"] --> UI["Presentation (UI + ViewModels + Navigation)"]
    APP --> DATA["Data (DB + File Storage + Metadata + SmartSort Ops)"]
    APP --> PB["Playback Service / Engine"]
    UI --> DOM["Domain (Entities + UseCases + Repository Interfaces)"]
    DATA --> DOM
    PB --> DOM
```

---

## 2. Android Implementation Plan (Kotlin + Jetpack Compose)

### 2.1 Target Baseline & Package Organization

- **Language & Toolchain:** Kotlin (Coroutines + `Flow` / `StateFlow`), Gradle Kotlin DSL.
- **OS Baseline:** Minimum SDK and Target SDK pending final approval ([OD-08](../Product/OPEN_DECISIONS.md#od-08-minimum-android-api-level-and-ios-deployment-target); recommended `minSdk 26`, `targetSdk 35`).
- **Recommended Module / Package Layout (`Mobile/Android/`):**

```text
android/
├── app/ (Application entry, DI graph, MainActivity, AndroidManifest)
├── core/
│   ├── common/       (Coroutines dispatchers, Result/DomainError types, sanitizers)
│   ├── design/       (SpotTheme, SpotMusicTokens, SpotStudioTokens, AudioFormatBadge, MiniPlayer)
│   ├── database/     (Room DB, Entities, DAOs, FTS4/5 tables, Migrations)
│   ├── datastore/    (Preferences DataStore, LocalProfile & AppPreference storage)
│   ├── permissions/  (SAF tree persistence, READ_MEDIA_AUDIO / POST_NOTIFICATIONS helpers)
│   ├── storage/      (DocumentsContract fast enumeration, copy-verify-delete, hash verification)
│   ├── metadata/     (Container/codec sniffer, MediaMetadataRetriever + tag/artwork/LRC parser)
│   ├── sorting/      (Smart Sort planner, duplicate detector, SortOperationJournal engine)
│   └── playback/     (Media3 ExoPlayer, SpotMediaSessionService, MediaController bridge)
└── feature/
    ├── onboarding/
    ├── home/
    ├── search/
    ├── library/
    ├── playcards/
    ├── player/
    ├── trackinfo/
    ├── smartsort/
    └── settings/
```

*(A single Gradle app module with strict package boundaries is acceptable initially if Gradle build complexity must stay lean, provided package dependencies point strictly inward toward Domain.)*

### 2.2 Android Architecture Diagram

```mermaid
flowchart TD
    ACT["MainActivity (Edge-to-Edge Compose Host)"] --> NAV["Navigation Compose (Type-Safe Routes)"]
    NAV --> FEAT["Feature Screens + Hilt ViewModels (StateFlow)"]
    FEAT --> DOM["Domain UseCases + Repository Interfaces"]
    FEAT -->|"Global PlaybackState"| MC["MediaController Bridge"]
    MC <-->|"Binder IPC"| MSS["SpotMediaSessionService (Foreground Service)"]
    MSS --> EXO["Media3 ExoPlayer + AudioFocus + Noisy Receiver"]
    DOM --> REPO["Data Repositories"]
    REPO --> ROOM["Room SQLite + FTS"]
    REPO --> DS["Preferences DataStore"]
    REPO --> SAF["SAF / MediaStore Storage Layer"]
    WM["WorkManager (Long Scans / Smart Sort)"] --> REPO
```

### 2.3 Key Android Technical Decisions

- **Jetpack Compose & Navigation:** Single-activity edge-to-edge host (`enableEdgeToEdge()`), Navigation Compose with type-safe Kotlin `@Serializable` routes, `Scaffold` hosting persistent `MiniPlayer` cleanly above transparent `NavigationBar` (or `NavigationRail` for Medium/Expanded `WindowSizeClass`). Respect system `WindowInsets` (`navigationBars`, `statusBars`, `ime`) and Android 14+ Predictive Back.
- **ViewModels & State Ownership:** Every screen ViewModel exposes a single immutable `StateFlow<ScreenUiState>` collected with `collectAsStateWithLifecycle()`. Global playback state lives in an application-scoped `PlaybackController` wrapping `MediaController` asynchronously.
- **Room & DataStore:** Room (`WAL` mode) stores all catalog, PlayCard, queue, history, and Smart Sort journal tables ([DATABASE.md](../Architecture/DATABASE.md)). Jetpack `DataStore` stores lightweight preferences and optional Local Profile (`OD-03`).
- **Media3 & System Controls:** `SpotMediaSessionService` subclasses `MediaSessionService`, hosts a configured `ExoPlayer` (`AudioAttributes(USAGE_MEDIA, CONTENT_TYPE_MUSIC)`, `handleAudioFocus = true`, `setHandleAudioBecomingNoisy(true)`), and attaches a `MediaSession` so Lock Screen, Android 13+ Media Controls, Quick Settings, and Bluetooth remotes stay synced.
- **SAF, Storage Permissions & URI Persistence (`OD-10`):**
  - Use `ActivityResultContracts.OpenDocumentTree` to select `Song Space` / folders and immediately persist access via `contentResolver.takePersistableUriPermission(uri, FLAG_GRANT_READ_URI_PERMISSION | FLAG_GRANT_WRITE_URI_PERMISSION)`.
  - Enumerate SAF trees via direct `ContentResolver.query(DocumentsContract.buildChildDocumentsUriUsingTree(...))` cursors (orders of magnitude faster than `DocumentFile.listFiles()` on large libraries!).
  - If `OD-10` approves optional device-wide discovery, pair read-only `MediaStore.Audio.Media` (`READ_MEDIA_AUDIO` on API 33+, `READ_EXTERNAL_STORAGE` on API ≤ 32) with SAF grants for Smart Sort writes.
  - Because `DocumentsContract.moveDocument` fails across storage roots/providers, always fall back to `Stream Copy -> Size/Hash Verify -> Source Delete` driven by `SortOperationJournal`.
- **WorkManager Usage:** Use `WorkManager` (`CoroutineWorker` with foreground notification via `setForeground()` for long Smart Sort/initial large scans) only when background continuity beyond screen navigation is needed — **never** use `WorkManager` to run active audio playback.
- **Dependency Injection & Error Handling:** Hilt (or explicit manual `AppContainer` constructor injection) binds interfaces in `Domain` to implementations in `Data`. All file/IO/Media3 errors map to sealed `DomainError` types (`PermissionRevoked`, `FileMissing`, `UnsupportedCodec`, `StorageFull`, `OperationInterrupted`) before reaching UI.
- **Testing:** JUnit 5/4 + `kotlinx-coroutines-test` + Turbine for Domain/ViewModel; Room in-memory & `MigrationTestHelper` for DB; `ComposeTestRule` + UI Automator / Macrobenchmark for UI & performance ([QA.md](../Quality/QA.md)).

---

## 3. iOS Implementation Plan (Swift + SwiftUI)

### 3.1 Target Baseline & Module Organization

- **Language & Toolchain:** Swift (Swift Concurrency `async`/`await`, `actor`, `Sendable`, `AsyncStream`), Xcode project or local Swift Packages (`SpotDomain`, `SpotData`, `SpotPlayback`, `SpotDesign`, `SpotFeatures`).
- **OS Baseline:** Minimum iOS Deployment Target pending final approval ([OD-08](../Product/OPEN_DECISIONS.md#od-08-minimum-android-api-level-and-ios-deployment-target): **iOS 17.0+** enables `SwiftData` + `@Observable`, whereas **iOS 16.0+** requires `Core Data` + `ObservableObject`).
- **Recommended Directory / Package Layout (`Mobile/iOS/`):**

```text
ios/
└── Spot/
    ├── App/           (SpotApp.swift, SceneDelegate/lifecycle hooks, DI container, Info.plist)
    ├── Core/
    │   ├── Design/    (SpotTheme, Music/Studio tokens, AudioFormatBadge, MiniPlayer)
    │   ├── Utilities/ (Concurrency helpers, filename sanitizers, SHA-256 CryptoKit helpers)
    │   └── Permissions/ (SecurityScopedBookmarkManager, NSFileCoordinator wrapper)
    ├── Data/
    │   ├── Persistence/ (SwiftData @Model or Core Data NSPersistentContainer + optional FTS5)
    │   ├── Repositories/ (Library, PlayCard, Playback, SmartSort repositories)
    │   └── Scanner/     (Incremental folder enumerator, container/codec sniffer, AVAsset metadata)
    ├── Domain/
    │   ├── Models/      (AudioTrack, MusicSource, PlayCard, QueueEntry, SortPlan, DomainError)
    │   ├── Repositories/ (Swift Protocols)
    │   └── UseCases/    (ScanSource, SearchLibrary, SmartSortEngine, PlaybackUseCases)
    ├── Playback/        (Global PlaybackController, AVFoundation engine, AVAudioSession, MPRemoteCommandCenter)
    ├── Features/
    │   ├── Onboarding/
    │   ├── Home/
    │   ├── Search/
    │   ├── Library/
    │   ├── PlayCards/
    │   ├── Player/
    │   ├── TrackInfo/
    │   ├── SmartSort/
    │   └── Settings/
    └── Navigation/      (AppRouter, Tab/Floating bar host, NavigationStack, iPad SplitView)
```

### 3.2 iOS Architecture Diagram

```mermaid
flowchart TD
    APP["SpotApp (SwiftUI Scene + ScenePhase Observer)"] --> NAV["AppRouter (Tab Shell / NavigationStack / iPad SplitView)"]
    NAV --> FEAT["Feature Views + State Objects (@Observable / ObservableObject)"]
    FEAT --> DOM["Domain UseCases + Repository Protocols"]
    FEAT -->|"Observes Global State"| PB["PlaybackController (@MainActor Singleton)"]
    PB --> AVQ["AVQueuePlayer / AVAudioEngine (AVFoundation)"]
    PB --> AVS["AVAudioSession (.playback) + Interruption & Route Observers"]
    PB --> MP["MPNowPlayingInfoCenter + MPRemoteCommandCenter + AVRoutePickerView"]
    DOM --> REPO["Data Repositories"]
    REPO --> PERS["SwiftData / Core Data + FTS Index"]
    REPO --> UD["UserDefaults / AppStorage"]
    REPO --> SSB["Security-Scoped Bookmark Manager + NSFileCoordinator"]
```

### 3.3 Key iOS Technical Decisions

- **SwiftUI & Navigation:** Root container hosts `NavigationStack` per top-level destination, floating `MiniPlayer` layered cleanly above safe-area bottom insets / transparent tab overlay (`OD-06`), and `NavigationSplitView` on iPadOS regular width class. Respect Dynamic Type (`@Environment(\.dynamicTypeSize)`), `@Environment(\.accessibilityReduceMotion)`, and Home Indicator safe areas (`safeAreaInset(edge: .bottom)`).
- **State Ownership:** Application-scoped `PlaybackController` (`@MainActor` `@Observable` on iOS 17+ or `ObservableObject` on iOS 16+) is injected via SwiftUI `.environment(...)` at the app root so every screen observes one playback truth.
- **Persistence (`OD-09`):** Documented comparison in [DATABASE.md](../Architecture/DATABASE.md):
  - **SwiftData** if `iOS 17.0+` is approved, backed by `@ModelActor` for background scan batching.
  - **Core Data** if `iOS 16.0+` is required or for large 10k+ track batch imports (`NSBatchInsertRequest`).
  - Pair either with an auxiliary SQLite FTS5 index if search latency on large collections demands prefix FTS speed.
- **AVFoundation, AVAudioSession & MediaPlayer:**
  - Declare `UIBackgroundModes` -> `audio` in `Info.plist`.
  - Configure `AVAudioSession.sharedInstance().setCategory(.playback, mode: .default)` and observe `.interruptionNotification` and `.routeChangeNotification`.
  - Sync `MPNowPlayingInfoCenter` and `MPRemoteCommandCenter`; embed `AVRoutePickerView` via `UIViewRepresentable` for native AirPlay/Bluetooth output selection (`OD-17`).
- **Document Picker, Security-Scoped URLs & Bookmarks:**
  - Present SwiftUI `.fileImporter` / `UIDocumentPickerViewController` (`forOpeningContentTypes: [.folder]` for Song Space / folders, `[.audio]` for individual tracks).
  - Persist access across app launches via `url.bookmarkData(options: .minimalBookmark, ...)` (on iOS, `.minimalBookmark` is the supported API; note macOS-only `.withSecurityScope` is **not** available on iOS!).
  - Always balance `let accessed = url.startAccessingSecurityScopedResource()` with `defer { if accessed { url.stopAccessingSecurityScopedResource() } }` for scanning/metadata reads, and maintain an explicit scoped-token holder tied to the currently loaded `AVPlayerItem` during background playback.
  - Wrap file reads/moves inside `NSFileCoordinator` when interacting with Files providers / iCloud Drive, and handle stale/revoked bookmarks cleanly by marking the `MusicSource` `PERMISSION_REVOKED` without wiping database records.
- **iOS Lifecycle & Background Task Protection:** Observe `scenePhase` (`.active`, `.inactive`, `.background`). If a scan or Smart Sort runs when entering `.background`, wrap critical in-flight file operations with `UIApplication.shared.beginBackgroundTask` (or defer safely into `SortOperationJournal`) so Spot never leaves half-copied files unrecorded.
- **Error Handling & Testing:** Typed Swift `Error` enums (`SpotStorageError`, `SpotPlaybackError`, `SpotSortError`) mapped to localized user-safe recovery prompts. Testing via `XCTest` / Swift Testing (`@Test`), SwiftData/Core Data in-memory stores, `AVFoundation` mock player adapters, and `XCUITest` accessibility/UI suites ([QA.md](../Quality/QA.md)).
