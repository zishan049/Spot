<div align="center">
  <img src="src-tauri/icons/app-icon.svg" alt="Spot App Icon" width="104" height="104" />

  <h1>Spot</h1>

  <p><strong>Your music. Your device. Nothing else.</strong></p>

  <p>
    An offline-first desktop music library and player built for people who own their audio files.
  </p>

  <p>
    <img src="https://img.shields.io/badge/version-0.1.4-1ED760?style=flat-square&labelColor=111111" alt="Version 0.1.4" />
    <img src="https://img.shields.io/badge/tauri-2.2-24C8DB?style=flat-square&labelColor=111111" alt="Tauri 2" />
    <img src="https://img.shields.io/badge/rust-symphonia%20%2B%20cpal-F74C00?style=flat-square&labelColor=111111" alt="Rust Audio Core" />
    <img src="https://img.shields.io/badge/react-19%20%2B%20typescript-61DAFB?style=flat-square&labelColor=111111" alt="React 19 + TypeScript" />
    <img src="https://img.shields.io/badge/offline--first-100%25%20local-222222?style=flat-square&labelColor=111111" alt="100% Local" />
  </p>

  <p>
    <a href="#why-spot">Why Spot</a> ·
    <a href="#two-themes-one-workspace">Themes</a> ·
    <a href="#features">Features</a> ·
    <a href="#supported-formats">Formats</a> ·
    <a href="#keyboard-shortcuts">Shortcuts</a> ·
    <a href="#build-from-source">Build</a>
  </p>
</div>

---

## Why Spot?

Spot keeps your music collection fast, private, and completely independent of the cloud:

| Pillar | What It Means |
| :--- | :--- |
| **100% Local & Offline** | No accounts, no subscriptions, no telemetry, and no internet connection required for playback or library management. |
| **Non-Destructive Indexing** | Adding folders in **Song Space** indexes metadata, audio properties, and artwork in place without moving, renaming, or duplicating your files. |
| **Self-Contained Storage** | Library state, artwork/waveform caches, app data, and optional Whisper models stay neatly organized inside `db/`, `cache/`, `data/`, and `models/` folders. |

---

## Two Themes, One Workspace

Switch anytime (`T` or **Settings**) between two coordinated visual systems without interrupting playback or altering your library:

| Theme | Aesthetic | Built For |
| :--- | :--- | :--- |
| **Spot Music** | Dark OLED canvas (`#0B0B0B`) with `#1ED760` accents and blurred artwork ambience | Immersive, artwork-first listening sessions |
| **Spot Studio** | Warm-stone editorial surface (`#F5F5F2`) with crisp monochrome hierarchy | Long, low-glare browsing, tagging, and library organizing |

<details>
  <summary>Preview Spot Music &amp; Spot Studio design system</summary>
  <br />
  <p align="center">
    <img src="Spot%20Theme%20System_%20Music%20and%20Studio.png" alt="Spot Theme System: Spot Music and Spot Studio" width="100%" />
  </p>
</details>

---

## Features

### Playback & Spatial Navigation
- **Album Branched Menu & Circular Context Menu** — Expand any album in **Library → Albums** to inspect and play tracks in disc/track order, or open the **Circular Context Menu** on any track or album for instant actions (`Play Track`, `Play Album`, `Play Next`, `Add Queue`, `Favorite`, `PlayCard`, `Details`).
- **Auto-Hide MiniPlayer & Full Player** — The floating liquid-glass **MiniPlayer** tucks away automatically when idle (`↑` / `↓` to recall or dismiss). Open the **Full Player** (`F`) for an artwork-first canvas, waveform-backed scrubber, in-player search, and synced lyrics.
- **Flexible Workspace Layout** — Toggle between a collapsible **Sidebar** (`B`) and a **Floating Top Navbar**, plus a slide-out **Right Panel** for **Queue** (`Q`), **Track Details** (`I`), and **History** (`H`).
- **Spec-Plate Audio Badges** — Instant format and tier indicators distinguishing **Lossy**, **Lossless**, and **Hi-Res** (`>= 24-bit` or `>= 88.2 kHz`) audio directly from verified stream metadata.

### Synced Lyrics & Opt-In Local Transcription
- **Multi-Format Lyrics Reader** — Reads `.lrc`, Enhanced LRC (word-level timestamps), `.srt`, `.vtt`, `.ttml`, `.ass`, and embedded `ID3 SYLT / USLT` lyrics with automatic encoding detection (`UTF-8`, `UTF-16`, `Shift_JIS`, etc.).
- **Local Whisper Auto-Lyrics (Opt-In)** — Optionally generate synced lyrics locally using `whisper.cpp` with hardware-tier model recommendations and fast vocal-presence pre-screening. Model downloads remain strictly opt-in from onboarding or **Settings**.

