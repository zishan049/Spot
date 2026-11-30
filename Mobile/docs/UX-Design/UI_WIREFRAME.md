# Spot Mobile — UI Wireframes & Detailed Interaction Specification

**Document Status:** Authoritative UI Interaction & Component Behaviour Spec  
**Applies To:** Spot Mobile (Native Android & Native iOS)  
**Cross-References:** [DESIGN.md](./DESIGN.md) · [WIREFRAME.md](./WIREFRAME.md) · [SPOT_APP_FLOW.md](./SPOT_APP_FLOW.md) · [APP_FLOW.md](./APP_FLOW.md) · [OPEN_DECISIONS.md](../Product/OPEN_DECISIONS.md) · [AUDIO_COMPATIBILITY.md](../Architecture/AUDIO_COMPATIBILITY.md)

---

## 1. Home Search Pill & Scrolling Behaviour (`OD-07`)

- **Initial Expanded State:** At scroll offset `0`, Home displays a prominent rounded search pill (`42px` visual height, `>= 48dp`/`44pt` touch container) directly below the compact greeting header (`[Avatar] Good Evening`).
- **Continuous Scroll Collapse:** As the user scrolls Home content downward, scroll offset drives a continuous `0.0 -> 1.0` transition collapsing the wide Search Pill smoothly into a compact search pill/icon anchored at the top-right header bar.
- **Zero Layout Jump:** Header container height adjusts via coordinated nested scroll (`NestedScrollConnection` on Android; scroll-offset coordinate binding on iOS) without snapping content mid-finger or obscuring section titles (`Recently Played`, `Recently Added`).
- **Scroll Position Preservation:** Navigating from Home into an Album, Artist, PlayCard, or Full Player and returning via Back **must** restore the exact scroll offset and pill collapse state.

---

## 2. Navigation Bar & Center `+` Action Sheet (`OD-06`)

- **Transparent Navigation Surface:** Bottom navigation floats subtly over scrolling content (`#141414` @ `0.88` opacity in `Spot Music`; `#FFFFFF` @ `0.92` opacity + `#D0D0CC` hairline in `Spot Studio`) rather than forming an opaque black slab. Content scrolls smoothly underneath with safe bottom clearance.
- **Destination Layout (`OD-06`):**
  - **5-Slot Direction (`SPOT_APP_FLOW.md` / `SpotAndroidUI.svg`):** `Home | Search | (+) | Library | Settings`. Center `+` is an action modal trigger (opens `Add to Spot` sheet: `Add Music`, `Import Folder`, `Create PlayCard`, `Smart Sort` — customizable in Interface Settings), **never** a persistent tab destination.
  - **3-Tab Alternative (`OD-06`):** If 3 tabs (`Home | Search | Library`) is selected, Settings moves to top-right header gear icon and `+` sits in Library/Home header.
- **Responsive Large-Screen Nav:** On Medium/Expanded tablets and iPad regular width, bottom navigation transforms cleanly into a left **Navigation Rail** (Android) or **`NavigationSplitView` Sidebar** (iOS).

---

## 3. Mini Player Persistence & Transitions

- **Visibility:** Appears smoothly whenever `PlaybackState` is `Loading`, `Playing`, `Paused`, `Buffering`, or recoverable `Error`; hides when Queue is empty (`Idle`).
- **Layout & Clearance:** `60px` visual height floating `8dp`/`8pt` above the transparent Bottom Navigation bar, showing `44×44` square artwork, 1-line truncated title, 1-line truncated artist (plus subtle output route indicator if connected), Play/Pause button (`>= 48dp`/`44pt` hitbox), and optional hairline progress indicator along the bottom edge.
- **Interactions & Button Parity:**
  - **Tap body:** Expands smoothly into Full Player via continuous shared-axis / artwork transition (`Reduced Motion` uses clean cross-fade).
  - **Tap Play/Pause:** Immediate toggle without expanding Full Player.
  - **Swipe left / right:** Next / Previous track (shortcut only — equivalent buttons exist visibly inside Full Player for accessibility).
  - **Long press:** Opens Track Context Menu sheet.

---

## 4. Full Player Interaction Ergonomics

- **Priority Hierarchy:** (1) Top dismissal chevron + playing context title + overflow `⋮`, (2) `1:1` square album artwork, (3) Track title + Artist + Add-to-PlayCard `+` / Favorite button, (4) Interactive seek bar (`>= 48dp`/`44pt` vertical drag hit area) + tabular `elapsed / total` timestamps, (5) Transport row (`Shuffle`, `Previous`, large `Play/Pause` circle, `Next`, `Repeat`), (6) Bottom utility bar (`Output Route` — Android Output Switcher / iOS `AVRoutePickerView` per `OD-17`, `Lyrics`, `Track Info`, `Queue`).
- **Dismissal & Back Behaviour:** Swiping down from header/artwork OR pressing system Back closes Full Player smoothly back to the exact browsing screen beneath while **never** pausing or resetting playback. If a child bottom sheet (`Queue`, `Track Info`, `Output`) is open inside Full Player, Back dismisses the child sheet **first** before dismissing Full Player.
- **Landscape & Tablet Mode:** Automatically switches to a two-column split layout (Artwork left; Metadata + Seek + Controls + Queue/Lyrics tabs right) without interrupting audio.

---

## 5. Track Rows, Gestures & Context Menus

