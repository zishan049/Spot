# Spot Mobile — Product Context

**Document Status:** Authoritative Product Context  
**Applies To:** Spot Mobile (Native Android & Native iOS)  
**Cross-References:** [PRD.md](./PRD.md) · [MVP.md](./MVP.md) · [GLOSSARY.md](./GLOSSARY.md) · [OPEN_DECISIONS.md](./OPEN_DECISIONS.md) · [DATABASE.md](../Architecture/DATABASE.md)

---

## 1. Project Identity & Positioning

**Spot Mobile** is an independent, offline-first, local music player and personal music library manager built specifically for listeners who own their audio files.

- **Product Statement:** *Spot should feel like Spotify if Spotify were designed specifically for people who own their music.*
- **Core Product Philosophy:** *Hide complexity. Expose control. Protect the user's files. Keep playback effortless.*
- **Tagline:** *Your music. Your device. Nothing else.*

### Independence & Non-Goals

Spot Mobile is an independent mobile product. It is **not**:
- A Spotify client or wrapper around any streaming catalog.
- A desktop application (Spot Desktop is a separate product and codebase) or a web application.
- A replacement for or module inside Composer, SyncD, or Mage (taking only conceptual inspiration from local file-organization workflows).
- A social network, podcast/audiobook app, DAW, or ad-supported recommendation engine.
- A cross-platform JavaScript/Dart UI runtime (Flutter, React Native, Ionic, Capacitor are explicitly prohibited).

---

## 2. Core Product Decisions

