# Spot Mobile — Implementation Roadmap & Development Plan

**Document Status:** Authoritative Phased Delivery Roadmap  
**Applies To:** Spot Mobile (Native Android & Native iOS — Independent Build Tracks)  
**Cross-References:** [MVP.md](../Product/MVP.md) · [PRD.md](../Product/PRD.md) · [PLATFORM_IMPLEMENTATION.md](../Platform/PLATFORM_IMPLEMENTATION.md) · [QA.md](../Quality/QA.md) · [RELEASE_DEPLOYMENT.md](./RELEASE_DEPLOYMENT.md) · [OPEN_DECISIONS.md](../Product/OPEN_DECISIONS.md)

---

## 1. Execution & Parallelism Principles

1. **Independent Platform Tracks:** Android (Kotlin) and iOS (Swift) share product milestones, acceptance criteria, and schemas, **but build and ship completely independently**. Neither platform blocks the other's build or CI.
2. **Safety-Gated Sequencing:** Phase 5 (**Smart Sort**) **must not** begin implementation until file-access boundaries ([SECURITY.md](../Security/SECURITY.md)), operation semantics ([OD-12](../Product/OPEN_DECISIONS.md#od-12-smart-sort-operation-semantics-templates-and-collision-policy)), duplicate rules (`OD-13`), and `SortOperationJournal` ([DATABASE.md](../Architecture/DATABASE.md)) are formally signed off.
3. **Foundations Before Polish:** Core playback, persistence, and read-only storage stability come before dynamic visuals or P1 enhancements.

```mermaid
flowchart LR
    P1["Phase 1: Foundation"] --> P2["Phase 2: Music Library"]
    P1 --> P3["Phase 3: Playback Engine"]
    P2 --> P4["Phase 4: Library Experience"]
    P3 --> P4
    P2 --> P5["Phase 5: Smart Sort (Gated on Safety & OD-12)"]
    P4 --> P6["Phase 6: Polish & A11y"]
    P5 --> P6
    P6 --> P7["Phase 7: Testing & Release"]
```

*(Notice Phases 2 and 3 can execute largely in parallel once Phase 1 foundation models and storage access interfaces exist!)*

---

## 2. Phase Breakdown

### Phase 1: Foundation

- **Deliverables:** Native Android and iOS project skeletons, CI build pipelines, design token theme system (`Spot Music` & `Spot Studio` parity per `OD-04`/`OD-20`), navigation shells, persistence layer (`Room` + `DataStore` / `SwiftData` or `Core Data` per `OD-09`), and pure Domain entities/interfaces.
- **Dependencies:** `OD-06`, `OD-08`, `OD-09`, `OD-20`.
- **Implementation Order:** Domain models & repository contracts -> Design tokens & `SpotTheme` -> Persistence schema v1 -> Navigation shell -> DI composition root.
- **Shared Tasks:** Finalize entity contracts, confirm minimum OS targets, approve baseline tokens.
- **Android Tasks:** Gradle setup, Compose `SpotTheme`, Navigation Compose type-safe routes, Room DB v1 + DataStore, Hilt/AppContainer setup.
- **iOS Tasks:** Xcode/SwiftPM targets, SwiftUI `SpotTheme`, NavigationStack/Tab shell (`OD-06`), SwiftData/Core Data container v1 (`OD-09`), UserDefaults wrapper.
- **Test Requirements:** Domain unit tests, DB initialization & schema v1 tests, Theme token parity snapshot/UI check.
- **Acceptance & Exit Criteria:** Both apps compile cleanly on CI (`debug` + `release`), switch between Spot Music & Spot Studio cleanly with zero crashes, and pass DB v1 creation tests.

---

### Phase 2: Music Library (Read-Only Core)

- **Deliverables:** Onboarding flow (`ONBOARDING.md`), OS source selection & permission recovery, incremental read-only scanner, stream/container format sniffer (`AUDIO_COMPATIBILITY.md`), metadata & artwork extraction, Library Index + FTS setup, Home/Library browsing scaffolds, and `AudioFormatBadge`.
- **Dependencies:** Phase 1, `OD-01`, `OD-03`, `OD-10`, `OD-11`, `OD-19`.
- **Implementation Order:** Permission/Source manager -> Format sniffer & metadata parser -> Read-only scanner & batched index writer -> Reconciliation logic -> Library list/grid & Format Badges.
- **Shared Tasks:** Verify missing-tag fallbacks, duplicate-record avoidance, and format detection truth table.
- **Android Tasks:** SAF `OpenDocumentTree` + `takePersistableUriPermission` (+ optional `MediaStore` per `OD-10`), fast `DocumentsContract` cursor enumerator, Room FTS4/5 table, Coil custom embedded-art fetcher.
- **iOS Tasks:** `.fileImporter` folder/file picker + `.minimalBookmark` persistence + `NSFileCoordinator`, balanced `startAccessingSecurityScopedResource` wrapper, `AVAsset` + header sniffer, explicit `.ogg` unsupported handling (`OD-11`).
- **Test Requirements:** Read-only invariant test (file hashes/timestamps unchanged post-scan), corrupt/oversized `APIC` OOM guard tests, permission denial/revocation recovery tests, 1,000+ file scan benchmark.
- **Acceptance & Exit Criteria:** Scanner indexes real folders offline without mutating files, survives missing metadata & permission revocation, and displays accurate Format Badges.

---

### Phase 3: Playback Engine & System Integration

*(Can develop in parallel with late Phase 2 using mock/sample track URIs)*
- **Deliverables:** Centralized global `PlaybackController`, `QueueManager`, `PlaybackState` persistence/restoration, `Mini Player`, `Full Player`, `Queue` bottom sheet, background playback, lock-screen/notification controls, headphone/Bluetooth & interruption handling, output route trigger (`OD-17`).
- **Dependencies:** Phase 1 (`PlaybackState`/`QueueEntry` models), `OD-17`, `OD-18`.
- **Implementation Order:** Playback state machine & QueueManager -> Platform audio engine adapter -> Background service/audio session + system controls -> Mini Player & Full Player UI -> Interruption/error recovery.
- **Shared Tasks:** State machine transition matrix, Shuffle-preserving-active-track logic, Repeat `OFF`/`ALL`/`ONE`, Previous 3s threshold, Queue mutations (`Play Now`, `Play Next`, `Add to Queue`, reorder).
- **Android Tasks:** Media3 `ExoPlayer`, `SpotMediaSessionService` foreground service, `MediaController` singleton bridge, `AudioFocus` + `ACTION_AUDIO_BECOMING_NOISY`, notification channel.
- **iOS Tasks:** `AVQueuePlayer` (or `AVAudioEngine` per `OD-18`), `AVAudioSession` `.playback`, `UIBackgroundModes: audio`, `MPNowPlayingInfoCenter` + `MPRemoteCommandCenter`, interruption & route-change observers, `AVRoutePickerView`.
- **Test Requirements:** State-machine unit tests, queue invariant tests, interruption/headphone-unplug tests, UI lifecycle/rotation playback continuity tests.
- **Acceptance & Exit Criteria:** Audio plays continuously across navigation, screen rotation, backgrounding, and lock screen without UI-owned player instances.

---

### Phase 4: Library Experience (Home, Search, PlayCards & Track Details)

- **Deliverables:** Polished Home screen (Recently Played, Recently Added, collapsing Search Pill per `OD-07`), full offline Search + Recent Searches + category filters, PlayCards CRUD + synchronized List/Card views (`OD-02`), Track Context Menu (`Remove from Library` vs `Delete Physical File`), and Track Information / Song Space workspace (`OD-01`), plus P1 hooks (`MetadataOverride` `OD-15`, local Lyrics/Credits `OD-14`, Backup `OD-16` if prioritized).
- **Dependencies:** Phases 2 & 3.
- **Implementation Order:** Search + FTS ranking -> PlayCards CRUD & List/Card view sync -> Home discovery sections & collapsing search pill -> Track Info & Context menus.
- **Android & iOS Tasks:** Native search state preservation on Back, drag-to-reorder PlayCards, 4-cover PlayCard collage generator, accessible button alternatives for every swipe gesture.
- **Test Requirements:** Search accuracy/deduplication/latency tests, PlayCard view-switch synchronization tests, physical delete confirmation & non-deletion on PlayCard delete tests.
- **Acceptance & Exit Criteria:** Users can browse, search, curate PlayCards, and play offline effortlessly with zero stale state on back navigation.

---

### Phase 5: Smart Sort (File Safety Gated — `OD-05`, `OD-12`, `OD-13`)

- **Deliverables:** Smart Sort source/destination selector, metadata & path analyzer, deterministic template planner + path-traversal sanitizer, confidence classifier, exact/possible duplicate detector, interactive Preview & conflict resolver, explicit confirmation gate, `SortOperationJournal`-backed executor + destination verifier, crash-interruption recovery UI, and operation history.
- **Dependencies:** Phase 2 (`MusicSource` write access), signed-off `OD-12` & `OD-13`, verified `SortOperationJournal` schema.
- **Implementation Order:** Sanitized destination planner -> Duplicate detector -> Preview UI -> Journaled executor + verifier -> Interrupted recovery UI -> `Song Space` migration workflow (`SPOT_APP_FLOW.md` §52-55).
- **Android Tasks:** `WorkManager` foreground worker for large moves, SAF `DocumentsContract.moveDocument` + copy-verify-delete fallback.
- **iOS Tasks:** `NSFileCoordinator` + `UIApplication.beginBackgroundTask` safe batching, security-scoped write validation, Cloud/Files provider safeguards.
- **Test Requirements:** Path-traversal injection tests (`../../`), collision `Skip`/`Keep Both`/`Replace` tests, simulated mid-operation process kill & resume/verify recovery tests, zero-overwrite invariant tests.
- **Acceptance & Exit Criteria:** Zero silent overwrites or data loss across simulated failures; interrupted moves recover cleanly via `SortOperationJournal`.

---

### Phase 6: Polish, Accessibility & Responsive Layouts

- **Deliverables:** Smooth `Mini Player -> Full Player` artwork transition, dynamic artwork-tinted background (contrast-safe), skeleton loaders, refined empty/error states, WCAG AA contrast & 200% font-scale / Dynamic Type verification, TalkBack/VoiceOver audits, Reduce Motion support, Landscape two-column Full Player, Tablet/iPad Navigation Rail & `NavigationSplitView`.
- **Dependencies:** Phases 1–4 (and Phase 5 if included in release).
- **Test Requirements:** Contrast audits, TalkBack & VoiceOver manual pass, 200% font scaling UI tests, landscape/tablet layout tests, 60fps scroll profiling.
- **Acceptance & Exit Criteria:** Zero clipped text at max accessibility font sizes, all swipe gestures have visible controls, smooth transitions without blocking input.

---

### Phase 7: Testing, Hardening & Release Preparation

- **Deliverables:** Full automated regression suite, real-device compatibility matrix execution (`QA.md`), performance target validation (`QA.md`), release builds (R8 / Xcode Archive), privacy/manifest audit (`RELEASE_DEPLOYMENT.md`), staged store rollout readiness.
- **Dependencies:** All prior target-release phases complete.
- **Exit Criteria:** Every release gate in [QA.md](../Quality/QA.md) §6 passes with zero critical/blocker defects and open decisions reconciled.
