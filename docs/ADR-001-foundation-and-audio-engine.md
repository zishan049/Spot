# ADR-001: Spot Desktop Foundation, Reference Audit, and Audio Engine Selection

**Status:** Accepted  
**Date:** 2026-11-25  
**Target OS (Primary):** Windows 10 (1809+, WebView2) / Windows 11  
**Architecture Target (Secondary):** macOS and Linux (portable Rust core + platform adapters)

---

## 1. Reference Codebase Audit

Both local reference repositories were accessible and inspected directly:
- **SyncD Desktop:** `F:\Code Projects\Syncd\Desktop`
- **Composer:** `F:\Code Projects\Composer`

### 1.1 SyncD Desktop Findings

| Area | Reusable Pattern | Risk / Gap Avoided in Spot |
|---|---|---|
| **Tauri / React Shell** | Tauri 2 + React 19 + TypeScript + Vite + Tailwind v4 + Zustand + Lucide React; code-split feature views (`React.lazy`), resizable sidebar & right drawer, keyboard shortcut hook. | SyncD uses `socket.io-client`, auth listeners, remote YouTube iframes, and updater endpoints in CSP. Spot removes all remote origins, accounts, and social features. |
| **Audio Engine** | `symphonia 0.5.5` (`features = ["all"]`) + `cpal 0.15` + `rtrb 0.3` lock-free SPSC ring buffer + Catmull-Rom cubic Hermite resampler + 5ms gain ramp anti-pop + background WASAPI init. | SyncD sets `PlaybackState::Playing` optimistically before decoder verification and relies on polling (`audio_get_status`) without typed push events. Spot makes playback state event-driven with honest `Idle -> Loading -> Playing <-> Paused -> Completed / Error` transitions. |
| **Metadata & Artwork** | `lofty 0.21` magic-byte probing (`Probe::open(...).guess_file_type()`), WAV dual-tag awareness (ID3v2 + RIFF INFO), SHA-256 deduplicated artwork cache on disk, `asset://` protocol scope. | SyncD writes physical tags directly on track edits without separating DB overrides vs. physical writes, and its scanner skips missing-file reconciliation on overlapping roots. |
| **SQLite Persistence** | `rusqlite 0.32` (`bundled`) with `schema_migrations` table and `FTS5` virtual table (`unicode61 remove_diacritics 2`). | SyncD splits into 3 separate DB files (`library.db`, `user.db`, `playlists.db`), making transactional consistency across library/playlists/queue harder. Spot uses a single relational SQLite database with `PRAGMA foreign_keys = ON` and WAL mode. |
| **Codec Badge (`CodecBadge.tsx`)** | Visual pill/card variants and clean format normalization concept. | SyncD hardcodes misleading claims (`wav` -> `"Studio Hi-Res"`, `flac` -> `"Hi-Res Lossless Audio"` tooltip, `m4a` -> `isLossless: false`). Spot strictly separates `fileExtension`, `container`, `codec`, and factual `AudioQualityBadge` properties. |
| **Scanner** | `walkdir` + normalized Windows path key + `(mtime, size)` skip check + 60ms throttled progress events. | SyncD lists `opus` and `aiff` in `SUPPORTED_EXTENSIONS` even though `symphonia 0.5.5` has no Opus decoder. Spot only enables codecs verified in its decoder matrix. |

### 1.2 Composer Findings

| Area | Reusable Pattern | Adaptation for Spot |
|---|---|---|
| **Path Security (`session.rs`)** | `SessionPaths` allowlist registering paths returned by native file/folder dialogs and drag-and-drop events, plus Windows `\\?\` verbatim prefix normalization. | Extended in Spot so persisted `library_sources` (Song Space roots) and `SessionPaths` together define the validated path allowlist in Rust. |
| **Asset Protocol Scope (`lib.rs`)** | `AssetScopeDirs` with empty static `tauri.conf.json` `assetProtocol.scope.allow` and runtime `allow_directory` scoped strictly to Spot's artwork cache directory. | Spot never exposes the entire filesystem over `asset://`; only Spot's managed artwork cache directory is added to the asset protocol scope. |
| **Design Tokens (`tokens.css`)** | Clean CSS custom-property token architecture driving light/dark themes without duplicating components. | Spot defines `[data-theme="music"]` and `[data-theme="studio"]` token sets matching the Spot design-system board. |

---

## 2. Audio Engine & Codec Support Matrix

### Selected Stack
- **Demuxer / Decoder:** `symphonia` `0.5.5` (`features = ["all"]`, MPL-2.0)
- **Audio Output:** `cpal` `0.15` (Apache-2.0; WASAPI on Windows, CoreAudio on macOS, ALSA/PipeWire/Pulse via ALSA on Linux)
- **Lock-free Audio Ring Buffer:** `rtrb` `0.3` (MIT / Apache-2.0)
- **Tag & Property Reader:** `lofty` `0.21` (MIT / Apache-2.0)

### Rationale
1. **100% Pure Rust, Permissive Licensing, Zero External Runtime Dependencies:** Compiles cleanly on Windows MSVC without CMake, libopus, FFmpeg DLLs, or GPL/LGPL redistribution concerns.
2. **Thread Isolation:** Dedicated decoder thread + lock-free `rtrb` SPSC ring buffer keeps decoding and WASAPI output completely independent of UI navigation, theme switching, and library scans.
3. **Accurate Seeking & Resampling:** Supports `SeekTo::Time` across containers with Catmull-Rom cubic interpolation when source sample rate differs from hardware DAC rate.

