# Spot Mobile — Engineering & Governance Rules

**Document Status:** Authoritative Project-Wide Engineering Rules  
**Applies To:** Spot Mobile (Native Android & Native iOS)  
**Cross-References:** [INDEX.md](../INDEX.md) · [AGENTS.md](./AGENTS.md) · [PROMPT.md](./PROMPT.md) · [GLOSSARY.md](../Product/GLOSSARY.md) · [OPEN_DECISIONS.md](../Product/OPEN_DECISIONS.md) · [ARCHITECTURE.md](../Architecture/ARCHITECTURE.md) · [DATABASE.md](../Architecture/DATABASE.md) · [PLAYBACK_ENGINE.md](../Architecture/PLAYBACK_ENGINE.md) · [AUDIO_COMPATIBILITY.md](../Architecture/AUDIO_COMPATIBILITY.md) · [SECURITY.md](../Security/SECURITY.md) · [DESIGN.md](../UX-Design/DESIGN.md) · [QA.md](../Quality/QA.md)

---

Every human engineer and AI coding agent contributing to Spot Mobile **must** obey all rules across the five categories below. Violations are treated as release blockers under [QA.md](../Quality/QA.md) §6.

---

## 1. Product Rules

1. **Offline-First & Local-Only:** All core capabilities (onboarding, scanning, search, playback, PlayCards, Smart Sort, theme switching) must execute 100% offline with zero network calls ([SECURITY.md](../Security/SECURITY.md) §1).
2. **Zero Mandatory Accounts & Zero Telemetry:** Never introduce user registration, login, cloud music libraries, social features, analytics SDKs, ad trackers, or unapproved Android `INTERNET` permissions. Optional `Local Profile` (`OD-03`) must remain strictly on-device and optional.
3. **Strict Product Scope:** These specifications govern **Spot Mobile** only. Do not import Spot Desktop assumptions, desktop window layouts, or unapproved streaming concepts.
4. **Canonical Terminology:** Use the exact definitions in [GLOSSARY.md](../Product/GLOSSARY.md) across code symbols, documentation, and UI copy (`Spot Mobile`, `Spot Music`, `Spot Studio`, `Song Space`, `Smart Sort`, `PlayCard`, `Mini Player`, `Full Player`, `Library`, `Music Source`, `Audio Track`, `Queue`, `Format Badge`).
5. **Open Decisions Discipline (`OD-01`–`OD-20`):** Never treat an unapproved recommendation in [OPEN_DECISIONS.md](../Product/OPEN_DECISIONS.md) as final product truth. Isolate unresolved decisions behind clean abstractions until approved.
6. **Honest Audio & Metadata Representation:** Never fabricate missing lyrics, credits, bit depth (omit for lossy codecs), or lossless badges. On iOS under native-only `OD-11` Option 1, report `.ogg` and Ogg-`.opus` honestly as `UNSUPPORTED_FORMAT` rather than silently failing or misleading the user.
7. **Cross-Platform Behavioural Parity:** Android and iOS must deliver equivalent features, state machines, workflows, and safety guarantees while using authentic native OS mechanisms for navigation, permissions, storage, background audio, and system controls.

---

## 2. Architecture Rules

1. **Native-Only Stack:**
   - **Android:** Kotlin + Jetpack Compose + Media3 + Room + DataStore + SAF + WorkManager.
   - **iOS:** Swift + SwiftUI + `AVFoundation` + `AVAudioSession` + `MediaPlayer` + SwiftData or Core Data (`OD-09`) + Document Picker + Security-Scoped Bookmarks.
   - Cross-platform UI frameworks (Flutter, React Native, Ionic, Capacitor, WebView apps) are strictly forbidden.
2. **Inward Dependency Rule:** Separate Presentation, Domain, Data, Persistence, Playback, File Access, Permissions, Navigation, Smart Sort, and Search. Dependencies must point strictly inward toward Domain ([ARCHITECTURE.md](../Architecture/ARCHITECTURE.md) §4).
3. **Single Authoritative Playback Controller:** Each platform runs exactly one centralized playback controller/service (`SpotMediaSessionService` on Android; `@MainActor PlaybackController` on iOS). UI screens and ViewModels must observe state and dispatch intents — never own separate `ExoPlayer` or `AVPlayer` instances.
4. **UI-Lifecycle Independence:** Screen navigation, tab switching, collapsing Full Player, device rotation, and app backgrounding must never stop, restart, or corrupt active playback or Queue state.
5. **Repository Boundary:** All database queries, FTS search, and storage access must sit behind Domain repository interfaces. Compose `@Composable` functions and SwiftUI `View` structs must never access SQLite/Room/SwiftData/Core Data or raw filesystem APIs directly.
6. **Swappable Boundaries for Pending Decisions:** Keep iOS persistence (`SwiftData` vs `Core Data`, `OD-09`) behind Repository protocols and iOS audio engine (`AVQueuePlayer` vs `AVAudioEngine`, `OD-18`) behind `PlaybackEngineProtocol`.
7. **Avoid Duplicated Business Logic:** Never duplicate queue sorting, path sanitization, format classification, or Smart Sort planning logic across multiple screens or ViewModels within the same platform.

---

## 3. File Safety Rules

