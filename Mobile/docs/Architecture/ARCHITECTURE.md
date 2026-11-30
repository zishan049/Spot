# Spot Mobile — Technical Architecture Overview

**Document Status:** Authoritative System Architecture  
**Applies To:** Spot Mobile (Native Android & Native iOS)  
**Detailed Specs:** [DATABASE.md](./DATABASE.md) · [PLAYBACK_ENGINE.md](./PLAYBACK_ENGINE.md) · [AUDIO_COMPATIBILITY.md](./AUDIO_COMPATIBILITY.md) · [PLATFORM_IMPLEMENTATION.md](../Platform/PLATFORM_IMPLEMENTATION.md) · [SECURITY.md](../Security/SECURITY.md)

---

## 1. Architectural Goals & System Boundaries

Spot Mobile is engineered around **two independent native mobile applications** (Android and iOS) sharing identical product requirements, domain concepts, and UX behaviour without any cross-platform UI runtime (Flutter, React Native, Ionic, and Capacitor are strictly forbidden).

### System Boundaries
- **Inside Scope:** Local storage indexing (authorized via OS permissions), offline metadata/artwork parsing, SQLite-backed library & FTS search, PlayCards & queue persistence, native background playback + OS lock-screen/Bluetooth integration, preview-first Smart Sort file operations, and dual-theme UI (`Spot Music` & `Spot Studio`).
- **Outside Scope:** Streaming servers, user accounts/authentication backends, cloud music storage, social graphs, remote telemetry, or desktop/web UI codebases.

### Shared Concepts vs Native Implementations

| Layer / Concern | Shared Product Contract | Native Android Implementation | Native iOS Implementation |
|---|---|---|---|
| **Presentation** | Identical screens, themes (`Spot Music`/`Spot Studio`), flows (`SPOT_APP_FLOW.md`), & a11y parity | Kotlin + Jetpack Compose + Material 3 foundation | Swift + SwiftUI + iOS HIG primitives |
| **Domain** | Identical entities (`AudioTrack`, `MusicSource`, `PlayCard`, `QueueEntry`, `SortPlan`), state machines, & safety invariants | Kotlin pure domain models, use cases, `Flow`/`Result` | Swift value types (`Sendable`), use cases, `AsyncSequence` |
| **Data & Persistence** | Relational index, operation journal, & offline-first caching ([DATABASE.md](./DATABASE.md)) | Room (SQLite + FTS) + Jetpack DataStore | SwiftData or Core Data (`OD-09`) + UserDefaults |
| **Playback** | Single global controller & canonical 7-state machine ([PLAYBACK_ENGINE.md](./PLAYBACK_ENGINE.md)) | Media3 (`ExoPlayer`) + `MediaSessionService` foreground service | `AVFoundation` (`AVQueuePlayer`/`AVAudioEngine` per `OD-18`) + `AVAudioSession` + `MediaPlayer` |
| **File Access & Permissions** | Explicit user consent, read-only scanning, verified Smart Sort | SAF (`ACTION_OPEN_DOCUMENT_TREE`) / `READ_MEDIA_AUDIO` (`OD-10`) | Document Picker + Security-Scoped URLs & Bookmarks + `NSFileCoordinator` |

---

## 2. Overall System Architecture Diagram

```mermaid
flowchart TD
    SM["Spot Mobile Product Specification"]
    SM --> AND["Android App (Kotlin + Jetpack Compose)"]
    SM --> IOS["iOS App (Swift + SwiftUI)"]

    AND --> A_UI["Presentation (Compose Screens + ViewModels)"]
    AND --> A_DOM["Domain Layer (Use Cases + Repository Contracts)"]
    AND --> A_DAT["Data & Scanner (Room + DataStore + SAF)"]
    AND --> A_PB["Global Playback (Media3 + MediaSessionService)"]

    IOS --> I_UI["Presentation (SwiftUI Views + Observable State)"]
    IOS --> I_DOM["Domain Layer (Use Cases + Repository Protocols)"]
    IOS --> I_DAT["Data & Scanner (SwiftData/CoreData + Bookmarks)"]
    IOS --> I_PB["Global Playback (AVFoundation + AVAudioSession + MediaPlayer)"]

    A_DAT --> A_FS["Android Storage & Audio Output"]
    I_DAT --> I_FS["iOS Sandbox & Security-Scoped Storage"]
    A_PB --> A_FS
    I_PB --> I_FS
```

