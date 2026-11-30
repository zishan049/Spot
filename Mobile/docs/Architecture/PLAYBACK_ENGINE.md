# Spot Mobile — Playback Engine Specification

**Document Status:** Authoritative Playback Architecture  
**Applies To:** Spot Mobile (Android Media3 + MediaSession / iOS AVFoundation + AVAudioSession + MediaPlayer)  
**Cross-References:** [ARCHITECTURE.md](./ARCHITECTURE.md) · [DATABASE.md](./DATABASE.md) · [AUDIO_COMPATIBILITY.md](./AUDIO_COMPATIBILITY.md) · [SPOT_APP_FLOW.md](../UX-Design/SPOT_APP_FLOW.md) · [OPEN_DECISIONS.md](../Product/OPEN_DECISIONS.md)

---

## 1. Core Playback Architecture Principles

1. **Single Authoritative Playback Service:** Each platform runs **one** centralized playback controller and engine. Screens (`Home`, `Search`, `Library`, `PlayCard` details, `Mini Player`, `Full Player`) **observe** immutable snapshots of `PlaybackState` — they never instantiate or own independent players.
2. **UI-Lifecycle Independence:** Rotating the phone, navigating between tabs, collapsing the Full Player, or sending the app to the background **must never** stop, restart, or re-buffer active playback.
3. **Shared State Synchronization:** `Mini Player`, `Full Player`, `Queue` sheet, Android Notification/Lock Screen, iOS Lock Screen/Control Center, and Bluetooth/headset remotes read and mutate the exact same underlying controller state.
4. **Offline & Local-Only:** Playback loads strictly from user-authorized local files via OS file descriptors/URIs or active security-scoped URLs without network buffers.

```mermaid
flowchart TD
    UI["UI Surfaces (Home, Library, Mini Player, Full Player)"] -->|"Intents: Play, Pause, Seek, Next, Queue Ops"| PC["Central Playback Controller"]
    SYS["System Controls (MediaSession / MPRemoteCommandCenter / Headset)"] -->|"Commands"| PC
    PC --> QM["Queue Manager (Original & Shuffled Order)"]
    PC --> PE["Platform Audio Engine (Media3 ExoPlayer / AVFoundation)"]
    PC --> AS["Audio Focus / AVAudioSession Manager"]
    PE --> OUT["Hardware Output (Speaker, Wired, Bluetooth, AirPlay)"]
    PC -->|"Single State Stream"| STATE["Authoritative PlaybackState"]
    STATE --> UI
    STATE --> SYS
    PC --> DB["Persistence (PlaybackState & PlaybackHistory)"]
```

---

## 2. Canonical Playback State Machine

Spot Mobile enforces the seven canonical playback states below:

| State | Meaning | Valid Outgoing Transitions |
|---|---|---|
| **`Idle`** | No active track loaded; Mini Player hidden unless resumable session is restored in `Paused`. | `Loading` |
| **`Loading`** | Resolving URI/security-scoped URL, opening decoder, parsing stream headers. | `Playing`, `Paused`, `Buffering`, `Error`, `Idle` |
| **`Playing`** | Audio actively rendering to hardware output; elapsed position advancing. | `Paused`, `Buffering`, `Loading` (track switch), `Ended`, `Error` |
| **`Paused`** | Track loaded and ready at a preserved `positionMs`, output silenced. | `Playing`, `Loading` (track switch), `Idle`, `Error` |
| **`Buffering`** | Transient file I/O wait (e.g., slow external SD card or iCloud-local file read). Minimal for local files. | `Playing`, `Paused`, `Error`, `Ended` |
| **`Error`** | Current track failed to open/decode or vanished mid-playback. Queue remains intact; user sees actionable error UI. | `Loading` (skip next / retry / locate file), `Idle` |
| **`Ended`** | Active track reached end of stream and queue has no remaining unrepeated item. | `Loading` (play again / new selection), `Idle` |

```mermaid
stateDiagram-v2
    [*] --> Idle
    Idle --> Loading : Select Track / Restore Session
    Loading --> Playing : Prepared & AutoPlay
    Loading --> Paused : Prepared (Paused Restore)
    Loading --> Buffering : Slow Storage Read
    Loading --> Error : Missing / Corrupt / Unsupported
    Playing --> Paused : Pause / Focus Loss / Headphone Unplug
    Paused --> Playing : Resume
    Playing --> Buffering : Storage Stall
    Buffering --> Playing : Data Ready
    Buffering --> Error : Read Timeout / Revoked Access
    Playing --> Loading : Next / Previous / Track Switch
    Paused --> Loading : Next / Previous / Track Switch
    Playing --> Ended : Track Complete & Queue Exhausted
    Error --> Loading : Skip Track / Retry
    Error --> Idle : Clear Queue
    Ended --> Loading : Replay / Select Track
    Ended --> Idle : Dismiss Session
```

---

## 3. Queue Management Specification

The `QueueManager` owns an ordered list of `QueueEntry` records (`originalPosition`, `shuffledPosition`, `insertionSource`) persisted in [DATABASE.md](./DATABASE.md) so the queue survives process termination.

