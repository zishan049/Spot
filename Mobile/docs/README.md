# Spot Mobile — Documentation Suite

> **Your music. Your device. Nothing else.**  
> *Spot should feel like Spotify if Spotify were designed specifically for people who own their music.*

**Spot Mobile** is an independent, offline-first, local music player and personal library manager built as **two separate native mobile applications** for **Android** and **iOS**.

➡️ **Start Navigating:** Open the complete catalog, reading orders, authority hierarchy, and feature consistency matrix in **[INDEX.md](./INDEX.md)**.

---

## 1. Product Philosophy

> **Hide complexity. Expose control. Protect the user's files. Keep playback effortless.**

1. **Local-First & Ownership:** The user's personal audio collection on device storage is the center of the product — never a streaming catalog.
2. **100% Offline Core:** Onboarding, scanning, local search, PlayCards, playback, background controls, Smart Sort, and themes work with zero internet access and **no user account**.
3. **File Safety Above All:** Read-only Library Scanning is strictly separated from explicit, preview-first **Smart Sort** organization. Spot never silently moves, deletes, overwrites, or rewrites tags on user audio files.
4. **Native Excellence:** Android and iOS each deliver authentic platform idioms rather than a lowest-common-denominator cross-platform UI shell.

---

## 2. Platform Architecture & Technology Stacks

Cross-platform UI runtimes (Flutter, React Native, Ionic, Capacitor, WebView shells) are strictly prohibited.

| Platform | Language & UI | Playback & System Controls | Local Persistence & File Access | Detailed Plan |
|---|---|---|---|---|
| **Android** | **Kotlin** + **Jetpack Compose** (Material 3 foundation customized with Spot tokens) | **Media3 (`ExoPlayer`)** + **`MediaSessionService`** + `AudioFocus` + `ACTION_AUDIO_BECOMING_NOISY` | **Room** (SQLite + FTS4/5) + **DataStore** + **SAF** (`OpenDocumentTree` / `DocumentsContract`) + optional `MediaStore` (`OD-10`) + **WorkManager** | [PLATFORM_IMPLEMENTATION.md](./Platform/PLATFORM_IMPLEMENTATION.md) |
| **iOS** | **Swift** + **SwiftUI** (HIG primitives customized with Spot tokens) | **`AVFoundation`** (`AVQueuePlayer`/`AVAudioEngine`) + **`AVAudioSession`** + **`MediaPlayer`** (`MPNowPlayingInfoCenter`, `MPRemoteCommandCenter`) + `AVRoutePickerView` | **SwiftData or Core Data** (`OD-09`) + `UserDefaults` + **Document Picker** + **Security-Scoped Bookmarks** + `NSFileCoordinator` | [PLATFORM_IMPLEMENTATION.md](./Platform/PLATFORM_IMPLEMENTATION.md) |

---

## 3. Core Capabilities Overview

- **Home & Collapsing Search Pill:** Quick access to Recently Played, Recently Added, PlayCards, Artists, and Albums ([SPOT_APP_FLOW.md](./UX-Design/SPOT_APP_FLOW.md) `#14`–`#20`).
- **Offline FTS Search:** Sub-100ms local search across tracks, artists, albums, PlayCards, genres, folders, and detected audio formats ([USER_QUERIES.md](./Product/USER_QUERIES.md)).
- **Library & Honest Format Badges:** Browse Songs, Albums, Artists, PlayCards, Genres, Folders, and Formats in List or Grid layouts with stream-detected `AudioFormatBadge` pills (`FLAC`, `ALAC`, `MP3`, `AAC`, `WAV`, `OPUS`, `OGG`, `AIFF`) ([AUDIO_COMPATIBILITY.md](./Architecture/AUDIO_COMPATIBILITY.md)).
- **Global Mini Player & Full Player:** Single authoritative playback controller and Queue shared across Mini Player, Full Player, Lock Screen, Notifications/Control Center, and Bluetooth/headset remotes ([PLAYBACK_ENGINE.md](./Architecture/PLAYBACK_ENGINE.md)).
- **PlayCards:** Personal playlists/collections supporting synchronized List and Card presentations without duplicating data (`OD-02`).
- **Song Space & Smart Sort:** User-authorized music workspace (`OD-01`) paired with preview-first, duplicate-aware, journal-verified Smart Sort organization (`OD-05`, `OD-12`, `OD-13`).
- **Settings & Dual Themes:** Grouped local settings including live switching between **Spot Music** and **Spot Studio** without interrupting playback.

