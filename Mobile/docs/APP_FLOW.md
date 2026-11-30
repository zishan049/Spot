# Spot Desktop — Application Flow

## 1. Global application structure

```mermaid
flowchart TD
  APP[Spot Desktop] --> HOME[Home]
  APP --> SEARCH[Search]
  APP --> LIB[Your Library]
  APP --> SPACE[Song Space]
  APP --> SORT[Smart Sort]
  APP --> SETTINGS[Settings]
  APP --> BAR[Persistent Playback Bar]
  BAR --> PLAYER[Expanded Player]
  PLAYER --> QUEUE[Queue]
  LIB --> SONGS[Songs]
  LIB --> ALBUMS[Albums]
  LIB --> ARTISTS[Artists]
  LIB --> GENRES[Genres]
  LIB --> FOLDERS[Folders]
  LIB --> CARDS[PlayCards]
```

## 2. Import flow

1. User chooses Add Music, Import Folder, drag-and-drop or file-picker action.
2. Spot identifies source and destination intent.
3. User chooses Add/reference, Copy or Move where applicable.
4. Scanner enumerates candidates.
5. Unsupported/corrupt items are reported, not silently discarded.
6. Metadata is extracted.
7. Index is updated.
8. Newly available tracks appear in Recently Added and Search.

## 3. Search flow

1. User focuses search.
2. Query is normalized.
3. Indexed database is queried.
4. Results are ranked and grouped.
5. User selects a result.
6. Track plays, album/artist/PlayCard opens, or folder view opens.
7. Search does not initiate a full disk scan.

## 4. Playback flow

1. User selects a track or PlayCard.
2. Playback engine resolves file and validates availability.
3. Engine loads decoder/media item.
4. UI updates current track and progress.
5. Queue advances according to shuffle/repeat.
6. OS integration publishes metadata and transport actions.
7. Playback continues while app is minimized.
8. If file is missing or decoder fails, show actionable error and preserve queue position where possible.

## 5. PlayCard flow

- Create from Library, center/add action if implemented, or PlayCards page.
- Add selected tracks.
- Reorder.
- Edit title/description/artwork.
- Play or shuffle.
- Remove tracks.
- Delete PlayCard without deleting source files.

## 6. Smart Sort flow

```mermaid
sequenceDiagram
  actor User
  participant UI
  participant Planner
  participant Metadata
  participant FileOps
  participant DB
  User->>UI: Select source and mode
  UI->>Planner: Build plan
  Planner->>Metadata: Read/normalize metadata
  Metadata-->>Planner: Known fields and confidence
  Planner-->>UI: Destinations + duplicate candidates
  User->>UI: Review and confirm
  UI->>FileOps: Execute journaled operation
  FileOps->>FileOps: Copy/move and verify
  FileOps-->>DB: Commit verified locations
  DB-->>UI: Summary and history
```

### User controls before execution
- Change destination.
- Correct metadata.
- Exclude files.
- Resolve collisions.
- Choose Move or Copy.
- Decide how to handle duplicate candidates.
- Cancel plan.

## 7. Settings flow

- Appearance → choose Spot Music or Spot Studio → preview/apply → persist.
- Library & Storage → Song Space → validate → change/recover.
- Playback → configure defaults and supported system integration.
- Smart Sort → configure folder patterns, Move/Copy preference, duplicate handling and preview.
- Backup & Restore → export/import app data with clear scope.
- About → version, licenses, diagnostics.

## 8. Context menus

Track context actions may include:
- Play now.
- Play next.
- Add to queue.
- Add to PlayCard.
- Go to album.
- Go to artist.
- Show in folder.
- View details.
- Remove from library (must clarify whether this only removes index reference).
- File deletion is separate, explicit and guarded.

Album/artist/PlayCard menus should expose only relevant actions.

## 9. Keyboard and desktop interaction

Exact shortcuts are TBD and must be configurable/documented. Proposed defaults:
- Space: play/pause when focus is not inside a text-editing control.
- Ctrl/Cmd+F: focus Search.
- Ctrl/Cmd+O: open/import files.
- Ctrl/Cmd+Shift+O: import folder.
- Ctrl/Cmd+Q: quit, following OS convention.
- Escape: close transient dialog/panel or clear selection before navigation.
- Arrow keys: navigate lists when focus is in a list.
- Enter: activate selected item.
- Delete: never delete source audio without an explicit confirmation flow.

Avoid shortcut conflicts with text fields and OS conventions.

## 10. Empty/error flows

- No Song Space → onboarding/reselect.
- Empty library → import guidance.
- No PlayCards → create first PlayCard.
- No search results → query-aware message.
- Missing artwork → fallback.
- Missing metadata → display known fields only.
- Missing file → mark unavailable and offer locate/reconcile.
- Destination collision → resolve before operation.
- Insufficient space → stop safely and explain.
- Interrupted move/copy → inspect journal and actual filesystem before retry.