### 3.1 Supported Queue Operations

| Operation | Exact Behaviour |
|---|---|
| **Play Now** (tap track in list/album/PlayCard) | Replaces active context queue with the container's track list (or single track), sets clicked track as `currentEntry`, resets `positionMs = 0`, respects active Shuffle state (keeping clicked track first if Shuffle ON), transitions to `Loading` -> `Playing`. |
| **Play Next** | Inserts track immediately at index `currentIndex + 1` in the active queue sequence (`insertionSource = PLAY_NEXT`) without interrupting the current track. Multiple consecutive "Play Next" actions stack in LIFO order immediately after the current track (or FIFO per queue convention — document consistently as immediate post-current insertion). |
| **Add to Queue** | Appends track to the end of the active queue (`insertionSource = ADD_TO_QUEUE`), after any `Play Next` items. |
| **Remove from Queue** | Removes the specified `QueueEntry`. If removing an upcoming/past item, playback continues uninterrupted. If removing the **currently playing** item, transitions immediately to the next item (or `Ended`/`Idle` if queue becomes empty). |
| **Reorder Queue** | Drag-and-drop moves an item within the active display sequence (`shuffledPosition` if Shuffle ON, `originalPosition` if Shuffle OFF), updating indices atomically and syncing media session queue items. |
| **Clear Queue** | Removes all upcoming items (or entire queue with confirmation if active); stops playback and transitions to `Idle` if full clear is selected. |
| **Empty Queue** | When queue is empty, `Mini Player` hides, playback stops cleanly, and audio session/foreground service releases resources. |

### 3.2 Shuffle Algorithm

- Toggling **Shuffle ON**:
  - Does **not** restart or interrupt the currently playing track.
  - Locks `currentEntry` at `shuffledPosition = 0`, then generates a deterministic Fisher-Yates permutation of all remaining `QueueEntry` items (`shuffledPosition = 1..N`).
- Toggling **Shuffle OFF**:
  - Does **not** restart the currently playing track.
  - Restores `originalPosition` ordering and points the queue cursor back to the `currentEntry`'s position in `originalPosition`.

### 3.3 Repeat Modes

Cycling order: `Repeat OFF` → `Repeat ALL` → `Repeat ONE` → `Repeat OFF`.
- **`OFF`:** Advances through queue until last track finishes, then transitions to `Ended` (retaining track at `0` paused/ended state so user can replay).
- **`ALL`:** After last track finishes (or Next is pressed on last track), wraps seamlessly to index `0`.
- **`ONE`:** When current track finishes naturally, restarts the current track at `0 ms`. *(Note: Explicitly pressing Next while `Repeat ONE` is active should advance to the next track in the queue as expected by mobile users, while natural completion loops the current track.)*

### 3.4 Seek, Next, Previous & Restoration

- **Seek / Scrub:** Dragging the seek bar updates an isolated UI preview position at 60fps; releasing commits a single `seekTo(targetMs)` to the engine and updates `MPNowPlayingInfoCenter` / `MediaSession` elapsed time. Tap-to-seek jumps immediately.
- **Previous Track Threshold:** If `currentPositionMs > 3,000 ms` *(Proposed target — configurable in Playback Settings)*, pressing Previous restarts the current track at `0 ms`. If `<= 3,000 ms`, navigates to `currentIndex - 1` (or wraps if `Repeat ALL`, or restarts `0 ms` if at index `0` with `Repeat OFF`).
- **Playback Restoration:** On app relaunch (if `playbackResumeEnabled = true`), Spot loads the last `PlaybackState` and `QueueEntry` list in `Paused` state at `positionMs` without unexpectedly auto-blasting audio on launch.

---

## 4. Interruption, Error & Lifecycle Handling

| Event | Required Behaviour |
|---|---|
| **Track Loading / Decoder Failure** | Transition to `Error` state; display user-friendly message (*"Spot couldn't play this file. It may be missing, unsupported, or inaccessible."* with `[Locate file]` and `[Skip track]` actions). Never display raw Java/Swift exception traces. |
| **Missing File Mid-Playback** | Stop current track safely, mark track `availabilityStatus = 'MISSING'` in Library Index, keep the remaining Queue intact, and allow skipping to next track. |
| **Headphone / Bluetooth Disconnect** | Pause playback immediately (never blast music from phone speaker!). Sync Mini Player, Full Player, and Lock Screen to `Paused`. |
| **Phone Call / Transient Interruption** | Pause (or duck briefly for short navigation/notification prompts if configured); resume automatically upon interruption end *only if* Spot was playing before interruption AND OS indicates `.shouldResume` / `AUDIOFOCUS_GAIN`. |
| **Permanent Audio Focus Loss** (another music/video app starts) | Pause playback cleanly and yield audio session; do not fight the other app. |

---

## 5. Platform-Specific Playback Implementations

### 5.1 Android (`Media3` + `MediaSession`)

