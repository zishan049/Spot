# Spot Mobile — Structural Wireframes

**Document Status:** Low-Fidelity Structural Screen Wireframes  
**Applies To:** Spot Mobile (Native Android & Native iOS)  
**Cross-References:** [DESIGN.md](./DESIGN.md) · [UI_WIREFRAME.md](./UI_WIREFRAME.md) · [APP_FLOW.md](./APP_FLOW.md) · [SPOT_APP_FLOW.md](./SPOT_APP_FLOW.md) · [ONBOARDING.md](../Product/ONBOARDING.md) · [OPEN_DECISIONS.md](../Product/OPEN_DECISIONS.md)

> **Wireframe Scope:** These are platform-neutral structural layouts showing spatial hierarchy and component placement, **not** final pixel-perfect platform mockups. Native safe areas, typography, and exact tokens live in [DESIGN.md](./DESIGN.md). Unresolved navigation/layout choices are flagged with `OD-01`, `OD-02`, `OD-03`, `OD-06`, and `OD-07`.

---

## 1. Onboarding (Welcome, Optional Local Profile & Source Selection)

```text
┌─────────────────────────────────────┐  ┌─────────────────────────────────────┐
│ (1A) Welcome                        │  │ (1B) Optional Local Profile (OD-03) │
│                                     │  │                             [Skip]  │
│            [ Spot Logo ]            │  │ Choose your local profile           │
│                                     │  │                                     │
│      Your music. Your device.       │  │           ┌───────────┐             │
│           Nothing else.             │  │           │  Avatar   │             │
│                                     │  │           │   (📷)    │             │
│  • Offline-first personal library   │  │           └───────────┘             │
│  • Files stay under your control    │  │                                     │
│  • Zero account or login required   │  │ Display Name (Stored locally only)  │
│                                     │  │ ┌─────────────────────────────────┐ │
│             ● ○ ○ ○                 │  │ │ Zishan                          │ │
│                                     │  │ └─────────────────────────────────┘ │
│         [  Get Started  ]           │  │           [  Continue  ]            │
└─────────────────────────────────────┘  └─────────────────────────────────────┘

┌─────────────────────────────────────┐
│ (1C) Song Space / Source Selection  │
│ ←                                   │
│ Select your Song Space (OD-01)      │
│                                     │
│               [ 📁 ]                │
│                                     │
│ Spot only reads folders you choose  │
│ and never moves files silently.     │
│                                     │
│ Selected Location:                  │
│ ┌─────────────────────────────────┐ │
│ │ Music / Song Space              │ │
│ └─────────────────────────────────┘ │
│                                     │
│         [ Change Location ]         │
│         [  Grant & Scan   ]         │
│         [ Continue Empty ]          │
└─────────────────────────────────────┘
```

---

## 2. Home

