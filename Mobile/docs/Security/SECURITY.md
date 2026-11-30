# Spot Mobile — Security & Privacy Specification

**Document Status:** Authoritative Security, Privacy & File Safety Specification  
**Applies To:** Spot Mobile (Native Android & Native iOS)  
**Cross-References:** [AUTHENTICATION_AUTHORIZATION.md](./AUTHENTICATION_AUTHORIZATION.md) · [DATABASE.md](../Architecture/DATABASE.md) · [AUDIO_COMPATIBILITY.md](../Architecture/AUDIO_COMPATIBILITY.md) · [PLATFORM_IMPLEMENTATION.md](../Platform/PLATFORM_IMPLEMENTATION.md) · [OPEN_DECISIONS.md](../Product/OPEN_DECISIONS.md)

---

## 1. Privacy Philosophy & Local-First Requirements

Spot Mobile treats the user's personal music collection, folder layout, listening history, and PlayCards as **private user data that stays strictly on the device**:

1. **Offline Operation:** Core discovery, scanning, search, playback, PlayCards, and Smart Sort operate with **zero network connections**.
2. **Zero Silent Telemetry:** Spot must not include analytics SDKs, ad trackers, fingerprinting, or remote library indexing.
3. **No Mandatory Accounts:** Zero registration, login, cloud identity, or server storage ([AUTHENTICATION_AUTHORIZATION.md](./AUTHENTICATION_AUTHORIZATION.md)).
4. **Future Network Gate:** Any future optional network capability (never part of MVP) requires explicit product approval, separate security review, opt-in consent, and exact documentation of what leaves the device.

---

## 2. File Safety & Permission Boundaries

```mermaid
flowchart TD
    USER["User Explicit Action"] -->|"Read-Only Scan"| PERM_R["OS Read Permission (SAF / Security-Scoped Bookmark)"]
    PERM_R -->|"Never Mutates Files"| IDX["Local Library Index (SQLite)"]

    USER -->|"Explicit Smart Sort / Delete"| PLAN["Generate Deterministic Plan & Preview"]
    PLAN -->|"Explicit User Confirmation Required"| REVAL["Revalidate OS Permissions & Destination Space"]
    REVAL --> JRN["Write SortOperationJournal (Pre-Op)"]
    JRN --> OPS["Execute Verified File Op (Copy -> Verify -> Delete Source)"]
    OPS --> POST["Update Journal & Library Index"]
```

### 2.1 Non-Negotiable File Safety Invariants

Spot Mobile **must never silently**:
- Delete physical audio files.
- Move or rename physical audio files.
- Rewrite embedded audio file metadata (`OD-15`).
- Overwrite an existing destination file.

Specifically:
- **Library Scanning is 100% Read-Only.**
- **Removing from Library** deletes only database index/PlayCard rows; physical files remain untouched.
- **Deleting a Physical File** requires explicit destructive confirmation and deletes only after user confirmation (integrating system Trash where exposed, never falsely claiming recoverability where permanent).
- **Smart Sort** is strictly user-initiated, displays a full preview (source, destination, duplicates, collisions, mode), requires explicit confirmation, revalidates permissions immediately before execution, verifies every written file (existence + non-zero size / hash match), and records an append-only `SortOperationJournal`.
- **Honest Non-Atomic Rollback Limitation:** Because Android SAF across storage providers and iOS Files providers/iCloud Drive cannot guarantee OS-level atomic multi-file filesystem transactions, Spot **must not claim guaranteed rollback across all failure modes**. Instead, `SortOperationJournal` tracks exact per-file progress (`COPYING`, `COPIED_UNVERIFIED`, `VERIFIED`, `DELETING_SOURCE`, `COMPLETED`, `FAILED`) so interrupted sessions resume, verify, or safely clean up orphaned temp copies without losing user tracks.

### 2.2 Platform Permission Boundaries

- **Android URI Permissions:**
  - Persist only user-selected SAF tree URIs via `takePersistableUriPermission`. Request write flags only when the source/Song Space is configured for Smart Sort or user-confirmed file edits/deletes.
  - Validate permission state (`contentResolver.persistedUriPermissions`) before every scan or Smart Sort execution.
  - Handle denied/revoked permissions, ejected SD cards, and invalid URIs gracefully without deleting cached `AudioTrack` or `PlayCard` database records.
- **iOS Security-Scoped Access:**
  - Persist user-selected folder/file bookmarks securely inside app-private storage (`Application Support` / `Core Data` / `SwiftData` blob).
  - Call `startAccessingSecurityScopedResource()` strictly for the narrowest operational window (scan batch, Smart Sort step, or active `AVPlayerItem` playback lifetime) and always pair with `stopAccessingSecurityScopedResource()`.
  - Coordinate writes/moves via `NSFileCoordinator` when interacting with Files / external document providers.
  - Refresh stale bookmarks (`bookmarkDataIsStale`) transparently when accessible, or mark `MusicSource` as `PERMISSION_REVOKED` with a clear `[Grant Access]` recovery CTA if invalidated.

---

## 3. Untrusted Input, Metadata & Parser Hardening