---

## 3. Native Platform Architectures

Detailed module trees, DI strategies, and OS API bindings live in [PLATFORM_IMPLEMENTATION.md](../Platform/PLATFORM_IMPLEMENTATION.md).

### 3.1 Android Architecture

```mermaid
flowchart LR
    UI["feature/* (Compose UI + ViewModel)"] --> DOM["domain (UseCases + Interfaces)"]
    UI --> DES["core/design (SpotTheme + Components)"]
    UI --> NAV["navigation (Type-Safe Routes)"]
    PB_UI["MiniPlayer / FullPlayer"] -->|"MediaController"| PB_SVC["core/playback (MediaSessionService + ExoPlayer)"]
    DOM --> DATA["data/repository"]
    DATA --> DB["core/database (Room + FTS)"]
    DATA --> DS["core/datastore (AppPreference)"]
    DATA --> SCAN["core/scanner + core/metadata (SAF / MediaStore)"]
    DOM --> SORT["core/sorting (Smart Sort Engine + Journal)"]
    SORT --> STOR["core/storage (SAF DocumentFile / Verify)"]
    PB_SVC --> DATA
```

### 3.2 iOS Architecture

```mermaid
flowchart LR
    UI["Features/* (SwiftUI Views + ViewModels)"] --> DOM["Domain (UseCases + Protocols)"]
    UI --> DES["Core/Design (SpotTheme + Components)"]
    UI --> NAV["Navigation (TabView / NavigationStack / SplitView)"]
    PB_UI["MiniPlayer / FullPlayer"] -->|"Observes"| PB_CTRL["Playback (Global PlaybackController)"]
    PB_CTRL --> AVF["AVFoundation + AVAudioSession + MPRemoteCommandCenter"]
    DOM --> DATA["Data/Repositories"]
    DATA --> PERS["Data/Persistence (SwiftData or CoreData)"]
    DATA --> SCAN["Data/Scanner + Metadata (AVAsset + Tag Parser)"]
    DOM --> SORT["SmartSort Engine + OperationJournal"]
    SORT --> SEC["Core/Permissions (Security-Scoped Bookmarks + NSFileCoordinator)"]
    PB_CTRL --> DATA
```

---

## 4. Dependency Direction & Modularity Boundaries

Dependencies **must** point strictly inward toward `Domain`. Presentation never touches SQLite/Room/SwiftData or file streams directly; Repositories hide storage/database details; UI screens never own playback engines.

```mermaid
flowchart TD
    APP["App Entry / DI Composition Root"] --> FEAT["Presentation (Features + Navigation + Design)"]
    APP --> DATA["Data & Storage Implementations"]
    APP --> PLAY["Global Playback Service / Engine"]
    FEAT -->|"Depends Only On"| DOM["Domain Layer (Models, State Machines, UseCases, Repo Protocols)"]
    DATA -->|"Implements"| DOM
    PLAY -->|"Observes & Updates"| DOM
    STOR["OS File Access & Permissions"] --> DATA
```

---

## 5. Core Subsystem Flows

### 5.1 Read-Only Library Scanning

Scanning **strictly reads and indexes** permitted sources. It never moves, renames, deletes, or rewrites tags ([SECURITY.md](../Security/SECURITY.md)).

```mermaid
flowchart TD
    S1["User or Trigger Starts Scan"] --> S2["Validate OS Source Permissions"]
    S2 -->|"Denied / Revoked"| S_ERR["Mark Source PermissionRevoked; Keep Cached Index"]
    S2 -->|"Granted"| S3["Enumerate Audio Files Incrementally"]
    S3 --> S4["Inspect Headers (Actual Format) & Read Metadata + Artwork"]
    S4 --> S5["Upsert Library Index in Batched Transactions"]
    S5 --> S6["Reconcile Moved/Missing Files (Never Purge Silently)"]
    S6 --> S7["Record ScanSession & Display Summary"]
```

