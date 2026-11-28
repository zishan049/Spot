# Waveform Disk Cache, Full Player Volume & Full Keyboard Shortcuts

## Goal
Add a dedicated persistent disk cache under `cache/waveforms`, centered volume controls below transport in the Full Player, and a complete conflict-free desktop keyboard shortcut system synced across `App.tsx`, menus, and Settings.

## Tasks
- [x] **Dedicated `cache/waveforms` directory & state** (`src-tauri/src/lib.rs`, `app_state.rs`, `commands/app.rs`, `src/types/settings.ts`): Add `waveforms_dir` (`cache/waveforms`) to storage paths, `AppState`, and `SystemHealth` (`waveformsDir`).
- [x] **Persistent bounded waveform cache & clearing** (`src-tauri/src/library/lyrics/transcriber/waveform.rs`, `commands/lyrics.rs`, `lib.rs`, `src/services/ipc.ts`, `SettingsView.tsx`): Store validated binary `.wf` files keyed by track metadata + bin count with 64 MiB LRU eviction, add `clear_waveform_cache_cmd`, and wire `Clear Waveform Cache` + `Waveforms Cache` path in Settings.
- [x] **Volume controls in Full Player** (`src/components/player/FullPlayer.tsx`): Add mute toggle (`AnimatedVolumeIcon`), `ElasticSlider` volume control, and tabular volume percentage centered below the transport buttons.
- [x] **Unified keyboard shortcuts & Settings Shortcuts view** (`src/utils/shortcuts.ts`, `src/stores/useAppStore.ts`, `src/app/App.tsx`, `src/components/layout/navItems.ts`, `src/components/layout/GlobalContextMenu.tsx`, `src/features/settings/SettingsView.tsx`): Define all playback, seek, volume, player, drawer, theme, sidebar, and `Alt+1`–`Alt+6` navigation shortcuts cleanly in one module and sync all menus/badges/Settings UI.
- [ ] **Unit tests & verification**: Rust waveform cache tests + Vitest `shortcuts.test.ts` added; run `npm run typecheck`, `npm run test`, and `npm run test:rust` locally.
