# Spot Desktop — Context and Decision Register

## 1. Product intent

Spot is an independent desktop application for playing and managing music stored locally by the user. Its purpose is to make managing and listening to locally owned music feel as polished as using Spotify, without becoming a streaming service or bloated media suite.

Tagline: **Your music. Your device. Nothing else.**

Core loop: **Import → Organize → Browse → Play.**

## 2. Established product vocabulary

- **Spot**: application.
- **Song Space**: user-controlled workspace/library folder.
- **PlayCards**: user-created playlists or curated collections.
- **Smart Sort**: metadata-aware scanning and organization feature.
- **Spot Music**: dark theme.
- **Spot Studio**: light theme.

Use these names consistently in UI, documentation, code-facing labels and agent prompts.

## 3. Established product decisions

| Decision | Status | Detail |
|---|---|---|
| Independent app | DECIDED | Own codebase, architecture, database, settings, UI and release cycle |
| Local-first | DECIDED | Core functionality works offline |
| No streaming | DECIDED | Local files are the music source |
| Song Space | DECIDED | User chooses and controls the workspace |
| PlayCards | DECIDED | Product term replacing conventional playlist terminology |
| Smart Sort | DECIDED | Scan, identify metadata, plan, preview and safely organize |
| Two themes | DECIDED | Spot Music and Spot Studio share behavior/data |
| Spotify-inspired UX | DECIDED | Familiar desktop patterns, not a generic player layout |
| File safety | REQUIRED | Preview, verification and recovery; no unsafe destructive actions |
| Format badges | DECIDED | Custom reusable pill for format; technical quality is separate |
| OS playback integration | REQUIRED | Media keys/system media controls where supported |
| AI-agent documentation | REQUIRED | Clear source of truth, guardrails and implementation prompt |

## 4. Visual direction

### Spot Music — Theme 01
Dark, immersive, artwork-first, minimal, green accent. Use deep charcoal/near-black surfaces, white primary text and muted secondary text. The visual hierarchy should be calm and familiar, not cyberpunk.

### Spot Studio — Theme 02
Light, editorial, structured, professional and information-dense. Use white/light-grey surfaces, dark typography, subtle borders and restrained accents.

Both themes:
- Share the same screens, data and functionality.
- Must have complete contrast/accessibility states.
- Must persist selection.
- Must not fork the app into separate products.

The supplied reference image is the visual source of truth for theme direction. If it is not available in the active implementation environment, the agent must ask for or locate the actual reference asset rather than inventing exact colors from memory.

## 5. Desktop adaptation

The earlier Spot concept was Android-oriented. Desktop must preserve the product behaviors while adapting the interaction model:
- Sidebar navigation instead of copying a mobile bottom navigation bar.
- Desktop window, keyboard, mouse, trackpad and file-system conventions.
- Resizable panels, context menus, drag-and-drop and multi-selection.
- Desktop file/folder pickers.
- OS media keys and playback integration appropriate to the selected framework/OS.
- Persistent playback bar and expanded player.
- No Android-only assumptions such as Android MediaSession APIs unless a separate Android target is explicitly introduced.

The previous Android requirement for a transparent bottom navigation bar is not directly carried into desktop. The desktop navigation pattern should follow the supplied desktop reference and use a sidebar. Do not implement a mobile bottom navigation bar in the desktop app.

## 6. Reference repositories

- SyncD Desktop: `F:\Code Projects\Syncd\Desktop`
- Composer: `F:\Code Projects\Composer`

These are reference codebases to inspect. They are not dependencies. The paths are on the user's machine and have not been directly inspected from this environment. An implementation agent operating on the user's PC must audit both repositories before deciding whether any patterns or code can be reused.

## 7. Concepts carried forward from the Spot product plan

- Song Space selection during onboarding and changeable later.
- Music import from files and folders.
- Move is the preferred organization intention, with explicit Copy option and safeguards.
- Smart Sort pipeline: scan → metadata extraction → normalization → destination plan → duplicate analysis → preview → confirm → operation → verify → database update → history.
- Never fabricate missing metadata.
- Duplicate detection must distinguish exact duplicates from probable matches and different masters/edits.
- Library/search use an indexed local database rather than rescanning the disk on every query.
- PlayCards: create, edit, rename, delete, add/remove, reorder, artwork, play/shuffle.
- Full playback controls, queue, history and optional lyrics/credits/technical details when available.
- Audio format badges: FLAC, MP3, WAV, OPUS, AAC, ALAC, AIFF, OGG as initial examples; final supported registry TBD.
- Format is not the same as quality: e.g. `FLAC` badge plus `24-bit · 96 kHz` only when metadata confirms those values.
- Missing artwork uses a designed fallback.
- Settings include profile, library/storage, playback, appearance, audio where supported, Smart Sort, backup/restore, interface and About.
- Spot Studio and advanced features can follow a reliable MVP.

## 8. Proposed desktop information architecture

Proposed destinations:
- Home
- Search
- Your Library
  - Songs
  - Albums
  - Artists
  - Genres
  - Folders
  - PlayCards
- Song Space
- Smart Sort
- Settings

Persistent shell:
- Left navigation sidebar.
- Main content region.
- Optional right-side Queue / Now Playing / details panel.
- Bottom playback bar.
- Top-level window controls and contextual toolbar.

This is a desktop proposal, not a claim that every placement was finalized. Validate against the supplied desktop UI reference.

## 9. Open decisions

1. Final desktop framework and language.
2. Target OSes and packaging formats.
3. Exact navigation/sidebar contents and right-panel behavior.
4. Whether profile pill is retained on desktop and its exact location.
5. Final Song Space folder conventions.
6. Whether imported tracks are moved by default at import time or only when Smart Sort is explicitly confirmed.
7. Smart Sort naming templates and confidence thresholds.
8. Duplicate matching thresholds and UI.
9. Format badge palette and complete supported-format registry.
10. Equalizer implementation and platform limitations.
11. Lyrics sources and supported formats (embedded, LRC, other local sidecars).
12. Backup/restore format and scope.
13. Tray behavior, startup behavior and global hotkeys.
14. Exact database schema and migration strategy.
15. Whether optional local profile picture/name are needed in the desktop release.

Do not block the basic local player on decisions that can safely be deferred. Do not make irreversible assumptions on storage behavior, duplicate handling or file deletion.