- **Engine & Service:** `androidx.media3.exoplayer.ExoPlayer` hosted inside a `MediaSessionService` (Android foreground service with `foregroundServiceType="mediaPlayback"` declared in `AndroidManifest.xml`).
- **UI Binding:** UI connects asynchronously via `MediaController.Builder(context, sessionToken).buildAsync()` managed at application scope — **not** per composable screen.
- **Audio Focus & Noisy:** Configure `AudioAttributes` (`USAGE_MEDIA`, `CONTENT_TYPE_MUSIC`) and pass `handleAudioFocus = true` + `setHandleAudioBecomingNoisy(true)` to ExoPlayer so Android handles `AUDIO_FOCUS_LOSS_TRANSIENT`, ducking, and wired/Bluetooth disconnect automatically.
- **System Controls & Notifications:** `MediaSessionService` automatically renders Android 13+/14+ System Media Player cards, lock-screen controls, Quick Settings tiles, and AVRCP Bluetooth metadata/commands using a notification channel (`importance = IMPORTANCE_LOW`, no chime).
- **Output Device Routing (`OD-17`):** Query `AudioManager.getDevices(AudioManager.GET_DEVICES_OUTPUTS)` / `MediaRouter2` for active route display and trigger Android System Output Switcher where supported.

### 5.2 iOS (`AVFoundation` + `AVAudioSession` + `MediaPlayer`)

- **Engine (`OD-18`):**
  - **Baseline (`AVQueuePlayer`):** Low-power, native gapless transition support (`AVQueuePlayer.insert`), hardware-accelerated decoding for MP3/AAC/ALAC/FLAC/WAV/AIFF, simple time observation (`addPeriodicTimeObserver`).
  - **Optional DSP Upgrade (`AVAudioEngine`):** Required only if Equalizer (`AVAudioUnitEQ`), ReplayGain, or custom Crossfade are approved in `OD-18`. Abstract behind a Swift `PlaybackEngineProtocol` so swapping `AVQueuePlayer` for `AVAudioEngine` does not touch UI/ViewModels.
- **Background Audio Capability:** Enable `Audio, AirPlay, and Picture in Picture` (`UIBackgroundModes` -> `audio`) in `Info.plist`.
- **Audio Session Configuration:**
  - Configure `try AVAudioSession.sharedInstance().setCategory(.playback, mode: .default)` before playback starts.
  - Activate session (`setActive(true)`) on play; deactivate (`setActive(false, options: .notifyOthersOnDeactivation)`) only when playback fully ends/stops cleanly, not during brief pauses.
- **System Controls (`MediaPlayer` framework):**
  - Populate `MPNowPlayingInfoCenter.default().nowPlayingInfo` with title, artist, album, duration, elapsed time, playback rate (`1.0` playing / `0.0` paused), and `MPMediaItemArtwork`.
  - Register `MPRemoteCommandCenter.shared()` handlers for `.playCommand`, `.pauseCommand`, `.togglePlayPauseCommand`, `.nextTrackCommand`, `.previousTrackCommand`, and `.changePlaybackPositionCommand` (scrubbing from Lock Screen / Control Center).
- **Interruptions & Route Changes:**
  - Observe `AVAudioSession.interruptionNotification`: on `.began`, transition state to `Paused`; on `.ended`, check `AVAudioSession.InterruptionOptions.shouldResume` before resuming.
  - Observe `AVAudioSession.routeChangeNotification`: when `AVAudioSession.RouteChangeReason == .oldDeviceUnavailable` (wired headphones unplugged or Bluetooth disconnected), pause playback immediately.
- **Output Device Picker (`OD-17`):** Embed system **`AVRoutePickerView`** wrapped for SwiftUI — iOS does not permit third-party apps to manually enumerate/switch private AirPlay or Bluetooth routes outside Apple's system picker.
- **Security-Scoped File Access During Background Playback:** Before passing an external `URL` to `AVPlayerItem`, call `url.startAccessingSecurityScopedResource()` and hold the active scope in a balanced lifecycle wrapper tied to the loaded `AVPlayerItem` (releasing via `stopAccessingSecurityScopedResource()` only once item finishes or is unloaded). Persist security-scoped bookmarks across suspension/relaunch (`OD-09`, [PLATFORM_IMPLEMENTATION.md](../Platform/PLATFORM_IMPLEMENTATION.md)).

---

## 6. Advanced Audio Features Status (`OD-18`)

| Feature | Android (Media3) | iOS (AVFoundation) | Decision Reference |
|---|---|---|---|
| **Gapless Playback** | Native via `ExoPlayer` media item concatenation | Supported in `AVQueuePlayer` for compatible codecs | Confirm MVP vs P1 in `OD-18` |
| **Crossfade** | Custom dual-player or `AudioProcessor` | Requires `AVAudioEngine` dual-node mixer | Proposed P1/P2 (`OD-18`) |
| **ReplayGain / Loudness** | Custom `AudioProcessor` reading tags | Requires `AVAudioEngine` gain node | Proposed P2 (`OD-18`) |
| **Equalizer** | Android `Equalizer` / `DynamicsProcessing` | Requires `AVAudioEngine` + `AVAudioUnitEQ` | Proposed P2 (`OD-18`) |