### Verified Codec & Container Matrix (`symphonia 0.5.5` + `lofty 0.21`)

Inspected from `symphonia 0.5.5` resolved crates (`symphonia-bundle-flac`, `symphonia-bundle-mp3`, `symphonia-codec-aac`, `symphonia-codec-alac`, `symphonia-codec-pcm`, `symphonia-codec-vorbis`, `symphonia-codec-adpcm`, `symphonia-format-isomp4`, `symphonia-format-ogg`, `symphonia-format-riff`, `symphonia-format-mkv`, `symphonia-format-caf`):

| Extension | Container | Codec(s) | Decode & Seek | Metadata (`lofty`) | UI Policy |
|---|---|---|---|---|---|
| `.mp3` | MPEG Audio | MP3 (MPEG-1/2 Layer III) | Supported | ID3v1 / ID3v2 | Lossy (`isLossless: false`) |
| `.flac` | FLAC | FLAC | Supported | Vorbis Comments + Picture | Lossless (`isLossless: true`); Hi-Res NOT inferred |
| `.wav` | RIFF / WAVE | PCM (and ADPCM) | Supported | ID3v2 + RIFF INFO | Lossless only when codec is PCM (`isLossless: true` for PCM, `null` otherwise); Hi-Res NOT inferred |
| `.m4a` | MPEG-4 / ISOMP4 | AAC-LC, ALAC | Supported | MP4 `ilst` | Codec inspected: `AAC` (`isLossless: false`) vs `ALAC` (`isLossless: true`) |
| `.aac` | ADTS / MPEG-4 | AAC-LC | Supported | ID3 / ADTS | Lossy (`isLossless: false`) |
| `.ogg` | Ogg | Vorbis | Supported | Vorbis Comments | Lossy (`isLossless: false`); Ogg Opus marked unsupported if encountered |
| `.alac` / `.caf` | CAF / MP4 | ALAC | Supported (if MP4/CAF) | MP4 / CAF | Lossless when ALAC verified |
| `.opus` | Ogg | Opus | **Unsupported in Symphonia 0.5** | Tag-readable via `lofty`, **excluded from playable scan** | Not promised in UI; if opened manually, returns explicit `UNSUPPORTED_CODEC` error |
| `.aiff` | AIFF | PCM | **Unverified demuxer in Symphonia 0.5** | Tag-readable via `lofty`, **excluded from v1 playable scan** | Not promised until decoder verified |
| `.wma` | ASF | WMA | **Unsupported** | Limited | Not promised in UI |

> **Honesty Rule:** Every extension scanned by Spot is backed by a verified Symphonia 0.5.5 decoder. If a `.ogg` or `.m4a` file contains an unsupported codec (e.g. Opus inside Ogg, or HE-AACv2/Dolby inside MP4), Spot records the file with its detected metadata and surfaces an explicit `UNSUPPORTED_CODEC` diagnostic rather than crashing or faking playback.

---

## 3. Core Architecture Decisions

1. **File Identity & Overlapping Root Deduplication:**
   - Normalized canonical path (`\\?\` stripped, forward-slash/case-aware key on Windows) prevents duplicate `tracks` rows when two `library_sources` overlap.
   - `tracks` holds logical identity (`id`, metadata, `audio_properties`, `artwork_hash`, `content_fingerprint` optional/lazy); `track_locations` holds physical path, `source_id`, `file_size_bytes`, `modified_at`, `file_id` (platform inode/file-index where available, or `(size, mtime, partial_header_hash)`), and `availability` (`available | missing | permission_denied`).
   - Full-file SHA-256 hashing is NOT performed during normal scans (too slow for large FLAC libraries); partial header/size/mtime fingerprinting is used only for move reconciliation and Smart Sort verification.
2. **Smart Sort Journaling & Recovery:**
   - Every physical move/rename follows `PLAN -> VALIDATE -> PREVIEW -> CONFIRM -> EXECUTE -> VERIFY -> INDEX -> HISTORY`.
   - `smart_sort_operations` and `smart_sort_file_operations` persist planned steps to SQLite before execution begins, transition each file item through `pending -> staged -> verified -> indexed | failed | skipped`, and detect incomplete `executing` operations on startup for explicit user recovery (`Resume`, `Undo completed`, `Keep current state`).
3. **Tauri Capabilities & Security:**
   - Static `assetProtocol.scope.allow` is empty (`[]`). Only Spot's internal artwork cache directory is added at runtime.
   - All filesystem paths passed from the frontend are validated in Rust against `library_sources`, `SessionPaths` (populated by native file/folder dialogs), or Spot's managed app-data directories.
   - CSP forbids external scripts, frames, and remote network connections (`connect-src 'self' ipc: http://ipc.localhost`).
4. **Platform Scope:**
   - **Windows 10 (1809+) / 11** is verified and primary in this release (WASAPI via `cpal`, Explorer `/select,` reveal, Windows SMTC / media keys adapter).
   - **macOS / Linux** paths and platform adapters (`file_reveal.rs`, `media_controls.rs`, `identity.rs`) are isolated behind `#[cfg(target_os = ...)]` modules so the Rust core compiles cleanly across desktop OSes, while full OS testing on macOS/Linux remains out of scope for the Windows-first release.
