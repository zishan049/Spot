# Spot Mobile — High-Level App Flow & Navigation Architecture

**Document Status:** Authoritative High-Level Overview & Navigation Index  
**Applies To:** Spot Mobile (Native Android & Native iOS)  
**Cross-References:** [SPOT_APP_FLOW.md](./SPOT_APP_FLOW.md) · [PRD.md](../Product/PRD.md) · [INDEX.md](../INDEX.md) · [OPEN_DECISIONS.md](../Product/OPEN_DECISIONS.md) · [GLOSSARY.md](../Product/GLOSSARY.md) · [DESIGN.md](./DESIGN.md) · [WIREFRAME.md](./WIREFRAME.md) · [UI_WIREFRAME.md](./UI_WIREFRAME.md) · [ONBOARDING.md](../Product/ONBOARDING.md) · [USER_QUERIES.md](../Product/USER_QUERIES.md) · [PLAYBACK_ENGINE.md](../Architecture/PLAYBACK_ENGINE.md)

---

## 1. Authority Hierarchy Notice

> **Authoritative Spec Link:**  
> This document (`APP_FLOW.md`) provides a **concise, high-level overview** of Spot Mobile's navigation architecture and primary user journeys.  
> **[SPOT_APP_FLOW.md](./SPOT_APP_FLOW.md)** (`#01`–`#151`) is the **single authoritative source of truth** for detailed screen-by-screen behavioral flows, edge cases, state preservation, and Android/iOS platform behaviour. Do not maintain a competing detailed flow here.

---

## 2. High-Level Navigation Architecture

```mermaid
flowchart TD
    Launch["App Launch / Cold Start"] --> Onboarding{"First Launch?"}
    Onboarding -->|Yes| Setup["Onboarding & Song Space Setup"]
    Onboarding -->|No| Home["Home Discovery"]
    Setup --> Home

    Home --> Search["Local Search"]
    Home --> Library["Library Browsing"]
    Home --> CenterAdd["Center + Action Sheet (Add / Import / PlayCard / Smart Sort)"]
    Home --> Settings["Settings & Themes (Spot Music / Spot Studio)"]

    Library --> PlayCards["PlayCards (List & Card Views)"]
    Library --> TrackDetails["Track Information / Song Space (OD-01)"]
    PlayCards --> PlayCardDetail["PlayCard Detail"]

    AnyScreen["Any Primary Screen"] --> MiniPlayer["Global Mini Player"]
    MiniPlayer --> FullPlayer["Full Player (Artwork, Controls, Queue, Lyrics, Info)"]
    CenterAdd --> SmartSort["Smart Sort Preview & Execution"]
```