1. **Read-Only Library Scanning:** Library Scanning must **never** move, rename, delete, normalize, or modify physical audio files or embedded tags.
2. **Smart Sort Isolation & Preview-First Gate:** Smart Sort must remain strictly separate from scanning, must always produce a deterministic `SortPlan` preview (source, destination, duplicates, collisions, mode), and must require explicit user confirmation before touching any file.
3. **Never Silently Overwrite:** Existing destination files must never be silently overwritten. Default collision policy must remain non-destructive (`Skip` / `Keep Existing`, `OD-12`).
4. **Verified Moves & Crash-Safe Journaling:** Because OS storage providers are not atomically transactional across roots, cross-volume/provider `Move` must execute `Copy -> Verify Existence & Size/Checksum -> Delete Source` and record every state transition in `SortOperationJournal` ([DATABASE.md](../Architecture/DATABASE.md) §4.7).
5. **`Remove from Library` vs `Delete Physical File` Distinction:**
   - **Remove from Library** deletes only local database index / PlayCard references and leaves the physical audio file untouched.
   - **Delete Physical File** requires explicit destructive confirmation, never executes silently or as part of PlayCard deletion, and verifies OS removal before updating the Library Index.
6. **Metadata Editing Scope (`OD-15`):** User metadata edits must write to Spot's local `MetadataOverride` table (`OD-15` Option 1) and must **never** rewrite embedded ID3/FLAC/MP4 file tags unless explicit product approval, approved tag-writing library verification, and opt-in user confirmation are established.
7. **Path Traversal & Symlink Containment:** Sanitize all tag-derived destination path segments (`/` , `\`, `..`, null bytes, control chars, OS-reserved names like `CON`/`PRN`), never follow symlinks outside authorized `MusicSource` boundaries, and verify resolved destinations remain strictly inside the authorized root.
8. **Never Silently Purge Unavailable Libraries:** If permissions are revoked or an SD card/file is missing, mark `MusicSource` / `AudioTrack` status (`PERMISSION_REVOKED`, `MISSING`, `UNREADABLE`) and preserve PlayCards, overrides, and playback history.

---

## 4. UI Rules

1. **Dual-Theme Parity:** Both `Spot Music` (dark) and `Spot Studio` (light editorial) must use centralized semantic design tokens ([DESIGN.md](../UX-Design/DESIGN.md), `OD-04`, `OD-20`), expose identical functionality, and switch cleanly without resetting playback, queue, or navigation.
2. **Restraint & Visual Clarity:** Prioritize album artwork and clear metadata typography. Avoid excessive decoration, neon glows, unrequested gradients, or visual noise; reserve the green accent (`#1ED760` in Spot Music) for intentional primary highlights.
3. **Truthful & Accessible Format Badges (`OD-19`):** `AudioFormatBadge` must display the stream/header-detected format (`FLAC`, `ALAC`, `MP3`, `AAC`, `WAV`, `OPUS`, `OGG`, `AIFF`) in a compact high-contrast pill, never misrepresenting lossy files as lossless, and expose full spoken accessibility labels.
4. **Navigation & Persistent Chrome:** Keep the bottom navigation bar transparent/visually integrated (`OD-06`), coordinate the collapsing Home Search Pill smoothly without layout jumps (`OD-07`), keep Mini Player cleanly anchored above safe areas, and respect system insets / Dynamic Island / gesture bars.
5. **Mandatory Accessibility Compliance:**
   - Complete TalkBack (Android) and VoiceOver (iOS) labels, traits, and logical focus order.
   - Full support for Dynamic Type and `200%` font scaling without text clipping or overlap.
   - WCAG AA contrast (`>= 4.5:1` normal text; `>= 3:1` large text and interactive icons) across both themes.
   - Minimum `48dp` (Android) / `44pt` (iOS) touch targets.
   - Respect Reduce Motion settings and provide accessible button/action alternatives for every swipe or drag-and-drop gesture.

---

## 5. Development Rules

1. **Prioritize Maintainability & Minimal Diffs:** Write clean, readable, self-documenting code. Avoid premature optimization, unnecessary abstractions, and unrelated rewrites.
2. **Dependency Discipline:** Reject bloated dependencies; vet every proposed library for offline integrity, binary size, maintenance health, and license compatibility.
3. **Explicit Typed Errors & Log Redaction:** Never swallow exceptions silently or expose raw stack traces in UI. Map failures to typed `DomainError` / Swift `Error` values, and redact all filesystem paths, URIs, track titles, artist names, search queries, and profile names from logs ([SECURITY.md](../Security/SECURITY.md) §4).
4. **Performance Hygiene:**
   - Never decode full-resolution artwork simultaneously or execute disk/DB I/O on the main thread.
   - Cap embedded artwork payload reads (e.g., 16–20 MB guard) and downsample to target bounds to prevent OOM crashes.
   - Process large scans incrementally in bounded transactions and query local libraries through indexed / FTS tables.
5. **Non-Destructive Database Evolution:** Every schema change requires an explicit versioned migration and automated migration test ([QA.md](../Quality/QA.md) §2 #5). `fallbackToDestructiveMigration()` is strictly forbidden in production builds.
6. **Mandatory Testing & Honest Reporting:** Every logic, persistence, playback, UI, or file-safety change must include corresponding automated tests and regression checks. Never claim a test passed unless it was actually executed after the final edit ([AGENTS.md](./AGENTS.md) §6).
7. **Documentation Synchronization:** Whenever implementation or platform constraints evolve, update the relevant architecture, QA, and open-decision documentation alongside the code ([INDEX.md](../INDEX.md) §7).
