# Spot Mobile — Build, Release & Deployment Guide

**Document Status:** Authoritative Release Engineering Specification  
**Applies To:** Spot Mobile (Native Android & Native iOS)  
**Cross-References:** [DEVELOPMENT_PLAN.md](./DEVELOPMENT_PLAN.md) · [QA.md](../Quality/QA.md) · [SECURITY.md](../Security/SECURITY.md) · [PLATFORM_IMPLEMENTATION.md](../Platform/PLATFORM_IMPLEMENTATION.md) · [OPEN_DECISIONS.md](../Product/OPEN_DECISIONS.md)

---

## 1. Placeholders & Unapproved Identifiers Notice

> **Important:** Do **not** invent production bundle IDs, Android application IDs, developer team IDs, signing keystores, or store listing credentials. Replace the placeholders below only when formally provisioned by the project owner.

| Artifact | Placeholder | Notes |
|---|---|---|
| Android Application ID | `<ANDROID_APPLICATION_ID>` | Final reverse-domain identifier to be approved prior to store setup |
| iOS Bundle Identifier | `<IOS_BUNDLE_IDENTIFIER>` | Must match App Store Connect App ID & provisioning profile |
| Apple Developer Team ID | `<APPLE_TEAM_ID>` | Provisioned in Xcode Signing & Capabilities |
| Android Release Keystore | `<ANDROID_KEYSTORE_PATH>` / `<KEYSTORE_ALIAS>` | Stored strictly outside Git in CI secrets / encrypted vault |

---

## 2. Build Configurations

### 2.1 Android (`Gradle` / Kotlin / Jetpack Compose)

- **Targets (`OD-08`):** Confirm `minSdk` (proposed `26`), `compileSdk` (`35`), and `targetSdk` (`35`) in `gradle/libs.versions.toml` / `app/build.gradle.kts`.
- **Build Variants:**
  - `debug`: Debuggable, `applicationIdSuffix = ".debug"`, strict thread/StrictMode checks enabled (optional dev flag), fast incremental compilation, zero obfuscation.
  - `release`: `isMinifyEnabled = true` (R8 code shrinking & obfuscation), `isShrinkResources = true`, `isDebuggable = false`, signed with release keystore, ProGuard/R8 keep rules verified for Room schema classes, Kotlin Serialization (if used), and Media3 service reflection hooks.
  - Optional `benchmark` / `staging` internal QA build type for Macrobenchmark profiling without debug overhead.

### 2.2 iOS (`Xcode` / `Swift` / `SwiftUI`)

- **Deployment Target (`OD-08`):** Confirm `IPHONEOS_DEPLOYMENT_TARGET` (`17.0` if SwiftData + `@Observable` chosen; `16.0` if Core Data chosen per `OD-09`).
- **Build Configurations / Schemes:**
  - `Debug`: `-Onone`, Swift assertions active, local verbose redacted diagnostic logging enabled, Xcode debug signing.
  - `Release`: `-O` whole-module optimization, bitcode disabled (modern Xcode standard), `SWIFT_COMPILATION_MODE = wholemodule`, dSYMs generated and archived safely for local/Opt-In symbolication, signed with Distribution certificate & App Store / TestFlight provisioning profile.

---

## 3. Versioning Strategy

- **User-Facing Version (`versionName` / `CFBundleShortVersionString`):** Semantic Versioning `MAJOR.MINOR.PATCH` (e.g., `0.1.0-alpha`, `1.0.0`).
- **Monotonic Build Number (`versionCode` / `CFBundleVersion`):** Integer monotonically incremented per CI build (Android Play Store and Apple App Store Connect strictly reject duplicate or decreasing build numbers).
- Keep Android and iOS major/minor feature releases synchronized around shared product milestones ([DEVELOPMENT_PLAN.md](./DEVELOPMENT_PLAN.md)) even if hotfix patch numbers diverge on one platform.

---

## 4. Signing, Secrets & Environment Configuration

- **Zero Secrets in Repository:** Never commit `.jks`, `.keystore`, `.p12`, `.mobileprovision`, `AuthKey_*.p8`, Play Store JSON service accounts, or signing passwords into Git. Store secrets strictly in CI/CD encrypted environment secrets (`KEYSTORE_BASE64`, `KEYSTORE_PASSWORD`, `APP_STORE_CONNECT_API_KEY`).
- **Offline Build Configuration:** Spot Mobile ships **no** backend API URLs, OAuth client secrets, or analytics API keys. Use compile-time `BuildConfig` (Android) / Swift compilation flags strictly for `IS_DEBUG` diagnostic toggles and optional feature flags tied to unresolved decisions (`ENABLE_SMART_SORT`, `ENABLE_SPOT_STUDIO_THEME` per `OD-04`, `OD-05`).

---

## 5. Required OS Declarations (Permissions & Background Audio)

### 5.1 Android (`AndroidManifest.xml`)

- **Required for Playback:**
  - `android.permission.FOREGROUND_SERVICE`
  - `android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK` (mandatory API 34+)
  - `android.permission.WAKE_LOCK` (standard Media3 audio playback wake lock)
  - `<service android:name=".core.playback.SpotMediaSessionService" android:foregroundServiceType="mediaPlayback" android:exported="true">` with `MediaSessionService` intent filter.