- **Track Row Anatomy:** Minimum `56dp`/`56pt` height (expands vertically at `200%` Dynamic Type / font scaling), `40×40` rounded thumbnail (`6dp`/`6pt`), bold title (accent-colored + 3-bar equalizer when active), secondary artist/album line, compact **`AudioFormatBadge`** (`FLAC`, `ALAC`, `MP3`, `AAC`, etc.), and explicit `⋮` overflow button (`>= 48dp`/`44pt` touch target).
- **Row Gestures (with Mandatory Visible Controls):**
  - **Tap row:** Plays track immediately via global `PlaybackController` (shows Mini Player; does not force Full Player).
  - **Swipe Left:** Quick `Add to Queue` (haptic threshold cue).
  - **Swipe Right:** Quick `Add to PlayCard`.
  - **Long Press / Tap `⋮`:** Opens full **Track Context Menu** bottom sheet (`Play`, `Play next`, `Add to queue`, `Add to PlayCard`, `Go to album`, `Go to artist`, `Track information`, `Edit metadata`, `Locate file`, `Share`, and **visually separated** destructive section: `Remove from library` vs `Delete physical file`).
- **Safety Copy Distinction:** `Remove from library` explicitly states *"Removes from Spot only. File stays on device."* `Delete physical file` triggers a separate red confirmation modal: *"Permanently remove this file from your device?"*.

---

## 6. PlayCard List / Card View Switching (`FR-17`, `OD-02`)

- **Toggle Control:** Segmented or icon switcher (`List` vs `Card`) in Library / PlayCards header persists `preferred_view_mode` per collection or Library view.
- **Invariants on Switch:** Switching between List and Card presentations **must** preserve:
  1. PlayCard identity (`id`).
  2. Exact track membership and user-defined track order.
  3. Active playback indicator and Queue state.
  4. Active selection / scroll context.
- **Never** duplicates PlayCard database rows when changing view style.

---

## 7. Song Space & Track Information Interactions (`OD-01`)

- **Track Information / Track Workspace (`FR-10`):** Opens as a focused detail sheet/route (never duplicating Full Player's full-screen visualizer or large transport layout). Groups data cleanly into: (a) Track Summary + quick actions (`Play`, `Play Next`, `Add to PlayCard`, `Edit Metadata`), (b) Verified Audio Properties (`AudioFormatBadge`, bit depth if lossless, sample rate, bitrate, channels, duration, file size), and (c) Source & Storage Status (`Song Space` / source name, relative path, availability badge, `[Locate File]`).
- **Song Space Storage Settings (`FR-32`):** Displays primary workspace location, indexed counts, last scan time, `[Scan Now]` (strictly read-only), and `[Change Song Space Location]` (explicit modal offering `Move Library`, `Keep Files Where They Are`, or `Rebuild Index`).

---

## 8. Smart Sort Preview & Review Interactions (`OD-05`, `OD-12`, `OD-13`)

- **Mandatory Interactive Preview:** Smart Sort never executes immediately on folder selection. Users inspect a scrollable diff list grouped by deterministic confidence labels:
  - `✓ High confidence` (clear embedded Artist & Album tags)
  - `● Review recommended` (inferred from filename or fallback `Unknown Artist`/`Unknown Album`)
  - `! Needs attention` (exact/possible duplicate or destination collision)
- **Inline Controls:** Checkboxes to exclude individual tracks, tap row to edit destination metadata/folder before running, explicit duplicate resolver (`Keep Existing`, `Keep Both`, `Skip` [safe default], `Replace`), explicit `Move` vs `Copy` summary banner, and confirmation dialog summarizing exact counts (`X files moved, 0 overwritten`) before execution begins.

---

## 9. Settings Grouping & Live Theme Switching

- **Logical Groups:** Settings **must** be grouped into clean categories (`Local Profile [OD-03]`, `Library & Song Space`, `Playback`, `Appearance`, `Audio`, `Smart Sort`, `Backup & Restore [OD-16]`, `Interface`, `About Spot`) rather than one flat list.
- **Live Theme Switching (`Spot Music` ↔ `Spot Studio`):** Tapping a theme updates design tokens immediately in-place (with `200ms` cross-fade or instant swap under Reduced Motion), updating Android system bar contrast and iOS `.preferredColorScheme` without interrupting audio, clearing search, or popping navigation.

---

## 10. Bottom Sheets, Accessibility & Responsive Rules

- **Bottom Sheets:** Used consistently for `+` Add actions, Context Menus, Queue, Track Information, Delete Confirmations, and Duplicate Conflict Resolution. Always include a visual grabber handle, scrim dimming, safe-area bottom inset padding, and Escape/Back dismissal before popping underlying screens.
- **Accessibility Parity Checklist:**
  - Every swipe/drag shortcut (`Mini Player` skip, track-row swipe-to-queue, `Queue` drag handle) **must** have an equivalent accessible tap button or custom accessibility action (`Move Up`/`Move Down`, `⋮` Menu, Full Player transport buttons).
  - Minimum touch targets: **`48dp × 48dp` (Android)** / **`44pt × 44pt` (iOS)** across all controls, including compact filter chips and seek thumbs.
  - All typography and component heights scale cleanly up to **200% font size / Dynamic Type** without text overlap or clipped action buttons.
  - Screen readers announce meaningful labels (e.g., `"Audio format: FLAC lossless"` on `AudioFormatBadge`, `"Playing, After Hours by The Weeknd"` on Mini Player).