### 5.2 Preview-First Smart Sort (`OD-05`, `OD-12`)

Smart Sort is strictly decoupled from scanning and governed by `SortOperationJournal` ([DATABASE.md](./DATABASE.md)).

```mermaid
flowchart TD
    K1["User Opens Smart Sort Explicitly"] --> K2["Select Source & Destination (Song Space)"]
    K2 --> K3["Analyze Metadata & Detect Exact / Possible Duplicates"]
    K3 --> K4["Generate Deterministic SortPlan & Confidence Labels"]
    K4 --> K5["Display Preview (Source -> Destination, Conflicts, Mode)"]
    K5 --> K6{"Explicit User Confirmation?"}
    K6 -->|No| K7["Cancel Plan (Zero Files Touched)"]
    K6 -->|Yes| K8["Revalidate Source & Destination Permissions"]
    K8 --> K9["Execute Move/Copy via SortOperationJournal"]
    K9 --> K10["Verify Destination Exists & Matches Size/Checksum"]
    K10 --> K11["Finalize Source Deletion (If Move) & Update Library Index"]
    K11 --> K12["Show Completion / Partial Failure Report"]
```

### 5.3 Global Playback & Data Flow

```mermaid
flowchart LR
    U["User Tap / System Command"] --> PC["Global PlaybackController"]
    PC --> QM["QueueManager (Persist QueueEntries)"]
    PC --> ENG["Media3 / AVFoundation Engine"]
    ENG --> SYS["OS Notification / Lock Screen / Bluetooth"]
    ENG --> AUD["Audio Hardware Output"]
    PC --> ST["StateFlow / Observable PlaybackState"]
    ST --> MP["Mini Player"]
    ST --> FP["Full Player"]
    ST --> DB["PlaybackHistory & PlaybackState Table"]
```

### 5.4 Unidirectional Data Flow (State Management)

```mermaid
flowchart LR
    DB["Local DB / File Storage / PlaybackService"] -->|"Reactive Stream (Flow / AsyncSequence)"| REPO["Repositories"]
    REPO -->|"Domain Models"| VM["Screen ViewModel / State Holder"]
    VM -->|"Immutable ViewState"| VIEW["Compose / SwiftUI View"]
    VIEW -->|"User Intent"| VM
    VM -->|"Executes"| UC["Domain UseCase"]
    UC -->|"Mutates"| REPO
```

---

## 6. Cross-Cutting Concerns Summary

- **Navigation & Lifecycle:** Navigation back stacks preserve search queries (`USER_QUERIES.md`), library scroll position, and active playback across configuration changes (Android rotation/process recreation) and background suspension (iOS `ScenePhase`). See [APP_FLOW.md](../UX-Design/APP_FLOW.md) and [SPOT_APP_FLOW.md](../UX-Design/SPOT_APP_FLOW.md).
- **Offline-First & Performance:** Home, Search, Library, PlayCards, Playback, and Smart Sort work 100% offline. Large libraries (10k+ tracks) render via lazy lists/grids (`LazyColumn`/`LazyVStack`), FTS/indexed queries, and downsampled cached artwork without blocking the main thread or interrupting playback.
- **Security & Error Handling:** Untrusted file metadata and embedded artwork are sanitized and bounded against path traversal and OOM ([SECURITY.md](../Security/SECURITY.md)). Errors map to typed domain failures translated into user-friendly recovery actions (never raw stack traces).
- **Dependency Management & Testing:** Avoid bloated or cross-platform dependencies (`OD-11` governs any external audio decoder). Testing boundaries cover Domain unit tests, Repository/Migration tests, Playback/Queue state tests, File-Safety journal tests, and native UI/accessibility tests ([QA.md](../Quality/QA.md)).
