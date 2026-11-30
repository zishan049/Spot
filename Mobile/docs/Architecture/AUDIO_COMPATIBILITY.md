# Spot Mobile — Audio Compatibility, Metadata & Format Badges

**Document Status:** Authoritative Audio & Format Specification  
**Applies To:** Spot Mobile (Android Media3 / iOS AVFoundation)  
**Cross-References:** [OPEN_DECISIONS.md](../Product/OPEN_DECISIONS.md) · [PLAYBACK_ENGINE.md](./PLAYBACK_ENGINE.md) · [DESIGN.md](../UX-Design/DESIGN.md) · [SECURITY.md](../Security/SECURITY.md)

---

## 1. Fundamental Format Distinctions

Spot Mobile **must** distinguish four distinct technical layers rather than trusting a filename suffix:

| Layer | Definition | Example |
|---|---|---|
| **File Extension** | Characters after the final dot in a filename (easily wrong or spoofed). | `.m4a`, `.mp3`, `.ogg`, `.flac` |
| **Container** | File framing format wrapping streams, tags, and artwork. | `MP4 / ISO BMFF`, `Ogg`, `FLAC`, `RIFF/WAVE`, `AIFF`, `MPEG Frames` |
| **Codec** | Mathematical compression/encoding of the audio bitstream. | `AAC-LC`, `ALAC`, `FLAC`, `MP3`, `LPCM`, `Vorbis`, `Opus` |
| **Actual Detected Audio Format** | Verified `(Container, Codec)` pair discovered by inspecting stream headers / magic bytes / platform media extractors. | File named `song.m4a` detected as **Codec: `ALAC` (Lossless)** vs **Codec: `AAC` (Lossy)** |

> **Mandatory Rule:** Spot Mobile **must never** infer a format badge or claim "Lossless" / "Hi-Res" solely from the filename extension when header/stream inspection is available.

---

## 2. Platform Audio Compatibility Matrix

> **Honest Platform Parity Notice:** Android (`Media3`) and iOS (`AVFoundation`) do **not** natively support the exact same containers and codecs. In particular, **iOS `AVFoundation` does NOT natively play `.ogg` (Ogg Vorbis) or Ogg-encapsulated `.opus` files** without an approved external decoding engine (`OD-11`).

