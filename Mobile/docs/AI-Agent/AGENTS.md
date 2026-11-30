# Spot Mobile — Instructions & Governance for AI Coding Agents

**Document Status:** Authoritative AI Agent Execution Guide  
**Applies To:** All AI Coding Agents working on Spot Mobile (Native Android & Native iOS)  
**Cross-References:** [INDEX.md](../INDEX.md) · [RULES.md](./RULES.md) · [PROMPT.md](./PROMPT.md) · [OPEN_DECISIONS.md](../Product/OPEN_DECISIONS.md) · [GLOSSARY.md](../Product/GLOSSARY.md) · [PRD.md](../Product/PRD.md) · [MVP.md](../Product/MVP.md) · [ARCHITECTURE.md](../Architecture/ARCHITECTURE.md) · [DATABASE.md](../Architecture/DATABASE.md) · [PLAYBACK_ENGINE.md](../Architecture/PLAYBACK_ENGINE.md) · [AUDIO_COMPATIBILITY.md](../Architecture/AUDIO_COMPATIBILITY.md) · [PLATFORM_IMPLEMENTATION.md](../Platform/PLATFORM_IMPLEMENTATION.md) · [SECURITY.md](../Security/SECURITY.md) · [DESIGN.md](../UX-Design/DESIGN.md) · [SPOT_APP_FLOW.md](../UX-Design/SPOT_APP_FLOW.md) · [QA.md](../Quality/QA.md) · [DEVELOPMENT_PLAN.md](../Development/DEVELOPMENT_PLAN.md) · [RELEASE_DEPLOYMENT.md](../Development/RELEASE_DEPLOYMENT.md)

---

## 1. Project Identity

You are engineering **Spot Mobile** — an independent, offline-first, local-library music player and manager built as **two separate native mobile applications**:

- **Android:** Kotlin + Jetpack Compose + Material 3 foundation + Media3 (`ExoPlayer` / `MediaSessionService`) + Room + Preferences DataStore + SAF (`ACTION_OPEN_DOCUMENT_TREE` / `DocumentsContract`) + WorkManager.
- **iOS:** Swift + SwiftUI + `AVFoundation` (`AVQueuePlayer` / `AVAudioEngine` per `OD-18`) + `AVAudioSession` + `MediaPlayer` (`MPNowPlayingInfoCenter` / `MPRemoteCommandCenter`) + SwiftData or Core Data (per `OD-09`) + Document Picker + Security-Scoped Bookmarks + `NSFileCoordinator`.

Spot Mobile is **local, minimal, native, and user-controlled**. It is **not** Spot Desktop, **not** a streaming service, **not** a cloud music locker, and **not** a social network. No login, account creation, or internet connection is ever required to use Spot Mobile.

---

## 2. Mandatory Reading Order & Source-of-Truth Hierarchy

Before writing or modifying code, inspect the documentation in the authority order below (matching [INDEX.md](../INDEX.md)):

1. **Conflict & Decision Authority:** [OPEN_DECISIONS.md](../Product/OPEN_DECISIONS.md) (`OD-01`–`OD-20`) and [GLOSSARY.md](../Product/GLOSSARY.md). If two older drafts conflict, `OPEN_DECISIONS.md` and `GLOSSARY.md` govern.
2. **Governance & Hard Constraints:** [RULES.md](./RULES.md), [SECURITY.md](../Security/SECURITY.md), and [AUTHENTICATION_AUTHORIZATION.md](../Security/AUTHENTICATION_AUTHORIZATION.md).
3. **Product & UX Specification:** [README.md](../README.md), [PRD.md](../Product/PRD.md), [MVP.md](../Product/MVP.md), [CONTEXT.md](../Product/CONTEXT.md), [SPOT_APP_FLOW.md](../UX-Design/SPOT_APP_FLOW.md), [ONBOARDING.md](../Product/ONBOARDING.md), [USER_QUERIES.md](../Product/USER_QUERIES.md), and [DESIGN.md](../UX-Design/DESIGN.md).
4. **Architecture & Platform Contracts:** [ARCHITECTURE.md](../Architecture/ARCHITECTURE.md), [DATABASE.md](../Architecture/DATABASE.md), [PLAYBACK_ENGINE.md](../Architecture/PLAYBACK_ENGINE.md), [AUDIO_COMPATIBILITY.md](../Architecture/AUDIO_COMPATIBILITY.md), and [PLATFORM_IMPLEMENTATION.md](../Platform/PLATFORM_IMPLEMENTATION.md).
5. **Verification & Delivery:** [QA.md](../Quality/QA.md), [DEVELOPMENT_PLAN.md](../Development/DEVELOPMENT_PLAN.md), and [RELEASE_DEPLOYMENT.md](../Development/RELEASE_DEPLOYMENT.md).

