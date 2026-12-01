# Spot Mobile — Dual-Platform SVG Wireframes Plan

## Goal
Produce complete, dual-theme (`Spot Music` dark + `Spot Studio` light), platform-authentic SVG UI wireframes separately for `Mobile/Android` and `Mobile/iOS`, faithfully reflecting all 28 Spot Mobile documentation files, `Spot Theme System_ Music and Studio.png`, and `SpotAndroidUI.svg`.

## Decisions Confirmed
- **Visual Style:** Dual-theme high-fidelity UI wireframes (`Spot Music` `#0B0B0B`/`#1ED760` + `Spot Studio` `#F5F5F2`/`#111111`) per platform (`OD-04`, `OD-20`).
- **Structure:** Master overview SVG board + 6 individual flow SVG files inside `wireframes/` for both `Mobile/Android` and `Mobile/iOS`.
- **Navigation:** 5-slot transparent floating bar (`Home | Search | + | Library | Settings`) + collapsing Home Search Pill without fake cloud notification bell (`OD-06`, `OD-07`).
- **Scope:** Full P0 + P1 screens, error/permission recovery, responsive tablet/landscape, and native OS media/output surfaces.

## Tasks
- [x] Write modular Python SVG builders in scratch space using verified `DESIGN.md` tokens and platform-native Android (M3/Compose) vs iOS (HIG/SwiftUI) primitives -> Verify: Clean XML generation.
- [x] Generate `Mobile/Android/Spot_Android_Master_Wireframe.svg` and 6 Android flow SVGs (`01`–`06`) -> Verify: All 7 files valid XML and visually checked.
- [x] Generate `Mobile/iOS/Spot_iOS_Master_Wireframe.svg` and 6 iOS flow SVGs (`01`–`06`) -> Verify: All 7 files valid XML and visually checked.
- [x] Validate SVG XML parsing, color token accuracy, contrast/clipping checks via rendered screenshots -> Verify: Zero overlaps, clipped labels, or broken SVG markup.
- [x] Audit implemented Spot Desktop (`src/`) components, tokens, badges, and flows; align all Android and iOS SVG wireframes (`SpotLogo` S-Pulse mark, split spec-plate `AudioFormatBadge`, `AudioQualityBadge`, Studio warm paper tokens, 3-step `FirstLaunchWizard`, `GlobalSearchModal`, `LibraryView` + `AlbumBranchedPanel`, `TrackContextMenu`, `FullPlayer` 4 tabs & `RadialCommandRing`, `SmartSortView`, `SettingsView`, `ErrorBanner`) -> Verify: Regenerate all 14 SVGs, pass `ET.parse` XML validation, and verify rendered PNG previews.

## Done When
- [x] All 14 SVG files (7 Android + 7 iOS) exist, parse cleanly as valid XML/SVG, and pass visual inspection.