---

## 4. Two Cohesive Visual Themes

Both themes share **100% functional parity** and live-switch without resetting playback, queue, search, or navigation ([DESIGN.md](./UX-Design/DESIGN.md)):

- **Theme 01 — Spot Music:** Dark, immersive, artwork-first listening interface (`#0B0B0B` / `#171717`, green accent `#1ED760`, crisp white hierarchy).
- **Theme 02 — Spot Studio:** Light, editorial, structured library-management theme (`#F5F5F2` / `#FFFFFF`, ink accent `#111111`, hairline `#D9D9D6` borders, high information density).

---

## 5. Architecture, Safety & Current Development Status

### Architecture Summary
Spot enforces strict inward dependencies toward **Domain** (`Presentation -> Domain <- Data/Playback`) ([ARCHITECTURE.md](./Architecture/ARCHITECTURE.md)). Local state, FTS indexes, and Smart Sort crash-recovery journals (`SortOperationJournal`) are defined in [DATABASE.md](./Architecture/DATABASE.md), while OS security boundaries and threat mitigations live in [SECURITY.md](./Security/SECURITY.md) and [AUTHENTICATION_AUTHORIZATION.md](./Security/AUTHENTICATION_AUTHORIZATION.md).

### Current Development Status
> **Documentation Complete — Native Implementation Not Started:**  
> This documentation package (`Mobile/docs/`) is complete and implementation-ready, subject to resolving the open product items in [OPEN_DECISIONS.md](./Product/OPEN_DECISIONS.md). Inspection of `Mobile/Android` and `Mobile/iOS` confirms **no native application source code has been implemented yet**. Never claim an unbuilt feature is implemented.

### MVP Summary & Non-Negotiable Safety Principles
- **MVP Focus (`P0`):** Rock-solid onboarding, read-only scanning, offline playback, Queue, background/lock-screen controls, Search, Library, Playlists/PlayCards, Format Badges, and Settings ([MVP.md](./Product/MVP.md), [QA.md](./Quality/QA.md)).
- **Critical Safety Rules ([RULES.md](./AI-Agent/RULES.md)):**
  1. Scanning is strictly read-only.
  2. Smart Sort requires preview + explicit confirmation + `SortOperationJournal` verification (never silent overwrite).
  3. `Remove from Library` never deletes physical files; `Delete Physical File` requires explicit destructive confirmation.
  4. Metadata edits default to local `MetadataOverride` (`OD-15`).
  5. Zero mandatory accounts or network dependencies.

---

## 6. Documentation Navigation & Open Decisions

- **Full Package Index & Reading Orders:** [INDEX.md](./INDEX.md)
- **Product Requirements & MVP Scope:** [Product/PRD.md](./Product/PRD.md) · [Product/MVP.md](./Product/MVP.md) · [Product/GLOSSARY.md](./Product/GLOSSARY.md)
- **Unresolved Product Decisions (`OD-01`–`OD-20`):** [Product/OPEN_DECISIONS.md](./Product/OPEN_DECISIONS.md) — *Review before Phase 1/Phase 5 coding!*
- **Detailed Flows & Design System:** [UX-Design/SPOT_APP_FLOW.md](./UX-Design/SPOT_APP_FLOW.md) · [UX-Design/DESIGN.md](./UX-Design/DESIGN.md)
- **Engineering & AI Agent Handoff:** [Architecture/ARCHITECTURE.md](./Architecture/ARCHITECTURE.md) · [Platform/PLATFORM_IMPLEMENTATION.md](./Platform/PLATFORM_IMPLEMENTATION.md) · [AI-Agent/AGENTS.md](./AI-Agent/AGENTS.md) · [AI-Agent/PROMPT.md](./AI-Agent/PROMPT.md)
