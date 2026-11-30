# Spot Desktop — MVP Definition

## Objective

Ship a dependable local music player before attempting to become a comprehensive library automation suite.

## MVP must include

### Foundation
- Desktop application shell and navigation.
- Persistent local settings.
- Song Space selection and validation.
- Local database/index.
- Theme infrastructure with Spot Music as the release baseline.

### Library
- Import files and folders.
- Detect supported audio files.
- Extract title, artist, album, duration, format and artwork where available.
- Handle missing metadata honestly.
- Browse songs, albums and artists.
- Indexed search.
- Recently Added.

### Playback
- Stable playback engine.
- Play/pause, previous/next, seek.
- Queue.
- Shuffle and repeat.
- Persistent playback bar.
- Expanded player.
- Continue playback while minimized.
- OS media key/system media integration on supported targets.

### PlayCards
- Create, rename, delete.
- Add/remove tracks.
- Reorder tracks.
- Play and shuffle.
- Deleting a PlayCard never deletes source audio.

### Smart Sort — safe baseline
- Scan chosen folder.
- Extract metadata.
- Build destination preview.
- Detect exact duplicates by hash.
- Move/Copy selection clearly shown.
- Confirm before operation.
- Verify destination before source cleanup.
- Record operation history and recoverable errors.

### Design
- Spot Music theme.
- Spot Studio theme if the shared theme system can be completed without delaying core reliability; otherwise it is a committed post-MVP milestone.
- Reusable AudioFormatBadge.
- Desktop sidebar, main canvas, playback bar and context menus.
- Keyboard-accessible primary workflows.

## Explicitly deferred

- Streaming and online discovery (permanent non-goals).
- Account/authentication/cloud sync (not required).
- Automatic destructive sorting.
- Advanced fuzzy audio fingerprint matching.
- Automatic background folder watching.
- Advanced equalizer unless a reliable supported implementation is proven.
- Lyrics provider integrations; local embedded/LRC support may follow.
- Advanced credits/metadata enrichment.
- Tray controls/global hotkey customization if platform complexity threatens core.
- Sophisticated backup of audio files; database/settings backup can be separate.
- Complex multi-device sync.

## MVP release gates

1. **Data safety gate:** no confirmed path to silent file loss in import/sort workflows.
2. **Playback gate:** long-duration playback and minimize/restore tested.
3. **Library gate:** scanning and search remain responsive on a large test library.
4. **Recovery gate:** interrupted scan/move/copy can be resumed or safely reconciled.
5. **UX gate:** first-run user can reach first playback without documentation.
6. **Accessibility gate:** primary controls usable by keyboard and readable in both themes.
7. **Packaging gate:** install, update/replace and uninstall behavior documented for target OS.

## Suggested delivery slices

| Slice | Deliverable | Exit condition |
|---|---|---|
| 0 | Repo audit + architecture decision | Actual stack and platform target documented |
| 1 | Shell + theme tokens | App opens, navigates and persists theme |
| 2 | Song Space + storage abstraction | Folder selection and access recovery work |
| 3 | Scanner + database | Metadata index can be rebuilt/reconciled |
| 4 | Playback engine | Reliable local playback and queue |
| 5 | Library + search | Browse and indexed search |
| 6 | PlayCards | CRUD and ordered playback |
| 7 | Smart Sort baseline | Preview, safe move/copy and history |
| 8 | OS integration + polish | Media keys, packaging and release QA |
