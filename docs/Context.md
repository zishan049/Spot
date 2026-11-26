# Spot Desktop --- Project Context

This document preserves the product intent and decisions that should not
be lost when work moves between conversations, developers, or AI coding
sessions.

## 1. What Spot is

Spot is a local/offline-first desktop music player and library manager.
It is built around the idea that a person's music belongs to them and
should remain usable without a streaming service.

**Tagline:** Your music. Your device. Nothing else.

Spot should feel like a modern music-listening product, not a file
manager with playback bolted on. Its visible experience should be
simple, while the underlying library, metadata, scanning, indexing and
file-safety systems are robust.

## 2. Critical product distinction

Spot is **not** a streaming app with a downloads feature.

Avoid: - Streaming-service assumptions. - Download buttons or downloads
terminology for the core library. - Login/account/subscription
requirements. - Cloud catalogue as the source of truth. -
Recommendations that pretend a remote catalogue exists.

Use: - Local library. - Add folder / add music. - Scan / rescan. - Song
Space. - PlayCards. - Queue. - Favorites. - Recently Played / Recently
Added. - Local metadata and local artwork.

Internet may be used by optional future integrations, but core playback,
browsing, search, queue and organization must work offline.

## 3. Desktop scope of this project

This project is exclusively about the desktop Spot application: product
features, desktop UI/UX, architecture, implementation rules and
documentation.

Do not drift into redesigning the Android app. The Android App Flow is a
behavioral reference for concepts and edge cases. Adapt it to desktop
conventions: - Desktop sidebar instead of mobile bottom navigation. -
Resizable panels instead of mobile-only screen stacks. - Native
file/folder dialogs. - Keyboard shortcuts and context menus. - Window
sizing and multi-monitor behavior. - OS media keys and system playback
integration. - Desktop file manager reveal actions.

## 4. Two themes, one application

The supplied visual reference is a design-system board with two columns.

### Spot Music --- Theme 01

Purpose: everyday listening. - Dark near-black foundation. - Charcoal
surface layers. - Bright green accent. - White primary text, muted grey
secondary text. - Artwork-first and immersive. - Subtle dynamic artwork
ambience. - Smooth motion and minimal visual clutter.

Reference palette: - Background `#0B0B0B` - Surface `#171717` - Elevated
`#222222` - Accent `#1ED760` - Primary text `#FFFFFF` - Secondary text
`#A7A7A7`

### Spot Studio --- Theme 02

Purpose: professional local-library management. - Off-white
background. - White surfaces. - Black typography. - Neutral borders. -
Editorial display headings and high information density. - More
structured, less atmospheric.

Reference palette: - Background `#F5F5F2` - Surface `#FFFFFF` - Primary
text `#111111` - Secondary text `#6F6F6F` - Borders `#D9D9D6` - Subtle
accent `#111111`

The reference typography includes Inter and Neue Montreal. Use
bundled/licensed fonts or suitable fallbacks; never fetch fonts at
runtime.

Both themes share all components and behavior. Theme switching must not
alter the database, current track, queue, playback position or library
layout data. A user may have theme-specific presentation preferences,
but the data model remains shared.

## 5. Visual reference interpretation

The supplied design board includes: - Color palettes and gradients for
both themes. - Typography hierarchy. - Primary, secondary and icon
button treatments. - Tab/navigation icon treatments. - Mini-player
component. - Top app bar and transparent navigation examples. -
Background sample imagery. - Example Home, Search, Library, Full Player
and Queue screens.

For desktop, preserve the visual language and component character, not
the literal mobile composition. The transparent navigation treatment is
a reference for translucent layering; desktop should use a proper
sidebar and persistent bottom player.

## 6. SyncD reference project

Local reference path: `F:\Code Projects\Syncd\Desktop`

Public repository: https://github.com/Heisenberg300604/Syncd

SyncD contains a desktop implementation with relevant patterns to
inspect, including: - Tauri desktop shell and React/TypeScript UI. -
Shared UI component organization. - Library and player components. -
Codec badge concept (`CodecBadge`). - Format-specific badge colors and
variants. - Playback / decoder architecture and Rust integration.

The existing SyncD badge concept is a useful reference, not a mandate to
copy its branding or all implementation decisions. Audit its current
source before reusing code. Preserve Spot's own two-theme identity.