- **Conditional / Contextual Permissions:**
  - `android.permission.POST_NOTIFICATIONS` (API 33+ for media notification display; optional degradation if denied).
  - `android.permission.READ_MEDIA_AUDIO` (API 33+) & `READ_EXTERNAL_STORAGE` (`maxSdkVersion="32"`) — **only** declare if `OD-10` includes `MediaStore` discovery alongside SAF! Do **not** declare `MANAGE_EXTERNAL_STORAGE` (Play Store policy rejects general file manager permissions for standard music players!).
  - **Ban:** Do **not** declare `INTERNET` unless a future feature explicitly requires it and receives formal security/product approval! Omitting `INTERNET` provides verifiable technical proof of Spot's offline-first privacy guarantee!

### 5.2 iOS (`Info.plist` & Entitlements)

- **Required Background Modes (`UIBackgroundModes`):**
  - `audio` (*"App plays audio or streams audio/video using AirPlay"*) — mandatory for lock-screen & background playback via `AVFoundation`.
- **Optional Files App Integration (`OD-01` / `OD-10`):**
  - Evaluate `UIFileSharingEnabled` / `LSSupportsOpeningDocumentsInPlace` if users should see Spot's local `Documents` folder inside the iOS Files app.
- **Explicitly Omitted Usage Descriptions (Zero Unused Prompts):**
  - Omit `NSMicrophoneUsageDescription`, `NSCameraUsageDescription`, `NSContactsUsageDescription`, `NSLocationWhenInUseUsageDescription`, `NSPhotoLibraryUsageDescription` (SwiftUI `PhotosPicker` requires no permission string), and `NSUserTrackingUsageDescription` (zero tracking!).

---

## 6. Store Preparation & Privacy Disclosures

### 6.1 Google Play Store Data Safety & Apple App Store Privacy Nutrition Label

Because Spot Mobile is strictly offline-first with zero accounts and zero telemetry:
- **Apple Privacy Label:** *"Data Not Collected"* (unless an optional future crash reporting opt-in SDK is explicitly approved later, in which case update the disclosure before shipping!).
- **Google Play Data Safety:** Zero data shared with third parties; zero data collected remotely; local music/profile preferences remain on-device.
- **App Review Readiness Notes:**
  - Provide demo audio files / clear reviewer instructions explaining how to grant folder access (`Song Space`) via Android SAF or iOS Files Document Picker during automated/human store review.
  - Ensure Play Store media playback service declaration matches `FOREGROUND_SERVICE_MEDIA_PLAYBACK` policy.

### 6.2 Crash Monitoring & Diagnostics Policy

- **MVP Default:** No third-party cloud crash-reporting SDKs transmitting private paths or device identifiers silently. Provide a local Settings -> About -> **Export Diagnostic Log (Redacted)** action following [SECURITY.md](../Security/SECURITY.md) redaction rules.
- If opt-in privacy-preserving crash reporting is approved post-MVP, ensure zero track titles, paths, or PII leave the device and require explicit user opt-in.

---

## 7. Build Verification & Release Checklist

Before promoting any release candidate to Play Store / App Store review:

1. **Automated Verification:**
   - Android: `./gradlew testDebugUnitTest connectedCheck lintRelease assembleRelease` (clean release R8 build installs and launches cleanly without `ClassNotFoundException`).
   - iOS: `xcodebuild test -scheme Spot -destination '<SUPPORTED_SIMULATOR>'` + Archive (`Release`) validation without compiler errors or missing `Info.plist` keys.
2. **QA Release Gate Sign-off:** All critical blockers in [QA.md](../Quality/QA.md) §6 passed on physical Android & iOS test devices (playback, background audio, interruptions, Bluetooth disconnect, read-only scan, file safety, theme switching, offline mode).
3. **Manifest & Privacy Audit:** Verify zero unapproved network permissions, zero unused privacy strings, and accurate store privacy metadata.
4. **Backup & Restore Compatibility Check (`OD-16`):** If backup/export is included in the release, verify restore backwards-compatibility against previous exported schema versions.

---

## 8. Rollback & Hotfix Process

Because native mobile app stores do not allow instantaneous server rollback of binaries already downloaded onto user devices:
1. **Staged Rollout:** Release via Google Play staged rollout (e.g., 5% → 20% → 50% → 100%) and App Store Phased Release (7-day rollout) so crashes or DB migration issues can be **halted immediately** before 100% exposure.
2. **Database Schema Forward-Safety:** Never ship destructive database migrations (`fallbackToDestructiveMigration()` is **strictly forbidden** in production builds because it destroys user PlayCards and overrides!). Always ship tested, additive migrations.
3. **Emergency Hotfix:** Branch from the tagged release commit (`vX.Y.Z`), apply the minimal verified fix + regression test, bump patch `versionName`/`versionCode`/`CFBundleVersion`, re-run release gates ([QA.md](../Quality/QA.md)), and submit expedited store review if critical.