| Decision Area | Confirmed Direction | Authority / Reference |
|---|---|---|
| **Product Scope** | Spot Mobile (Android + iOS native apps) | [PRD.md](./PRD.md) |
| **Android Stack** | Kotlin + Jetpack Compose + Media3 + MediaSession + Room + DataStore + SAF + WorkManager (where appropriate) | [PLATFORM_IMPLEMENTATION.md](../Platform/PLATFORM_IMPLEMENTATION.md) |
| **iOS Stack** | Swift + SwiftUI + AVFoundation + AVAudioSession + MediaPlayer + SwiftData or Core Data ([OD-09](./OPEN_DECISIONS.md#od-09-ios-persistence-framework-swiftdata-vs-core-data)) + Document Picker / Security-Scoped Bookmarks | [PLATFORM_IMPLEMENTATION.md](../Platform/PLATFORM_IMPLEMENTATION.md) |
| **Architecture** | Two independent native implementations sharing product behaviour, terminology, and domain concepts | [ARCHITECTURE.md](../Architecture/ARCHITECTURE.md) |
| **Product Model** | Local-first, offline-first, zero mandatory account, zero cloud music database | [AUTHENTICATION_AUTHORIZATION.md](../Security/AUTHENTICATION_AUTHORIZATION.md) |
| **Visual Identity** | Two full-parity themes: **Spot Music** (dark, artwork-first, green accent) and **Spot Studio** (light, editorial, structured) | [DESIGN.md](../UX-Design/DESIGN.md) |
| **Playlists / Collections** | **PlayCards** (supporting synchronized list and card presentations without data duplication) | [OD-02](./OPEN_DECISIONS.md#od-02-playcard-vs-playlist-terminology-and-data-model) |
| **Music Organization** | Read-only **Library Scanning** strictly separated from preview-first **Smart Sort** | [SECURITY.md](../Security/SECURITY.md) |
| **File Safety** | No silent move, rename, deletion, tag rewrite, or overwrite | [RULES.md](../AI-Agent/RULES.md) |

---

## 3. Shared Conceptual Domain Model

Both Android and iOS must implement consistent domain concepts and behaviours. Platform persistence schemas (Room tables vs SwiftData/Core Data entities) are specified in detail in [DATABASE.md](../Architecture/DATABASE.md).

### Core Domain Entities

1. **`AudioTrack`:** Represents one indexed audio file in the Library Index (`id`, `sourceId`, `sourceLocator` / URI / bookmark reference, `title`, `artist`, `album`, `albumArtist`, `genre`, `trackNumber`, `discNumber`, `year`, `durationMs`, `artworkReference`, `detectedFormat`, `containerFormat`, `codecName`, `bitrateKbps`, `sampleRateHz`, `bitDepth`, `channelCount`, `fileSizeBytes`, `contentHash`, `availabilityStatus`, `metadataStatus`, `dateAdded`, `lastModified`, `lastScannedAt`). Missing tags never exclude a valid audio file from the Library; safe fallback labels are computed for display without mutating physical files.
2. **`MusicSource` / `SongSpace`:** Represents a user-authorized storage root/folder (`id`, `displayName`, `sourceRole` [`SONG_SPACE` vs `SECONDARY_SOURCE` per `OD-01`], `platformUriOrBookmark`, `permissionStatus`, `lastScannedAt`, `trackCount`).
3. **`Album` & `Artist`:** Normalized browsing groupings derived from indexed `AudioTrack` metadata (honoring `AlbumArtist` fallback to `Artist` and safely grouping unknown tags under explicit `Unknown Artist` / `Unknown Album` buckets).
4. **`PlayCard` (and Playlist Presentation):** Represents a user-created collection of tracks (`id`, `name`, `description`, `artworkMode` [`CUSTOM`, `FIRST_TRACK`, `COLLAGE_4`], `artworkReference`, `preferredViewMode` [`LIST`, `CARD`], `createdAt`, `updatedAt`) linked via ordered `PlayCardEntry` items (`id`, `playCardId`, `trackId`, `position`, `addedAt`). Switching between List and Card presentations operates on the exact same collection record.
5. **`QueueEntry` & `PlaybackState`:** Represents the persistent global playback queue (`id`, `trackId`, `originalPosition`, `shuffledPosition`, `addedAt`) and active session state (`currentEntryId`, `positionMs`, `playbackStatus`, `shuffleEnabled`, `repeatMode`, `updatedAt`), completely decoupled from UI screen lifecycles ([PLAYBACK_ENGINE.md](../Architecture/PLAYBACK_ENGINE.md)).
6. **`ScanSession`:** Represents one read-only scanning execution (`id`, `sourceId`, `startedAt`, `completedAt`, `status`, `filesEnumerated`, `tracksAdded`, `tracksUpdated`, `tracksMissing`, `errorCount`, `errorSummary`).
7. **`SortPlan` & `SortOperationJournal`:** Represents a Smart Sort analysis and transaction-aware file organization plan (`id`, `sourceId`, `destinationRootId`, `operationMode` [`MOVE` vs `COPY`], `templateId`, `reviewStatus`, `executionStatus`, `createdAt`, `completedAt`) plus per-file journal rows (`id`, `sortPlanId`, `trackId`, `sourceLocator`, `destinationLocator`, `confidenceLevel`, `duplicateStatus`, `conflictResolution`, `operationStatus` [`PROPOSED`, `APPROVED`, `COPYING`, `VERIFIED`, `COMPLETED`, `FAILED`, `SKIPPED`, `ROLLED_BACK`]).
8. **`AppPreference`:** Local user preferences (`activeTheme`, `defaultLibraryView`, `centerPlusAction`, `playbackResumeEnabled`, `audioFocusBehavior`, `dynamicPlayerBackgroundEnabled`, `hapticsEnabled`, `reducedMotionOverride`, `smartSortPreferences`, plus optional `LocalProfile` display name/avatar per `OD-03`).
9. **Conditional P1/P2 Entities (See [DATABASE.md](../Architecture/DATABASE.md) & [OPEN_DECISIONS.md](./OPEN_DECISIONS.md)):** `SearchHistoryEntry`, `PlaybackHistoryEntry`, `LyricsReference`, `MetadataOverride` ([OD-15](./OPEN_DECISIONS.md#od-15-metadata-editing-scope-local-db-vs-physical-file-tags)).

---

## 4. Platform Divergence Contract

Android and iOS share identical **product rules, user journeys, terminology, and acceptance criteria**, while embracing **native technical differences**:

| Capability | Android Native Path | iOS Native Path | Shared Guarantee |
|---|---|---|---|
| **UI & Layout** | Jetpack Compose + Material 3 foundation customized with Spot tokens; edge-to-edge insets; 48dp min touch targets; WindowSizeClass | SwiftUI + iOS HIG primitives customized with Spot tokens; Dynamic Type; safe areas; 44pt min touch targets; Size Classes | Identical feature parity, Spot Music & Spot Studio themes |
| **File & Folder Access** | SAF (`ACTION_OPEN_DOCUMENT_TREE` / `ACTION_OPEN_DOCUMENT`) + `takePersistableUriPermission`; optional `READ_MEDIA_AUDIO` (`OD-10`) | `.fileImporter` / `UIDocumentPickerViewController` + Security-Scoped URLs & persistent Bookmarks + `NSFileCoordinator` | Explicit user consent, zero silent file mutation |
| **Playback Engine** | Media3 (`ExoPlayer`) + `MediaSessionService` foreground service + `AudioManager` focus + `ACTION_AUDIO_BECOMING_NOISY` | `AVFoundation` (`AVQueuePlayer` / `AVAudioEngine` per `OD-18`) + `AVAudioSession` (`.playback`) + `UIBackgroundModes: audio` | Single global engine, background & lock-screen playback |
| **System Media Controls** | `MediaSession` + media notification + Quick Settings + Bluetooth AVRCP | `MPNowPlayingInfoCenter` + `MPRemoteCommandCenter` + Control Center + Lock Screen + Bluetooth | Controls reflect exact global `PlaybackState` |
| **Audio Output Routing** | `MediaRouter2` / System Output Switcher / `AudioDeviceInfo` | `AVRoutePickerView` (AirPlay / Bluetooth system sheet) + `AVAudioSession.currentRoute` | Honest system-native route handling (`OD-17`) |
| **Local Persistence** | Room (SQLite + FTS4/FTS5) + Preferences DataStore | SwiftData (iOS 17+) or Core Data (iOS 16+) (`OD-09`) + UserDefaults/AppStorage | Atomic transactions, migration paths, offline reliability |

---

## 5. Implementation Principles & Unresolved Decisions

1. **Purpose-Driven Scope:** Never add a feature (such as social feeds, podcasts, streaming catalogs, or cloud sync) merely because competing music players have it. Every addition must serve local-first listening and personal collection control.
2. **Auditability Over Assumptions:** All unresolved choices (minimum OS versions, SwiftData vs Core Data, Song Space vs Track Workspace naming, PlayCard vs Playlist naming, Move vs Copy default, native-only vs external codec extensions, lyrics/metadata editing scope, and design token finalization) are formally tracked in [OPEN_DECISIONS.md](./OPEN_DECISIONS.md).
3. **Read-Only Scanning vs Smart Sort:** Under no circumstances may library scanning trigger Smart Sort file operations automatically.
