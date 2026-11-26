# Spot Desktop --- Rules and Constraints

These rules are mandatory unless the product owner explicitly changes
them.

## 1. Product rules

1.  Spot is an offline-first local music player and library manager.
2.  Do not turn Spot into a streaming client.
3.  Do not introduce login, account, subscription, cloud catalogue or
    network dependency into core flows.
4.  Do not describe local library management as downloading.
5.  Local files remain the user's property and source of truth.
6.  The app indexes files; it does not own or silently relocate them.
7.  Scanning and Smart Sort are different operations.
8.  Playback is global and must survive navigation.
9.  Spot Music and Spot Studio are two themes of one app, not separate
    apps.
10. Do not add unrelated features such as social feeds, podcasts,
    audiobooks, advertising, stories or AI DJ.

## 2. File-safety rules

Any operation that modifies physical files must follow:

``` text
PLAN → VALIDATE → PREVIEW → CONFIRM → EXECUTE → VERIFY → INDEX → HISTORY
```

Never: - Delete or overwrite a music file silently. - Move or rename
files during a normal scan. - Treat removing a library entry as deleting
the physical file. - Assume an interrupted operation completed. - Hide
collisions or permission errors. - Update the library as if a move
succeeded before verifying the filesystem result.

Always: - Show exact source and destination paths. - Detect conflicts
before execution. - Require explicit confirmation for physical file
changes. - Record operation state and recoverability. - Keep a clear
distinction between library metadata backup and audio-file backup.

## 3. Offline and privacy rules

-   Core launch, browse, search, scan, playback, queue, PlayCards,
    favorites and settings must work offline.
-   No account or registration.
-   No remote service is required for local metadata or artwork.
-   Do not transmit filenames, paths, tags or listening history.
-   Optional future network integrations must be isolated, opt-in and
    nonessential.
-   Do not add telemetry by default.

## 4. UI/UX rules

-   Follow the supplied Spot Music / Spot Studio reference.
-   Use shared components and design tokens.
-   Theme switching changes appearance only.
-   Do not use mobile bottom navigation as the desktop's primary
    navigation.
-   Use desktop conventions: sidebar, resizable panels, native dialogs,
    context menus, keyboard shortcuts and window-aware layouts.
-   Keep the player persistent across screens.
-   Avoid unnecessary visual clutter and excessive badges.
-   Use artwork ambience subtly and preserve contrast.
-   Provide loading, empty, error, disabled, selected, hover and
    keyboard-focus states.
-   Respect reduced-motion settings.
-   Do not invent UI states that cannot be supported by actual backend
    behavior.

## 5. Audio metadata rules

-   Keep file extension, container and codec distinct in the data model.
-   Keep format identity separate from technical properties.
-   Never infer Hi-Res from FLAC or WAV.
-   Never infer lossless solely from an ambiguous extension.
-   Never use bitrate alone as a quality score.
-   Only show sample rate, bit depth, bitrate and channels when
    detected.
-   Unknown values should be omitted or shown as unknown, not
    fabricated.
-   Do not promise unsupported codecs in the UI.

## 6. Badge rules

Use a shared `AudioFormatBadge` and, if needed, a separate
`AudioQualityBadge`.

-   Format badge identifies a documented format/container/codec label.
-   Technical badges display factual properties such as `24-bit`,
    `96 kHz`, `320 kbps`, `Stereo`, `Lossless`.
-   Keep badges compact and context-appropriate.
-   Use the same component in library, artwork cards, player and track
    details with different variants/sizes.
-   Avoid making format colors the only way to identify a format; retain
    readable text and accessible contrast.
-   Do not show a bitrate or quality claim if unavailable.

## 7. Playback rules

-   Playback must not be owned by a screen component.
-   Navigation, theme changes, scanning, artwork extraction and Smart
    Sort planning must not stop playback.
-   Queue state is distinct from PlayCard order.
-   Do not reset the queue unexpectedly.
-   Handle missing files, decoder failures and output errors explicitly.
-   Do not fake audio output or device selection.
-   Test play/pause, seek, next/previous, repeat, shuffle, queue edits
    and restart restoration.

## 8. Architecture rules

-   Keep UI, domain, persistence, filesystem and audio concerns
    separated.
-   Validate filesystem paths in Rust/native code.
-   Use typed Tauri commands and events.
-   Keep database schema migrations versioned.
-   Use transactions for coherent database updates.
-   Do not hold DB transactions open during slow filesystem reads.
-   Keep background work off the UI thread.
-   Use virtualization for large lists.
-   Avoid unbounded artwork caches.
-   Avoid a monolithic frontend or Rust command module.
-   Do not add dependencies without explaining the need and checking
    licensing, platform support, maintenance and bundle impact.
-   Audit SyncD and Composer before deciding what to reuse.
-   Do not assume a referenced local path is accessible unless it is
    actually available in the development environment.

## 9. Testing rules

Every feature must include relevant tests.

Minimum coverage: - Scan and rescan do not duplicate tracks. - Scan
never moves or deletes files. - Missing source / disconnected drive
state. - Duplicate and moved-file reconciliation. - Metadata parse
failure. - Unsupported codec. - Playback continues while scanning and
navigating. - Queue persistence and ordering. - Theme switch preserves
playback and data. - Smart Sort collision and interruption recovery. -
Backup/restore does not claim to include audio files unless explicitly
included. - Keyboard navigation and focus. - Large library performance.

## 10. AI coding-agent rules

Before editing: 1. Read all project documentation. 2. Inspect the
repository tree and current code. 3. Inspect SyncD Desktop and Composer
references if accessible. 4. Identify current stack and existing
abstractions. 5. Produce a concise implementation plan. 6. List files to
be changed and why. 7. Identify risks and tests.

While editing: - Make small, coherent changes. - Do not replace working
architecture without evidence. - Do not invent missing APIs. - Do not
silently change product scope. - Keep types and docs in sync. - Avoid
unrelated refactors. - Run formatting, lint, typecheck, tests and build
as available.

After editing: - Summarize changes. - List files changed. - Report
commands/tests and exact results. - Call out unverified behavior and
remaining risks. - Never claim a test passed unless it was actually run.

## 11. Definition of done

A feature is not done merely because it looks correct. It must: - Match
the product intent. - Work in both themes. - Have meaningful
loading/empty/error states. - Be keyboard-accessible where
appropriate. - Use real backend state. - Preserve offline behavior. -
Protect user data. - Have tests or documented manual verification. -
Avoid regressions to global playback and library state.