*(Bottom navigation layout options — 5-slot `Home | Search | + | Library | Settings` vs 3-tab `Home | Search | Library` — are tracked in [OD-06](../Product/OPEN_DECISIONS.md#od-06-bottom-navigation-bar-structure); Home Search Pill behavior in [OD-07](../Product/OPEN_DECISIONS.md#od-07-home-search-pill-vs-search-tab-and-header-actions).)*

---

## 3. Primary User Journeys (Linked to `SPOT_APP_FLOW.md`)

1. **First Launch & Onboarding ([`SPOT_APP_FLOW.md` `#06`–`#13`](./SPOT_APP_FLOW.md), [ONBOARDING.md](../Product/ONBOARDING.md)):**
   - Welcome -> [Optional Local Profile (`OD-03`)] -> Select `Song Space` / Music Source (`OD-01`, `OD-10`) -> Grant OS Permission (Android SAF / iOS `.fileImporter` Security-Scoped Bookmark) -> Initial Read-Only Scan -> Home.
   - Returning users restore cached Library Index and resumable `PlaybackState` cleanly without re-walking storage.
2. **Home Discovery ([`SPOT_APP_FLOW.md` `#14`–`#20`](./SPOT_APP_FLOW.md)):**
   - Quick access to `Recently Played`, `Recently Added`, `PlayCards`, `Artists`, `Albums`, and collapsing `Home Search Pill` (`OD-07`). Tapping a track begins playback immediately in the persistent `Mini Player` without forcing Full Player.
3. **Local Search ([`SPOT_APP_FLOW.md` `#21`–`#25`](./SPOT_APP_FLOW.md), [USER_QUERIES.md](../Product/USER_QUERIES.md)):**
   - Instant offline FTS/indexed search across `All`, `Songs`, `Albums`, `Artists`, `PlayCards`, `Genres`, `Folders`, and `Format Badges` (`FLAC`, `ALAC`, `MP3`, etc.), with `Recent Searches` and full query preservation on Back.

```mermaid
flowchart TD
    TapSearch["Tap Search Tab or Home Search Pill"] --> SearchScreen["Search Screen"]
    SearchScreen --> Query["Enter Query"]
    Query --> LocalIndex["Query Local Library Index (Offline SQLite/FTS)"]
    LocalIndex --> Results["Display Ranked Results & Format Badges"]
    Results --> Select["Tap Track / Container"]
    Select --> PlayOrInspect["Play in Mini Player or Open Detail"]
```

4. **Library Browsing & Context Safety ([`SPOT_APP_FLOW.md` `#26`–`#30`, `#106`](./SPOT_APP_FLOW.md)):**
   - Browse `Songs`, `PlayCards`, `Albums`, `Artists`, `Formats`, `Genres`, and `Folders` in persisted List or Grid layouts. Long-press / `⋮` opens Context Menu separating `Remove from Library` (index-only) from confirmed `Delete Physical File`.
5. **PlayCards List & Card Synchronization ([`SPOT_APP_FLOW.md` `#56`–`#62`](./SPOT_APP_FLOW.md), [OD-02](../Product/OPEN_DECISIONS.md#od-02-playcard-vs-playlist-terminology-and-data-model)):**

```mermaid
flowchart TD
    OpenPlaycards["Open PlayCards"] --> Toggle["Switch Presentation Mode"]
    Toggle --> ListView["List View"]
    Toggle --> CardView["Card / Grid View"]
    ListView -->|Same Collection Data| Detail["PlayCard Detail (Play, Shuffle, Reorder, Edit)"]
    CardView -->|Same Collection Data| Detail
```

6. **Global Playback, Full Player & System Integration ([`SPOT_APP_FLOW.md` `#63`–`#89`](./SPOT_APP_FLOW.md), [PLAYBACK_ENGINE.md](../Architecture/PLAYBACK_ENGINE.md)):**
   - One central playback engine per platform (`Media3` + `MediaSessionService` on Android; `AVFoundation` + `AVAudioSession` + `MediaPlayer` on iOS). Mini Player expands smoothly to Full Player (Artwork, Seek, Shuffle, Repeat, Output Route `OD-17`, Queue, Lyrics/Credits `OD-14`, Track Info) and continues across backgrounding, lock screen, Bluetooth/headset events, and audio interruptions.
7. **Import & Preview-First Smart Sort ([`SPOT_APP_FLOW.md` `#31`–`#55`, `#132`](./SPOT_APP_FLOW.md), [OD-12](../Product/OPEN_DECISIONS.md#od-12-smart-sort-operation-semantics-templates-and-collision-policy)):**

```mermaid
flowchart TD
    LaunchSort["Open Smart Sort or Import"] --> Select["Select Source & Destination (Song Space)"]
    Select --> Analyze["Analyze Metadata & Duplicates (OD-13)"]
    Analyze --> Preview["Preview Destinations, Confidence & Collisions"]
    Preview --> Confirm{"Explicit User Confirmation?"}
    Confirm -->|Yes| Execute["Execute Verified Move / Copy via SortOperationJournal"]
    Confirm -->|No| Cancel["Cancel Safely (Zero Files Mutated)"]
```

8. **Settings, Live Theme Switching & Navigation Preservation ([`SPOT_APP_FLOW.md` `#91`–`#100`, `#109`–`#113`, `#128`](./SPOT_APP_FLOW.md)):**
   - Grouped Settings apply immediately offline. Switching between `Spot Music` and `Spot Studio` (`OD-04`) updates visual tokens only without interrupting playback, Queue, Search, or back stacks.

---

## 4. Detailed Cross-References

- **Authoritative Behavioral Specification:** [SPOT_APP_FLOW.md](./SPOT_APP_FLOW.md) (`#01`–`#151`)
- **Design System & Tokens:** [DESIGN.md](./DESIGN.md)
- **Structural & Interactive Wireframes:** [WIREFRAME.md](./WIREFRAME.md) · [UI_WIREFRAME.md](./UI_WIREFRAME.md)
- **Requirements & Open Decisions:** [PRD.md](../Product/PRD.md) · [OPEN_DECISIONS.md](../Product/OPEN_DECISIONS.md)
