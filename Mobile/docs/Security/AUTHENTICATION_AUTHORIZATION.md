# Spot Mobile — Authentication & Authorization Specification

**Document Status:** Authoritative Auth & Access Model  
**Applies To:** Spot Mobile (Native Android & Native iOS)  
**Cross-References:** [SECURITY.md](./SECURITY.md) · [ONBOARDING.md](../Product/ONBOARDING.md) · [PLATFORM_IMPLEMENTATION.md](../Platform/PLATFORM_IMPLEMENTATION.md) · [OPEN_DECISIONS.md](../Product/OPEN_DECISIONS.md)

---

## 1. Authentication Model (Zero Mandatory Account)

Spot Mobile requires **no user account** to launch, scan music, manage PlayCards, organize files with Smart Sort, or listen to audio.

There is **no** mandatory (and no MVP support for):
- Email or phone registration.
- Passwords, passkeys, or PIN locks.
- OAuth / Social login (Google, Apple, Spotify, etc.).
- Cloud identity or remote user tokens.
- Online license or account verification.

### 1.1 Clarifying the Optional Local Profile (`OD-03`)

Onboarding and Home header concepts in [SPOT_APP_FLOW.md](../UX-Design/SPOT_APP_FLOW.md) (§08, §19) reference an optional **Local Profile** (user display name + optional avatar photo). Whether retained in onboarding, moved strictly to Settings, or removed is tracked in **[OD-03](../Product/OPEN_DECISIONS.md#od-03-local-profile-in-onboarding-and-home-header)**.

If included, the Local Profile:
1. Is **100% local on-device personalization** stored in app-private storage (`DataStore` / `UserDefaults` + private avatar copy).
2. Is **always skippable** and never blocks playback or library access.
3. Must **never** display login/sign-out/sync affordances or imply a cloud identity, server backup, or remote user storage.

---

## 2. Authorization Model (OS Storage Permissions)

In Spot Mobile, **authorization means explicit operating-system permission to access local files and folders**, granted solely by the user and revocable at any time in OS Settings.

```mermaid
stateDiagram-v2
    [*] --> Unconfigured : First Launch
    Unconfigured --> PromptingUser : User Initiates Source / Song Space Selection
    PromptingUser --> Granted : OS Permission / URI / Bookmark Approved
    PromptingUser --> Denied : User Cancels or Denies
    Denied --> PromptingUser : User Retries Contextual Prompt
    Granted --> Revoked : User Revokes in OS Settings or Volume Removed
    Revoked --> Granted : User Re-Grants Access or Selects New Source
```

### 2.1 Android Authorization Model

| Scope | Android Mechanism | Usage & Constraints |
|---|---|---|
| **Folder / `Song Space` Access** | Storage Access Framework (`Intent.ACTION_OPEN_DOCUMENT_TREE`) + `takePersistableUriPermission` | Recommended primary authorization for `Song Space` and Smart Sort write-capable trees. Cannot select internal storage root or `Downloads/` root on Android 11+. |
| **Individual Track Import** | SAF (`Intent.ACTION_OPEN_DOCUMENT` with `audio/*` MIME filter) | Grants access to user-picked tracks; persistable URI if reading in place, or copy/move into authorized `Song Space` per `OD-12`. |
| **Device-Wide Audio Read-Only (`OD-10`)** | `READ_MEDIA_AUDIO` (Android 13 / API 33+) or `READ_EXTERNAL_STORAGE` (API ≤ 32) | Only requested if `OD-10` approves optional `MediaStore` scanning. Does **not** grant silent arbitrary move/delete rights on Android 11+. |
| **Avatar Image (if `OD-03` kept)** | Android Photo Picker (`PickVisualMedia`) | Privacy-preserving single-image picker; requires **zero** broad photo-library storage permissions! |
| **Media Playback Notification** | `POST_NOTIFICATIONS` (Android 13 / API 33+) + `FOREGROUND_SERVICE_MEDIA_PLAYBACK` (API 34+) | Requested contextually when playback begins or explained cleanly; audio playback must still operate gracefully if notification permission is denied. |

### 2.2 iOS Authorization Model

| Scope | iOS Mechanism | Usage & Constraints |
|---|---|---|
| **Folder / `Song Space` Access** | SwiftUI `.fileImporter` / `UIDocumentPickerViewController` (`UTType.folder`) + Security-Scoped Bookmarks (`.minimalBookmark`) | Grants persistent sandboxed access to a user-selected folder inside Files / On My iPhone / iCloud Drive / external drive. |
| **Individual Audio Files** | `.fileImporter` (`UTType.audio`, `allowsMultipleSelection: true`) | Grants scoped access only to selected audio files (does **not** grant sibling `.lrc` or `cover.jpg` folder access unless parent folder was granted!). |
| **App Sandbox Container (`On My iPhone/Spot`)** | App's `Documents` directory (if exposed via `UIFileSharingEnabled` / `LSSupportsOpeningDocumentsInPlace`) | Directly owned by Spot without needing security-scoped URL activation; useful if user drops music directly into Spot's folder in Apple Files app. |
| **Scoped Access Lifecycle** | `url.startAccessingSecurityScopedResource()` paired strictly with `stopAccessingSecurityScopedResource()` | Must be balanced on every background scan, metadata extraction, Smart Sort step, and active `AVPlayerItem` playback lifetime. |
| **Avatar Image (if `OD-03` kept)** | SwiftUI `PhotosPicker` (`PhotosUI`) | Out-of-process picker requiring **zero** `NSPhotoLibraryUsageDescription` broad gallery permission! |
| **Unused Permissions Ban** | No `NSMicrophoneUsageDescription`, no `NSCameraUsageDescription`, no `NSAppleMusicUsageDescription` unless explicitly approved later | Never request unrelated permissions. |

---

## 3. Revocation & Future Auth Policy

- **Revocation Resilience:** If OS permissions are revoked or an external drive disconnects, Spot preserves the local database, PlayCards, and playback history, marks affected tracks `PERMISSION_REVOKED`, and offers one-tap `[Grant Access]` or `[Choose Another Location]` recovery ([ONBOARDING.md](../Product/ONBOARDING.md)).
- **Future Authentication:** Any future optional cloud sync or account capability must be designed as an independent, opt-in product decision and **must never** gate offline local playback or local library management. Never build cloud authentication into MVP without explicit approval.
