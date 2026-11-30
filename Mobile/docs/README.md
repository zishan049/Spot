# Spot Desktop

> **Your music. Your device. Nothing else.**

Spot Desktop is an offline-first desktop music player and local music-library manager. It combines a familiar, artwork-first Spotify-inspired experience with powerful local collection management through **Song Space**, **Smart Sort**, and **PlayCards**.

Spot is not a streaming client. It has no required account, subscription, social feed, advertising, or cloud dependency. The user's music files remain under the user's control.

## Product identity

| Name | Meaning |
|---|---|
| Spot | The independent desktop application |
| Song Space | The user-selected music workspace/library root |
| PlayCards | User-created playlists/collections |
| Smart Sort | Metadata-aware library organization workflow |
| Spot Music | Dark, immersive visual theme |
| Spot Studio | Light, editorial visual theme |

**Core loop:** Import → Organize → Browse → Play.

## Desktop-specific experience

The desktop product adapts the established Spot product vision to desktop conventions rather than copying Android navigation literally:

- Persistent sidebar navigation and library destinations.
- Main content canvas with responsive/resizable desktop layout.
- Optional resizable queue/details side panel.
- Persistent bottom playback bar and an expanded Now Playing view.
- Desktop file/folder pickers, drag-and-drop import, context menus and multi-selection.
- Keyboard shortcuts and OS-level media-key integration.
- Window resizing, minimum-size behavior, high-DPI support and appropriate platform chrome.
- System tray/minimize behavior only if deliberately designed and documented.

## Themes

- **Spot Music — Theme 01:** dark, immersive, minimal, artwork-first, green accent.
- **Spot Studio — Theme 02:** light, editorial, structured, professional and information-dense.
- Both themes use the same application behavior, data, components and architecture. They are not separate applications.

## Non-goals

- Streaming catalog or online music discovery.
- Required sign-in, cloud account or remote database.
- Social network, comments, followers or feeds.
- Ads, subscriptions or artificial feature gating.
- Automatic destructive file operations.
- Mandatory dependency on Composer, SyncD, Mage or any other project.

## Documentation index

| File | Purpose |
|---|---|
| [INDEX.md](INDEX.md) | Master navigation and document ownership |
| [PRD.md](PRD.md) | Product requirements and functional specification |
| [MVP.md](MVP.md) | MVP scope, exclusions, milestones and acceptance gates |
| [ARCHITECTURE.md](ARCHITECTURE.md) | System boundaries, modules, data and runtime design |
| [DESIGN.md](DESIGN.md) | Visual system, interaction and component specifications |
| [ONBOARDING.md](ONBOARDING.md) | First-run and recovery journeys |
| [APP_FLOW.md](APP_FLOW.md) | End-to-end workflows and state transitions |
| [USER_QUERIES.md](USER_QUERIES.md) | Search, filtering, sorting and query behavior |
| [QA.md](QA.md) | Test strategy and release gates |
| [SECURITY.md](SECURITY.md) | Threat model, local data protection and file safety |
| [AUTHENTICATION_AUTHORIZATION.md](AUTHENTICATION_AUTHORIZATION.md) | Explicit no-account model and local permissions |
| [AGENTS.md](AGENTS.md) | Instructions for AI coding agents and contributors |
| [PROMPT.md](PROMPT.md) | Master implementation prompt |
| [WIREFRAME.md](WIREFRAME.md) | Information architecture and low-fidelity layouts |
| [UI_WIREFRAME.md](UI_WIREFRAME.md) | Detailed screen/component layouts and responsive behavior |
| [CONTEXT.md](CONTEXT.md) | Decision log, known context and unresolved items |
| [RULES.md](RULES.md) | Non-negotiable product and engineering rules |
| [DEVELOPMENT_PLAN.md](DEVELOPMENT_PLAN.md) | Phased implementation roadmap |
| [GLOSSARY.md](GLOSSARY.md) | Canonical product terminology |

## Reference codebases

These are inspection references, not runtime dependencies:

- SyncD Desktop: `F:\Code Projects\Syncd\Desktop`
- Composer: `F:\Code Projects\Composer`

The implementation agent must inspect these checkouts locally before proposing reuse. Their contents have not been assumed or fabricated in this documentation. Spot must remain an independent product and codebase.

## Status and interpretation

This package is a product and engineering handoff. It describes intended behavior, not a claim that any feature is already implemented. Items marked **TBD** require a deliberate decision before implementation. Where desktop-specific details were not explicitly settled, this package provides a conservative proposal and labels it as such.

## Getting started

1. Read `AGENTS.md`, `RULES.md`, `PRD.md` and `ARCHITECTURE.md`.
2. Audit the actual repository and record its current stack, build process and existing behavior.
3. Confirm unresolved decisions in `CONTEXT.md`.
4. Implement in vertical slices, starting with reliable local storage and playback foundations.
5. Use `MVP.md` acceptance gates before expanding scope.