| Format / Extension | Container | Codec | Lossless? | Android Native Playback (Media3) | iOS Native Playback (AVFoundation) | Metadata & Artwork Reading | Known Limitations & Fallback Behaviour |
|---|---|---|---|---|---|---|---|
| **FLAC** (`.flac`) | FLAC | FLAC | Yes | **Native** (Media3 FLAC extractor; 16/24-bit, high sample rates) | **Native** (iOS 11+ `AVFoundation` supports FLAC in `.flac` / `.mp4`) | Android: Vorbis comments + `PICTURE` block. iOS: `AVAsset` / custom Vorbis parser for technical fields (`bitDepth`). | Very high sample rates (>192kHz) or malformed cue/seek tables may require safe downsampling or fail gracefully to `UNSUPPORTED_FORMAT`. |
| **ALAC** (`.m4a`, `.caf`) | MP4 / CAF | Apple Lossless (`alac`) | Yes | **Native / Conditional** (Media3 `alac` support via system/Media3 extractor; verify device codec support) | **Native** (First-class Apple ecosystem support) | MP4 `ilst` atoms (`covr`, `©nam`, `©ART`, `©alb`). | `.m4a` shares extension with AAC — must inspect codec FourCC (`alac` vs `mp4a`)! |
| **AAC** (`.m4a`, `.aac`, `.mp4`) | MP4 / ADTS | AAC-LC / HE-AAC | No (Lossy) | **Native** (Hardware + software AAC decoder) | **Native** (Hardware + software AAC decoder) | MP4 `ilst` atoms; ADTS raw `.aac` often lacks rich tags/artwork. | Raw `.aac` streams may report estimated VBR duration; fallback cleanly if missing tags. |
| **MP3** (`.mp3`) | MPEG Audio | MPEG-1/2 Layer III | No (Lossy) | **Native** | **Native** | ID3v1, ID3v2.2/2.3/2.4 (`APIC` artwork, `USLT` lyrics). | Corrupted VBR Xing/LAME headers can misreport seek duration; handle seek errors cleanly. |
| **WAV** (`.wav`) | RIFF/WAVE | Uncompressed LPCM | Yes | **Native** (Standard PCM 8/16/24/32-bit; float PCM varies) | **Native** (Standard LPCM; unusual ADPCM/RF64 variants vary) | RIFF `INFO` chunk + optional embedded ID3v2 chunk (often absent!). | Many `.wav` files lack artwork and tags -> rely cleanly on filename fallback and `Unknown Artist`/`Unknown Album`. |
| **AIFF** (`.aiff`, `.aif`) | IFF/AIFF | Uncompressed LPCM | Yes | **Partial / Conditional** (Check Media3 WAV/AIFF extractor support; AIFF-C compressed variants may fail) | **Native** (First-class CoreAudio support) | AIFF `NAME`/`AUTH`/ID3 chunk where present. | If unsupported on specific Android device builds, mark `UNSUPPORTED_FORMAT` gracefully rather than crashing. |
| **OGG Vorbis** (`.ogg`, `.oga`) | Ogg | Vorbis | No (Lossy) | **Native** (`OggExtractor` + `VorbisDecoder`) | **NOT Native** (`AVFoundation` lacks native Ogg Vorbis support — requires external decoder per `OD-11`) | Android: Vorbis comments + `METADATA_BLOCK_PICTURE`. iOS: Requires custom parser if `OD-11` adds decoder. | Under native-only policy (`OD-11` Option 1), iOS marks `.ogg` as `UNSUPPORTED_FORMAT` in library with clear explanation; never pretends it will play. |
| **OPUS** (`.opus`, `.ogg`, `.caf`, `.m4a`) | Ogg / CAF / MP4 | Opus | No (Lossy) | **Native** (Android 10+ / Media3 Ogg/Matroska Opus) | **Partial** (Native inside `.caf`/`.mp4` on modern iOS; **NOT native in Ogg `.opus` container**) | Ogg Opus tags on Android; MP4/CAF metadata on iOS. | Ogg-`.opus` behaves like `.ogg` on iOS unless `OD-11` approves an external decoder library (e.g., `libopus` / `FFmpeg`). |
| **WMA / DSD / APE** | ASF / DSF / APE | WMA / DSD / Monkey's Audio | Varies | **Not Native** (Requires unapproved external extension) | **Not Native** | Ignored during default scan or flagged `UNSUPPORTED_FORMAT`. | Never crash scanner; log summary count in `ScanSession` skipped/unsupported metrics. |

---

## 3. Metadata, Artwork, Lyrics & Technical Property Extraction

### 3.1 Technical Metadata Fields

During read-only scanning, Spot extracts verified technical properties when exposed by container/stream headers:
- **Duration (`durationMs`)**: Prefer container/stream sample count duration; treat `0` or negative values carefully.
- **Bitrate (`bitrateKbps`)**: Report average or stream bitrate; indicate VBR when detectable without fabricating exact numbers.
- **Sample Rate (`sampleRateHz`)**: e.g., `44100 Hz` (`44.1 kHz`), `48000 Hz`, `96000 Hz`.
- **Bit Depth (`bitDepth`)**: Relevant for lossless/PCM (`16-bit`, `24-bit`, `32-bit`). **Omit** for lossy perceptual codecs (`MP3`, `AAC`, `Vorbis`, `Opus`) because perceptual codecs do not have a meaningful fixed PCM bit depth!
- **Channel Count (`channelCount`)**: Mono (`1`), Stereo (`2`), Multi-channel (`>2`).

### 3.2 Artwork Extraction & Priority (`SPOT_APP_FLOW.md` §123)