*(Notes: Bottom Navigation 5-slot `[Home | Search | + | Library | Settings]` vs 3-tab `[Home | Search | Library]` + header gear tracked in [OD-06](../Product/OPEN_DECISIONS.md#od-06-bottom-navigation-bar-structure); Home Search Pill vs top bar icons tracked in [OD-07](../Product/OPEN_DECISIONS.md#od-07-home-search-pill-vs-search-tab-and-header-actions).)*

```text
┌─────────────────────────────────────┐  ┌─────────────────────────────────────┐
│ (2A) Home — Initial Top State       │  │ (2B) Home — Scrolled (Collapsed Pill│
│ [Avatar] Good Evening         [⚙]   │  │ [Avatar] Good Evening  [🔍 Search]  │
│                                     │  │ ─────────────────────────────────── │
│ ┌─────────────────────────────────┐ │  │ Recently Added              See all │
│ │ 🔍 Search songs, artists, FLAC  │ │  │ ┌─────────┐ ┌─────────┐ ┌───────┐ │
│ └─────────────────────────────────┘ │  │ │ Art     │ │ Art     │ │ Art   │ │
│                                     │  │ │ Track   │ │ Track   │ │ Track │ │
│ Recently Played             See all │  │ └─────────┘ └─────────┘ └───────┘ │
│ ┌───────────────┐ ┌───────────────┐ │  │                                     │
│ │ [Art] Mix 01  │ │ [Art] Album A │ │  │ PlayCards (OD-02)           See all │
│ └───────────────┘ └───────────────┘ │  │ ┌───────────────┐ ┌───────────────┐ │
│ ┌───────────────┐ ┌───────────────┐ │  │ │ [2x2] Chill   │ │ [Art] Focus   │ │
│ │ [Art] Faded   │ │ [Art] Workout │ │  │ └───────────────┘ └───────────────┘ │
│ └───────────────┘ └───────────────┘ │  │                                     │
│                                     │  │ Artists & Albums                    │
│ Recently Added              See all │  │ ┌───────┐ ┌───────┐ ┌───────────┐ │
│ ┌──────────┐ ┌──────────┐ ┌───────┐ │  │ │ (Art) │ │ (Art) │ │ [Art]     │ │
│ │ [Art]    │ │ [Art]    │ │ [Art] │ │  │ │ Artist│ │ Artist│ │ Album     │ │
│ └──────────┘ └──────────┘ └───────┘ │  │ └───────┘ └───────┘ └───────────┘ │
│ ╭─────────────────────────────────╮ │  │ ╭─────────────────────────────────╮ │
│ │ [Art] Track Title   ◀   ( ▶/❚❚ )│ │  │ │ [Art] Track Title   ◀   ( ▶/❚❚ )│ │
│ │       Artist                    │ │  │ │       Artist                    │ │
│ ╰─────────────────────────────────╯ │  │ ╰─────────────────────────────────╯ │
│  Home   Search   (+)  Library  Sets │  │  Home   Search   (+)  Library  Sets │
└─────────────────────────────────────┘  └─────────────────────────────────────┘
```

---

## 3. Search (Empty/History, Active Results & No Results)

```text
┌─────────────────────────────────────┐  ┌─────────────────────────────────────┐
│ (3A) Search — Empty / History       │  │ (3B) Search — Active Query Results  │
│ ← Search                            │  │ ← Search                            │
│ ┌─────────────────────────────────┐ │  │ ┌─────────────────────────────────┐ │
│ │ 🔍 What do you want to listen?  │ │  │ │ 🔍 Alan Walker              ✕   │ │
│ └─────────────────────────────────┘ │  │ └─────────────────────────────────┘ │
│                                     │  │ [All] [Songs] [Albums] [Artists] .. │
│ Recent Searches             [Clear] │  │                                     │
│ 🕒 Alan Walker                   ✕  │  │ Artists                             │
│ 🕒 FLAC                          ✕  │  │ (Art) Alan Walker · 18 tracks    >  │
│ 🕒 Chill                         ✕  │  │                                     │
│                                     │  │ Songs                               │
│ (Zero fake online recommendations)  │  │ ┌─────────────────────────────────┐ │
│                                     │  │ │ [Art] Faded                     │ │
│                                     │  │ │       Alan Walker [FLAC]      ⋮ │ │
│                                     │  │ └─────────────────────────────────┘ │
│                                     │  │ ┌─────────────────────────────────┐ │
│                                     │  │ │ [Art] Alone                     │ │
│                                     │  │ │       Alan Walker [MP3]       ⋮ │ │
│                                     │  │ └─────────────────────────────────┘ │
│ ╭─────────────────────────────────╮ │  │ ╭─────────────────────────────────╮ │
│ │ Mini Player                     │ │  │ │ Mini Player                     │ │
│ ╰─────────────────────────────────╯ │  │ ╰─────────────────────────────────╯ │
└─────────────────────────────────────┘  └─────────────────────────────────────┘

┌─────────────────────────────────────┐
│ (3C) Search — No Results            │
│ ← Search                            │
│ ┌─────────────────────────────────┐ │
│ │ 🔍 xyzqwerty                 ✕  │ │
│ └─────────────────────────────────┘ │
│ [All] [Songs] [Albums] [Artists] .. │
│                                     │
│            Nothing found.           │
│                                     │
│   Try another song, artist, album,  │
│        PlayCard, or format.         │
│                                     │
│          [ Clear Search ]           │
└─────────────────────────────────────┘
```

---

## 4. Library (List View & Grid View)

```text
┌─────────────────────────────────────┐  ┌─────────────────────────────────────┐
│ (4A) Library — List View            │  │ (4B) Library — Grid View            │
│ Your Library              [+] [⚙]   │  │ Your Library              [+] [⚙]   │
│                                     │  │                                     │
│ [Songs] [PlayCards] [Albums] [Art..]│  │ [Albums] [Artists] [PlayCards] ...  │
│ ↕ Sort: Title A–Z       [≡ / ⊞]    │  │ ↕ Sort: Recently Added  [≡ / ⊞]    │
│                                     │  │                                     │
│ ┌─────────────────────────────────┐ │  │ ┌──────────────┐ ┌──────────────┐  │
│ │ [Art] Faded                 [▶] │ │  │ │   [Artwork]  │ │   [Artwork]  │  │
│ │       Alan Walker · [FLAC]   ⋮  │ │  │ │              │ │              │  │
│ └─────────────────────────────────┘ │  │ └──────────────┘ └──────────────┘  │
│ ┌─────────────────────────────────┐ │  │  Different World  World of Walker   │
│ │ [Art] Save Me                   │ │  │  Alan Walker      Alan Walker       │
│ │       The Weeknd · [AAC]     ⋮  │ │  │                                     │
│ └─────────────────────────────────┘ │  │ ┌──────────────┐ ┌──────────────┐  │
│ ┌─────────────────────────────────┐ │  │ │   [Artwork]  │ │   [Artwork]  │  │
│ │ [♪]   Track_04                  │ │  │ │              │ │              │  │
│ │       Unknown Artist · [WAV] ⋮  │ │  │ └──────────────┘ └──────────────┘  │
│ └─────────────────────────────────┘ │  │  After Hours      4AM               │
│ ╭─────────────────────────────────╮ │  │ ╭─────────────────────────────────╮ │
│ │ Mini Player                     │ │  │ │ Mini Player                     │ │
│ ╰─────────────────────────────────╯ │  │ ╰─────────────────────────────────╯ │
│  Home   Search   (+)  Library  Sets │  │  Home   Search   (+)  Library  Sets │
└─────────────────────────────────────┘  └─────────────────────────────────────┘
```

---

## 5. Track Detail / Track Information *(See `OD-01`)*

```text
┌─────────────────────────────────────┐
│ ← Track Information             ⋮   │
│                                     │
│            ┌───────────┐            │
│            │  Artwork  │            │
│            └───────────┘            │
│                                     │
│ Faded                               │
│ Alan Walker                         │
│ Different World · 2018              │
│                                     │
│ [ ▶ Play ]   [ Play Next ]  [ + ]   │
│                                     │
│ Audio Properties                    │
│ ┌─────────────────────────────────┐ │
│ │ Format:    [ FLAC ]             │ │
│ │ Quality:   24-bit · 96 kHz      │ │
│ │ Bitrate:   3,421 kbps (VBR)     │ │
│ │ Channels:  Stereo (2 ch)        │ │
│ │ Duration:  03:32 · Size: 42.6 MB│ │
│ └─────────────────────────────────┘ │
│                                     │
│ File & Source                       │
│ ┌─────────────────────────────────┐ │
│ │ Source:    Song Space           │ │
│ │ Status:    Available            │ │
│ │ Path:      Alan Walker/...      │ │
│ └─────────────────────────────────┘ │
│ [ Edit Metadata ]   [ Locate File ] │
└─────────────────────────────────────┘
```

---

## 6 & 7. Playlist / PlayCard (List View & Card View — `OD-02`)

```text
┌─────────────────────────────────────┐  ┌─────────────────────────────────────┐
│ (6) PlayCard Detail — List View     │  │ (7) PlayCards Collection — Card View│
│ ←                     [≡/⊞]   ⋮     │  │ PlayCards           [≡ / ⊞]  [+]  │
│                                     │  │                                     │
│           ┌─────────────┐           │  │ ┌───────────────┐ ┌───────────────┐ │
│           │ [2×2 Collage│           │  │ │ ┌─────┬─────┐ │ │ ┌───────────┐ │ │
│           │   Artwork]  │           │  │ │ │Art 1│Art 2│ │ │ │  Custom   │ │ │
│           └─────────────┘           │  │ │ ├─────┼─────┤ │ │ │  Artwork  │ │ │
│                                     │  │ │ │Art 3│Art 4│ │ │ └───────────┘ │ │
│         Night Drive Mix             │  │ │ └─────┴─────┘ │ │               │ │
│    24 tracks · 1h 24m · Offline     │  │ │ Night Drive   │ │ Studio FLACs  │ │
│                                     │  │ │ 24 tracks  ▶  │ │ 18 tracks  ▶  │ │
│   [ 🔀 Shuffle ]      [ ▶ Play ]    │  │ └───────────────┘ └───────────────┘ │
│                                     │  │                                     │
│ ┌─────────────────────────────────┐ │  │ ┌───────────────┐ ┌───────────────┐ │
│ │ [Art] After Hours · [FLAC]   ⋮  │ │  │ │ [First Track] │ │     [ ♪ ]     │ │
│ │ [Art] Blinding Lights · [MP3]⋮  │ │  │ │ Workout Mix   │ │ Empty Card    │ │
│ │ [Art] Save Me · [ALAC]       ⋮  │ │  │ │ 12 tracks  ▶  │ │ 0 tracks      │ │
│ └─────────────────────────────────┘ │  │ └───────────────┘ └───────────────┘ │
│ ╭─────────────────────────────────╮ │  │ ╭─────────────────────────────────╮ │
│ │ Mini Player                     │ │  │ │ Mini Player                     │ │
│ ╰─────────────────────────────────╯ │  │ ╰─────────────────────────────────╯ │
└─────────────────────────────────────┘  └─────────────────────────────────────┘
```

---

## 8 & 9. Mini Player & Full Player (Portrait + Landscape)

```text
┌─────────────────────────────────────┐  ┌──────────────────────────────────────────────────────┐
│ (8A) Full Player — Portrait         │  │ (8B) Full Player — Landscape / Tablet Two-Column     │
│ ⌄       Playing from PlayCard    ⋮  │  │ ⌄           Playing from PlayCard              ⋮   │
│                                     │  │ ┌────────────────────┐  After Hours             ♡ +  │
│     ┌─────────────────────────┐     │  │ │                    │  The Weeknd · [FLAC]          │
│     │                         │     │  │ │                    │                               │
│     │      Album Artwork      │     │  │ │   Album Artwork    │  ━━━━━━━●━━━━━━━━━━━━         │
│     │          (1:1)          │     │  │ │       (1:1)        │  1:12               4:20      │
│     │                         │     │  │ │                    │                               │
│     └─────────────────────────┘     │  │ └────────────────────┘    🔀   ◀◀   ( ▶ )   ▶▶   ↻   │
│                                     │  │   [🔊 Output]      [≡ Queue]      [Lyrics / Info]    │
│ After Hours                   ♡  +  │  └──────────────────────────────────────────────────────┘
│ The Weeknd                          │
│                                     │  ┌──────────────────────────────────────────────────────┐
│ ━━━━━━━━━●━━━━━━━━━━━━━━━━━━━━      │  │ (9) Mini Player (Floating Above Transparent Nav)     │
│ 01:12                         04:20 │  │ ╭──────────────────────────────────────────────────╮ │
│                                     │  │ │ [44×44] After Hours              ◀   ( ▶ / ❚❚ )  │ │
│     🔀     ◀◀     ( ▶ )    ▶▶   ↻   │  │ │  Art    The Weeknd · 🔊 AirPods                  │ │
│                                     │  │ │ ━━━━━━━━━━━━━─────────────────────────────────── │ │
│  [🔊 Device]  [Lyrics] [Info] [≡]   │  │ ╰──────────────────────────────────────────────────╯ │
└─────────────────────────────────────┘  └──────────────────────────────────────────────────────┘
```

---

## 10. Song Space *(Storage Workspace — See `OD-01`)*

```text
┌─────────────────────────────────────┐
│ ← Library & Song Space              │
│                                     │
│ Primary Song Space (OD-01)          │
│ ┌─────────────────────────────────┐ │
│ │ 📁 Music / Song Space           │ │
│ │ Status: Access Granted          │ │
│ │ 1,237 tracks · 84 albums · 53 ar│ │
│ │ Last Scan: Today, 4:31 PM       │ │
│ │                                 │ │
│ │ [ Scan Now (Read-Only) ]        │ │
│ │ [ Change Song Space Location ]  │ │
│ └─────────────────────────────────┘ │
│                                     │
│ Additional Music Sources (Optional) │
│ ┌─────────────────────────────────┐ │
│ │ 📁 SD Card / Lossless Archive   │ │
│ │ Status: Granted          [Scan] │ │
│ └─────────────────────────────────┘ │
│ [ + Add Secondary Music Source ]    │
└─────────────────────────────────────┘
```

---

## 11 & 12. Smart Sort Configuration & Preview (`OD-05`, `OD-12`, `OD-13`)

```text
┌─────────────────────────────────────┐  ┌─────────────────────────────────────┐
│ (11) Smart Sort — Setup             │  │ (12) Smart Sort — Mandatory Preview │
│ ← Smart Sort                        │  │ ← Preview Changes (12 files)        │
│                                     │  │                                     │
│ Organize music safely               │  │ Summary:                            │
│                                     │  │ • 8 ✓ High Confidence               │
│ Source Folder                       │  │ • 3 ● Review Recommended            │
│ ┌─────────────────────────────────┐ │  │ • 1 ! Duplicate / Conflict          │
│ │ Downloads / Unsorted Music      │ │  │ Mode: MOVE (Verify before delete)   │
│ └─────────────────────────────────┘ │  │                                     │
│                                     │  │ ☑ Faded.mp3           ✓ High        │
│ Destination (Song Space)            │  │   Downloads/Faded.mp3               │
│ ┌─────────────────────────────────┐ │  │   → Alan Walker/Different World/..  │
│ │ Song Space                      │ │  │                                     │
│ │ Template: Artist / Album / Track│ │  │ ☐ track_99.mp3        ● Review      │
│ └─────────────────────────────────┘ │  │   → Unknown Artist/Unknown Album/.. │
│                                     │  │                                     │
│ Operation Mode: (•) Move  ( ) Copy  │  │ ! Duplicate: Alone.mp3              │
│ Collision Default: Skip / Ask       │  │   [Keep Existing] [Keep Both] [Skip]│
│                                     │  │                                     │
│         [ Analyze Files ]           │  │ [ Cancel ]    [ Confirm & Organize ]│
└─────────────────────────────────────┘  └─────────────────────────────────────┘
```

---

## 13. Queue (Bottom Sheet)

```text
┌─────────────────────────────────────┐
│              ═════                  │
│ Queue                      [ Clear ]│
│ ─────────────────────────────────── │
│ Now Playing                         │
│ ┌─────────────────────────────────┐ │
│ │ [Art] After Hours           lll │ │
│ │       The Weeknd · [FLAC]       │ │
│ └─────────────────────────────────┘ │
│                                     │
│ Next in Queue (Shuffle: OFF)        │
│ ┌─────────────────────────────────┐ │
│ │ [Art] Save Me             ≡  ⋮  │ │
│ │       The Weeknd · [AAC]        │ │
│ ├─────────────────────────────────┤ │
│ │ [Art] Blinding Lights     ≡  ⋮  │ │
│ │       The Weeknd · [MP3]        │ │
│ ├─────────────────────────────────┤ │
│ │ [Art] Faded               ≡  ⋮  │ │
│ │       Alan Walker · [FLAC]      │ │
│ └─────────────────────────────────┘ │
└─────────────────────────────────────┘
```

---

## 14. Settings

```text
┌─────────────────────────────────────┐
│ Settings                            │
│                                     │
│ Profile (Local Only · OD-03)        │
│ ┌─────────────────────────────────┐ │
│ │ [Avatar] Zishan              >  │ │
│ └─────────────────────────────────┘ │
│                                     │
│ Library & Storage                   │
│  📁 Song Space & Sources         >  │
│  🧹 Smart Sort Settings          >  │
│                                     │
│ Listening & Experience              │
│  ▶  Playback & Queue             >  │
│  🎨 Appearance (Music / Studio)  >  │
│  🔊 Audio & Output               >  │
│  🎛 Interface & Gestures         >  │
│                                     │
│ Data & Diagnostics                  │
│  💾 Backup & Restore (OD-16)     >  │
│  ℹ  About Spot Mobile            >  │
└─────────────────────────────────────┘
```

---

## 15. Permissions (Contextual Request, Denial & Revoked Access)

```text
┌─────────────────────────────────────┐  ┌─────────────────────────────────────┐
│ (15A) Permission Denial Recovery    │  │ (15B) Revoked Source Access         │
│                                     │  │                                     │
│              [ 🔒 ]                 │  │              [ ⚠️ ]                 │
│                                     │  │                                     │
│ Folder access is needed to find     │  │ Spot can't access your Song Space.  │
│ and play your local music.          │  │                                     │
│                                     │  │ Your library index and PlayCards    │
│ Spot never modifies files silently  │  │ are still saved safely, but audio   │
│ or reads folders you haven't picked.│  │ files cannot be opened right now.   │
│                                     │  │                                     │
│         [ Grant Access ]            │  │         [ Re-Grant Access ]         │
│      [ Choose Another Folder ]      │  │     [ Change Source Location ]      │
│        [ Continue Empty ]           │  │        [ Dismiss for Now ]          │
└─────────────────────────────────────┘  └─────────────────────────────────────┘
```

---

## 16, 17 & 18. Empty Library, Scan Progress & Error States

```text
┌─────────────────────────────────────┐  ┌─────────────────────────────────────┐
│ (16) Empty Library State            │  │ (17) Initial Scan Progress          │
│                                     │  │                                     │
│              [ 🎵 ]                 │  │         Scanning for music          │
│                                     │  │                                     │
│       Your library is empty.        │  │              ╭───────╮              │
│                                     │  │              │ 1,237 │              │
│   Select a Song Space folder or     │  │              ╰───────╯              │
│  import audio files to get started. │  │            tracks found             │
│                                     │  │                                     │
│         [ + Add Music ]             │  │  ✓ Reading metadata (read-only)     │
│       [ Select Song Space ]         │  │  ✓ Detecting audio formats          │
│                                     │  │  ● Extracting artwork               │
│                                     │  │  ○ Building search index            │
│                                     │  │                                     │
│                                     │  │      [ Cancel ]   [ Continue ]      │
└─────────────────────────────────────┘  └─────────────────────────────────────┘

┌─────────────────────────────────────┐  ┌─────────────────────────────────────┐
│ (18A) Playback / Missing File Error │  │ (18B) Interrupted Smart Sort Error  │
│                                     │  │                                     │
│        Track unavailable            │  │      Organization interrupted       │
│                                     │  │                                     │
│ Spot couldn't play this file:       │  │ 7 of 12 files moved and verified.   │
│ Faded.flac                          │  │ 5 files remain untouched in source. │
│                                     │  │                                     │
│ The file may be missing, moved, or  │  │ [ Resume Remaining (5) ]            │
│ in an unsupported format (e.g. OGG).│  │ [ Undo Completed Moves ]            │
│                                     │  │ [ Review Journal ]                  │
│ [ Locate File ]   [ Skip Track ]    │  │ [ Keep Current State ]              │
│ [ Remove from Library ]             │  │                                     │
└─────────────────────────────────────┘  └─────────────────────────────────────┘
```