### Codec badge learning

The badge system should distinguish: - File extension / container. -
Codec. - Technical audio properties.

Examples: - M4A is a container/extension and may contain AAC or ALAC. -
OGG is a container; Vorbis or Opus may be the codec. - WAV often
contains PCM but extension alone should not be used to infer all
properties. - FLAC can be lossless without being high-resolution. - WAV
does not automatically mean Hi-Res. - Bitrate alone does not prove
source quality.

A compact badge may identify the common format label, while track
details expose precise container, codec, sample rate, bit depth, bitrate
and channels. Do not claim technical properties that were not detected.

## 7. Composer reference project

Local reference path: `F:\Code Projects\Composer`

Inspect this project for reusable patterns in: - Tauri command/event
boundaries. - Rust backend organization. - React/TypeScript
conventions. - Settings and local persistence. - Error handling and
packaging. - Existing dependencies that may already solve a Spot
requirement.

Do not assume Composer's architecture is automatically suitable for
Spot. Audit actual code and versions before reuse. Avoid copying
unrelated AI, speech or editor features into Spot.

## 8. Existing Spot behavioral reference

The supplied `SPOT_APP_FLOW(1).md` was originally Android-oriented and
contains detailed product flows. Preserve its core concepts while
translating platform mechanics.

Important concepts from that flow: - Local-first behavior and no account
requirement. - Song Space as the canonical music workspace. - Scan is
read/analyze/index; Smart Sort is a separate file-changing workflow. -
Playback is global. - Home is a quick-access listening surface. - Search
operates over local indexed data. - Library is the source of truth for
what Spot currently knows. - PlayCards are local
collections/playlists. - Mini Player and Full Player. - Queue and
playback history. - Local lyrics and credits only; never invent them. -
Missing file and permission states. - Safe operations and operation
history. - Theme switching changes appearance only. - Backup/restore
separates Spot's metadata from physical audio files. - Empty states,
loading states, error states and accessibility. - Large-library
performance and playback independence from scanning.

Android-only details such as MediaSession lifecycle, lock screen and
notification service must be translated into the appropriate desktop OS
integrations rather than copied literally.

## 9. Technical direction discussed

Intended baseline: - Tauri 2 desktop shell. - React + TypeScript + Vite
frontend. - Rust native/core backend. - Tailwind CSS or token-driven
styling. - Lucide React icons. - SQLite local database. - Native
filesystem watcher. - Dedicated audio playback/decoding/output engine. -
Typed Tauri commands and events.

This is a direction, not a license to add dependencies without review.
In particular, audio engine selection must follow codec, output,
licensing, platform and performance tests.

## 10. Product language

Preferred terms: - Spot Music - Spot Studio - Song Space - PlayCards -
Library - Scan / Rescan - Smart Sort - Mini Player - Full Player -
Queue - Audio Format Badge - Audio Quality / Technical Properties

Avoid: - Streaming catalogue language. - Downloads as a description of
local music. - "Hi-Res" inferred from file extension. - "Lossless"
inferred from a container name when codec is unknown. - Account/profile
language that implies a cloud identity.

## 11. Known constraints and unknowns

Known: - Windows desktop is the first implementation target. - The local
Windows project paths are supplied above. - The user has supplied a
two-theme visual reference and an App Flow markdown. - SyncD is an
implementation reference. - Composer is a local codebase reference. -
Core product must be offline-first.

Must be validated during implementation: - Exact current SyncD and
Composer code/dependency versions. - Audio engine choice and codec
coverage. - Windows media key / system media integration approach. -
Exact minimum Windows version. - Whether macOS/Linux are release targets
or future architecture targets. - Exact supported file extensions/codecs
in the first release. - File identity and moved-file reconciliation
strategy. - Final desktop panel layout and window-size breakpoints.

## 12. Decision hierarchy

When uncertain, use this order: 1. User's explicit instructions in the
current task. 2. `Rules.md` for non-negotiable product and engineering
constraints. 3. `PRD.md` for product scope and acceptance criteria. 4.
Supplied Spot visual reference for visual identity. 5.
`SPOT_APP_FLOW(1).md` for behavioral concepts, adapted to desktop. 6.
`Architecture.md` for intended technical boundaries. 7. SyncD and
Composer as code references, not product authorities. 8. Developer
preference only where the above do not decide the issue.