1. Embedded artwork inside audio container (`APIC` in ID3v2, `METADATA_BLOCK_PICTURE` in FLAC/Vorbis, `covr` in MP4).
2. Local album folder sidecar artwork (`cover.jpg`, `cover.png`, `folder.jpg`, `front.jpg` — only accessible when parent folder permission exists, e.g., SAF tree or folder Security-Scoped Bookmark!).
3. Fallback geometric/typographic placeholder matching active theme (`Spot Music` / `Spot Studio`).
- **Security & Memory Guard:** Always downsample decoded embedded images to display target bounds (e.g., max `1024x1024` for Full Player, `256x256` for thumbnails) and reject oversized `APIC`/`covr` payloads (see [SECURITY.md](../Security/SECURITY.md)).

### 3.3 Lyrics & Credits (`OD-14`)

- **Lyrics Priority:** (1) Embedded synchronized/unsynchronized tags (`SYLT` / `USLT` / Vorbis `LYRICS` / MP4 `©lyr`), (2) Matching sibling `.lrc` file (requires folder-level access), (3) Matching sibling `.txt` file. If none exist, display *"Lyrics unavailable"* — **never** fabricate or perform unapproved network fetches.
- **Credits:** Display only verified extracted tags (`Composer`, `Lyricist`, `Producer`, `Conductor`, `Publisher`, `Track/Disc Number`, `Year`). Omit empty fields cleanly.

### 3.4 Missing, Corrupted & Malformed Files

- **Missing Tags Only (Valid Audio):** Index track using cleaned filename (without extension) as `title`, `"Unknown Artist"`, `"Unknown Album"`, `metadataStatus = 'FILENAME_ONLY'`. Track remains fully playable!
- **Corrupted Header / Unreadable File:** Record in `ScanResult` (`ERROR_CORRUPT`), mark `availabilityStatus = 'UNREADABLE'` if previously indexed, surface safely in scan summary without crashing scan or leaking private paths in logs.

---

## 4. Audio Format Badges (`AudioFormatBadge`)

### 4.1 Classification & Normalization Rules (`OD-19`)

1. **Detection Source:** Derived from `AudioTrack.detectedFormat` (codec-aware detection — distinguishing `ALAC` vs `AAC` inside `.m4a`, `OPUS` vs `VORBIS` inside `.ogg`), falling back to container only if codec inspection is unavailable.
2. **Canonical Badge Labels:** Uppercase short code (`FLAC`, `ALAC`, `WAV`, `AIFF`, `MP3`, `AAC`, `OPUS`, `OGG`, or `AUDIO` / `UNSUPPORTED` when unrecognized).
3. **Truthfulness Invariant:** A `FLAC` or `WAV` badge identifies the **format only**. Do **not** label every `.flac` as "Studio Master" or "Hi-Res" unless `bitDepth >= 24` or `sampleRateHz > 48000` is separately shown as technical metadata (e.g., `[ FLAC ]  24-bit · 96 kHz`).

### 4.2 Visual & Accessibility Specification

| Property | Specification | Status |
|---|---|---|
| **Shape** | Fully rounded pill (`Radius/Pill`) | Reference (`PROJECT_SUMMARY.md` §14.2) |
| **Size** | Compact (~20–24dp height; scales gracefully up to 200% font scale without clipping text) | Reference / A11y |
| **Typography** | 10–12sp/pt SemiBold uppercase tabular label | Reference (`PROJECT_SUMMARY.md` §14.2) |
| **Theme Parity** | Muted tinted surface + high-contrast text meeting WCAG AA (≥ 4.5:1) in both `Spot Music` and `Spot Studio`; **no** neon glow | Reference + [DESIGN.md](../UX-Design/DESIGN.md) |
| **Codec Color Palette** | Subtle per-format accent tints | **Proposed — Pending Approval (`OD-19`)** |
| **Placement** | Primary visibility: **Library track rows**, **Search results**, **Track Info / Song Space**, **Smart Sort preview**. Optional/restrained in **Full Player info**; **omitted** from Home artwork cards to stay uncluttered. | [DESIGN.md](../UX-Design/DESIGN.md) |
| **Accessibility Label** | Screen readers announce full readable phrase, e.g., `"Audio format: FLAC lossless"` or `"Audio format: MP3"`, never spelling out raw acronyms ambiguously. | Mandatory |