### Library Organization, Backups & Updates
- **Song Space & Watcher** — Manage multiple root folders with automatic deduplication, missing/moved-file reconciliation, and low-overhead background watching.
- **PlayCards** — Build custom offline playlists, reorder tracks, and duplicate mixes without copying audio files.
- **Smart Sort (Preview → Confirm → Undo)** — Organize messy folders into `Artist / Album / Track` with a full collision preview, size verification after move, and crash-safe **Undo** recovery.
- **Portable Metadata Backups & Signed Updates** — Export or restore `.spot-backup.json` snapshots (index, PlayCards, favorites, history, settings) and check for signed releases under **Settings → Application & Updates**.

---

## Supported Formats

| Extension | Container | Codec | Notes |
| :--- | :--- | :--- | :--- |
| `.flac` | FLAC | FLAC | Lossless (Hi-Res verified from actual stream depth/sample rate) |
| `.wav` | RIFF / WAVE | PCM / ADPCM | Lossless when PCM verified |
| `.m4a` | MPEG-4 | ALAC / AAC-LC | Distinguishes lossless **ALAC** vs lossy **AAC** |
| `.mp3` | MPEG | MP3 | Lossy |
| `.aac` | ADTS | AAC-LC | Lossy |
| `.ogg` | Ogg | Vorbis | Lossy (`Ogg Opus` is flagged as unsupported) |

---

## Keyboard Shortcuts

<details open>
  <summary>Full shortcut reference (press <code>?</code> anytime in-app)</summary>

| Category | Shortcut | Action |
| :--- | :--- | :--- |
| **Playback & Seek** | `Space` / `K` | Play / Pause |
| | `N` / `Shift+→` | Next track |
| | `P` / `Shift+←` | Previous track |
| | `←` / `→` | Seek backward / forward 5s |
| | `S` | Toggle Shuffle |
| | `R` | Cycle Repeat (`Off` / `All` / `One`) |
| | `L` | Favorite / Unfavorite active track |
| | `Media Keys` | Play / Pause, Next, Previous |
| **Volume & Player** | `M` | Mute / Unmute |
| | `+` / `-` | Volume up / down 5% |
| | `F` | Open / Close Full Player |
| | `Y` | Open Lyrics in Full Player |
| | `↑` / `↓` | Volume in Full Player, or Show / Hide MiniPlayer |
| **Navigation** | `Ctrl+K` / `Cmd+K` | Quick Search |
| | `Alt+1` – `Alt+6` | Home / Library / PlayCards / Song Space / Smart Sort / Settings |
| | `Alt+Q` | Queue View |
| **Workspace** | `Q` / `I` / `H` | Toggle Queue / Details / History drawer |
| | `T` | Switch Theme (`Spot Music` / `Spot Studio`) |
| | `B` | Collapse / Expand Sidebar |
| | `Esc` | Close Full Player, Search, or active drawer |

</details>

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Desktop Shell** | Tauri 2 (`windows` NSIS installer, `linux` DEB / AppImage, portable macOS adapter) |
| **Frontend** | React 19, TypeScript, Vite, Tailwind CSS v4, Zustand, Motion, Lucide & Hugeicons |
| **Audio Engine** | Rust `symphonia` (probing/decoding) + `cpal` (WASAPI / CoreAudio / ALSA) + `rtrb` lock-free ring buffer |
| **Persistence** | SQLite (`rusqlite` with WAL mode, foreign keys, and FTS5 search) |

---

## Build from Source

### Prerequisites
- **Node.js** v20+ (`npm`)
- **Rust** stable toolchain (`cargo`, `rustc`; MSVC on Windows)
- **Windows:** Windows 10 (1809+) or Windows 11 with Edge WebView2 Runtime
- **Linux:** `libwebkit2gtk-4.1-dev`, `libasound2-dev`, `libssl-dev`, `libxdo-dev`, `libayatana-appindicator3-dev`, `librsvg2-dev`

### Quick Start

```bash
# 1. Install frontend dependencies
npm install

# 2. Launch Spot in development mode
npm run tauri dev
```

### Checks & Packaging

```bash
# Frontend typecheck, Vitest suite, and Vite production bundle
npm run typecheck
npm test
npm run build

# Rust backend test suite (embeds ComCtl32 v6 manifest automatically on Windows)
npm run test:rust

# Build production installer / package
npm run tauri build
```

---

## Documentation

- [Build, Codec, Schema & Recovery Guide](docs/USER_AND_BUILD_GUIDE.md)
- [Architecture Overview](docs/Architecture.md)
- [Product Requirements (PRD)](docs/PRD.md)
- [In-App Updater Guide](docs/app-updater.md)
