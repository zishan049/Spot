# AGENTS.md — Instructions for AI Coding Agents

## 1. Mission

Build Spot Desktop as an independent, offline-first local music player and library manager. Preserve the product decisions in this documentation. Do not turn it into a streaming app or merge it with another project.

## 2. Read before coding

Required reading:
1. `INDEX.md`
2. `CONTEXT.md`
3. `RULES.md`
4. `PRD.md`
5. `MVP.md`
6. `ARCHITECTURE.md`
7. `DESIGN.md`
8. Relevant workflow and QA documents.

## 3. Repository audit

Before changing files:
- Inspect repository root and existing source.
- Identify framework, language, build tooling and target OS.
- Run existing tests/build if possible.
- Inspect current architecture and conventions.
- Identify existing playback, storage, database and UI implementations.
- Do not overwrite working functionality merely to match a proposed folder tree.

Reference codebases on the user's machine:
- `F:\Code Projects\Syncd\Desktop`
- `F:\Code Projects\Composer`

Inspect them only when the actual local environment has access. Treat them as references, not dependencies. Do not claim to have inspected them if inaccessible. Do not copy code without understanding license, dependencies and architectural fit.

## 4. Work method

- Work in small vertical slices.
- State the intended change and files affected before broad refactors.
- Prefer minimal changes over rewrites.
- Keep builds runnable after each slice.
- Add tests alongside domain behavior.
- Update docs when behavior or decisions change.
- Use explicit TODOs for unresolved product decisions.
- Do not invent API behavior or claim untested features work.
- Do not add online services without explicit approval.

## 5. Architecture rules

- UI never performs file mutations directly.
- UI never parses audio metadata directly.
- Playback engine is independent of visible screen lifecycle.
- Filesystem is source of audio bytes.
- Database indexes metadata and user-authored relationships.
- Search uses indexed local data.
- OS-specific integration sits behind adapters.
- Long-running work is cancellable and does not block UI.
- File operations are journaled and recoverable.

## 6. Safety rules

- Never silently move, overwrite or delete user audio.
- Always show source and destination before Smart Sort execution.
- Verify copied destination before deleting source in a move.
- Never automatically delete probable duplicates.
- Handle collisions explicitly.
- On interruption, inspect actual state before retry.
- Preserve PlayCards and settings if a file becomes unavailable.
- Treat metadata/artwork/lyrics as untrusted input.

## 7. Design rules

- Match the supplied Spot desktop reference.
- Spot Music is dark, immersive, minimal and green-accented.
- Spot Studio is light, editorial and structured.
- Both themes share functionality.
- Favor Spotify-inspired desktop patterns.
- Use a sidebar and persistent playback bar; do not copy Android bottom navigation into desktop.
- Keep artwork prominent and layout clean.
- Avoid cyberpunk styling and excessive glass/blur.
- Implement loading, empty, error and unavailable states.
- Format badges are reusable, theme-aware pills.

## 8. Implementation sequence

Follow `DEVELOPMENT_PLAN.md` and `MVP.md`. Prioritize:
1. Repository/framework audit.
2. Song Space and file safety.
3. Metadata scan/index.
4. Playback engine and OS media integration.
5. Library and search.
6. PlayCards.
7. Smart Sort.
8. Theme and polish.
Do not spend the majority of the first milestone on animation while storage/playback are unreliable.

## 9. Completion report

At the end of each task report:
- What changed.
- Files changed.
- Tests/build run and results.
- Platform tested.
- Known limitations.
- Data-safety implications.
- Follow-up tasks.