> **Open Decision Rule (`OD-01`–`OD-20`):** Never silently finalize any item marked **Pending Product Owner Approval** in [OPEN_DECISIONS.md](../Product/OPEN_DECISIONS.md). If an engineering task hits an unresolved decision, program behind a clean interface/protocol boundary using the smallest reversible safe default and flag the blocking `OD-XX` ID in your report.

---

## 3. Core Engineering Mandates

### 3.1 Native Platform Restrictions
- Android **must** use Kotlin, Jetpack Compose, and native Android APIs.
- iOS **must** use Swift, SwiftUI, and native iOS APIs.
- **Strictly Forbidden:** Flutter, React Native, Kotlin Multiplatform UI, Ionic, Capacitor, WebView-based UIs, or Spot Desktop code/patterns.

### 3.2 Architecture Boundaries
- Enforce strict separation between **Presentation**, **Domain**, **Data**, **Persistence**, **Playback**, **File Access**, **Permissions**, **Navigation**, **Smart Sort**, and **Search**.
- Dependencies point **strictly inward** toward **Domain** ([ARCHITECTURE.md](../Architecture/ARCHITECTURE.md) §4).
- Presentation (`@Composable` / SwiftUI `View` / ViewModels) must **never** touch Room/SwiftData/Core Data directly, perform raw file/SAF/bookmark I/O, or instantiate an independent audio player.
- Keep **one single authoritative global playback controller** per platform ([PLAYBACK_ENGINE.md](../Architecture/PLAYBACK_ENGINE.md)).
- Keep persistence behind Repository interfaces so database engines (e.g., `OD-09`) remain isolated.

### 3.3 Design & Accessibility Requirements
- Maintain both **Spot Music** (dark, artwork-first, green accent `#1ED760`) and **Spot Studio** (light editorial, structured) using centralized semantic tokens ([DESIGN.md](../UX-Design/DESIGN.md), `OD-04`, `OD-20`). Both themes must share 100% functional parity.
- Keep the interface minimal: no cyberpunk gradients, no neon glow on format pills, no unnecessary visual noise.
- Preserve accessibility on every UI change: TalkBack / VoiceOver semantic labels, Dynamic Type / `200%` font scaling, WCAG AA contrast (`>= 4.5:1` text / `>= 3:1` controls), `48dp`/`44pt` touch targets, Reduce Motion compliance, and non-gesture button alternatives for every swipe or drag-and-drop action.

### 3.4 File-Safety Rules
1. **Library Scanning is 100% Read-Only:** Never move, rename, delete, or rewrite tags during scanning.
2. **Smart Sort is Separate & Preview-First:** Always generate a deterministic `SortPlan`, display a full preview, and require explicit user confirmation before executing any file operation.
3. **Never Silently Overwrite:** Default collision handling must stay non-destructive (`Skip` / `Keep Existing`, `OD-12`).
4. **Verify Before Delete:** On `Move`, verify destination existence and size/checksum before deleting source; record every transition in `SortOperationJournal` ([DATABASE.md](../Architecture/DATABASE.md) §4.7).
5. **Respect `OD-15` & Deletion Semantics:** Keep `MetadataOverride` in the local database separate from physical file tags (`OD-15`), and keep **Remove from Library** strictly separate from **Delete Physical File**.

### 3.5 Naming Conventions, Dependencies, Errors & Performance
- **Naming Conventions:** Use exact canonical names from [GLOSSARY.md](../Product/GLOSSARY.md): `Spot Mobile`, `Spot Music`, `Spot Studio`, `Song Space`, `Smart Sort`, `PlayCard`, `Mini Player`, `Full Player`, `Library`, `Music Source`, `Audio Track`, `Queue`, `Format Badge`. Never invent synonyms like `"Playback bar"`, `"Expanded player"`, or `"Spot Desktop"`.
- **Dependency Approval:** Prefer standard platform/Jetpack/Apple SDK capabilities. Do **not** add third-party libraries (including audio decoders per `OD-11`, third-party DB wrappers per `OD-09`, or analytics SDKs) without evaluating binary size, license compatibility, offline safety, and explicit necessity.
- **Error Handling & Privacy:** Map all platform exceptions to typed `DomainError` / Swift `Error` enums with safe, actionable recovery UI. Never log raw filesystem paths, `content://` URIs, track titles, artist names, search queries, or Local Profile names ([SECURITY.md](../Security/SECURITY.md) §4).
- **Performance:** Keep all scanning, hashing, metadata extraction, and DB writes off the main UI thread. Downsample embedded artwork, batch DB writes, use indexed/FTS queries, and process large libraries incrementally.
- **Code Quality & Documentation Maintenance:** Implement the smallest coherent change without rewriting unrelated code or duplicating business logic. Whenever implementation behavior or architecture changes, update the corresponding documentation and QA acceptance coverage ([INDEX.md](../INDEX.md) §7).

---

## 4. Mandatory 12-Step Feature Implementation Workflow

Every non-trivial feature or bug fix **must** follow this 12-step sequence cleanly:

