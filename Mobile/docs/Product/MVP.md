# Spot Mobile — Minimum Viable Product (MVP) Scope

**Document Status:** Authoritative Scope & Prioritization Guide  
**Applies To:** Spot Mobile (Native Android & Native iOS)  
**Cross-References:** [PRD.md](./PRD.md) · [OPEN_DECISIONS.md](./OPEN_DECISIONS.md) · [SPOT_APP_FLOW.md](../UX-Design/SPOT_APP_FLOW.md) · [DEVELOPMENT_PLAN.md](../Development/DEVELOPMENT_PLAN.md) · [QA.md](../Quality/QA.md)

---

## 1. MVP Philosophy

The first public release of Spot Mobile must deliver an **unbreakable, fast, offline-first music listening experience**. Reliability of local audio playback, read-only library indexing, permission recovery, and theme-consistent navigation take strict priority over risky filesystem automation or secondary enrichment features.

> **Scope Reconciliation Notice:** Several features detailed in [SPOT_APP_FLOW.md](../UX-Design/SPOT_APP_FLOW.md) (such as **PlayCards**, **Song Space**, **Smart Sort**, **Spot Studio**, **Lyrics/Credits**, **Metadata Editing**, and **Backup & Restore**) carry conflicting MVP vs P1 expectations across earlier notes. Rather than silently removing any documented feature, every feature is retained below with explicit priority labels and open decision references ([OD-01](./OPEN_DECISIONS.md#od-01-song-space-definition-and-scope), [OD-02](./OPEN_DECISIONS.md#od-02-playcard-vs-playlist-terminology-and-data-model), [OD-03](./OPEN_DECISIONS.md#od-03-local-profile-in-onboarding-and-home-header), [OD-04](./OPEN_DECISIONS.md#od-04-spot-studio-theme-mvp-vs-post-mvp-timing), [OD-05](./OPEN_DECISIONS.md#od-05-playcards-song-space-and-smart-sort-mvp-priority)).

---

## 2. Feature Prioritization Matrix

### 2.1 P0 — Core Product (Required for MVP)

| Feature | PRD IDs | Dependencies | User Value | Complexity | Platform Considerations (Android & iOS) | Acceptance Criteria |
|---|---|---|---|---|---|---|
| **Native App Foundations & Navigation** | `FR-01`, `FR-43` | Design tokens (`OD-20`), Min OS (`OD-08`), Nav layout (`OD-06`) | Stable platform-native shell with transparent nav | Medium | Android: Compose Navigation + Edge-to-Edge insets. iOS: SwiftUI NavigationStack + Safe Areas. | Cold launch succeeds offline; orientation/back stack preserves state. |
| **Onboarding & Source Selection** | `FR-01`–`FR-05` | OS Permissions (`OD-03`, `OD-10`) | Zero-account, friction-free access to local music | Medium | Android: SAF `OpenDocumentTree` + optional `READ_MEDIA_AUDIO`. iOS: `.fileImporter` + Security-Scoped Bookmarks. | User selects source, handles denial/retry cleanly, reaches Home offline. |
| **Read-Only Library Scanning & Metadata** | `FR-06`, `FR-07`, `FR-08`, `FR-35` | Music Source granted | Discovers tracks, tags, artwork, and formats safely | High | Android: `DocumentsContract` cursor + MediaMetadataRetriever/tag reader. iOS: Bookmarked URL + `AVAsset`/tag reader. | 100% read-only; zero file mutations; handles corrupt/missing tags safely. |
| **Home Surface** | `FR-09`, `FR-43` | Library Index, PlaybackHistory | Instant resume of recent plays, additions & collections | Medium | Android/iOS: Collapsing search pill (`OD-07`), lazy carousels, global Mini Player clearance. | Loads cached state rapidly; tapping track plays without forced full-screen jump. |
| **Local Search** | `FR-13`, `FR-14` | Library Index + FTS | Instant offline discovery across songs, artists, albums | Medium | Android: Room FTS4/5. iOS: Normalized token index or SQLite FTS5 (`OD-09`). | Returns deduplicated case-insensitive results offline; preserves query on Back. |
| **Library Browsing (List/Grid)** | `FR-09`, `FR-11`, `FR-12` | Library Index | Full catalog management by track, album, artist, folder, format | Medium | Android: `LazyColumn`/`LazyVerticalGrid`. iOS: `List`/`LazyVGrid`. | Layout preference persists; 10k+ track scroll remains responsive. |
| **Audio Playback & Queue** | `FR-18`–`FR-26` | Playback Engine, Queue DB | Reliable listening with shuffle, repeat, seek, persistence | High | Android: Media3 `ExoPlayer` + `MediaController`. iOS: `AVQueuePlayer` (`OD-18`). | Single global state across Mini/Full Player; survives navigation & process restart. |
| **Background & System Controls** | `FR-27`–`FR-31` | Playback Engine, OS Permissions | Lock-screen, notification, Bluetooth & interruption handling | High | Android: `MediaSessionService` foreground svc + AudioFocus + Noisy. iOS: `AVAudioSession` + `MPRemoteCommandCenter` + `AVRoutePickerView`. | Audio continues backgrounded; pauses immediately on headphone unplug. |
| **Playlists / PlayCards (Core CRUD)** | `FR-15`, `FR-16`, `FR-17` | Library Index (`OD-02`, `OD-05`) | Custom ordered collections & synchronized list/card views | Medium | Shared conceptual schema (`PlayCard` + `PlayCardEntry`); native drag reorder. | Create/rename/reorder/delete works; deleting collection never deletes files. |
| **Format Badges (`AudioFormatBadge`)** | `FR-34` | Stream/Header Format Sniffer | Honest technical format visibility (`FLAC`, `MP3`, `ALAC`, etc.) | Low | Codec-aware detection (`OD-19`) with native accessibility labels. | Badge reflects detected format, not filename guess; legible in both themes. |
| **Theme Switching (`Spot Music` & `Spot Studio`)** | `FR-44` | Centralized Design Tokens (`OD-04`, `OD-20`) | Everyday dark listening vs editorial light workspace | Medium | Instant live Compose theme / SwiftUI ColorScheme + token switch. | Switching themes preserves active track, queue, search query, & nav stack. |
| **Settings, Permissions & Error Recovery** | `FR-05`, `FR-39`–`FR-41`, `FR-43`, `FR-45`, `FR-46` | DataStore/UserDefaults, Reconciliation | Clear missing-file handling, source status & offline stability | Medium | Distinguishes `Remove from Library` vs `Delete Physical File`. | Revoked permissions keep cached index intact & offer one-tap re-grant. |

### 2.2 P1 — Extended Library Experience

| Feature | PRD IDs | Dependencies | User Value | Complexity | Platform Considerations | Acceptance Criteria |
|---|---|---|---|---|---|---|
| **PlayCards Visual Enhancements** | `FR-16`, `FR-17` | Core Playlists (`OD-02`, `OD-05`) | Rich card view, 4-cover automatic collage artwork, view switcher | Low–Med | Local thumbnail compositor caching 4-grid collage bitmaps. | List & Card views stay 100% synced without duplicating tracks. |
| **Song Space Workspace & Track Details** | `FR-10`, `FR-32` | Library Index, Source Model (`OD-01`, `OD-05`) | Dedicated track technical inspector or multi-source workspace | Medium | Clarify Track Info vs canonical storage Song Space per `OD-01`. | Exposes technical properties & quick actions without duplicating Full Player. |
| **Smart Sort (Preview-First Organization)** | `FR-33` | SAF / Security Bookmarks, `SortOperationJournal` (`OD-05`, `OD-12`, `OD-13`) | Automated Artist/Album directory cleanup & duplicate checks | Very High | Android: SAF Copy-Verify-Delete fallback + WorkManager. iOS: `NSFileCoordinator` + BackgroundTask. | Preview mandatory; zero overwrites; crash-recoverable via operation journal. |
| **Advanced Library Filters & Formats View** | `FR-09`, `FR-13` | Library Index | Filter by lossless/lossy, codec, genre, or source folder | Low | Pure indexed SQL queries. | Filters combine cleanly with search & sort without filesystem scans. |
| **Local Metadata Editing** | `FR-38` | `MetadataOverride` table (`OD-15`) | Fix missing/messy tags cleanly inside Spot | Medium | DB override (`MetadataOverride`) keeps audio files untouched unless `OD-15` expands. | Edits reflect immediately in Search/Library & survive re-scans. |
| **Local Lyrics & Credits** | `FR-36`, `FR-37` | Tag parser + Folder access (`OD-14`) | Synced `.lrc` & embedded lyrics/credits inside Full Player | Medium | iOS `.lrc` sidecars require parent folder bookmark, not single-file import. | Never fabricates lyrics; hides smoothly when unavailable. |
| **Backup & Restore (Metadata/PlayCards)** | `FR-42` | Portable JSON Schema (`OD-16`) | Protect PlayCards, overrides & settings across reinstalls | Medium | SAF Create/Open doc (Android); `.fileExporter`/`.fileImporter` (iOS). | Explicitly warns audio files aren't included; validates & rematches cleanly. |

### 2.3 P2 — Future Considerations

- **Advanced Playback DSP (`OD-18`):** Crossfade, ReplayGain loudness normalization, multi-band Equalizer (`AVAudioEngine` / Android `DynamicsProcessing`).
- **Additional Smart Sort Templates & Rules:** Custom user-defined folder token templates beyond preset defaults (`OD-12`).
- **Physical File Tag Rewriting (`OD-15`):** Opt-in embedded tag writer using an approved, fuzz-tested native tagger.
- **Natural-Language Local Search:** Heuristic offline query parsing (`USER_QUERIES.md`).
- **Additional Audio Decoders (`OD-11`):** Evaluated OGG/OPUS decoder bundle for iOS if licensing/size approved.
- **Explicitly Excluded:** Cloud music sync, streaming catalogs, online accounts, social feeds, ads, podcasts.

---

## 3. Feature Dependency Graph

```mermaid
flowchart TD
    FND["Phase 1: Foundations, Tokens & DB"] --> ONB["Onboarding & OS Source Permissions"]
    ONB --> SCN["Read-Only Scanner & Format Detection"]
    SCN --> LIB["Library, Home & Local FTS Search"]
    FND --> PB["Global Playback Engine & Queue"]
    SCN --> PB
    PB --> UIP["Mini Player, Full Player & System Controls"]
    LIB --> PC["PlayCards / Playlists & Track Details"]
    PC --> SORT["P1: Smart Sort & Operation Journal"]
    SCN --> SORT
    LIB --> P1E["P1: Lyrics, Metadata Overrides & Backup"]
```

---

## 4. Consolidated MVP Release Acceptance Criteria

An MVP build is eligible for release **only** when every criterion below passes ([QA.md](../Quality/QA.md)):
1. Zero mandatory login/account screens exist anywhere in launch or core flows.
2. Users can authorize at least one local music folder/source, scan supported files offline, and browse tracks with missing tags safely without crashes.
3. Library scanning is verified **100% read-only** (zero file moves, renames, tag rewrites, or deletions).
4. Playback works reliably across screen navigation, device rotation, backgrounding, lock-screen/notification controls, audio focus/interruptions, and Bluetooth/headset disconnection.
5. Queue mutations (`Play Now`, `Play Next`, `Add to Queue`, reorder, remove, shuffle, repeat) sync cleanly across Mini Player, Full Player, and system media controls.
6. Local Search returns accurate deduplicated results instantly without network access.
7. Playlists / PlayCards can be created, edited, reordered, and deleted without ever deleting underlying audio files.
8. Theme switching (`Spot Music` <-> `Spot Studio`, if both in MVP per `OD-04`) updates UI cleanly without resetting playback, queue, search, or navigation.
9. Format Badges display stream-detected audio formats accurately and remain accessible.
10. Permission denial, permission revocation, missing files, and unsupported formats (including `.ogg` on iOS per `OD-11`) degrade gracefully with clear recovery paths.
