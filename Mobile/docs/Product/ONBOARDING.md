# Spot Mobile — Onboarding & Source Recovery Specification

**Document Status:** Authoritative Onboarding & First-Run Flow  
**Applies To:** Spot Mobile (Native Android & Native iOS)  
**Cross-References:** [SPOT_APP_FLOW.md](../UX-Design/SPOT_APP_FLOW.md) · [AUTHENTICATION_AUTHORIZATION.md](../Security/AUTHENTICATION_AUTHORIZATION.md) · [OPEN_DECISIONS.md](./OPEN_DECISIONS.md) · [SECURITY.md](../Security/SECURITY.md)

---

## 1. Onboarding Principles

1. **Short & Practical:** Move the user from app launch to playable local music in minimum friction.
2. **Zero Account Creation:** Never display email sign-up, login, password creation, or cloud sync gates.
3. **Contextual Permissions Only:** Request OS storage access only after explaining *why* Spot needs it. Never request microphone, camera, contacts, location, or unrelated broad media permissions.
4. **Read-Only First Scan:** Scanning discovers and indexes music safely without reorganizing or mutating any user folder.

---

## 2. Complete Onboarding & Recovery Flow

```mermaid
flowchart TD
    L0["App Launch"] --> CHK{"Onboarding Completed?"}
    CHK -->|No| W["Welcome Screen"]
    W -->|"Get Started"| PROF{"Local Profile Step? (OD-03)"}
    PROF -->|"Optional / Skip"| EXP["Explain Local Music Access"]
    EXP --> SRC["Select Music Source / Song Space"]
    SRC --> OS_P["OS Picker / Permission Prompt"]
    OS_P --> GR{"Access Granted?"}
    GR -->|No| DENY["Explain Limitation + Retry / Pick Other Folder"]
    DENY -->|"Retry"| OS_P
    DENY -->|"Continue Empty"| HOME["Home (Empty Library State)"]
    GR -->|Yes| SCN["Initial Read-Only Scan (Progress + Cancel)"]
    SCN --> RES{"Scan Outcome?"}
    RES -->|Success With Tracks| SUM["Scan Summary (Tracks Found)"]
    RES -->|0 Tracks Found| EMP["Empty Source Notice + Add Later"]
    RES -->|Cancelled / Error| REC["Partial Summary + Retry Option"]
    SUM --> HOME
    EMP --> HOME
    REC --> HOME

    CHK -->|Yes (Returning User)| VAL["Validate Persisted Sources & Restore State"]
    VAL -->|"Access Valid"| HOME
    VAL -->|"Permission Revoked / Missing"| WARN["Source Inaccessible Banner (Keep Cached Index)"]
    WARN -->|"Re-Grant / Pick New"| OS_P
```

---

## 3. Step-by-Step Screen & State Specifications

### 3.1 First Launch & Welcome
- **Content:** App identity (`Spot`), core message (*"Your music. Your device. Nothing else."*), three clear assurances: designed for personal collections, 100% offline core playback, and user retains full control over files.
- **Action:** Primary CTA `[Get Started]`.

### 3.2 Optional Local Profile (`OD-03`)
- **Behaviour:** Matches [SPOT_APP_FLOW.md](../UX-Design/SPOT_APP_FLOW.md) §08 if retained (`OD-03`). Allows entering a local display name and optional avatar via privacy-preserving OS pickers (`PickVisualMedia` on Android; SwiftUI `PhotosPicker` on iOS — requiring **zero** broad photo-library permissions).
- **Mandatory Guard:** Must offer a prominent `[Skip]` action and clearly label *"Saved locally on this device only. No account needed."*

### 3.3 Source Selection (`Song Space` / `MusicSource`)
- **Explanation:** Clearly explain before invoking OS dialogs that Spot only reads the music folders you choose (and never modifies files silently).
- **Android Flow (`OD-10`):** Launch SAF folder picker (`ActivityResultContracts.OpenDocumentTree`) to grant persistent tree access (`takePersistableUriPermission`). If hybrid `MediaStore` discovery is enabled per `OD-10`, offer *"Scan device Music folders"* (`READ_MEDIA_AUDIO`) alongside *"Choose custom Song Space folder"*.
- **iOS Flow:** Launch SwiftUI `.fileImporter` / `UIDocumentPickerViewController` (`UTType.folder`) and persist a Security-Scoped Bookmark (`.minimalBookmark`). Also explain optional direct file drop inside `On My iPhone -> Spot` if enabled (`UIFileSharingEnabled`).

### 3.4 Permission Denial & Retry
- If the user cancels the OS picker or denies permission:
  - Do **not** lock the user in an inescapable loop or crash.
  - Explain clearly what cannot work (*"Spot needs folder access to find and play your music files."*).
  - Offer `[Grant Access]` (retry), `[Choose Different Folder]`, and `[Continue Without Music]` (enters Home with Empty Library state so Settings, themes, and manual import remain usable).

### 3.5 Initial Library Scan (Progress, Cancellation, Failure & Empty State)
- **Progress UI:** Non-blocking status displaying live enumerated count (`"1,237 tracks found"`), read-only pipeline step feedback (`Scanning files -> Reading tags -> Extracting artwork -> Building search index`), and a `[Cancel]` control.
- **Read-Only Invariant:** Never show misleading copy like *"Organizing structure"* during initial scan ([SPOT_APP_FLOW.md](../UX-Design/SPOT_APP_FLOW.md) §10 correction).
- **Scan Cancellation:** Cancelling stops traversal cleanly, commits already-indexed valid batches (or discards safely per transaction batch), and lets the user resume or scan later from Settings.
- **Scan Failure:** Per-file read/corrupt errors are captured in `ScanResult` and summarized safely without aborting the entire scan; fatal source failure (e.g., USB drive unplugged mid-scan) explains the failure cleanly and preserves any valid cached records.
- **Empty Library (`0` tracks):** Displays friendly *"No supported audio files found in this folder"* message with `[Choose Another Folder]` and `[Go to Home]` options.
- **Successful Scan:** Displays discovered track/album/artist count (plus skipped/unsupported notice if e.g. `.ogg` files were skipped on iOS per `OD-11`) and `[Continue to Spot]` -> **Home**.

---

## 4. Returning User & Permission Recovery States

On every subsequent launch:
1. Spot loads the cached `Library Index` and last `PlaybackState` (if resume enabled) immediately without forcing a blocking full filesystem re-scan.
2. Spot validates persisted `MusicSource` permissions asynchronously:
   - **Previously Authorized Source Accessible:** User lands straight on Home; incremental background check can reconcile changes if configured.
   - **Revoked Permission (User revoked in OS Settings):** Do **not** erase the user's database or PlayCards! Mark affected tracks `PERMISSION_REVOKED`, display a clear recovery banner/sheet (*"Spot can't access your Song Space. Your library and PlayCards are safe, but access needs to be granted again."*), and offer `[Grant Access]` + `[Change Song Space]`.
   - **Missing / Disconnected Source (Deleted folder or ejected SD card/USB drive):** Mark affected tracks `MISSING`, preserve PlayCards/history, and allow `[Locate Folder]` or `[Remove Source]`.