Every external file, filename, embedded tag, artwork image, `.lrc` sidecar, and imported backup file is **untrusted input**:

| Attack / Failure Vector | Mandatory Hardening Control |
|---|---|
| **Path Traversal in Smart Sort Templates** | Audio tags like `Artist = "../../../etc"` or `Album = "CON/../../Secret"` **must** be strictly sanitized: strip/replace path separators (`/`, `\`), parent traversals (`..`), null bytes, control chars, and OS-reserved names (`CON`, `PRN`, trailing dots/spaces), and verify canonical resolved destination URI/path stays strictly inside the authorized destination root! |
| **Symlinks & Aliases** | Do not follow symbolic links outside an authorized `MusicSource` boundary during scanning or Smart Sort deletes. |
| **Oversized Embedded Artwork (`APIC` / `covr` OOM DoS)** | Enforce strict byte-size cap (e.g., max 16–20 MB compressed payload before decode) and decode with subsampling (`inSampleSize` on Android; `CGImageSourceCreateThumbnailAtIndex` on iOS) so a malformed 200 MB image header cannot crash the app with Out-Of-Memory. |
| **Malformed Media / Tag Headers** | Wrap metadata/format parsers in bounded-memory, exception-safe readers with per-file timeouts/error capture (`ScanResult.ERROR_CORRUPT`) so one corrupt file never crashes the scanner or playback service. |
| **Untrusted Lyrics Files (`.lrc` / `.txt` / `USLT`)** | Limit sidecar read size (e.g., max 1 MB), validate UTF-8/encoding cleanly, render strictly as plain text (never HTML/WebView evaluation). |
| **Backup & Restore Validation (`OD-16`)** | Validate backup schema version and checksum before applying; ignore any embedded absolute filesystem paths (`content://`, `file://`, `../`); reject Zip-Slip path traversal if archive format is used; validate imported strings/sizes. |

---

## 4. Database Integrity, Temp Files & Log Redaction

- **Database Integrity:** Store SQLite databases (`Room` / `SwiftData` / `Core Data`) exclusively inside OS-sandboxed app-private internal storage (`noBackup` vs backup policy explicitly configured per `OD-16`), using `WAL` journaling and atomic transactions.
- **Temporary File Hygiene:** Any transient decode buffer, artwork thumbnail cache, or staged copy uses app cache directories (`cacheDir` / `NSCachesDirectory`) with bounded LRU eviction; incomplete staged destination files created during an aborted Smart Sort copy are cleaned up via `SortOperationJournal` verification.
- **Strict Log Redaction:** Release builds and diagnostic logs **must never** contain:
  - Raw filesystem paths or user folder trees (`/storage/...`, `/Users/...`, `content://...`).
  - Personal track titles, artist names, album titles, PlayCard names, or search queries.
  - Local Profile display names or avatar file paths.
  - Logs may record sanitized internal track UUID hashes, error domain codes (`ERR_PERMISSION_REVOKED`, `ERR_DECODER_INIT`), and numeric counts only.
- **Error Reporting:** Never transmit crash dumps or diagnostics without explicit user initiation/opt-in (for example, local diagnostic export in Settings -> About).

---

## 5. Formal Threat Model

| ID | Asset | Threat | Attack Surface | Potential Impact | Required Mitigation |
|---|---|---|---|---|---|
| **TM-01** | User Audio Files | Silent deletion, overwrite, or misrouted move | Smart Sort / Import / Delete flows | Permanent loss of user-owned music | Read-only scan invariant; mandatory preview + confirmation; collision default = `Skip`; verify destination before source delete; `SortOperationJournal`. |
| **TM-02** | Device Filesystem outside `Song Space` | Path traversal via crafted ID3/Vorbis tags (`../../`) | Smart Sort destination template builder | Writing/moving files outside authorized destination folder | Strict character sanitization + canonical parent-containment check verifying destination stays strictly inside authorized root URI/URL. |
| **TM-03** | App Memory & Stability | OOM crash or parser hang via malformed audio/artwork | Library scanner & artwork decoder | Denial of service (app crashes on scan or browse) | Strict byte limits on embedded `APIC`/`covr` blobs; thumbnail subsampling; isolated per-file try/catch logging `ERROR_CORRUPT` cleanly. |
| **TM-04** | User Privacy (Library & Listening History) | Exposure of personal library contents or paths | System logs, crash reports, unredacted errors, backups | Leakage of private filenames, listening habits, or profile | Redact paths/titles/queries from logs; zero remote telemetry; explicit distinction on backup exports. |
| **TM-05** | Library Index & PlayCards | Silent data loss when SD card unmounts or permissions revoke | App startup / reconciliation | Loss of user PlayCards, overrides, and history | Never auto-delete records when source is unreachable; mark `PERMISSION_REVOKED` / `MISSING` and prompt recovery. |
| **TM-06** | Backup Archive Integrity (`OD-16`) | Maliciously crafted restore archive injecting invalid URIs or oversized payloads | Settings -> Restore backup | DB corruption, path spoofing, memory exhaustion | Schema + checksum validation; bounded JSON/ZIP extraction with Zip-Slip path guards; match tracks only against already-authorized local library items. |
