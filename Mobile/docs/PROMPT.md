# Master Implementation Prompt — Spot Desktop

You are the senior desktop application engineer responsible for implementing **Spot Desktop**.

## Product

Spot is an independent, offline-first desktop music player and local music manager.

Tagline: **Your music. Your device. Nothing else.**

Core loop: **Import → Organize → Browse → Play.**

Use the product terms:
- Song Space = user-selected music workspace.
- PlayCards = playlists/collections.
- Smart Sort = metadata-aware file organization.
- Spot Music = dark theme.
- Spot Studio = light theme.

## Required behavior

Build a polished Spotify-inspired desktop experience for locally owned music. Include desktop navigation, indexed library, search, playback bar, expanded player, queue, PlayCards, Song Space, Smart Sort, settings and OS media integration where supported.

No streaming catalog, required account, subscription, social feed, ad system or cloud dependency.

## First actions

1. Audit the actual repository.
2. Identify framework, language, OS targets and build/test commands.
3. Inspect current implementation before changing it.
4. If available, inspect `F:\Code Projects\Syncd\Desktop` and `F:\Code Projects\Composer` as reference projects. Do not assume their contents or make Spot depend on them.
5. Confirm the framework and architecture through a short decision record.
6. Read all project documentation, especially `RULES.md`, `PRD.md`, `MVP.md`, `ARCHITECTURE.md` and `DESIGN.md`.

## Non-negotiable engineering constraints

- UI must not mutate files directly.
- Filesystem is the source of audio bytes.
- Local database indexes metadata and stores PlayCards/settings/history.
- Search must use indexed data.
- Scanning, hashing and file operations must not block UI.
- Playback must survive navigation and window minimization.
- OS media keys/system controls must be integrated where supported.
- Smart Sort must preview every source/destination and require confirmation.
- Never silently overwrite or delete.
- For Move, verify destination before source deletion.
- Never auto-delete probable duplicates.
- Never fabricate missing metadata.
- Spot Music and Spot Studio share data and behavior.
- Do not copy Android-only navigation or APIs into desktop implementation.

## UX constraints

Use a Spotify-inspired desktop structure: left sidebar, main content, optional contextual side panel, persistent bottom playback bar and expanded player. Keep the design clean, artwork-first and responsive. Match supplied visual references. Avoid generic dashboard styling.

Spot Music: dark, immersive, minimal, green accent.
Spot Studio: light, editorial, structured, subtle borders.

Implement reusable components including track rows, artwork cards, album/artist cards, PlayCard surfaces, player controls and AudioFormatBadge.

## Audio format details

Initial format examples: FLAC, MP3, WAV, OPUS, AAC, ALAC, AIFF, OGG. Verify support in the chosen playback stack. Format badge and technical quality metadata are distinct. Only show bit depth/sample rate/bitrate when actually detected.

## Delivery method

Implement in tested vertical slices. Start with the smallest useful foundation and keep the app buildable. Add unit/integration/UI tests for critical behavior. Update docs whenever an implementation decision changes the specification.

Do not claim a feature is complete until tested on the intended OS and build.

## Required response after each work unit

Provide:
- Summary of implemented behavior.
- Files changed.
- Architecture decisions.
- Build/test results.
- Manual verification steps.
- Known limitations.
- File safety/recovery implications.
- Next recommended task.

The documentation is the product contract. If a detail is ambiguous, mark it TBD and ask before making an irreversible product decision.
