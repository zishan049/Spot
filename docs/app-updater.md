# Spot Desktop App Updater Plan

## Overview
Add signed, offline-respectful auto-updating across Windows (NSIS with custom Spot installer icon & data-preserving hooks) and Linux (`deb`, `appimage`) using Tauri v2 (`tauri-plugin-updater`, `tauri-plugin-process`), modeled after `Syncd/Desktop` and integrated into Spot's Luminous Frosted Glass UI.

## Decisions
1. **Release Source**: GitHub Releases for `zishan049/Spot` (`https://github.com/zishan049/Spot/releases/latest/download/latest.json`).
2. **Offline-First Behavior**:
   - Manual **"Check for Updates"** works on demand in Settings.
   - Persist `autoCheckUpdates: boolean` (default `false`) in `AppSettings` (`SQLite` + `AppSettings` TypeScript type). When enabled, perform a single silent check after boot splash/hydration finishes.
   - Keep WebView CSP strict (`connect-src` unchanged) because `tauri-plugin-updater` performs HTTPS manifest & binary fetches from Rust.
3. **Playback-Safe Glass UX**:
   - Store updater state globally in Zustand (`src/stores/useUpdaterStore.ts`) so progress survives route changes.
   - **Download then Restart**: Support two-phase `update.download()` -> `ready` state -> user-triggered `"Restart to Update"` (`update.install()` + `relaunch()`), ensuring active audio playback is never interrupted without explicit confirmation (plus pause/persist cleanly before relaunch).
   - Provide both a dedicated **Application & Updates** section in `SettingsView.tsx` and a non-intrusive dismissible **Update Banner / Modal** (`UpdateNotice.tsx`) mounted inside `App.tsx` showing release notes, live download progress bar, and `"Restart to Update"`.
4. **Windows NSIS + Linux Packaging & Installer Icon**:
   - Set `bundle.createUpdaterArtifacts = true` and `bundle.windows.nsis.installerIcon = "icons/icon.ico"` + `installerHooks = "./nsis/hooks.nsh"` in `src-tauri/tauri.conf.json` so Windows installer uses Spot's own icon rather than the default NSIS icon and preserves `$INSTDIR\db`, `data`, `cache` during `$UpdateMode = 1` silent upgrades.
   - Add `.github/workflows/desktop-release.yml` (Windows `--bundles nsis`, Linux `--bundles deb,appimage`) and `.github/workflows/desktop-ci.yml`.
   - Generate a Minisign keypair cleanly outside the repo (`%USERPROFILE%\.tauri\spot.key`) so `tauri.conf.json` ships with a valid real `pubkey` and the private key is ready for `TAURI_SIGNING_PRIVATE_KEY` GitHub Secret.

## Verification Scope
- Re-verify all Queue / Up Next / RadialMenu / FullPlayer ContextMenu fixes (`Zero Sparkle`, `Zero BranchedMenu`, `tsc --noEmit`, `vitest run`, `cargo test`, `cargo check`, `vite build`).
- Add Vitest coverage in `AppShell.test.tsx` for Updater Settings controls, `autoCheckUpdates` persistence/default `false`, Update Ready banner & release notes UI, and download progress transitions.
