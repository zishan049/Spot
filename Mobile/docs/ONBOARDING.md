# Spot Desktop — Onboarding and Recovery

## 1. Goals

Get a new user from first launch to first successful playback with minimal friction. Explain Song Space clearly, do not require an account, and do not move files without explicit consent.

## 2. First-run journey

```mermaid
flowchart TD
  A[First launch] --> B[Welcome]
  B --> C[Explain local-first model]
  C --> D[Choose Song Space]
  D --> E{Folder selected and accessible?}
  E -- No --> F[Explain and retry]
  F --> D
  E -- Yes --> G[Optional profile setup]
  G --> H[Choose import source]
  H --> I[Scan and index]
  I --> J{Tracks found?}
  J -- Yes --> K[Open Home / Recently Added]
  J -- No --> L[Empty library guidance]
  L --> M[Import music]
  M --> I
```

### Step 1 — Welcome
Explain:
- Spot plays local music.
- No account or streaming subscription is required.
- Music remains on the user's device.
- Song Space is the folder Spot uses as the organized library workspace.

### Step 2 — Select Song Space
- Open native folder picker.
- Explain whether this is a library root or destination workspace.
- Validate read/write access required by selected features.
- Display chosen path.
- Do not create or move content until the user confirms.

### Step 3 — Optional local profile
If retained in desktop:
- Display name.
- Profile image.
- Skip option.
- Stored locally only; not an account.

### Step 4 — Import choice
Offer:
- Scan existing Song Space.
- Add music from another folder.
- Import selected files.
- Skip and do later.

Explain Add/Copy/Move separately. Do not use ambiguous “Import” wording when it changes file location.

### Step 5 — Initial scan
Show:
- Files discovered.
- Supported audio files.
- Metadata processed.
- Artwork found.
- Skipped/corrupt files.
- Current progress and cancel action.

Keep UI responsive. Cancellation must leave the database consistent.

### Step 6 — First destination
- If tracks found, show Recently Added and a clear Play action.
- If no tracks found, show a friendly empty state and Import Music action.

## 3. Returning launch

- Restore last page where appropriate.
- Restore theme and layout preferences.
- Restore queue/playback state only if the playback engine supports safe resume.
- Validate Song Space in background.
- Do not block opening the app for a long full rescan.

## 4. Song Space unavailable

Causes:
- Folder renamed/moved/deleted.
- External drive disconnected.
- Permission revoked.
- Network-mounted path unavailable.

Recovery:
1. Explain the path Spot expected.
2. Explain that indexed entries may be stale but files have not been deleted by Spot.
3. Offer reconnect/reselect.
4. Offer locate existing folder.
5. Offer rebuild index only after user confirmation.
6. Preserve PlayCards and settings even if tracks are temporarily unavailable.

## 5. Migration/change Song Space

Changing Song Space is not the same as moving the collection.

Offer explicit choices:
- Change library root only.
- Move existing managed files to a new root.
- Add another indexed location (if supported).
- Cancel.

For file migration:
- Preview source/destination.
- Check available space.
- Resolve collisions.
- Verify copied data before deleting source.
- Journal each operation.
- Preserve database relationships and PlayCards.
- Provide recovery on partial completion.

## 6. Onboarding acceptance criteria

- User can skip optional profile.
- User cannot unknowingly select an inaccessible destination and proceed as if setup succeeded.
- User understands whether files are referenced, copied or moved.
- Initial scan can be cancelled.
- App can recover from an unavailable Song Space.
- First successful playback is reachable without account creation.
