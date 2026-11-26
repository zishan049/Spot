# Spot Desktop — Build, Run, Codec, Schema, and Recovery Guide

## 1. Build, Run, and Package Instructions

### Prerequisites
- **Node.js:** v20+ (verified on v25.5.0 / npm 11.10.1)
- **Rust toolchain:** stable MSVC toolchain (verified on `rustc 1.95.0` / `cargo 1.95.0`)
- **Windows:** Windows 10 (1809+) or Windows 11 with Microsoft Edge WebView2 Runtime (preinstalled on Windows 11)

### Commands
```bash
# Install frontend dependencies
npm install

# Run frontend TypeScript check, Vitest suite, and Vite production bundle
npm run typecheck
npm test
npm run build

# Run Rust unit & integration test suite (embeds ComCtl32 v6 manifest on Windows)
npm run test:rust

# Run full desktop app in development mode
npm run tauri dev

# Build production desktop installer/executable
npm run tauri build
```

---

## 2. Supported OS and Codec Matrix

| Platform | Output Backend | File Reveal | Status |
|---|---|---|---|
| **Windows 10 / 11** | `cpal` (WASAPI) | `explorer /select,<path>` | Primary verified target |
| **macOS** | `cpal` (CoreAudio) | `open -R <path>` | Portable adapter in place (unverified on macOS hardware in this session) |
| **Linux** | `cpal` (ALSA) | `xdg-open <parent>` | Portable adapter in place (unverified on Linux hardware in this session) |

| Format / Extension | Container | Codec | Scan & Metadata | Playback & Seek | Notes |
|---|---|---|---|---|---|
| `.mp3` | MPEG | MP3 | Yes | Yes | Lossy |
| `.flac` | FLAC | FLAC | Yes | Yes | Lossless; Hi-Res never inferred from extension |
| `.wav` | RIFF / WAVE | PCM / ADPCM | Yes | Yes | Lossless only when PCM verified |
| `.m4a` | MPEG-4 | AAC-LC / ALAC | Yes | Yes | Distinguishes AAC (lossy) vs ALAC (lossless) |
| `.aac` | ADTS | AAC-LC | Yes | Yes | Lossy |
| `.ogg` | Ogg | Vorbis | Yes | Yes | Ogg Opus marked `unsupported_codec` |
| `.opus` / `.aiff` / `.wma` | — | — | Excluded from playable scan | No | Not promised in UI (ADR-001) |

---

## 3. SQLite Schema & Migration Notes

- Stored in `<AppLocalData>/spot.db` (overridable via `SPOT_DATA_DIR` environment variable).
- Foreign keys enabled (`PRAGMA foreign_keys = ON`) and WAL mode enabled (`PRAGMA journal_mode = WAL`).
- Versioned via `schema_migrations` (`LATEST_SCHEMA_VERSION = 1`):
  - `library_sources`: configured Song Space roots, accessibility status, watch toggle.
  - `tracks` & `track_locations`: separates logical track identity from physical location, supporting overlapping-root deduplication, missing/disconnected-drive states, and moved-file reconciliation.
  - `playcards` & `playcard_tracks`: ordered local collections.
  - `favorites`, `playback_history`, `queue_state`, `app_settings`.
  - `scan_jobs`, `smart_sort_operations`, `smart_sort_file_operations`, `tracks_fts` (FTS5 `unicode61`).

---

## 4. Keyboard Shortcut Reference

| Shortcut | Action |
|---|---|
| `Space` | Play / Pause (when not typing in an input) |
| `Ctrl+K` / `Cmd+K` | Focus Search |
| `M` | Mute / Unmute |
| `Alt+1` | Navigate to Home |
| `Alt+3` | Navigate to Library |
| `Alt+4` | Navigate to PlayCards |
| `Alt+5` | Navigate to Queue |
| `Esc` | Close Full Player or Context Menu |
| `MediaPlayPause` / `MediaTrackNext` / `MediaTrackPrevious` | Media transport controls (when window focused) |

---

## 5. Known Limitations & Recovery Guidance

- **Global OS Media Keys / SMTC:** In-window `Media*` keys work when Spot is focused; system-wide Windows SMTC background hardware media key registration when minimized is not yet wired via WinRT COM in v0.1.0.
- **Opus / AIFF / WMA:** Excluded from v0.1.0 playable formats until pure-Rust decoders are integrated and tested.
- **Filesystem Watcher:** Uses a low-overhead 12-second debounced directory-fingerprint reconciler rather than kernel inotify/ReadDirectoryChangesW hooks, so large changes appear within ~14 seconds (or immediately via `Rescan All`).
- **Smart Sort Recovery:** If Spot exits unexpectedly during Smart Sort, the `smart_sort_operations` journal remains in `'executing'` state. On next launch, open **Smart Sort** to **Undo Completed Moves** (restores verified moved files back to their original paths and updates the SQLite index) or **Keep Current State**.
- **Metadata Backups:** Backups (`*.spot-backup.json`) protect Spot's index, PlayCards, favorites, playback history, and settings. Physical audio files must be backed up separately by the user.
