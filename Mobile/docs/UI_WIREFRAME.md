# Spot Desktop — Detailed UI Wireframe Specification

## 1. Window shell

### Regions
- Window title/chrome: native OS conventions.
- Left sidebar: primary navigation and library destinations.
- Main canvas: page content.
- Optional right panel: queue, now-playing context or details.
- Bottom playback bar: persistent playback state and controls.

### Behavior
- Sidebar may collapse at narrow widths.
- Right panel may open/close and resize if supported.
- Main content scrolls independently from shell.
- Playback bar remains visible while navigating.
- Window size and panel preferences persist.
- Never allow essential controls to be clipped.

## 2. Sidebar component

Order proposal:
1. Brand mark/name.
2. Home.
3. Search.
4. Library section:
   - Songs
   - Albums
   - Artists
   - Genres
   - Folders
   - PlayCards
5. Song Space.
6. Smart Sort.
7. Settings at lower region.

States:
- Default.
- Hover.
- Focus.
- Active.
- Collapsed.
- Disabled/unavailable.
- Tooltip in collapsed mode.

## 3. Main page header

- Page title.
- Optional subtitle/context.
- Search/filter/sort controls relevant to page.
- Primary action at predictable location.
- Breadcrumbs for nested folder/album/PlayCard views.

## 4. Track row

Fields:
- Artwork thumbnail.
- Track title.
- Artist.
- Album.
- Optional format badge.
- Duration.
- Optional date added/technical field based on view.

Interactions:
- Single click selects.
- Double click or Enter plays (choose consistent convention).
- Context menu.
- Multi-select with modifier keys.
- Drag-to-queue/PlayCard where supported.
- Missing track state visibly marked.

## 5. Artwork cards

- Square artwork.
- Title and supporting artist/count text.
- Hover/focus play affordance.
- Context menu.
- Fallback artwork when absent.
- Do not stretch or distort source artwork.

## 6. Search field

- Search icon.
- Placeholder: “Search your library”.
- Clear button when populated.
- Keyboard focus shortcut.
- Search scope filters.
- Loading indication only when needed.
- Empty and no-results states.

## 7. Playback bar

Left:
- Artwork.
- Title and artist.
- Optional favorite/add-to-PlayCard action.

Center:
- Previous.
- Play/pause.
- Next.
- Seek/progress.
- Elapsed and total duration.

Right:
- Queue toggle.
- Output/device if supported.
- Volume where supported.
- More/context actions.

At narrow widths, hide nonessential metadata before hiding play/pause or track identity.

## 8. Queue panel

- Queue heading.
- Current track.
- Up next list.
- Reorder.
- Remove.
- Clear queue with confirmation if destructive to current session.
- Add tracks from library.
- Show empty queue state.
- Queue changes must not interrupt current playback unless user selects a new item.

## 9. Expanded player

- Artwork dominant.
- Title/artist.
- Playback controls and seek.
- Queue access.
- PlayCard action.
- Lyrics tab/section if present.
- Credits and details only if metadata exists.
- Background treatment derived from artwork is optional and must preserve contrast.

## 10. PlayCard detail

- Cover/artwork.
- Name and optional description.
- Track count.
- Play and shuffle.
- Add tracks.
- Search/filter within card.
- Ordered list.
- Rename/edit/delete menu.
- Reorder affordance and keyboard alternative.

## 11. Song Space page

- Current root path and availability indicator.
- Folder hierarchy or file listing.
- Scan/rescan.
- Import.
- Reconcile.
- Change location.
- Show in OS file manager.
- Avoid exposing raw destructive actions as primary controls.

## 12. Smart Sort UI

Stages:
1. Source selection.
2. Scan progress.
3. Metadata review.
4. Destination preview.
5. Operation confirmation.
6. Execution progress.
7. Results/recovery.

Preview columns:
- Selection checkbox.
- Source path.
- Detected title/artist/album.
- Proposed destination.
- Duplicate status/confidence.
- Action.

Provide filters for all, exact duplicates, possible duplicates, missing metadata, collisions and errors.

## 13. Format badge

`AudioFormatBadge(format, theme, size)` (conceptual API).

- One source of format label mapping.
- Unknown formats use neutral fallback label.
- No hard-coded colors scattered across screens.
- Contrast tested in both themes.
- Technical details remain separate.

## 14. Dialogs and sheets

Use dialogs for:
- Confirm Move/Copy.
- Resolve destination collision.
- Confirm file deletion.
- Confirm Song Space migration.
- Recover interrupted operation.
- Confirm database restore.

Use non-blocking panels for:
- Queue.
- Track details.
- Contextual metadata.
- Import progress where appropriate.

## 15. Responsive behavior

- Wide: full sidebar, main canvas, optional right panel.
- Medium: full or compact sidebar, hide right panel by default.
- Narrow: compact/collapsed navigation, single-column content, playback controls condensed.
- High DPI: scale typography and hit targets appropriately.
- Do not set arbitrary minimum window dimensions without testing common displays.
