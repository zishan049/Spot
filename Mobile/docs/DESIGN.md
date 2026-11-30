# Spot Desktop — Design System and UX Specification

## 1. Design intent

The UI should feel immediately familiar to users of Spotify Desktop while remaining distinctly Spot: local-first, clean, artwork-led and focused. Do not redesign familiar patterns merely to appear original.

## 2. Themes

### Spot Music — Theme 01
- Dark, immersive, artwork-first.
- Near-black/deep charcoal backgrounds.
- Green primary accent.
- White primary text; muted secondary text.
- Artwork provides visual character.
- Subtle elevation and restrained gradients.
- Avoid neon overload, excessive blur and cyberpunk styling.

### Spot Studio — Theme 02
- Light, editorial and structured.
- White/light-grey surfaces.
- Dark typography.
- Subtle borders and muted accents.
- More information-dense, but still spacious and legible.
- Professional creative-workspace feeling.

Both themes must implement identical interaction states and functionality. Theme switching must not reset playback, navigation, queue or library state.

## 3. Desktop shell (proposed)

```text
┌──────────────────────────────────────────────────────────────────────────┐
│ Window chrome / app title / native window controls                       │
├───────────────────┬──────────────────────────────────────┬───────────────┤
│ LEFT SIDEBAR      │ MAIN CONTENT                         │ OPTIONAL      │
│ Home              │ Context header / page title          │ RIGHT PANEL   │
│ Search            │ Search/filter/sort controls          │ Queue         │
│ Your Library      │ Artwork cards / rows / details       │ Now Playing   │
│  Songs             │                                      │ Track details │
│  Albums            │                                      │               │
│  Artists           │                                      │               │
│  Genres            │                                      │               │
│  Folders           │                                      │               │
│  PlayCards         │                                      │               │
│ Song Space         │                                      │               │
│ Smart Sort         │                                      │               │
│ Settings           │                                      │               │
├───────────────────┴──────────────────────────────────────┴───────────────┤
│ BOTTOM PLAYBACK BAR: artwork | title/artist | transport | progress | more │
└──────────────────────────────────────────────────────────────────────────┘
```

The right panel is proposed and should be validated against the desktop reference. It may be collapsible and resizable. The bottom playback bar remains persistent while navigating.

## 4. Navigation

Proposed primary destinations:
- Home
- Search
- Your Library
- Song Space
- Smart Sort
- Settings

Library sub-destinations:
- Songs
- Albums
- Artists
- Genres
- Folders
- PlayCards

Navigation should:
- Preserve playback and queue.
- Preserve useful scroll position when returning to a view.
- Support keyboard focus and shortcuts.
- Clearly show active destination.
- Avoid nested navigation that traps the user.

## 5. Home

Proposed content:
- Welcome/context header; optional local profile identity if retained.
- Search entry point.
- Recently Played.
- Recently Added.
- PlayCards.
- Albums.
- Artists.
- Useful local-library shortcuts.

Artwork-first cards and carousels. Do not show empty decorative sections when library is empty. Empty Home should guide import or Song Space selection.

## 6. Search

- Prominent search field.
- Results grouped or filterable by Songs, Artists, Albums, PlayCards, Genres and Folders.
- Keyboard-first interaction: focus search, type, arrows, Enter.
- Clear query action.
- No-results message with query context.
- Do not scan the filesystem per keystroke.

## 7. Library

- Table/list view for detailed metadata and large collections.
- Grid/card view for artwork-first browsing.
- User-selectable view mode persisted by category.
- Sort by title, artist, album, date added, duration and relevant metadata.
- Multi-select with clear selection count and batch actions.
- Context menu actions should be consistent across track surfaces.

## 8. PlayCards

- Artwork/cover, title, track count and optional description.
- Detail view with play/shuffle controls and ordered track list.
- Drag reorder where supported; keyboard alternatives required.
- Removing tracks from a PlayCard does not delete files.
- Deleting a PlayCard only deletes its collection record.

## 9. Playback bar

Persistent bottom component:
- Artwork thumbnail.
- Track title and artist.
- Play/pause.
- Previous/next.
- Progress indication/seek where practical.
- Queue toggle.
- Optional add-to-PlayCard and more actions.
- Clicking track identity opens expanded player.
- Ensure controls remain visible at narrow window sizes; collapse secondary controls before essential controls.

## 10. Expanded player / Now Playing

- Large square artwork.
- Track title and artist.
- Play/pause, previous/next, seek, shuffle and repeat.
- Queue access.
- Add to PlayCard.
- Output device controls only where supported.
- Lyrics section when local/embedded/LRC content exists.
- Credits and technical details only when available.
- Optional artwork-derived background tint/gradient with sufficient contrast.
- Do not fabricate credits, lyrics, year, genre or technical properties.

## 11. Song Space

- Show selected root folder and availability status.
- Browse folders/files.
- Import, scan and reconcile actions.
- Change location flow with clear explanation.
- Show storage/permission errors with recovery actions.
- Do not expose destructive file controls casually.

## 12. Smart Sort

- Stepper or clearly segmented stages: Source → Scan → Review → Preview → Confirm → Results.
- Show counts and progress.
- Preview source and destination paths side by side.
- Mark exact duplicate vs possible duplicate distinctly.
- Allow exclude, rename/correct metadata and destination adjustment.
- Confirm action must state Move or Copy.
- Result summary shows completed, skipped and failed counts.
- Recovery action available when possible.

## 13. AudioFormatBadge

Component name: `AudioFormatBadge`.

Initial examples: FLAC, MP3, WAV, OPUS, AAC, ALAC, AIFF, OGG.

Visual rules:
- Fully rounded pill.
- Target height approximately 20–24 logical px/dp-equivalent.
- Label 10–12 sp/px-equivalent semibold uppercase.
- Muted format-specific background tint and readable foreground.
- Theme-aware.
- Accessible contrast.
- Same component and semantics everywhere.
- Do not use a badge color as the only means of conveying format.

Display technical details separately, e.g. `[ FLAC ] 24-bit · 96 kHz`, only if each value is actually known.

## 14. Motion

- Subtle transitions, spring-like feedback and shared artwork transitions where supported.
- Avoid motion that delays interaction.
- Respect reduced-motion settings.
- No constant ambient animation.
- Keep scanning progress and playback controls responsive.

## 15. Accessibility and responsiveness

- Keyboard focus visible.
- Logical tab order.
- Tooltips for icon-only controls.
- Scalable text and adequate hit targets.
- Contrast in both themes.
- Window resizing and high-DPI behavior.
- Narrow windows should prioritize content and essential playback controls.
- Avoid fixed-width layouts that clip at common desktop sizes.

## 16. UI states

Every screen needs:
- Loading.
- Empty.
- Populated.
- No results.
- Error.
- Partial data.
- Permission/access unavailable.
- Disabled/unavailable action state.
- Long-content and overflow behavior.
