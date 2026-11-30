# Spot Desktop — Quality Assurance Plan

## 1. QA objectives

Verify that Spot is safe with user files, dependable as a music player, responsive with large libraries and coherent across Spot Music and Spot Studio.

## 2. Test levels

- Unit: metadata normalization, search ranking, duplicate classification, destination planning, queue state.
- Integration: database, filesystem adapter, playback adapter, operation journal.
- UI: navigation, dialogs, context menus, themes, responsive layouts.
- End-to-end: onboarding → import → scan → browse → play → PlayCard → Smart Sort.
- Regression: file-operation recovery, playback lifecycle, migrations.
- Manual platform tests: media keys, audio devices, packaging and OS integration.

## 3. Test datasets

Create synthetic and legally usable test collections:
- Small: 20–100 tracks.
- Medium: 1,000–5,000 tracks.
- Large: 20,000+ tracks.
- Mixed formats.
- Missing tags/artwork.
- Unicode filenames and tags.
- Long paths and unusual characters.
- Corrupt/partial files.
- Same audio with different names.
- Exact duplicate files.
- Live/remaster/clean/explicit variants.
- Read-only and disconnected drives.

## 4. Critical test scenarios

### Onboarding
- First launch.
- Cancel folder picker.
- Select inaccessible folder.
- Reopen app.
- Song Space moved/disconnected.
- Change Song Space.

### Import/scanning
- Single file and folder import.
- Drag/drop.
- Unsupported file.
- Corrupt metadata.
- Scan cancellation.
- App close during scan.
- Duplicate file encountered.
- Large scan does not freeze UI.
- Reconciliation after external rename/delete.

### Playback
- Play/pause/seek/skip.
- Queue reorder/remove/clear.
- Shuffle/repeat behavior.
- End-of-track transitions.
- Missing file while queued.
- Unsupported codec.
- Minimize/restore.
- OS media keys.
- Audio device change.
- Long-duration playback.
- Sleep/resume behavior where supported.

### PlayCards
- Create/rename/delete.
- Add/remove.
- Reorder.
- Play/shuffle.
- Delete collection does not delete files.
- Track removed/missing after being added.

### Smart Sort
- Preview all destinations.
- Exact duplicate.
- Similar-but-different audio.
- Collision.
- Insufficient disk space.
- Permission denied.
- Interrupted copy.
- Interrupted move.
- Hash mismatch.
- Recovery and history.
- Undo where supported.
- No silent overwrite/delete.

### Design/accessibility
- Both themes on every major screen.
- Contrast and focus.
- Keyboard navigation.
- Narrow/wide window.
- High DPI.
- Long track/artist names.
- Missing artwork.
- Empty/error/loading states.
- Reduced motion if supported.

## 5. Release-blocking defects

- Any data-loss path.
- Silent overwrite or deletion.
- Playback repeatedly crashes or loses queue.
- UI deadlock during scan/import.
- Corrupt DB migration without recovery.
- Search returns incorrect records due to stale identity.
- Theme causes unreadable text/control states.
- Installer/uninstaller damages user music.

## 6. Performance targets

Exact numerical targets are TBD after framework and target hardware are selected. Establish baselines for:
- Cold launch.
- Time to first playable track.
- Search latency at representative library sizes.
- Artwork scrolling performance.
- Memory use during scan.
- CPU/disk impact during background scan.
- Playback gap between tracks.
- Sort throughput and recovery time.

Do not invent a performance pass threshold before profiling representative builds and hardware.

## 7. QA reporting template

For each issue record:
- ID and severity.
- Build/version/OS.
- Preconditions and test library.
- Reproduction steps.
- Expected vs actual.
- Logs with sensitive values redacted.
- Whether source audio remains safe.
- Workaround/recovery.
- Regression test added.
