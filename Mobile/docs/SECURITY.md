# Spot Desktop — Security and Data Safety

## 1. Security posture

Spot is local-first and does not require a server, account or network connection for core use. The main security boundary is the user's local filesystem and the integrity of their music collection.

## 2. Assets to protect

- Original audio files.
- Song Space contents.
- PlayCards and user organization.
- Database/index.
- Settings and local profile image.
- Sort operation journal and recovery records.
- Logs and diagnostic bundles.

## 3. Threats

- Accidental file deletion/overwrite.
- Path traversal or malformed paths.
- Symlink/reparse-point traversal into unintended locations.
- Malicious or malformed media metadata/artwork.
- Corrupt audio files triggering decoder/parser faults.
- Destination collisions.
- Interrupted file operations.
- Unauthorized access by another local OS account.
- Sensitive paths/metadata leaking into logs or diagnostic exports.
- Supply-chain risks in third-party codecs, tag readers and dependencies.

## 4. File-operation safeguards

- Resolve and normalize source/destination paths.
- Validate that destination is inside the intended Song Space unless user explicitly chooses otherwise.
- Detect path traversal and collisions.
- Never overwrite silently.
- Never delete original before destination verification.
- Use temporary/incomplete destination names where appropriate.
- Verify file size and preferably content hash after copy.
- Journal operation state before and after each irreversible step.
- Recover by inspecting actual filesystem state, not by blindly replaying commands.
- Ask for explicit confirmation for deletion.
- Do not treat duplicate similarity as permission to delete.

## 5. Metadata and media parsing

- Treat tags, filenames, embedded artwork and lyrics as untrusted input.
- Limit artwork dimensions/file size before decoding.
- Avoid rendering arbitrary HTML/script content from metadata.
- Escape text in UI.
- Handle malformed tags without crashing scan.
- Use maintained media/codec dependencies.
- Keep parsers and decoders updated.
- Run heavy parsing away from UI thread.

## 6. Local storage

- Store app database/settings in OS-appropriate per-user application data location.
- Apply normal OS file permissions.
- Do not store passwords or tokens because no account system is required.
- Do not expose Song Space over a network.
- Optional encryption at rest is TBD; do not claim encrypted storage unless implemented and tested.
- Backup exports may contain private library metadata and paths; warn users and let them choose destination.

## 7. Network and telemetry

- Core functionality must work offline.
- No required network calls.
- No telemetry by default.
- If update checks, crash reporting or optional online features are later introduced, document data collected, destination, opt-in/opt-out and privacy impact.
- Do not upload music files, tags, filenames or artwork without explicit user action.

## 8. Logging

- Use structured local logs.
- Avoid full paths, track titles and personal metadata unless necessary for a local diagnostic.
- Redact sensitive values in exportable logs.
- Provide a preview before user shares a diagnostic bundle.
- Never include audio file contents in logs.

## 9. Dependency and release security

- Pin or lock dependencies.
- Review licenses and security advisories.
- Sign release artifacts where supported.
- Distribute from trusted channels.
- Document update integrity and rollback strategy.
- Avoid downloading/executing arbitrary plugins or scripts.

## 10. Incident/recovery behavior

If an operation fails:
- State whether source is intact.
- State whether destination is complete, partial or absent.
- Offer safe recovery.
- Preserve operation journal.
- Do not mark an incomplete operation successful.