```mermaid
flowchart LR
    S1["1. Read Docs"] --> S2["2. Inspect Code"]
    S2 --> S3["3. Map Dependencies"]
    S3 --> S4["4. Check OS Constraints"]
    S4 --> S5["5. Define Acceptance Criteria"]
    S5 --> S6["6. Plan Smallest Change"]
    S6 --> S7["7. Implement Feature"]
    S7 --> S8["8. Add Tests"]
    S8 --> S9["9. Run Tests"]
    S9 --> S10["10. Check Regressions"]
    S10 --> S11["11. Update Docs"]
    S11 --> S12["12. Report Work"]
```

1. **Read relevant docs:** Read the applicable Product, UX, Architecture, Security, Platform, and Open Decision sections before designing code.
2. **Inspect existing implementation:** Search and read the existing native codebase to understand established patterns, DI wiring, and state ownership.
3. **Identify dependencies:** Map affected modules, database entities, repositories, playback state, and cross-screen consumers.
4. **Identify platform-specific requirements:** Verify Android (`SAF`, `MediaStore`, `Media3`, foreground service, API level guards) and/or iOS (`Security-Scoped Bookmarks`, `NSFileCoordinator`, `AVAudioSession`, `AVRoutePickerView`, codec limits) constraints.
5. **Define acceptance criteria:** List exact functional, file-safety, offline, theme, and accessibility criteria (referencing [QA.md](../Quality/QA.md)).
6. **Plan smallest safe implementation:** Design a focused, modular, reversible change that respects layer boundaries and unresolved `OD-XX` interfaces.
7. **Implement feature:** Write clean, idiomatic Kotlin/Compose or Swift/SwiftUI code without duplicating logic or modifying unrelated systems.
8. **Add tests:** Write automated Unit, Domain, Repository, Migration, File-Safety, and/or UI/Accessibility tests covering happy paths, edge cases, and failure states.
9. **Run relevant tests:** Execute the build and test commands locally and observe actual pass/fail outputs.
10. **Check regressions:** Verify playback continuity, theme switching, offline behavior, read-only scan invariants, and existing test suites remain green.
11. **Update documentation:** Update affected docs, schemas, QA test matrices, or `OPEN_DECISIONS.md` notes if behavior or contracts evolved.
12. **Report completed work and known limitations:** Deliver a structured factual report (see [Section 6](#6-definition-of-done--reporting-format)).

---

## 5. Explicit Agent Prohibitions

AI coding agents **must never**:

1. **Replace working architecture without justification:** Do not tear down existing DI, Repository, Room/SwiftData, or `MediaSessionService`/`PlaybackController` architectures simply for convenience.
2. **Add dependencies without evaluation:** Never introduce oversized, network-calling, tracking, or license-risky packages (nor external audio decoders violating `OD-11`).
3. **Introduce online accounts, cloud sync, streaming, or telemetry:** Never add login walls, remote APIs, analytics SDKs, or Android `INTERNET` permission.
4. **Introduce cross-platform UI frameworks:** Never add Flutter, React Native, KMP Compose/UI sharing, Ionic, or WebView shells.
5. **Modify user music during scanning:** Never rename, move, delete, normalize, or rewrite tags during Library Scanning.
6. **Implement unapproved destructive operations:** Never implement silent file deletion, silent overwrites, `fallbackToDestructiveMigration()`, or unconfirmed Smart Sort execution.
7. **Invent undocumented behaviour:** Never fabricate product rules, design tokens, bundle IDs, or finalized answers for pending `OD-01`–`OD-20` items.
8. **Silently remove features:** Never delete or disable existing working features, accessibility controls, or release gates to make a test pass.

---

## 6. Definition of Done & Reporting Format

### 6.1 Definition of Done
A task is **Done** only when:
- [ ] All acceptance criteria and relevant [QA.md](../Quality/QA.md) test areas pass.
- [ ] Architecture boundaries, single global playback state, and native platform conventions are preserved.
- [ ] File safety, offline operation, permission handling, and log redaction ([SECURITY.md](../Security/SECURITY.md)) are verified.
- [ ] Both `Spot Music` and `Spot Studio` themes (and accessibility requirements) remain intact.
- [ ] Appropriate automated tests are added and actually executed after the final edit.
- [ ] Affected documentation is updated accurately.

### 6.2 Mandatory Agent Completion Report Format

Every completed task **must** end with this structured report. **Never claim a test passed if it was not executed.**

```markdown
## Completion Report
- **Files Changed:** (Exact file paths modified/created)
- **Features / Changes Implemented:** (Concise factual summary)
- **Architectural & Open-Decision Notes:** (Boundaries preserved, interfaces used for any pending OD-XX)
- **Tests Added / Updated:** (Exact test files and scenarios)
- **Commands & Test Results:** (Exact commands run after final edit + observed pass/fail counts; explicitly mark unexecuted checks as "Not Run")
- **Known Limitations & Remaining Work:** (Unverified real-device conditions, pending OD-XX approvals, or follow-ups)
```
