# Spot Mobile — Design System

**Document Status:** Design System Specification (Reference Asset v1.0 + Proposed Tokens Pending Approval)  
**Applies To:** **Spot Mobile** — Native Android (Kotlin + Jetpack Compose) & Native iOS (Swift + SwiftUI)  
**Tagline:** *Your music. Your device. Nothing else.*  
**Cross-References:** [SPOT_APP_FLOW.md](./SPOT_APP_FLOW.md) · [APP_FLOW.md](./APP_FLOW.md) · [WIREFRAME.md](./WIREFRAME.md) · [UI_WIREFRAME.md](./UI_WIREFRAME.md) · [GLOSSARY.md](../Product/GLOSSARY.md) · [OPEN_DECISIONS.md](../Product/OPEN_DECISIONS.md) · [PRD.md](../Product/PRD.md) · [AUDIO_COMPATIBILITY.md](../Architecture/AUDIO_COMPATIBILITY.md) · [PLATFORM_IMPLEMENTATION.md](../Platform/PLATFORM_IMPLEMENTATION.md) · [INDEX.md](../INDEX.md)

---

## 1. Provenance & Governance Rules

Spot Mobile's visual design system separates **verified values observed directly in reference assets** from **proposed tokens pending Product Owner sign-off**.

| Provenance Tag | Source | Rule for Engineering & Design |
|---|---|---|
| **Reference Asset v1.0 Observed** | `Mobile/Spot Theme System_ Music and Studio.png` and `Mobile/SpotAndroidUI.svg` | Use exact hex values, font roles, opacity values, and component geometry documented below as the visual baseline. |
| **`[Proposed — Pending Approval]`** | Open Decisions [OD-19](../Product/OPEN_DECISIONS.md#od-19-format-badge-classification-basis-and-colour-palette) & [OD-20](../Product/OPEN_DECISIONS.md#od-20-design-token-finalization-and-spot-studio-font-licensing) | Engineering teams may implement behind clean token interfaces as reversible defaults, but must **not** treat these values as finalized product sign-off until approved. |

> **Canonical Scope Rule:** This document defines **Spot Mobile** (native Android and native iOS) only. Cross-platform UI wrappers are prohibited. Every component, state, and token applies identically in functional behavior across **Spot Music** and **Spot Studio**.

---

## 2. Design Philosophy

Spot Mobile should feel:

- **Modern & Minimal** — Calm surfaces, generous breathing room, and disciplined visual hierarchy.
- **Immersive & Artwork-First** — Album and PlayCard artwork carry visual emotion; UI chrome stays out of the way.
- **Smooth & Responsive** — Motion supports spatial orientation and never delays taps, scrubs, or list scrolling.
- **Functional & Honest** — Offline-first clarity with zero fake cloud affordances, zero misleading audio quality claims, and clear separation between library metadata and physical file operations.

**Explicit Anti-Patterns (Forbidden):**
- Cyberpunk neon glows, excessive radial gradients, or high-saturation glassmorphism clutter.
- Applying the green accent (`#1ED760`) to every button, border, or row.
- Turning Home into a statistics dashboard or turning Track Information / Song Space into a file-manager spreadsheet.
- Hiding destructive physical file operations behind benign playlist actions.

---

## 3. Dual-Theme Architecture: Spot Music & Spot Studio

Spot Mobile provides two cohesive visual themes sharing one UX architecture:

> *"Two coherent themes. Same UX architecture. Different visual systems."* — Reference Asset v1.0

### 3.1 Theme 01 — Spot Music

*Everyday listening experience. Immersive. Artwork-first. Minimal UI.*

- **Visual Direction:** Deep obsidian backgrounds (`#0B0B0B`), low-elevation charcoal surfaces (`#171717`, `#222222`), crisp white primary typography (`#FFFFFF`), muted neutral secondary metadata (`#A7A7A7`), subtle dark separators (`#222222`–`#383838`), and intentional green accent (`#1ED760`).
- **Background Atmosphere:** Supports subtle dynamic background tinting sampled from active artwork colors (low saturation, clamped luminance so text contrast never drops below WCAG AA).
- **Accent Discipline:** `#1ED760` is reserved for primary listening actions (`Play` CTA), active navigation state, active playing track highlight/equalizer indicator, seek-bar progress fill, and `THEME 01` pill highlights.

### 3.2 Theme 02 — Spot Studio

*Organize. Refine. Complete control. Professional library management. Editorial. High information density.*

- **Visual Direction:** Warm gallery paper background (`#F5F5F2`), crisp white surfaces (`#FFFFFF`), muted stone secondary fills (`#EFEFEB`, `#ECECE8`), deep ink primary text & accent (`#111111`), neutral slate secondary text (`#6F6F6F`), and crisp hairline borders (`#D9D9D6`, `#DCDCD8`).
- **Editorial Typography:** Combines high-contrast editorial serif display (`Library` / `Studio`) with clean geometric sans-serif headings and tabular metadata for focused browsing, PlayCard curation, and Smart Sort inspection.
- **Surface Discipline:** Depth comes from crisp 1px/1dp borders and subtle tonal steps (`#F5F5F2` vs `#FFFFFF` vs `#EFEFEB`) rather than heavy drop shadows.
- **Timing Note:** See [OD-04](../Product/OPEN_DECISIONS.md#od-04-spot-studio-theme-mvp-vs-post-mvp-timing) regarding whether Spot Studio ships in MVP (P0) or P1; token architecture must support both themes from Day 1.

### 3.3 Strict Theme Parity Contract

**Spot Studio is NOT a separate application and NOT a "power-user mode" with different features.**

Switching between **Spot Music** and **Spot Studio** (live from Settings or quick appearance toggle) must **never** alter, reset, or interrupt:
1. Active audio playback, play/pause state, or playback position.
2. Global **Queue** order, Shuffle state, or Repeat state.
3. **Search** query text, filter pills, or result scroll state.
4. **PlayCards** (identity, contents, track order, or List/Card presentation mode).
5. **Library** Index contents, active browse category, or sort order.
6. Current navigation route, back stack, or scroll position.
7. **Smart Sort** analysis, preview diff, or pending confirmation state.
8. **Song Space** and authorized **Music Source** configuration.

Only presentation tokens (colors, borders, typography family weights, corner radii, and elevation/scrim styling) change on theme switch.

---

## 4. Complete Design Token System

### 4.1 Color Tokens — Reference Asset v1.0 Observed Values

All values below are directly observed in `Spot Theme System_ Music and Studio.png` and `SpotAndroidUI.svg`.

| Semantic Token | Spot Music (Theme 01) | Spot Studio (Theme 02) | Provenance & Usage Notes |
|---|---|---|---|
| `color.background` | `#0B0B0B` | `#F5F5F2` | Reference Asset v1.0 Observed — App root canvas |
| `color.surface` | `#171717` | `#FFFFFF` | Reference Asset v1.0 Observed — Cards, list rows, search bar (Music), mini player |
| `color.surfaceElevated` | `#222222` | `#EFEFEB` / `#ECECE8` | Reference Asset v1.0 Observed — Active chip fill (Music `#222222`), artwork fallback container, Studio search fill (`#EFEFEB`), Studio chip fill (`#ECECE8`) |
| `color.surfaceSubtle` | `#141414` | `#F1F1ED` / `#E2E2DD` | Reference Asset v1.0 Observed — Music queue row / full player panel (`#141414`), Studio segmented control track (`#F1F1ED`) & active segment (`#E2E2DD`) |
| `color.accent` | `#1ED760` | `#111111` | Reference Asset v1.0 Observed — Primary CTA, active tab, active indicator, seek progress |
| `color.onAccent` | `#0B0B0B` | `#FFFFFF` | Reference Asset v1.0 Observed — Text/icon inside solid primary CTA |
| `color.textPrimary` | `#FFFFFF` | `#111111` | Reference Asset v1.0 Observed — Primary headings, track titles, active labels |
| `color.textSecondary` | `#A7A7A7` | `#6F6F6F` | Reference Asset v1.0 Observed — Artist names, captions, timestamps, inactive labels |
| `color.textMuted` | `#8E8E8E` / `#8A8A8A` | `#5E5E5E` / `#4A4A4A` | Reference Asset v1.0 Observed (SVG) — Placeholders and supporting captions |
| `color.borderSubtle` | `#222222` / `#262626` / `#2B2B2B` | `#DCDCD8` / `#D9D9D6` | Reference Asset v1.0 Observed (SVG) — Hairlines, row borders, divider lines |
| `color.borderStrong` | `#2E2E2E`–`#383838` | `#D5D5D0` / `#D0D0CC` / `#C5C5C0` | Reference Asset v1.0 Observed (SVG) — Buttons, icon circles, active chips, floating bars |
| `color.navBarSurface` | `#141414` @ `0.88` opacity | `#FFFFFF` @ `0.92` opacity | Reference Asset v1.0 Observed (SVG) — Transparent bottom navigation container |
| `color.topBarSurface` | `#151515` @ `0.88` opacity | `#FFFFFF` (solid/translucent) | Reference Asset v1.0 Observed (SVG) — Top app bar container |
| `color.centerActionFill` | `#2E2F2E` (stroke `#4A4C4A`) | `#6E6E6E` (stroke `#858585`) | Reference Asset v1.0 Observed (SVG) — Center `+` circular button (white `+` icon `#FFFFFF`) |
| `color.seekTrack` | `#333333` | `#DCDCD8` | Reference Asset v1.0 Observed (SVG) — Unplayed seek track |
| `color.seekThumb` | `#FFFFFF` | `#111111` | Reference Asset v1.0 Observed (SVG) — Seek thumb & active progress fill (`#1ED760` in Music, `#111111` in Studio) |
| `color.artworkFallbackIcon` | `#666666` (active `#1ED760`) | `#8A8A85` (active `#111111`) | Reference Asset v1.0 Observed (SVG) — Default note icon inside empty artwork box |

### 4.2 Semantic, Status & Overlay Color Tokens — `[Proposed — Pending Approval]`

> **`[Proposed — Pending Approval]`** ([OD-20](../Product/OPEN_DECISIONS.md#od-20-design-token-finalization-and-spot-studio-font-licensing)): Not defined in Reference Asset v1.0; selected to satisfy WCAG AA contrast against `#0B0B0B`/`#171717` (Spot Music) and `#F5F5F2`/`#FFFFFF` (Spot Studio).

| Semantic Token | Spot Music `[Proposed]` | Spot Studio `[Proposed]` | Usage |
|---|---|---|---|
| `color.error` | `#FF5A52` | `#C81E1E` | Destructive actions (`Delete Physical File`), missing file badge, error banners |
| `color.errorContainer` | `#2D1414` (border `#6B2323`) | `#FEF2F2` (border `#FECACA`) | Error alert containers & Smart Sort failure cards |
| `color.success` | `#1ED760` | `#15803D` | Scan complete, Smart Sort verified, permission granted |
| `color.successContainer` | `#0F1C15` (border `#1E5233`) | `#F0FDF4` (border `#BBF7D0`) | Status confirmation pills (Music tint matches Reference SVG `THEME 01` pill) |
| `color.warning` | `#FBBF24` | `#B45309` | Possible duplicates, unknown metadata, permission warning |
| `color.warningContainer` | `#28200D` (border `#5C4818`) | `#FFFBEB` (border `#FDE68A`) | Smart Sort needs-review banners & conflict callouts |
| `color.info` | `#60A5FA` | `#1D4ED8` | Non-destructive Move/Copy info notes & background progress |
| `color.scrim` | `#000000` @ `0.55` | `#111111` @ `0.35` | Modal bottom sheet backdrop & dialog dimming |
| `color.focusRing` | `#1ED760` (2dp/pt) | `#111111` (2dp/pt) | Keyboard, switch-access, and D-pad focus outline |
| `color.disabledAlpha` | Foreground `0.38` / Fill `0.12` | Foreground `0.38` / Fill `0.12` | Disabled buttons, unavailable/revoked tracks |

### 4.3 Format Badge Tokens — `[Proposed — Pending Approval]`

> **`[Proposed — Pending Approval]`** ([OD-19](../Product/OPEN_DECISIONS.md#od-19-format-badge-classification-basis-and-colour-palette)): Badges represent the **actual detected audio codec/stream** (e.g., distinguishing `ALAC` vs `AAC` inside `.m4a`), never blindly trusting filename extensions and never claiming "Hi-Res" or "Lossless" unless stream properties verify it ([AUDIO_COMPATIBILITY.md](../Architecture/AUDIO_COMPATIBILITY.md)).

| Format Class | Example Labels | Spot Music Pill (Fill / Border / Text) `[Proposed]` | Spot Studio Pill (Fill / Border / Text) `[Proposed]` |
|---|---|---|---|
| **Lossless Compressed** | `FLAC`, `ALAC` | `#12261B` / `#1E5233` / `#6EE7A0` | `#ECFDF3` / `#A7F3D0` / `#065F46` |
| **Uncompressed PCM** | `WAV`, `AIFF` | `#162230` / `#294466` / `#93C5FD` | `#EFF6FF` / `#BFDBFE` / `#1E40AF` |
| **Modern Lossy** | `AAC`, `OPUS`, `VORBIS` | `#202020` / `#383838` / `#D4D4D4` | `#F1F1ED` / `#D5D5D0` / `#333333` |
| **Legacy Lossy** | `MP3` | `#241E16` / `#4A3C26` / `#FCD34D` | `#FEFCE8` / `#FDE68A` / `#854D0E` |
| **Unsupported / Corrupt** | `UNSUPPORTED`, `ERROR` | `#2D1414` / `#6B2323` / `#FCA5A5` | `#FEF2F2` / `#FECACA` / `#991B1B` |

### 4.4 Typography Tokens

#### Reference Asset v1.0 Observed Typography

| Role | Spot Music (Reference v1.0) | Spot Studio (Reference v1.0) | Observed SVG Sizes |
|---|---|---|---|
| **Display** | `Spotty Mix` (Geometric Bold Display) | `Library` Editorial Serif (`Playfair Display` italic/bold in SVG) | `30–32px` |
| **H1 / Title** | `Inter Bold`, `28–32` | `Neue Montreal`, `26–32` *(Licensing pending `OD-20`)* | `21–30px` |
| **H2 / Section** | `Inter SemiBold`, `20–24` | `Neue Montreal`, `18–22` *(Licensing pending `OD-20`)* | `18–21px` |
| **Body** | `Inter Regular`, `14–16` | `Inter Regular`, `14–16` | `13–15.5px` |
| **Caption** | `Inter Medium`, `12` | `Inter Medium`, `12` | `10.5–12.5px` |

#### Font Licensing & Platform Fallback Policy (`OD-20`)

Because `Neue Montreal` and `Spotty Mix` are commercial/brand typefaces requiring mobile embedding licenses ([OD-20](../Product/OPEN_DECISIONS.md#od-20-design-token-finalization-and-spot-studio-font-licensing)):
- **Open-Source / System Baseline `[Proposed — Pending Approval]`:**
  - **Spot Music:** Bundled `Inter` (or system sans: Android `Roboto`, iOS `SF Pro`) with geometric Bold/ExtraBold weights (`700`–`800`) for Display/H1.
  - **Spot Studio:** Bundled `Inter` (or system sans) for UI/Body + open-source `Playfair Display` (matching `SpotAndroidUI.svg`) or native system serif (**Apple `New York`** via `.fontDesign(.serif)` on iOS; **`Roboto Serif`** / `Playfair Display` on Android) for Display headings.

#### Typographic Scale & Platform Mapping — `[Proposed — Pending Approval]`

| Token | Size (`sp` / `pt`) | Line Height | Weight (Music / Studio) | Tracking | Android Compose Style | iOS SwiftUI Dynamic Type Style |
|---|---|---|---|---|---|---|
| `type.display` | `30` | `36` | `800` Sans / `700` Serif | `-0.8` | `displaySmall` | `.largeTitle` (scaled) |
| `type.h1` | `24` (range `24–32`) | `30` | `700` / `600` | `-0.4` | `headlineMedium` | `.title` |
| `type.h2` | `20` (range `18–24`) | `26` | `600` / `600` | `-0.2` | `titleLarge` | `.title3` |
| `type.title` | `16` | `22` | `700` / `600` | `0.0` | `titleMedium` | `.headline` |
| `type.body` | `14` (range `14–16`) | `20` | `400` / `400` | `0.0` | `bodyMedium` | `.subheadline` / `.body` |
| `type.bodyCompact` | `13.5` | `18` | `600` / `600` | `0.0` | `bodyMedium` | `.subheadline` (semibold) |
| `type.caption` | `12` | `16` | `500` / `500` | `+0.1` | `labelMedium` | `.caption` |
| `type.micro` | `11` (`10.5–11.5`) | `14` | `600` / `600` | `+0.8` | `labelSmall` | `.caption2` |

- **Tabular Numerals:** All playback timers (`1:12 / 4:20`), track durations, sample rates, bitrates, and Smart Sort file counts **must** enable tabular figures (`fontFeatureSettings = "tnum"` in Compose; `.monospacedDigit()` in SwiftUI) to prevent horizontal jitter during playback ticks.
- **Dynamic Type & Font Scaling:** All text uses `sp` (Android) and `Font.TextStyle` / `@ScaledMetric` (iOS) and must scale cleanly up to **200%** without clipping.

### 4.5 Spacing Scale & Layout Grids — `[Proposed — Pending Approval]`

Spot Mobile uses a `4dp` / `4pt` spatial grid:

| Token | Value (`dp` / `pt`) | Primary Usage |
|---|---|---|
| `space.xs` | `4` | Tight icon-to-label gaps, badge padding, progress bar clearance |
| `space.sm` | `8` | Chip spacing, track row internal gap, artwork-to-text gap |
| `space.md` | `12` | Card internal padding, vertical gap between list rows |
| `space.base` | `16` | Standard phone horizontal screen margin, section item gaps |
| `space.lg` | `24` | Section vertical separation, sheet top/bottom padding, tablet margins |
| `space.xl` | `32` | Major layout group breaks, onboarding hero padding |
| `space.xxl` | `48` | Empty-state vertical breathing room, full-player vertical spacers |

**Layout Grid Rules (`[Proposed — Pending Approval]`):**
- **Compact Phone (`< 600dp` / iOS Compact):** `16dp/pt` side margins, 4-column underlying grid, 2-column PlayCard card grid (`12dp/pt` gutter).
- **Medium / Foldable / Tablet (`>= 600dp` / iOS Regular):** `24–32dp/pt` side margins, 3–5 column PlayCard card grid, max `720dp/pt` single-column readable width for Settings, Track Details, and Smart Sort Config/Preview.
- **Bottom Safe-Area Clearance:** Scrollable content containers must include bottom content padding equal to `MiniPlayer (60) + Gap (8) + BottomNav (74) + System Bottom Inset + 16` so the final track row is never hidden behind floating playback/nav chrome.

### 4.6 Corner Radii — Reference Asset v1.0 Geometry & Proposed Scale

Observed directly from `SpotAndroidUI.svg`:

| Component | Spot Music (Observed SVG) | Spot Studio (Observed SVG) | Proposed Semantic Token |
|---|---|---|---|
| **Bottom Navigation Bar** | `22px` (`rx:22`) | `22px` (`rx:22`) | `radius.navBar` (`22dp/pt`) |
| **Primary / Secondary Button** | `16px` (`rx:16`) | `12px`–`13px` (inner fill `9px`) | `radius.button` (`16` Music / `12` Studio) |
| **Mini Player** | `16px` (`rx:16`) | `12px` (`rx:12`) | `radius.miniPlayer` (`16` Music / `12` Studio) |
| **Full Player Panel / Sheet** | `16px` (`rx:16`) | `16px` (`rx:16`) | `radius.cardLarge` (`16dp/pt`) |
| **Chips / Format Badges** | `14px` (height `28px` = full pill) | `14px` (height `28px` = full pill) | `radius.pill` (`999dp/pt` / Capsule) |
| **Track Row Container** | `12px` (`rx:12`) | `12px` (`rx:12`) | `radius.row` (`12dp/pt`) |
| **Top App Bar** | `12px` (`rx:12`) | `10px` (`rx:10`) | `radius.topBar` (`12` Music / `10` Studio) |
| **Search Bar** | `10px` (`rx:10`) | `10px` (`rx:10`) | `radius.input` (`10dp/pt`) |
| **Mini Player Artwork** | `8px` (`rx:8`) | `6px` (`rx:6`) | `radius.artworkSmall` (`8` Music / `6` Studio) |
| **Track Row Artwork (`40×40`)** | `6px` (`rx:6`) | `6px` (`rx:6`) | `radius.artworkThumb` (`6dp/pt`) |
| **Segmented Control** | `—` | `8px` outer / `6px` inner | `radius.segment` (`8`/`6dp/pt`) |
| **Icon / Center `+` / Play Circle** | `50%` (Circle) | `50%` (Circle) | `radius.circle` |

### 4.7 Elevation, Surface Hierarchy & Translucency

| Layer | Surface Role | Spot Music Treatment | Spot Studio Treatment |
|---|---|---|---|
| **Level 0** | App Canvas | `#0B0B0B` + optional subtle artwork tint | `#F5F5F2` + subtle paper/structural tone |
| **Level 1** | Cards, Track Rows, Inputs | `#171717` + `1px` `#262626`–`#2E2E2E` stroke | `#FFFFFF` + `1px` `#DCDCD8` stroke |
| **Level 2** | Elevated Chips, Active Tiles | `#222222` + `1px` `#3B3B3B` stroke | `#EFEFEB` / `#E2E2DD` + `1px` `#D5D5D0` |
| **Level 3** | Floating Top Bar, Mini Player, Bottom Nav | `#141414`/`#151515` @ `0.88` + adaptive scrim/blur | `#FFFFFF` @ `0.92` + crisp `#D0D0CC` border + subtle blur |
| **Level 4** | Bottom Sheets, Dialogs, Full Player | `#171717` / `#0B0B0B` + scrim backdrop | `#FFFFFF` / `#F5F5F2` + crisp border + soft ambient shadow |

- **Blur & Translucency Limits (`[Proposed — Pending Approval]`):**
  - **Android:** Use `Modifier.blur` / `RenderEffect` (`16dp`–`24dp` radius) on API 31+ where safe; fall back cleanly to higher-opacity solid scrim (`0.94`) on API 26–30 or when battery saver / reduced transparency is active.
  - **iOS:** Use `.ultraThinMaterial` / `.regularMaterial` tinted with theme surface; automatically fall back to opaque theme surface when `UIAccessibility.isReduceTransparencyEnabled` is enabled.

### 4.8 Iconography & Artwork Standards

- **Platform-Native Icon Sets:**
  - **Android:** **Material Symbols** (Rounded/Outlined, `24dp` standard viewport, `1.8`–`2.0` stroke parity).
  - **iOS:** **SF Symbols** (`medium` / `semibold` weight matching stroke `1.7–2.0pt`).
  - **Active vs Inactive:** Selected tabs and active toggles use **filled** glyphs (especially in Spot Music); inactive states use **outlined** glyphs.
  - **Custom Vector Marks:** Animated 3-bar equalizer (`SpotAndroidUI.svg` lines 225–227) for the actively playing row; static bars when paused or when Reduced Motion is active.
- **Artwork Proportions & Fallbacks:**
  - Always `1:1` square aspect ratio with `ContentScale.Crop` (Android) / `.scaledToFill().clipped()` (iOS).
  - **PlayCard Cover:** Custom user-selected image OR automatic `2×2` grid mosaic of up to 4 member track artworks (or single cover if `< 4` unique covers).
  - **Missing/Unreadable Artwork Fallback:** Render `#222222` (Music) or `#EFEFEB` (Studio) container with `1px` border and centered music-note icon (`#666666` Music / `#8A8A85` Studio; accent-tinted when actively playing). Never stretch non-square embedded images or display broken image icons.

---

## 5. Component Specifications

All dimensions below combine **Reference Asset v1.0 Observed Geometry** (`SpotAndroidUI.svg`) with accessibility hit-target rules.

| Component | Observed Geometry (v1.0) | Spot Music Styling | Spot Studio Styling | Accessibility & State Notes |
|---|---|---|---|---|
| **Primary Button** | `56px` height (`rx:16` Music; `60px` outer `rx:13` + `50px` inner `rx:9` Studio) | Fill `#1ED760`, text/icon `#0B0B0B`, bold `15.5px` | Framed `#FFFFFF` border `#D5D5D0` with `#111111` inner pill (or solid `#111111`), text `#FFFFFF` | Min `48dp`/`44pt` touch target; disabled `38%` opacity; single-line or clean wrap at 200% font scale |
| **Secondary Button** | `56px` height (`rx:16` Music / `rx:12` Studio) | Fill `#171717`, stroke `#303030` (`1.2px`), text `#FFFFFF` | Fill `#FFFFFF`, stroke `#D5D5D0` (`1.2px`), text `#111111` | Used for `Shuffle`, `Scan Device`, secondary modal actions |
| **Icon Button** | `56px` circle (`r=28`) | Fill `#171717`, stroke `#383838`, icon `#FFFFFF` | Fill `#FFFFFF`, stroke `#D0D0CC`, icon `#111111` | Always includes `contentDescription` / `.accessibilityLabel` |
| **Text Input** | `48–56px` height, `rx:10–12` | Fill `#171717`, stroke `#2E2E2E` (focus `#1ED760`), text `#FFFFFF` | Fill `#EFEFEB`/`#FFFFFF`, stroke `#DCDCD8` (focus `#111111`), text `#111111` | Clear inline validation error in `color.error` below field |
| **Search Pill / Bar** | `42px` visual height (`rx:10`) | Fill `#171717`, stroke `#2E2E2E`, placeholder `#8E8E8E` | Fill `#EFEFEB`, stroke `#DCDCD8`, placeholder `#6F6F6F` | Wrap touch container to `>= 48dp`/`44pt`; Home pill collapses smoothly to top-right (`OD-07`) |
| **Filter Pills & Tabs** | Pills `28px` height (`rx:14`); underline tabs (`2px` bar) | Active pill `#222222` stroke `#3B3B3B` white text; inactive `#171717`; active tab `#1ED760` | Active pill `#111111` white text; inactive `#ECECE8` stroke `#D9D9D6`; active tab `#111111` | Horizontal scroll with `48dp`/`44pt` invisible vertical hit padding around `28px` visual pill |
| **Format Badge** | Compact pill (`20–22px` height, `rx:10–14`) | Muted dark semantic tint (`§4.3`), `10.5–11px` SemiBold | Crisp light semantic tint (`§4.3`), `10.5–11px` SemiBold | Non-interactive or grouped with row; reads `"FLAC audio"` to screen readers (`OD-19`) |
| **Top App Bar** | `54px` height (`rx:12` Music / `rx:10` Studio) | `#151515` @ `0.88`, stroke `#2D2D2D`, `21px` Bold title | `#FFFFFF`, stroke `#D9D9D6`, `21px` Bold title + view switcher (`36px` segment) | Adapts header actions per `OD-07` (no fake cloud bell icon) |
| **Transparent Nav Bar** | `74px` height (`rx:22`), center `+` circle `58px` (`r=29`) | `#141414` @ `0.88`, stroke `#2F2F2F`, active `#1ED760`, center `+` `#2E2F2E` | `#FFFFFF` @ `0.92`, stroke `#D0D0CC`, active `#111111`, center `+` `#6E6E6E` | Evaluates 5-slot vs 3-tab (`OD-06`); center `+` triggers modal sheet, never a route |
| **Mini Player** | `60px` height (`rx:16` Music / `rx:12` Studio), `44×44` art | `#171717`, stroke `#2E2E2E`, play/pause circle `34px` (`r=17`) `#121212` stroke `#CCCCCC` | `#FFFFFF`, stroke `#D9D9D6`, play/pause circle `34px` `#FFFFFF` stroke `#111111` | Floating above Bottom Nav; `48dp`/`44pt` hit slop on Prev & Play/Pause |
| **Full Player** | Seek track `4px` (`r=5.5` thumb), Play circle `50px` (`r=25`) | Active seek `#1ED760`, play circle `#1F1F1F` stroke `#FFFFFF` (or solid `#FFFFFF`/`#1ED760` per state) | Active seek `#111111`, play circle `#111111` white play icon | Seek bar requires `48dp`/`44pt` vertical drag hit area |
| **Track Row** | `56px` min height (`rx:12`), `40×40` art (`rx:6`) | `#171717` (playing) / `#141414` (queue), playing title `#1ED760` + equalizer | `#FFFFFF`, stroke `#DCDCD8`, playing indicator `#111111` bold + equalizer | Expands vertically for 200% Dynamic Type; dimmed + warning badge if file missing |
| **PlayCard (List & Card)** | List `56px+` row; Card `1:1` art + 2-line footer | Clean `#171717` card, subtle `#2B2B2B` stroke | Crisp `#FFFFFF` card, `#DCDCD8` stroke, editorial typography | Seamless List ↔ Card switch preserving identity, order, and playback state (`OD-02`) |
| **Bottom Sheets & Dialogs** | `24px` top radius (sheet); `16–24px` (dialog) | `#171717` surface, `#303030` drag handle, `#000000` @ `0.55` scrim | `#FFFFFF` surface, `#D0D0CC` drag handle, `#111111` @ `0.35` scrim | Must respect system insets, Back dismissal order, and never trap focus |

---

## 6. Component & Screen States

Every primary screen and interactive component must explicitly implement all six states:

1. **Loading / Progress State:**
   - *Initial Index Hydration:* Skeleton placeholders matching `56px` track rows (`#171717`/`#222222` in Music; `#EFEFEB`/`#E2E2DD` in Studio).
   - *Library Scanning / Smart Sort Analysis / Execution:* Non-blocking progress bar or compact inline banner showing processed/total count and a **Cancel / Hide** action. Never freezes UI playback or scrolling.
2. **Empty State:**
   - Centered, calm visual with icon, concise title, 1-sentence explanation, and single primary CTA (e.g., *Empty Library* → `Select Song Space` / `Scan Device`; *Empty PlayCards* → `Create PlayCard`; *Empty Search* → `Try another title, artist, album, or format`).
3. **Error State:**
   - Inline warning/error banner or recoverable card using `color.errorContainer` / `color.warningContainer`. Never fail silently. Includes concrete recovery CTA (`Grant Permission`, `Re-locate Folder`, `Skip Track`, `Resume Journal`, `Remove from Library`).
4. **Press / Active State:**
   - Immediate visual response (`<= 16ms`): subtle opacity/tint overlay + optional `0.97` scale on tactile cards/buttons; ripple (`rememberRipple` / `indication`) on Android, highlight/opacity tint on iOS.
5. **Disabled State:**
   - `38%` foreground opacity, `12%` container opacity, non-clickable, announced as disabled to TalkBack/VoiceOver, with supporting helper text when an action (like `Confirm Smart Sort`) requires prior selection.
6. **Focus State:**
   - Visible `2dp`/`2pt` high-contrast focus ring (`#1ED760` in Music; `#111111` in Studio) around interactive controls for external keyboards, Switch Access, and foldable D-pad navigation.

---

## 7. Motion, Reduced Motion & Haptic Feedback

### 7.1 Motion Principles & Timings — `[Proposed — Pending Approval]`

Animations communicate continuity and spatial hierarchy without blocking rapid taps:

| Interaction | Motion Behavior `[Proposed]` | Duration / Curve `[Proposed]` |
|---|---|---|
| **Button / Row Press** | Subtle scale (`0.98`) + highlight tint | `100ms` ease-out |
| **Mini Player → Full Player** | Shared-axis vertical sheet expansion + artwork morph | `300ms` critically damped spring (no bounce overshoot) |
| **Home Search Pill Collapse** | Continuous scroll-fraction interpolation (`0.0 → 1.0`) | Scroll-driven (zero post-scroll snap delay) |
| **Play / Pause & Equalizer** | Icon morph + gentle bar oscillation when playing | `160ms` ease-in-out |
| **PlayCard List ↔ Card Switch** | Cross-fade + subtle layout transition | `200ms` ease-in-out |
| **Bottom Sheet Present / Dismiss** | Vertical slide + backdrop scrim fade | `240ms` decelerate / `180ms` accelerate |
| **Live Theme Switch** | Cross-fade over current frame without recreating player/nav state | `200ms` linear fade |

### 7.2 Reduced Motion Compliance

When OS Reduced Motion is enabled (`Settings.Global.ANIMATOR_DURATION_SCALE == 0` / Android `AccessibilityManager` OR iOS `UIAccessibility.isReduceMotionEnabled`):
- Disable shared-element bounds morphing, spring overshoot, skeleton shimmer sweeps, and continuous equalizer bar animation (render static playing bars).
- Replace slide/expand transitions with instant state swaps or subtle `<= 150ms` opacity cross-fades.
- Keep scroll-driven Search Pill transition functional without abrupt animation triggers.

### 7.3 Haptic Feedback — Platform Native

Haptics reinforce tactile precision on intentional milestones without spamming every list scroll:

| Action | Android (`HapticFeedback` / `HapticFeedbackConstants`) | iOS (`UIImpactFeedbackGenerator` / `UINotificationFeedbackGenerator`) |
|---|---|---|
| **Primary Play / Pause / Favorite** | `TextHandleMove` / subtle `CLOCK_TICK` | `UIImpactFeedbackGenerator(style: .light)` |
| **Long-Press Context Menu / Drag Start** | `LongPress` / `DRAG_START` | `UIImpactFeedbackGenerator(style: .medium)` |
| **Swipe-Row Threshold Crossed** | `GESTURE_THRESHOLD_ACTIVATE` | `UISelectionFeedbackGenerator().selectionChanged()` |
| **Smart Sort Confirmed / Complete** | `CONFIRM` | `UINotificationFeedbackGenerator().notificationOccurred(.success)` |
| **Destructive Action / Validation Error** | `REJECT` | `UINotificationFeedbackGenerator().notificationOccurred(.warning)` / `.error` |

---

## 8. Accessibility, Contrast & Touch Targets

### 8.1 WCAG AA Contrast Verification

Minimum contrast targets across **both** Spot Music and Spot Studio:
- **Normal body/caption text (`< 18pt`):** `>= 4.5:1`
- **Large text (`>= 18pt` or `>= 14pt` bold) & UI borders/icons:** `>= 3.0:1`

**Verified Reference v1.0 Pairings:**
- **Spot Music:** `#FFFFFF` on `#0B0B0B` (`~19.7:1`), `#FFFFFF` on `#171717` (`~17.9:1`), `#A7A7A7` on `#0B0B0B` (`~8.0:1`), `#A7A7A7` on `#171717` (`~7.2:1`), `#1ED760` on `#0B0B0B` (`~10.5:1`), `#0B0B0B` on `#1ED760` (`~10.5:1`).
  - *Guardrail:* Never place `#1ED760` on `#FFFFFF` or `#F5F5F2` (fails AA at ~1.9:1); Spot Studio intentionally switches accent to `#111111`.
  - *Guardrail:* Avoid `#8A8A8A` / `#666666` for readable text on `#171717`; restrict `#666666` strictly to decorative fallback artwork glyphs and ensure readable captions stay at `#A7A7A7` (`>= 7:1`).
- **Spot Studio:** `#111111` on `#F5F5F2` (`~17.3:1`), `#111111` on `#FFFFFF` (`~18.9:1`), `#6F6F6F` on `#FFFFFF` (`~5.03:1`), `#6F6F6F` on `#F5F5F2` (`~4.62:1`).
  - *Guardrail:* Keep Spot Studio secondary text at `#6F6F6F` or darker (`#5E5E5E` / `#4A4A4A`); never lighten secondary text on `#F5F5F2` below `#6F6F6F` or it will drop under `4.5:1`.

### 8.2 Minimum Touch Targets

- **Android:** `48dp × 48dp` minimum interactive target (`Modifier.defaultMinSize` / `minimumInteractiveComponentSize()`).
- **iOS:** `44pt × 44pt` minimum interactive target (`.frame(minWidth: 44, minHeight: 44)` / `.contentShape(Rectangle())`).
- **Visual vs Hitbox Separation:** Compact visual elements observed in `SpotAndroidUI.svg` — specifically **Filter Chips (`28px` height)**, **Mini Player Play/Pause circle (`34px`)**, **Mini Player Prev icon**, **Full Player Seek Thumb (`11px` diameter)**, and **overflow `⋮` buttons** — **must** expand their invisible interactive hit box to `>= 48dp` (Android) / `>= 44pt` (iOS) with `>= 8dp/pt` spacing between adjacent hit targets.

---

## 9. Native Token Implementation Architecture

### 9.1 Android (Kotlin + Jetpack Compose)

Implement a centralized `SpotTheme` wrapper that bridges Spot Mobile tokens with Material 3 (`MaterialTheme`) without leaking raw hex literals into feature screens:

```kotlin
// Conceptual architecture — actual package path per ARCHITECTURE.md
@Immutable
data class SpotColors(
    val background: Color,
    val surface: Color,
    val surfaceElevated: Color,
    val surfaceSubtle: Color,
    val accent: Color,
    val onAccent: Color,
    val textPrimary: Color,
    val textSecondary: Color,
    val borderSubtle: Color,
    val borderStrong: Color,
    val navBarSurface: Color,
    val error: Color,
    val success: Color,
    val warning: Color,
    val isDark: Boolean
)

enum class SpotThemeMode { SPOT_MUSIC, SPOT_STUDIO }

val LocalSpotColors = staticCompositionLocalOf<SpotColors> { error("SpotTheme not provided") }
val LocalSpotShapes = staticCompositionLocalOf<SpotShapes> { error("SpotTheme not provided") }
val LocalSpotTypography = staticCompositionLocalOf<SpotTypography> { error("SpotTheme not provided") }
val LocalSpotSpacing = staticCompositionLocalOf { SpotSpacing() }
```

- **System Bars Sync:** Whenever `SpotThemeMode` changes, update `WindowInsetsControllerCompat` (`isAppearanceLightStatusBars` and `isAppearanceLightNavigationBars`) via `SideEffect` so status bar icons remain legible in edge-to-edge mode.

### 9.2 iOS (Swift + SwiftUI)

Implement a shared `@Observable` theme container injected via SwiftUI `EnvironmentValues`:

```swift
// Conceptual architecture — actual module path per PLATFORM_IMPLEMENTATION.md
enum SpotThemeMode: String, Codable, CaseIterable {
    case spotMusic
    case spotStudio
}

struct SpotThemeTokens: Sendable {
    let mode: SpotThemeMode
    let colors: SpotColorTokens
    let typography: SpotTypographyTokens
    let radii: SpotRadiusTokens
    let spacing: SpotSpacingTokens
}

private struct SpotThemeEnvironmentKey: EnvironmentKey {
    static let defaultValue: SpotThemeTokens = .spotMusic
}

extension EnvironmentValues {
    var spotTheme: SpotThemeTokens {
        get { self[SpotThemeEnvironmentKey.self] }
        set { self[SpotThemeEnvironmentKey.self] = newValue }
    }
}
```

- **Color Scheme Sync:** Apply `.preferredColorScheme(theme.mode == .spotMusic ? .dark : .light)` at the root `WindowGroup` container so native sheets, `AVRoutePickerView`, `.fileImporter`, and status bars automatically adopt matching light/dark system chrome without recreating playback or navigation state.
