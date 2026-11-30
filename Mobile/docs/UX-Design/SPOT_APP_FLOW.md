# SPOT MOBILE --- AUTHORITATIVE FULL APP FLOW

**Product:** Spot Mobile\
**Platforms:** Native Android (Kotlin + Jetpack Compose) & Native iOS (Swift + SwiftUI)\
**Product Type:** Offline-first local music player and personal library manager\
**Primary Theme:** Spot Music (Dark, artwork-first, green accent)\
**Secondary Theme:** Spot Studio (Light, editorial, structured)\
**Tagline:** Your music. Your device. Nothing else.

> **Authority & Document Hierarchy:**  
> This document is the **single authoritative source of truth** for detailed feature-by-feature interaction behaviour. For high-level navigation overview, see [APP_FLOW.md](./APP_FLOW.md). For requirements, technical specs, and unresolved scope decisions, see [PRD.md](../Product/PRD.md), [OPEN_DECISIONS.md](../Product/OPEN_DECISIONS.md), [DESIGN.md](./DESIGN.md), [DATABASE.md](../Architecture/DATABASE.md), [PLAYBACK_ENGINE.md](../Architecture/PLAYBACK_ENGINE.md), [AUDIO_COMPATIBILITY.md](../Architecture/AUDIO_COMPATIBILITY.md), and [PLATFORM_IMPLEMENTATION.md](../Platform/PLATFORM_IMPLEMENTATION.md).

------------------------------------------------------------------------

## 01. Purpose of This Document

This document defines **how Spot behaves from the moment the app is
opened until the user finishes any major task**.

It is a behavioral flow document, not a visual design document.

The goal is to answer:

-   Where does the user go?
-   What happens after each action?
-   What state does the app enter?
-   What happens when something fails?
-   How does playback continue between screens?
-   How does music enter the library?
-   How does Smart Sort work safely?
-   How do PlayCards work?
-   How does Spot behave when it is offline?
-   What happens when Android or iOS interrupts or controls playback?
-   How do settings affect the rest of the application?

The UI should remain simple because the underlying flow handles the
complexity.

------------------------------------------------------------------------

# 02. Product Mental Model

Spot is built around one simple idea:

> **The user's music belongs to the user, and Spot organizes and plays
> it without requiring a streaming service.**

The complete product loop is:

``` text
Music on device
      ↓
Song Space
      ↓
Scan / Import
      ↓
Smart Sort
      ↓
Local Library
      ↓
Browse / Search
      ↓
Play
      ↓
Mini Player
      ↓
Full Player
      ↓
Queue / PlayCards / Lyrics / Credits
      ↓
Continue listening
```

The user's most common loop should feel like:

``` text
Open Spot
   ↓
See music
   ↓
Tap music
   ↓
Music plays
   ↓
Continue browsing
   ↓
Return to music whenever needed
```

Spot should **never feel like a file manager with a music player
attached**.

------------------------------------------------------------------------

# 03. Core Product Rules

These rules apply to every flow.

### 03.1 Local-first

Spot must work without an internet connection.

Internet is not required for:

-   Opening the app
-   Browsing music
-   Searching music
-   Playing music
-   Managing PlayCards
-   Queue management
-   Smart Sort of local files
-   Reading embedded/local metadata
-   Reading local artwork
-   Using Android (`MediaSession` / notification / lock screen) and iOS (`MPNowPlayingInfoCenter` / `MPRemoteCommandCenter` / Control Center) system playback controls

------------------------------------------------------------------------

### 03.2 No account requirement

Spot does not require:

-   Login
-   Registration
-   Cloud account
-   Subscription
-   Server synchronization

The local profile is personalization only.

------------------------------------------------------------------------

### 03.3 Playback is global

Playback does not belong to Home, Search, Library, or Settings.

It is a global application state.

``` text
Home
Search
Library
Settings
   │
   └──────→ Mini Player
                 │
                 ↓
            Full Player
```

If a song is playing and the user changes screens, playback continues.

------------------------------------------------------------------------

### 03.4 The library is the source of truth

The library represents the music Spot currently knows about.

Physical files exist in the user's storage.

Spot maintains the relationship between:

``` text
Physical file
     ↓
Metadata
     ↓
Artwork
     ↓
Library item
     ↓
PlayCards / Queue / History
```

If a physical file disappears, Spot must detect that state rather than
silently pretending the file still exists.

------------------------------------------------------------------------

### 03.5 Safe file operations

Any operation that can move, replace, or delete user files must follow:

``` text
PLAN
 ↓
VALIDATE
 ↓
CONFIRM
 ↓
EXECUTE
 ↓
VERIFY
 ↓
INDEX
```

Never silently overwrite or delete user music.

------------------------------------------------------------------------

# 04. Global Application Architecture

At the highest level, Spot has five major areas:

``` text
                         SPOT
                           │
       ┌──────────┬────────┼─────────┬──────────┐
       ↓          ↓        ↓         ↓          ↓
      HOME      SEARCH   LIBRARY      +       SETTINGS
       │                   │
       └──────────────┐    │
                      ↓    ↓
                   MINI PLAYER
                      ↓
                  FULL PLAYER
                      │
          ┌───────────┼───────────┐
          ↓           ↓           ↓
       LYRICS      CREDITS       QUEUE

                         +
                         │
             ┌───────────┼───────────┐
             ↓           ↓           ↓
         ADD MUSIC   IMPORT FOLDER  SMART SORT
                                     ↓
                                  SONG SPACE
```

------------------------------------------------------------------------

# 05. Application State

Spot should conceptually maintain these major states.

## 05.1 App State

``` text
First Launch
Onboarding
Ready
Scanning
Importing
Sorting
Playing
Paused
Error
```

------------------------------------------------------------------------

## 05.2 Playback State

``` text
Idle
Loading
Playing
Paused
Buffering
Completed
Error
```

Because music is local, buffering should normally be minimal. The player
still needs a loading state for file access and decoder initialization.

------------------------------------------------------------------------

## 05.3 Library State

``` text
Empty
Scanning
Ready
Updating
Migration Required
Permission Required
Error
```

------------------------------------------------------------------------

## 05.4 Smart Sort State

``` text
Idle
Selecting
Analyzing
Preview Ready
Awaiting Confirmation
Executing
Verifying
Completed
Interrupted
Failed
```

------------------------------------------------------------------------

# 06. First Launch Flow

The first launch is intentionally short.

``` text
Install Spot
     ↓
Open Spot
     ↓
Welcome
     ↓
Profile
     ↓
Song Space
     ↓
Initial Scan
     ↓
Home
```

The user should reach usable music playback as quickly as possible.

------------------------------------------------------------------------

# 07. First Launch --- Welcome

## Screen

``` text
Spot

Your music.
Your device.
Nothing else.

        ● ○ ○ ○

     Get started
```

### User action

Tap **Get started**.

### Next

``` text
Welcome
   ↓
Profile
```

No account creation is shown.

No login screen exists.

No internet requirement is introduced.

------------------------------------------------------------------------

# 08. First Launch --- Profile *(Optional / Pending [OD-03](../Product/OPEN_DECISIONS.md#od-03-local-profile-in-onboarding-and-home-header))*

The profile is strictly on-device personalization (never a cloud account) and must always offer an immediate **Skip** option if retained (`OD-03`).

``` text
Choose your profile

       [PHOTO]
         📷

Name

[ Zishan ]

Continue
```

## Actions

### Add photo

Opens privacy-preserving system photo picker (Android `PickVisualMedia` Photo Picker; iOS SwiftUI `PhotosPicker`) requiring zero broad photo-library permissions.

If skipped:

``` text
Default profile avatar
```

### Enter name

The name is stored locally.

### Continue

``` text
Profile
   ↓
Song Space
```

------------------------------------------------------------------------

# 09. First Launch --- Song Space *(See [OD-01](../Product/OPEN_DECISIONS.md#od-01-song-space-definition-and-scope) & [OD-10](../Product/OPEN_DECISIONS.md#od-10-android-music-source-discovery-model))*

In the onboarding and storage context, Song Space represents the user's canonical local music workspace/source.

``` text
Select your Song Space

           📁

Where should Spot keep
your music?

/storage/emulated/0/Song Space

Change location

Continue
```

## Important Platform Rules

- **Android:** Do not hardcode `/storage/emulated/0/...` paths. Use Storage Access Framework (`ACTION_OPEN_DOCUMENT_TREE`) with `takePersistableUriPermission` (plus optional `READ_MEDIA_AUDIO` discovery per `OD-10`).
- **iOS:** Use `.fileImporter` / `UIDocumentPickerViewController` (`UTType.folder`) and persist a Security-Scoped Bookmark (`.minimalBookmark`), optionally alongside Spot's app-sandbox `Documents` container.

------------------------------------------------------------------------

## 09.1 Existing Music

If the selected Song Space already contains music:

``` text
Song Space
     ↓
Detect music
     ↓
Initial Scan
```

------------------------------------------------------------------------

## 09.2 Empty Song Space

If no supported music is found:

``` text
Song Space
     ↓
No music found
     ↓
Initial Scan
     ↓
Empty Library
```

The user can add music later.

------------------------------------------------------------------------

## 09.3 Storage Permission Failure

If Spot cannot access the selected location:

``` text
Spot can't access Song Space.

Give Spot access to continue.

[ Grant access ]
```

After permission:

``` text
Grant access
     ↓
Validate access
     ↓
Song Space
     ↓
Scan
```

If permission is still unavailable:

``` text
Permission failed
     ↓
Explain problem
     ↓
[ Try again ]
[ Choose another location ]
```

------------------------------------------------------------------------

# 10. First Launch --- Initial Scan

The scan should communicate progress.

``` text
Scanning for music

            ◯
          1,237
        tracks found

✓ Reading metadata
✓ Detecting audio formats & artwork
✓ Building library index
✓ Preparing your library

Continue
```

Internally:

``` text
Scan folders
   ↓
Identify supported audio files
   ↓
Read metadata
   ↓
Read embedded artwork
   ↓
Detect local lyrics where supported
   ↓
Build library records
   ↓
Index search
   ↓
Build artist/album/genre relationships
   ↓
Build recents
   ↓
Home
```

------------------------------------------------------------------------

# 11. Scan Behavior

A scan should not unnecessarily move or modify files.

Initial scan is primarily:

``` text
READ
 ↓
ANALYZE
 ↓
INDEX
```

It does **not** automatically move, rename, delete, or reorganize existing files. On iOS, folder scanning runs inside balanced `startAccessingSecurityScopedResource()` / `stopAccessingSecurityScopedResource()` scopes coordinated via `NSFileCoordinator` where applicable.

This distinction is important.

### Scan

Find and understand music.

### Smart Sort

Reorganize music.

------------------------------------------------------------------------

# 12. First Launch Completion

After scanning:

``` text
Initial Scan
     ↓
Library Ready
     ↓
Home
```

If music exists:

``` text
Home
 ↓
Recently Added
 ↓
User can play immediately
```

If no music exists:

``` text
Home
 ↓
Empty Library
 ↓
Add Music
```

------------------------------------------------------------------------

# 13. Returning User Flow

After onboarding, every later launch follows:

``` text
Open Spot
   ↓
Restore application state
   ↓
Load local library
   ↓
Restore playback state if applicable
   ↓
Home
```

Spot should remember:

-   Selected theme
-   Selected Song Space
-   Library layout
-   Recent playback
-   Current queue where appropriate
-   Current track
-   Playback position
-   PlayCard state
-   Search history
-   Interface preferences
-   Smart Sort preferences

------------------------------------------------------------------------

# 14. Home Flow

Home is the user's **quick-access listening surface**.

It is not the complete database browser.

Typical structure:

``` text
Home
 │
 ├── Profile
 ├── Search
 ├── Recently Played
 ├── Recently Added
 ├── PlayCards
 ├── Artists
 ├── Albums
 └── Mini Player
```

------------------------------------------------------------------------

# 15. Home --- Playing Music

User:

``` text
Home
 ↓
Tap song
```

System:

``` text
Load track
 ↓
Start playback
 ↓
Update MediaSession
 ↓
Show Mini Player
 ↓
Continue Home browsing
```

The user should **not** be forced into the Full Player.

This is a key Spotify-like behavior.

------------------------------------------------------------------------

# 16. Home --- Continue Browsing While Playing

Example:

``` text
Tap Track A
     ↓
Track A starts
     ↓
Mini Player appears
     ↓
Scroll Home
     ↓
Open Album
     ↓
Browse tracks
```

Track A continues playing unless the user explicitly changes playback.

------------------------------------------------------------------------

# 17. Home --- Recently Played

Recently Played is generated from actual playback history.

A track should not become "recently played" merely because it was
displayed.

Typical rule:

``` text
User starts track
     ↓
Playback begins
     ↓
Playback history updated
```

The exact threshold for counting a play can be defined in
implementation.

------------------------------------------------------------------------

# 18. Home --- Recently Added

Recently Added is based on library addition/import timestamps.

``` text
New file detected
     ↓
Indexed
     ↓
Added timestamp
     ↓
Recently Added
```

Moving a file inside Song Space should not incorrectly create a
duplicate "new track" if Spot already knows the same file identity.

------------------------------------------------------------------------

# 19. Home --- Profile

Tap profile:

``` text
Profile
   ↓
Local profile sheet
```

Example:

``` text
[PHOTO]

Md Zishan Tarique

Song Space
/storage/emulated/0/...

[ Song Space settings ]
```

This is not an account page.

It should not introduce cloud or social functionality.

------------------------------------------------------------------------

# 20. Home --- Search Pill *(See [OD-07](../Product/OPEN_DECISIONS.md#od-07-home-search-pill-vs-search-tab-and-header-actions))*

The search pill is a fast entry point (and respects `48dp` Android / `44pt` iOS touch-target minimums even when visually collapsed).

``` text
Tap Search Pill
      ↓
Search Screen
```

While scrolling:

``` text
Scroll down
    ↓
Search visually collapses

Scroll up
    ↓
Search visually expands
```

The actual touch target must remain usable even when visually compact.

------------------------------------------------------------------------

# 21. Search Flow

Search is local.

``` text
Search
 ↓
Enter query
 ↓
Search local index
 ↓
Show results
```

Search should not depend on an API.

------------------------------------------------------------------------

# 22. Search --- Empty Query

Initial screen:

``` text
Search

[ What do you want to listen to? ]

Recent searches
```

Recent searches can include:

-   Track names
-   Artists
-   Albums
-   PlayCards
-   Other useful local search targets

------------------------------------------------------------------------

# 23. Search --- Active Query

Example:

``` text
Query:
"Alan Walker"

        ↓

All | Songs | Albums | Artists | PlayCards | Genres | Folders
```

Results update quickly as the user types against the local SQLite/FTS index (Room FTS4/5 on Android; normalized token / FTS5 index on iOS per [DATABASE.md](../Architecture/DATABASE.md)). Track rows display compact `Format Badges` (`AudioFormatBadge` — e.g., `FLAC`, `ALAC`, `MP3`, `AAC`) reflecting actual detected audio streams ([AUDIO_COMPATIBILITY.md](../Architecture/AUDIO_COMPATIBILITY.md), `OD-19`).

------------------------------------------------------------------------

# 24. Search --- Result Actions

Tap a song:

``` text
Search Result
 ↓
Play track
 ↓
Mini Player
```

Tap artist:

``` text
Artist
 ↓
Artist Detail
 ↓
Track list / albums
```

Tap album:

``` text
Album
 ↓
Album Detail
 ↓
Play / Shuffle / Track list
```

Tap PlayCard:

``` text
PlayCard Detail
```

------------------------------------------------------------------------

# 25. Search --- No Results

``` text
Nothing found.

Try another song,
artist or album.
```

Do not show a technical database error.

------------------------------------------------------------------------

# 26. Library Flow

Library is the complete local collection manager.

``` text
Library
 │
 ├── Songs (All Tracks)
 ├── PlayCards
 ├── Albums
 ├── Artists
 ├── Formats
 ├── Genres
 └── Folders / Sources
```

The user can switch between list and grid layouts (`FR-09`). Track rows display compact `Format Badges` (`AudioFormatBadge`) derived from actual detected container/codec metadata rather than naive extension assumptions (`AUDIO_COMPATIBILITY.md`, `OD-19`).

------------------------------------------------------------------------

# 27. Library --- List View

Best for large collections.

``` text
[ART] Song
      Artist • Album

[ART] Song
      Artist • Album

[ART] Song
      Artist • Album
```

Tap:

``` text
Track
 ↓
Play
```

Long press:

``` text
Track
 ↓
Context Menu
```

------------------------------------------------------------------------

# 28. Library --- Grid View

Best for visual browsing.

``` text
┌─────┐  ┌─────┐
│ ART │  │ ART │
└─────┘  └─────┘
 Album    Album
```

Grid/list preference is persisted locally.

------------------------------------------------------------------------

# 29. Track Context Menu

Long press a track:

``` text
Track actions

Play
Play next
Add to queue
Add to PlayCard
Go to album
Go to artist
Track information
Edit metadata
Locate file
Share
Remove from library
Delete file
```

Dangerous actions should be visually separated.

**Remove from library** and **Delete file** are not the same operation.

------------------------------------------------------------------------

# 30. Remove From Library vs Delete File

### Remove from library

``` text
Library record removed
Physical file remains
```

### Delete file

``` text
User confirms
 ↓
File deletion
 ↓
Verify deletion
 ↓
Remove library record
```

Never treat these as identical actions.

------------------------------------------------------------------------

# 31. Add Music Flow

The global `+` is the primary creation/import entry point.

Tap:

``` text
+
 ↓
Bottom Sheet
```

``` text
Add to Spot

🎵 Add Music
📁 Import Folder
＋ Create PlayCard
🧹 Smart Sort
```

Recommended default behavior: show the action sheet.

------------------------------------------------------------------------

# 32. Add Music --- Select Files

``` text
+
 ↓
Add Music
 ↓
Select files
 ↓
OS file picker (Android SAF `ACTION_OPEN_DOCUMENT` / iOS `.fileImporter` with `UTType.audio`)
 ↓
User selects one or more audio files
 ↓
Spot analyzes selection
```

The user should see what Spot is about to do before physical file
changes occur.

------------------------------------------------------------------------

# 33. Add Music --- Analyze

``` text
Selected files
      ↓
Read metadata
      ↓
Read artwork
      ↓
Detect duplicates
      ↓
Determine whether files already belong to Song Space
```

If the files are already correctly located:

``` text
Index
 ↓
Library updated
```

If they need organization:

``` text
Offer Smart Sort
```

------------------------------------------------------------------------

# 34. Import Folder Flow

``` text
+
 ↓
Import Folder
 ↓
Choose folder
 ↓
Analyze folder
 ↓
Find supported music
 ↓
Show count
 ↓
Choose import behavior
 ↓
Continue
```

The user should know how many files were found before execution.

------------------------------------------------------------------------

# 35. Import Behavior

Spot's proposed import organization behavior is **MOVE, not COPY** — however, default Move vs Copy vs Read-Only Reference semantics are tracked as **[OD-12](../Product/OPEN_DECISIONS.md#od-12-smart-sort-operation-semantics-templates-and-collision-policy)** *(Pending Product Owner Approval)*. On Android, cross-provider SAF moves fall back to Copy -> Verify -> Delete Source; on iOS, files imported from external Files/iCloud providers must use `NSFileCoordinator` and confirm explicit Copy vs Move intent cleanly.

However, the UI must make this clear.

Example:

``` text
Files will be moved.

Original files will no longer remain
in their current location.

[ Cancel ]    [ Continue ]
```

If direct move is unavailable:

``` text
Direct move isn't supported here.

Spot can safely:
Copy
 ↓
Verify destination
 ↓
Delete original
```

The original must never be deleted before destination verification.

------------------------------------------------------------------------

# 36. Smart Sort --- Core Flow

Smart Sort is one of Spot's major differentiators *(Release Phase P0 vs P1 tracked in [OD-05](../Product/OPEN_DECISIONS.md#od-05-playcards-song-space-and-smart-sort-mvp-priority); Templates & Collision policies in [OD-12](../Product/OPEN_DECISIONS.md#od-12-smart-sort-operation-semantics-templates-and-collision-policy))*.

``` text
Select music
      ↓
Analyze
      ↓
Read metadata
      ↓
Detect artwork
      ↓
Detect duplicates
      ↓
Determine destination
      ↓
Preview
      ↓
Confirm
      ↓
Move
      ↓
Verify
      ↓
Index
```

------------------------------------------------------------------------

# 37. Smart Sort --- Analysis

Spot analyzes:

-   Filename
-   Embedded title
-   Artist
-   Album
-   Album artist
-   Genre
-   Track number
-   Disc number
-   Artwork
-   Existing location
-   Duplicate candidates

The result should be deterministic and explainable.

------------------------------------------------------------------------

# 38. Smart Sort --- Destination

Example:

``` text
Source:

Downloads/Faded.mp3

Metadata:

Artist: Alan Walker
Album: Different World
Title: Faded

Destination:

Song Space/
  Alan Walker/
    Different World/
      Faded.mp3
```

------------------------------------------------------------------------

# 39. Smart Sort --- Preview

Preview is mandatory before a large organization operation.

``` text
Organize 12 files

☑ Faded.mp3
  Alan Walker

  Downloads/Faded.mp3
          ↓
  Alan Walker/
    Different World/
      Faded.mp3
```

Preview should show:

-   Source
-   Destination
-   Metadata
-   Duplicate state
-   Warnings
-   Confidence
-   Number of files affected
-   Detected `Format Badge` and sanitized destination path (`SECURITY.md` path-traversal guard)

------------------------------------------------------------------------

# 40. Smart Sort --- Confidence

Use simple deterministic labels:

``` text
✓ High confidence
● Review recommended
! Needs attention
```

These labels are based on available metadata/path evidence.

They should not imply imaginary AI certainty.

------------------------------------------------------------------------

# 41. Smart Sort --- Unknown Metadata

Example:

``` text
Unknown Artist
Unknown Album
music123.mp3
```

Safe destination:

``` text
Song Space/
  Unknown Artist/
    Unknown Album/
      music123.mp3
```

The user can repair metadata later.

Spot should not invent metadata and present it as fact.

------------------------------------------------------------------------

# 42. Smart Sort --- Duplicate Detection

Example:

``` text
Duplicate detected

Faded.mp3

Existing:
Alan Walker/Different World/Faded.mp3

Incoming:
Downloads/Faded.mp3

○ Keep existing
○ Replace
○ Keep both
○ Skip
```

Safe default:

``` text
Keep existing / Skip
```

Never silently overwrite.

------------------------------------------------------------------------

# 43. Smart Sort --- Confirmation

Before execution:

``` text
Ready to organize 12 files.

12 files will be moved.
0 files will be overwritten.

[ Cancel ]   [ Organize ]
```

If there are warnings:

``` text
8 safe
3 review recommended
1 needs attention

[ Review ]   [ Cancel ]
```

The user should be able to inspect problematic files before proceeding.

------------------------------------------------------------------------

# 44. Smart Sort --- Execution

After confirmation:

``` text
Organizing music...

7 / 12

✓ Faded.mp3
✓ Alone.mp3
✓ The Spectre.mp3
...
```

Do not freeze the interface.

The user should see meaningful progress.

------------------------------------------------------------------------

# 45. Smart Sort --- Verification

Every file operation should be verified.

``` text
Move
 ↓
Check destination exists
 ↓
Check file accessible
 ↓
Only then finalize source removal
 ↓
Update library
```

For copy-then-delete:

``` text
Copy
 ↓
Verify copied file
 ↓
Delete source
 ↓
Verify source removal
 ↓
Index destination
```

------------------------------------------------------------------------

# 46. Smart Sort --- Interrupted Operation

If Android or iOS terminates the process, external storage becomes unavailable, or background execution time expires during an operation (`SortOperationJournal` in [DATABASE.md](../Architecture/DATABASE.md)):

``` text
Move interrupted

7 of 12 files completed.

[ Resume ]
[ Undo completed moves ]
[ Keep current state ]
```

The operation should be transaction-aware.

Do not restart blindly from zero.

------------------------------------------------------------------------

# 47. Smart Sort --- Completion

``` text
Organization complete

12 files organized
0 files failed

Library updated.

[ Done ]
```

The library should immediately reflect the new locations.

------------------------------------------------------------------------

# 48. Song Space Flow *(See [OD-01](../Product/OPEN_DECISIONS.md#od-01-song-space-definition-and-scope))*

In the storage workspace model, Song Space is the canonical user-authorized music workspace (managed via SAF tree URI on Android or Security-Scoped Bookmark / app `Documents` folder on iOS — never hardcoded `/storage/emulated/0/...` paths).

Settings:

``` text
Library & Song Space

Song Space

/storage/emulated/0/Song Space

[ Change location ]

1,237 tracks
84 albums
53 artists

Last scan
Today, 4:31 PM

[ Scan now ]
```

------------------------------------------------------------------------

# 49. Scan Now

``` text
Settings
 ↓
Song Space
 ↓
Scan now
 ↓
Scan
```

The scan should:

``` text
Discover new files
Detect removed files
Detect modified metadata
Detect changed artwork
Update indexes
Update library
```

It should not automatically move files.

------------------------------------------------------------------------

# 50. Changed or Missing Files

If a previously indexed file is missing:

``` text
Track unavailable

Spot can't find:
Faded.mp3

The file may have been moved or deleted.

[ Locate file ]
[ Remove from library ]
```

Do not silently delete the library record immediately.

------------------------------------------------------------------------

# 51. External File Changes

If music is moved outside Spot:

``` text
External change detected
 ↓
Rescan
 ↓
Attempt to identify moved file
```

If the same file can be safely matched, update its location.

If it cannot:

``` text
File location changed
 ↓
Ask user
```

------------------------------------------------------------------------

# 52. Changing Song Space

Changing Song Space is a high-impact operation.

``` text
Change Song Space

Current:
Music/Song Space

New:
Music/Spot Music

What should happen?

○ Move library
○ Keep files where they are
○ Rebuild library

Continue
```

------------------------------------------------------------------------

# 53. Change Song Space --- Move Library

``` text
Change location
 ↓
Choose new location
 ↓
Show impact
 ↓
Confirm
 ↓
Plan migration
 ↓
Move files
 ↓
Verify
 ↓
Re-index
 ↓
New Song Space active
```

If migration fails:

``` text
Migration interrupted

Some files were moved successfully.

[ Resume ]
[ Review ]
[ Keep current state ]
```

------------------------------------------------------------------------

# 54. Change Song Space --- Keep Files Where They Are

The physical files remain untouched.

``` text
New Song Space
 ↓
Do not move files
 ↓
Re-index / associate files
```

This option is useful when the user wants Spot to point at an existing
collection.

------------------------------------------------------------------------

# 55. Change Song Space --- Rebuild Library

``` text
New location
 ↓
Discard current index
 ↓
Scan new location
 ↓
Build fresh library
```

This should require confirmation because it changes the current library
representation.

Physical files are not automatically deleted.

------------------------------------------------------------------------

# 56. PlayCard Flow *(See [OD-02](../Product/OPEN_DECISIONS.md#od-02-playcard-vs-playlist-terminology-and-data-model) & [OD-05](../Product/OPEN_DECISIONS.md#od-05-playcards-song-space-and-smart-sort-mvp-priority))*

PlayCards are Spot's playlist/collection system. Users can switch between **List View** and **Card View** over the exact same PlayCard collection without duplicating playlists, altering track order, or interrupting playback (`FR-17`).

``` text
Create PlayCard
     ↓
Name
     ↓
Optional description
     ↓
Artwork
     ↓
Create
```

------------------------------------------------------------------------

# 57. Create PlayCard

``` text
Create PlayCard

Name
[________________]

Description
[________________]

Artwork
[ Select / Generate ]

Cancel      Create
```

Artwork options:

``` text
Custom image
First track
Automatic 4-cover collage
```

------------------------------------------------------------------------

# 58. Add Track to PlayCard

Possible entry points:

``` text
Track
 ↓
+
 ↓
Add to PlayCard
```

or:

``` text
Long press track
 ↓
Add to PlayCard
```

or:

``` text
Mini Player
 ↓
+
 ↓
Add to PlayCard
```

Then:

``` text
Select PlayCard
 ↓
Added
```

------------------------------------------------------------------------

# 59. Create PlayCard While Adding Track

If no suitable PlayCard exists:

``` text
Add to PlayCard
 ↓
Create new
 ↓
Enter name
 ↓
Create
 ↓
Track automatically added
```

This avoids forcing the user through multiple unrelated screens.

------------------------------------------------------------------------

# 60. PlayCard Details

``` text
PlayCard
 ↓
Details
```

Typical controls:

``` text
Play
Shuffle
Add
More
```

Track actions:

-   Play
-   Play next
-   Add to queue
-   Remove from PlayCard
-   Reorder

------------------------------------------------------------------------

# 61. PlayCard Editing

``` text
PlayCard
 ↓
More
 ↓
Edit
```

User can change:

-   Name
-   Description
-   Artwork
-   Track order

Changes save locally.

------------------------------------------------------------------------

# 62. PlayCard Deletion

Deleting a PlayCard must not delete its music.

``` text
Delete PlayCard?

This removes the PlayCard,
not the music inside it.

[ Cancel ] [ Delete ]
```

This distinction should always be explicit.

------------------------------------------------------------------------

# 63. Playback Flow

Playback is the central global experience.

``` text
Android Path:
User selects track -> Playback Controller -> MediaController -> MediaSession -> Media3 ExoPlayer -> Foreground Service -> Android System

iOS Path:
User selects track -> Playback Controller (@MainActor) -> AVFoundation (AVQueuePlayer/AVAudioEngine) -> AVAudioSession (.playback) -> MPNowPlayingInfoCenter + MPRemoteCommandCenter -> iOS System
```

The same global playback state ([PLAYBACK_ENGINE.md](../Architecture/PLAYBACK_ENGINE.md)) is shared between:

-   Spot UI
-   Mini Player
-   Full Player
-   System Media Notification (Android) / Control Center Now Playing (iOS)
-   Lock screen
-   Bluetooth controls
-   Headset controls
-   OS system media controls (Android `MediaSession` / iOS `MediaPlayer`)

------------------------------------------------------------------------

# 64. Start Playback

``` text
Tap Track
 ↓
Load file
 ↓
Prepare player
 ↓
Start
 ↓
MediaSession active
 ↓
Mini Player visible
 ↓
Track marked as playing
```

If loading takes time:

``` text
Mini Player
 ↓
Loading state
 ↓
Playing
```

------------------------------------------------------------------------

# 65. Pause / Resume

User taps play/pause:

``` text
Playing
 ↓
Pause
 ↓
Paused
```

Tap again:

``` text
Paused
 ↓
Resume
 ↓
Playing
```

Playback position remains intact.

------------------------------------------------------------------------

# 66. Next Track

Next can originate from:

-   Full Player
-   Mini Player gesture
-   Notification
-   Lock screen
-   Bluetooth/headset
-   Queue

Flow:

``` text
Next
 ↓
Resolve next queue item
 ↓
Load
 ↓
Play
 ↓
Update MediaSession
 ↓
Update UI
```

------------------------------------------------------------------------

# 67. Previous Track

Previous behavior should account for playback position.

Typical behavior:

``` text
Track playing
 ↓
Previous
 ↓
If near beginning:
    go to previous track
Else:
    restart current track
```

The exact threshold should be configurable if needed.

------------------------------------------------------------------------

# 68. Queue Flow

Queue is a global playback structure.

``` text
Full Player
 ↓
Queue
 ↓
Queue Bottom Sheet
```

``` text
Now Playing
────────────

Current Track

Next
Track A
Track B
Track C
```

------------------------------------------------------------------------

# 69. Queue Actions

Supported actions:

``` text
Play next
Add to queue
Remove
Reorder
Clear
```

Example:

``` text
Long press Track B
 ↓
Move to top
Move down
Remove
```

Queue changes must synchronize immediately with Android `MediaSession` and iOS `AVQueuePlayer` / `MPNowPlayingInfoCenter`.

------------------------------------------------------------------------

# 70. Play Next vs Add to Queue

### Play Next

Places the selected track immediately after the current track.

``` text
Current
 ↓
Selected track
 ↓
Existing queue
```

### Add to Queue

Adds the track after existing queued items.

These should remain distinct.

------------------------------------------------------------------------

# 71. Full Player Flow

Open from:

``` text
Mini Player
 ↓
Full Player
```

or any supported direct player entry.

Full Player contains:

``` text
Artwork
Track identity
Seek bar
Primary controls
Secondary controls
Output
Queue
Lyrics
Credits
Track information
```

------------------------------------------------------------------------

# 72. Mini Player → Full Player Transition

This is a signature Spot interaction.

``` text
Mini artwork
     ↓
Artwork expands
     ↓
Full Player
```

The transition should feel continuous rather than like navigating to an
unrelated screen.

------------------------------------------------------------------------

# 73. Full Player --- Seek

User drags seek bar:

``` text
Current position
 ↓
User scrubs
 ↓
Preview position
 ↓
Release
 ↓
Seek player
 ↓
Update position
```

Support:

-   Tap-to-seek
-   Dragging
-   Scrubbing
-   Live position updates

------------------------------------------------------------------------

# 74. Shuffle

``` text
Shuffle OFF
 ↓
Tap
 ↓
Shuffle ON
```

The current track does not need to restart.

Future queue ordering changes.

------------------------------------------------------------------------

# 75. Repeat

Possible states:

``` text
Repeat OFF
Repeat ALL
Repeat ONE
```

Tap cycles through configured states.

------------------------------------------------------------------------

# 76. Output Device

Output is accessible from the Player and relevant system surfaces.

``` text
Output
 ↓
Available devices
 ↓
Select device
 ↓
Playback routed to device
```

Example:

``` text
This device
AirPods
Bluetooth speaker
```

**Platform Differences ([OD-17](../Product/OPEN_DECISIONS.md#od-17-output-device-picker-behaviour)):**
- **Android:** Queries `AudioManager` / `MediaRouter2` available output devices or launches the Android System Media Output Switcher.
- **iOS:** Displays the active route (`AVAudioSession.sharedInstance().currentRoute`) and embeds Apple's native **`AVRoutePickerView`** (AirPlay & Bluetooth system route sheet). iOS does **not** permit third-party apps to build custom programmatic Bluetooth route-switching lists outside `AVRoutePickerView`.

------------------------------------------------------------------------

# 77. Lyrics Flow *(Scope & Priority in [OD-14](../Product/OPEN_DECISIONS.md#od-14-lyrics-and-credits-scope-and-data-sources))*

Lyrics are strictly offline and optional. Note: on iOS, discovering sibling `.lrc` sidecar files requires folder-level security-scoped access (individual file imports grant access only to the audio file itself).

Sources:

1.  Embedded lyrics
2.  Local `.lrc`
3.  Local lyrics files

Flow:

``` text
Player
 ↓
Lyrics
 ↓
Find local lyrics
```

If available:

``` text
Show lyrics
```

If unavailable:

``` text
Lyrics unavailable
```

Spot must never fabricate lyrics.

------------------------------------------------------------------------

# 78. Credits Flow

Credits only display metadata that actually exists locally.

``` text
Player
 ↓
Credits
 ↓
Read available credits
 ↓
Display known credits
```

Unknown information should simply remain absent.

------------------------------------------------------------------------

# 79. Track Information Flow *(See [OD-01](../Product/OPEN_DECISIONS.md#od-01-song-space-definition-and-scope) for Track Workspace Naming)*

Detailed verified technical metadata & `Format Badge` (`AudioFormatBadge`) display:

``` text
Player
 ↓
Track information
```

May show:

``` text
FLAC
24-bit / 96 kHz
3,421 kbps
42.6 MB
```

This is secondary information and should not clutter the primary player.

------------------------------------------------------------------------

# 80. Mini Player Behavior

The Mini Player exists whenever there is active or resumable playback.

``` text
Artwork
Track
Artist
Output
+
Play/Pause
Progress
```

Actions:

### Tap

``` text
Mini Player
 ↓
Full Player
```

### Play/Pause

Immediate playback toggle.

### +

``` text
Add to PlayCard
```

### Swipe left

``` text
Next
```

### Swipe right

``` text
Previous
```

### Long press

``` text
Track actions
```

------------------------------------------------------------------------

# 81. Navigation While Playing

The mini-player sits above the transparent bottom navigation.

Layer order:

``` text
Content
   ↓
Mini Player
   ↓
Transparent Navigation
   ↓
System Bottom Safe Area (Android Gesture Bar / iOS Home Indicator)
```

The bottom navigation must not become a large opaque bar simply because
music is playing.

------------------------------------------------------------------------

# 82. Background Playback (Android & iOS)

### Android Background Playback

``` text
Spot -> Home / Another App -> Spot UI disappears -> MediaSessionService Foreground Service remains -> Audio continues + Notification/Lock Screen active
```

### iOS Background Playback (`AVAudioSession` + `UIBackgroundModes`)

``` text
Spot -> Swipe Home / Lock Screen / Switch App
 ↓
SwiftUI Scene enters .background
 ↓
UIBackgroundModes ("audio") + active AVAudioSession (.playback) keeps AVFoundation audio running
 ↓
Active security-scoped URL access token maintained for playing AVPlayerItem
 ↓
Music continues + MPNowPlayingInfoCenter & MPRemoteCommandCenter remain active
```

When Spot reopens from background or suspension, iOS refreshes security-scoped bookmarks if stale without interrupting valid active audio.

------------------------------------------------------------------------

# 83. Lock Screen Flow

When the phone is locked:

``` text
Android: Lock Screen <-> Spot MediaSession (Media3)
iOS:     Lock Screen <-> MPNowPlayingInfoCenter + MPRemoteCommandCenter (MediaPlayer)
```

Expose where supported:

-   Artwork
-   Track title
-   Artist
-   Play/pause
-   Previous
-   Next
-   Progress
-   Additional playback actions

The lock screen must control the same playback state as Spot.

------------------------------------------------------------------------

# 84. System Media Controls Flow (Android Notification & iOS Control Center)

On Android while playback requires foreground service behavior (and on iOS inside Control Center / Dynamic Island Now Playing):

``` text
Playback active
 ↓
Media notification
```

Notification controls:

``` text
Previous
Play/Pause
Next
```

Artwork and track information must stay synchronized with the active Android `MediaSession` and iOS `MPNowPlayingInfoCenter`.

------------------------------------------------------------------------

# 85. Bluetooth / Headset Flow

External control:

``` text
Bluetooth / headset event
 ↓
Android MediaSession / iOS MPRemoteCommandCenter & AVAudioSession.routeChangeNotification
 ↓
Spot playback controller
 ↓
Player state changes
 ↓
Spot UI updates
```

Examples:

``` text
Headset Play
 → Play

Headset Pause
 → Pause

Bluetooth Next
 → Next track
```

The UI should not need to be open.

------------------------------------------------------------------------

# 86. Audio Focus & iOS Audio Session Interruptions

If a phone call, Siri/Assistant, alarm, or competing media app interrupts playback:

- **Android (`AudioFocusRequest`):** Receives `AUDIOFOCUS_LOSS`, `AUDIOFOCUS_LOSS_TRANSIENT`, or `AUDIOFOCUS_LOSS_TRANSIENT_CAN_DUCK`, plus `ACTION_AUDIO_BECOMING_NOISY` on headphone/Bluetooth unplug.
- **iOS (`AVAudioSession.interruptionNotification` & `.routeChangeNotification`):** Pauses on `.began`, checks `.shouldResume` on `.ended` (only resuming if Spot was playing prior to interruption), and immediately pauses on `.oldDeviceUnavailable` (wired/Bluetooth unplug).

Possible behavior:

``` text
Pause
Duck
Resume when focus returns
```

The behavior belongs under Playback/Audio settings.

------------------------------------------------------------------------

# 87. Interrupted Playback

If playback stops unexpectedly:

``` text
Playback error
 ↓
Show meaningful error
```

Example:

``` text
Spot couldn't play this file.

The file may be missing, unsupported,
or inaccessible.

[ Locate file ]
[ Skip track ]
```

Do not display raw decoder errors to normal users.

------------------------------------------------------------------------

# 88. Unsupported File

If the file format is unsupported:

``` text
Can't play this file.

Spot doesn't support this audio format
on this device.

[ OK ]
```

For example, `.ogg` (Ogg Vorbis) and Ogg-encapsulated `.opus` are not natively decoded by iOS `AVFoundation` ([AUDIO_COMPATIBILITY.md](../Architecture/AUDIO_COMPATIBILITY.md), [OD-11](../Product/OPEN_DECISIONS.md#od-11-supported-audio-codecs-and-external-decoder-policy)). Spot informs the user honestly without crashing; the track may remain visible in the library with an unsupported indicator.

------------------------------------------------------------------------

# 89. Missing File During Playback

If the physical file disappears while playing:

``` text
File unavailable
 ↓
Stop / transition safely
 ↓
Show message
 ↓
Offer:
Locate file
Remove from library
```

The rest of the queue should remain intact where possible.

------------------------------------------------------------------------

# 90. Offline Flow

Spot should behave normally with no network.

``` text
No Internet
 ↓
Open Spot
 ↓
Library available
 ↓
Search available
 ↓
Playback available
 ↓
PlayCards available
 ↓
Smart Sort available
```

Network-dependent features should not become core dependencies.

------------------------------------------------------------------------

# 91. Settings Flow

Settings should be grouped.

``` text
Settings
 │
 ├── Library & Song Space
 ├── Playback
 ├── Appearance
 ├── Audio
 ├── Smart Sort
 ├── Backup & Restore
 ├── Interface
 └── About
```

Settings changes should generally apply immediately and persist locally.

------------------------------------------------------------------------

# 92. Library & Song Space Settings

Contains:

-   Song Space
-   Scan
-   Rescan
-   Library behavior
-   Smart Sort
-   Duplicate behavior
-   Metadata behavior

Example:

``` text
Settings
 ↓
Library & Song Space
 ↓
Song Space
```

------------------------------------------------------------------------

# 93. Playback Settings *(Gapless, Crossfade, Normalization & EQ scope in [OD-18](../Product/OPEN_DECISIONS.md#od-18-advanced-audio-playback-features-gapless-crossfade-replaygain-equalizer))*

Contains:

-   Resume
-   Shuffle
-   Repeat
-   Gapless playback
-   Crossfade
-   Normalization
-   Autoplay
-   Queue behavior

Changes should affect future playback without unnecessarily restarting
the current track.

------------------------------------------------------------------------

# 94. Appearance Settings

Contains:

``` text
Theme

● Spot Music
○ Spot Studio
○ System default
```

Optional:

``` text
Dynamic artwork colors
[ ON ]
```

Also:

-   Animation behavior
-   Grid/List default
-   Navigation style

------------------------------------------------------------------------

# 95. Theme Switching

Theme change:

``` text
Settings
 ↓
Appearance
 ↓
Theme
 ↓
Spot Music / Spot Studio
 ↓
Theme state saved
 ↓
UI recomposes
```

The data and behavior do not change.

Only the visual system changes.

Both themes share the same components and application flow.

------------------------------------------------------------------------

# 96. Spot Music Theme

Purpose:

**Everyday listening.**

Flow behavior remains:

``` text
Spotify-like
+
Dark
+
Artwork
+
Green accent
+
Motion
```

------------------------------------------------------------------------

# 97. Spot Studio Theme

Purpose:

**Professional local-library management.**

Behavior remains identical.

Visual system becomes:

``` text
Editorial
+
Structured
+
Off-white
+
Black
+
Borders
+
High information density
```

Spot Studio is not a separate application.

------------------------------------------------------------------------

# 98. Navigation Configuration *(Tab layout vs Header Settings pending [OD-06](../Product/OPEN_DECISIONS.md#od-06-bottom-navigation-bar-structure))*

The user may configure interface behavior where supported.

Examples:

-   Center `+` behavior
-   Grid/List default
-   Compact mode
-   Search behavior
-   Haptics

The core navigation remains:

``` text
Home
Search
Library
+
Settings
```

------------------------------------------------------------------------

# 99. Center `+` Configuration

Default:

``` text
Tap +
 ↓
Action Sheet
```

Optional configurations:

``` text
+
 ↓
Add Music
```

or:

``` text
+
 ↓
Create PlayCard
```

or:

``` text
+
 ↓
Smart Sort
```

This preference belongs in Interface settings.

------------------------------------------------------------------------

# 100. Backup & Restore Flow *(Scope & Phase in [OD-16](../Product/OPEN_DECISIONS.md#od-16-backup-and-restore-scope-and-release-phase))*

Spot is local-first, but the user should be able to protect their
organization state.

Potential operations:

``` text
Export library
Export PlayCards
Import library
Restore
```

The backup system should distinguish:

``` text
Library metadata
Playback history
PlayCards
Settings
```

from:

``` text
Physical music files
```

A library backup should not falsely imply that the actual audio files
have been backed up unless they were explicitly included.

------------------------------------------------------------------------

# 101. Error Design

Every error should answer:

1.  What happened?
2.  Why does it matter?
3.  What can the user do?

Bad:

``` text
Error 403
```

Good:

``` text
Spot can't access Song Space.

Give Spot access to continue.

[ Grant access ]
```

------------------------------------------------------------------------

# 102. Empty Library Flow

If no music exists:

``` text
Home
 ↓
Empty State
```

``` text
Your library is empty.

Add music to your Song Space
to get started.

        + Add music
```

Tap:

``` text
Add music
 ↓
Add Music Sheet
```

------------------------------------------------------------------------

# 103. Empty PlayCards

``` text
No PlayCards yet.

Create one to organize
your favorite music.

      + Create PlayCard
```

Tap:

``` text
Create PlayCard
```

------------------------------------------------------------------------

# 104. Empty Search

``` text
Nothing found.

Try another song,
artist or album.
```

No fake recommendations are shown.

------------------------------------------------------------------------

# 105. Loading Behavior

Use skeleton loading for normal content:

``` text
Artwork
╭────────╮
│        │
│        │
╰────────╯
```

and:

``` text
████████
████████████
████████
```

Use explicit progress for long operations:

-   Initial scan
-   Smart Sort
-   Library migration
-   Large metadata updates

------------------------------------------------------------------------

# 106. Delete Flow

Deletion must always distinguish between:

``` text
Remove from library
```

and:

``` text
Delete physical file
```

For physical deletion:

``` text
Delete file?

This permanently removes the file
from your device.

[ Cancel ] [ Delete ]
```

Where the OS provides a trash/recovery mechanism (Android `MediaStore.createTrashRequest` API 30+; iOS `FileManager.trashItem` where supported by provider), Spot may integrate with it, but Spot must never claim recoverability when permanent deletion (`DocumentsContract.deleteDocument` / `FileManager.removeItem`) applies.

------------------------------------------------------------------------

# 107. Gesture System

Gestures are shortcuts, not mandatory functionality.

## Track rows

Swipe left:

``` text
Queue
```

Swipe right:

``` text
Add to PlayCard
```

Long press:

``` text
Context menu
```

## Mini Player

Swipe left:

``` text
Next
```

Swipe right:

``` text
Previous
```

## Full Player

Swipe down:

``` text
Close Player
```

Swipe upward from the bottom area:

``` text
Queue
```

All essential actions must also have visible controls.

------------------------------------------------------------------------

# 108. Bottom Sheet System

Use bottom sheets for secondary interactions.

Examples:

-   Add Music
-   Track actions
-   PlayCard actions
-   Queue
-   Smart Sort settings
-   Output device
-   Track information
-   Lyrics options
-   Delete confirmation

This keeps navigation shallow.

------------------------------------------------------------------------

# 109. Back Navigation Rules

Back navigation should preserve the user's current context.

Typical example:

``` text
Home
 ↓
Album
 ↓
Track list
 ↓
Player
 ↓
Back
 ↓
Album
```

Closing the Player should not unexpectedly reset the browsing screen.

For a bottom sheet:

``` text
Sheet open
 ↓
Back
 ↓
Sheet closes
```

Only after the sheet is closed should navigation move to the previous
screen.

------------------------------------------------------------------------

# 110. Player Back / Swipe Down

The Full Player is not treated as an isolated destination.

``` text
Full Player
 ↓
Swipe down
 ↓
Previous screen
 ↓
Mini Player remains
 ↓
Playback continues
```

This is one of the most important global-state rules.

------------------------------------------------------------------------

# 111. Search Context Preservation

Example:

``` text
Search
 ↓
Query "Alan Walker"
 ↓
Open album
 ↓
Back
 ↓
Search results still available
```

Search query and filter state should not unnecessarily disappear.

------------------------------------------------------------------------

# 112. Library Context Preservation

Example:

``` text
Library
 ↓
Albums
 ↓
Album
 ↓
Player
 ↓
Close Player
 ↓
Album
```

The user should return to where they were.

------------------------------------------------------------------------

# 113. Home Scroll Preservation

When the user opens another screen and returns:

``` text
Home
 ↓
Scroll
 ↓
Open item
 ↓
Back
 ↓
Restore Home scroll position
```

Avoid forcing the user back to the top.

------------------------------------------------------------------------

# 114. Global Playback + Navigation Example

Complete realistic session:

``` text
Open Spot
   ↓
Home
   ↓
Recently Added
   ↓
Tap Track A
   ↓
Track A plays
   ↓
Mini Player appears
   ↓
Scroll Home
   ↓
Open Library
   ↓
Search "Alan Walker"
   ↓
Open Album
   ↓
Tap Track B
   ↓
Track B replaces Track A
   ↓
Mini Player updates
   ↓
Tap Mini Player
   ↓
Full Player
   ↓
Open Queue
   ↓
Reorder Track C
   ↓
Close Queue
   ↓
Swipe down
   ↓
Return to Album
   ↓
Music continues
```

------------------------------------------------------------------------

# 115. Complete New Music Flow

``` text
User downloads music elsewhere
          ↓
Opens Spot
          ↓
Tap +
          ↓
Add Music
          ↓
Select files
          ↓
Analyze
          ↓
Detect metadata
          ↓
Detect duplicates
          ↓
Offer Smart Sort
          ↓
Preview destinations
          ↓
User confirms
          ↓
Move files
          ↓
Verify destinations
          ↓
Index library
          ↓
Recently Added updates
          ↓
Music available
          ↓
User taps track
          ↓
Playback begins
```

------------------------------------------------------------------------

# 116. Complete Organization Flow

``` text
Music exists outside Song Space
          ↓
Smart Sort
          ↓
Select files/folder
          ↓
Analyze
          ↓
Read metadata
          ↓
Determine destinations
          ↓
Detect duplicates
          ↓
Generate confidence
          ↓
Preview
          ↓
Review warnings
          ↓
Confirm
          ↓
Execute transaction
          ↓
Verify each file
          ↓
Update index
          ↓
Complete
```

------------------------------------------------------------------------

# 117. Complete First-Time User Journey

``` text
Install
  ↓
Welcome
  ↓
Profile
  ↓
Song Space
  ↓
Grant access
  ↓
Initial Scan
  ↓
Library created
  ↓
Home
  ↓
Recently Added
  ↓
Tap music
  ↓
Playback
  ↓
Mini Player
  ↓
Continue browsing
  ↓
Full Player
  ↓
Queue / Lyrics / Credits
  ↓
Exit Spot
  ↓
Android / iOS continues playback
  ↓
Return to Spot
  ↓
Same playback state
```

------------------------------------------------------------------------

# 118. Complete Daily User Journey

The most common day-to-day flow should be extremely short:

``` text
Open Spot
 ↓
Home
 ↓
Tap recently played song
 ↓
Play
 ↓
Mini Player
 ↓
Continue using phone
```

Or:

``` text
Open Spot
 ↓
Search
 ↓
Find song
 ↓
Play
```

Or:

``` text
Open Spot
 ↓
Library
 ↓
PlayCard
 ↓
Play
```

Spot should make all three paths fast.

------------------------------------------------------------------------

# 119. Complete Power User Journey

``` text
Open Spot
 ↓
Library
 ↓
Search
 ↓
Long press multiple tracks
 ↓
Add to PlayCard
 ↓
Open PlayCard
 ↓
Reorder
 ↓
Play
 ↓
Queue
 ↓
Reorder queue
 ↓
Open Track Information
 ↓
Return to Player
 ↓
Lock phone
 ↓
Continue through Bluetooth controls
```

------------------------------------------------------------------------

# 120. Data Relationship Flow

The application should conceptually connect these objects:

``` text
SONG SPACE
    │
    ├── Physical Files
    │
    └── Library
          │
          ├── Songs
          │     ├── Artist
          │     ├── Album
          │     ├── Genre
          │     ├── Artwork
          │     ├── Lyrics
          │     └── Credits
          │
          ├── PlayCards
          │
          ├── History
          │
          └── Search Index
```

Playback sits across the library:

``` text
Library
   ↓
Playback Queue
   ↓
Media3 + MediaSession (Android) / AVFoundation + AVAudioSession + MediaPlayer (iOS)
   ↓
OS System Media Controls
```

------------------------------------------------------------------------

# 121. Physical File vs Library Record

This distinction is fundamental.

``` text
Physical File
    ↕
Library Record
```

A library record may contain:

-   File location
-   Title
-   Artist
-   Album
-   Album artist
-   Genre
-   Track number
-   Artwork reference
-   Lyrics reference
-   Duration
-   Technical metadata
-   Last scan state

The UI should expose only what the user needs.

------------------------------------------------------------------------

# 122. Metadata Editing Flow *(Local DB Override vs File Tags in [OD-15](../Product/OPEN_DECISIONS.md#od-15-metadata-editing-scope-local-db-vs-physical-file-tags))*

If supported (stored safely in `MetadataOverride` by default so original audio bytes remain untouched unless file-tag writing is explicitly enabled):

``` text
Track
 ↓
More
 ↓
Edit metadata
 ↓
Edit title / artist / album / etc.
 ↓
Save
 ↓
Update local metadata
 ↓
Re-index
 ↓
Library updates
```

If changing metadata affects Smart Sort destination:

``` text
Metadata changed
 ↓
Destination may now be different
 ↓
Offer Smart Sort
```

Do not silently move the physical file after a simple metadata edit
unless the user explicitly enables such behavior.

------------------------------------------------------------------------

# 123. Artwork Flow

Artwork can originate from:

-   Embedded artwork
-   Local artwork
-   PlayCard artwork
-   Generated PlayCard collage
-   User-selected artwork

Artwork pipeline:

``` text
Read
 ↓
Decode
 ↓
Cache
 ↓
Display
```

If artwork is unavailable:

``` text
Fallback artwork
```

Do not block playback because artwork is missing.

------------------------------------------------------------------------

# 124. Performance Flow

For large libraries:

``` text
Open Spot
 ↓
Load cached library state
 ↓
Show UI quickly
 ↓
Update changed data asynchronously
```

Do not make the user wait for a full filesystem scan every time the app
opens.

Full scans should be explicit or triggered when needed.

------------------------------------------------------------------------

# 125. Large Library Behavior

For thousands of tracks:

-   Use lazy lists/grids
-   Cache artwork
-   Search through an indexed data layer
-   Avoid decoding full-resolution artwork unnecessarily
-   Paginate or incrementally load where appropriate
-   Keep playback independent from large library operations

A large library operation must not interrupt active playback.

------------------------------------------------------------------------

# 126. Smart Sort Must Not Block Playback

If Smart Sort is running while music plays:

``` text
Playback
   │
   ├── continues
   │
Smart Sort
   ↓
background operation
```

The two systems should remain independent.

------------------------------------------------------------------------

# 127. Scan Must Not Break Playback

Similarly:

``` text
Playing
 +
Scan
 =
Playback continues
```

If a scan discovers the currently playing file, Spot must not
unnecessarily reopen or interrupt it.

------------------------------------------------------------------------

# 128. Theme Change Must Not Interrupt Playback

``` text
Playing
 ↓
Settings
 ↓
Change theme
 ↓
UI updates
 ↓
Playback unchanged
```

The current track, queue, and position remain untouched.

------------------------------------------------------------------------

# 129. Storage Permission Loss

If Android SAF/storage permission or an iOS security-scoped bookmark becomes invalid or revoked:

``` text
Spot opens
 ↓
Detect Song Space inaccessible
 ↓
Show warning
```

``` text
Spot can't access your Song Space.

Your library information is still here,
but Spot cannot access the music files.

[ Grant access ]
[ Change Song Space ]
```

Do not erase the user's library database just because access is
temporarily unavailable.

------------------------------------------------------------------------

# 130. Corrupted / Unreadable File

``` text
Scan
 ↓
File found
 ↓
Decoder/metadata read fails
```

Keep the file identifiable:

``` text
Unreadable file

filename.mp3

Spot couldn't read this file.

[ Details ]
[ Remove from library ]
```

Do not silently skip without explanation.

------------------------------------------------------------------------

# 131. Duplicate Library Records

If the same physical file is discovered twice:

``` text
Detect duplicate identity
 ↓
Merge / retain one record
 ↓
Avoid duplicate songs in library
```

The exact identity strategy is implementation-specific, but the user
experience should remain clean.

------------------------------------------------------------------------

# 132. App Relaunch During Smart Sort

If Spot is reopened during an unfinished operation:

``` text
Open Spot
 ↓
Detect unfinished transaction
 ↓
Recover transaction state
```

Then:

``` text
Organization interrupted

7 of 12 files completed.

[ Resume ]
[ Review ]
[ Keep current state ]
```

Never assume an interrupted operation completed successfully.

------------------------------------------------------------------------

# 133. App Relaunch During Playback

``` text
Spot closed / backgrounded
 ↓
Playback service remains
```

If playback was stopped and resume is enabled:

``` text
Open Spot
 ↓
Restore last playback state
```

Playback behavior is governed by Playback settings.

------------------------------------------------------------------------

# 134. App Lifecycle

## Foreground

``` text
UI active
Library visible
Playback controls active
```

## Background

``` text
UI inactive
Playback service may remain active
```

## Process Restart / App Relaunch

``` text
Restore persistent PlaybackState & Queue from DB
 ↓
Android: Reconnect MediaController to MediaSessionService
iOS: Re-resolve security-scoped bookmarks & attach SwiftUI to PlaybackController
```

------------------------------------------------------------------------

# 135. Accessibility Flow

All important actions must remain usable without gestures.

Examples:

``` text
Swipe on track
```

must have equivalent:

``` text
Track
 ↓
More
```

Likewise:

``` text
Swipe Mini Player
```

must have:

``` text
Previous / Next
```

visible in the Full Player.

Primary touch controls must target at least **48dp x 48dp** (Android) and **44pt x 44pt** (iOS), and support TalkBack / VoiceOver labels, Dynamic Type / 200% font scaling, and WCAG AA contrast (`DESIGN.md`).

------------------------------------------------------------------------

# 136. Reduced Motion

If reduced motion is enabled:

``` text
Normal shared transitions
        ↓
Reduced / simplified transitions
```

Functionality does not change.

Only animation intensity/duration changes.

------------------------------------------------------------------------

# 137. Landscape Player Flow

When the device rotates:

``` text
Portrait Player
 ↓
Landscape
 ↓
Two-column Player
```

Conceptually:

``` text
┌───────────────┬───────────────────┐
│               │ Song              │
│    Artwork    │ Artist            │
│               │ Progress          │
│               │ Controls          │
└───────────────┴───────────────────┘
```

Playback continues without restarting.

------------------------------------------------------------------------

# 138. Tablet / Large Screen Flow

Large screens should not simply stretch the phone UI.

Use:

``` text
Navigation Rail
       +
Main Content
```

Player:

``` text
Artwork
        Metadata
        Lyrics
        Controls
```

Library:

``` text
Multi-column
+
Larger artwork
+
More simultaneous information
```

------------------------------------------------------------------------

# 139. Recommended Screen Map

``` text
SPOT
│
├── Onboarding
│   ├── Welcome
│   ├── Profile
│   ├── Song Space
│   └── Initial Scan
│
├── Home
│   ├── Recently Played
│   ├── Recently Added
│   ├── PlayCards
│   ├── Artists
│   └── Albums
│
├── Search
│   ├── Recent Searches
│   ├── All
│   ├── Songs
│   ├── Albums
│   ├── Artists
│   ├── PlayCards
│   ├── Genres
│   └── Folders
│
├── Library
│   ├── Songs
│   ├── Albums
│   ├── Artists
│   ├── Genres
│   ├── Folders
│   └── PlayCards
│
├── PlayCards
│   ├── List
│   ├── Create
│   ├── Details
│   └── Edit
│
├── Global Player
│   ├── Mini Player
│   ├── Full Player
│   ├── Queue
│   ├── Lyrics
│   ├── Credits
│   └── Track Information
│
├── Add / Import
│   ├── Add Music
│   ├── Import Folder
│   ├── Smart Sort
│   └── Create PlayCard
│
└── Settings
    ├── Library & Song Space
    ├── Playback
    ├── Appearance
    ├── Audio
    ├── Smart Sort
    ├── Backup & Restore
    ├── Interface
    └── About
```

------------------------------------------------------------------------

# 140. Master Flow Diagram

``` text
                              ┌───────────────┐
                              │   OPEN SPOT   │
                              └───────┬───────┘
                                      │
                         ┌────────────┴────────────┐
                         │                         │
                    FIRST LAUNCH              RETURNING
                         │                         │
                         ↓                         ↓
                    WELCOME                    RESTORE
                         ↓                         │
                      PROFILE                       │
                         ↓                         │
                    SONG SPACE                      │
                         ↓                         │
                  INITIAL SCAN                      │
                         └────────────┬────────────┘
                                      ↓
                                   HOME
                                      │
             ┌────────────┬──────────┼───────────┬────────────┐
             ↓            ↓          ↓           ↓            ↓
           SEARCH      LIBRARY       +         SETTINGS     PROFILE
             │            │          │           │
             │            │          ├── Add Music
             │            │          ├── Import Folder
             │            │          ├── Create PlayCard
             │            │          └── Smart Sort
             │            │
             │            ├── Songs
             │            ├── Albums
             │            ├── Artists
             │            ├── Genres
             │            ├── Folders
             │            └── PlayCards
             │
             └────────────┬──────────────┘
                          ↓
                       SELECT
                          ↓
                      PLAYBACK
                          ↓
                    ┌───────────┐
                    │ MINI      │
                    │ PLAYER    │
                    └─────┬─────┘
                          ↓
                    FULL PLAYER
                          │
             ┌────────────┼────────────┐
             ↓            ↓            ↓
          LYRICS       CREDITS       QUEUE
                          │
                          ↓
                     CONTINUE
                     PLAYBACK
                          │
             ┌────────────┴────────────┐
             ↓                         ↓
        APP BACKGROUND            SYSTEM UI
             │                         │
             └────────────┬────────────┘
                          ↓
         MediaSession (Android) / MediaPlayer (iOS)
                          ↓
               OS SYSTEM AUDIO OUTPUT
```

------------------------------------------------------------------------

# 141. Master Import / Organization Diagram

``` text
                    + ADD MUSIC
                         │
             ┌───────────┼───────────┐
             ↓           ↓           ↓
        ADD FILES    IMPORT FOLDER SMART SORT
             │           │           │
             └───────────┼───────────┘
                         ↓
                      ANALYZE
                         ↓
                    READ METADATA
                         ↓
                  DETECT ARTWORK
                         ↓
                 DETECT DUPLICATES
                         ↓
                DETERMINE DESTINATION
                         ↓
                      PREVIEW
                         ↓
                    USER REVIEW
                         ↓
                      CONFIRM
                         ↓
                       MOVE
                         ↓
                      VERIFY
                         ↓
                      INDEX
                         ↓
                     LIBRARY
```

------------------------------------------------------------------------

# 142. Master Playback Diagram

``` text
USER ACTION
    ↓
GLOBAL PLAYBACK CONTROLLER
    ├── Android: MediaController -> MediaSession -> Media3 ExoPlayer -> Foreground Service -> Android System
    └── iOS: AVQueuePlayer/AVAudioEngine -> AVAudioSession -> MPNowPlayingInfoCenter/MPRemoteCommandCenter -> iOS System
```

Playback state returns upward:

``` text
OS SYSTEM / NATIVE AUDIO ENGINE
      ↓
MediaSession (Android) / MediaPlayer + AVAudioSession (iOS)
      ↓
Global Playback Controller
      ↓
 ┌────┼───────────┐
 ↓    ↓           ↓
UI  Mini Player  Full Player
      │
      ├── Queue
      ├── Lyrics
      └── Controls
```

------------------------------------------------------------------------

# 143. Master Safety Diagram

Any operation that modifies physical files follows:

``` text
USER REQUEST
     ↓
PLAN
     ↓
VALIDATE
     ↓
SHOW PREVIEW
     ↓
USER CONFIRMATION
     ↓
EXECUTE TRANSACTION
     ↓
VERIFY RESULT
     ↓
UPDATE LIBRARY
     ↓
STORE HISTORY
```

Never:

``` text
User taps
 ↓
Immediately move/delete everything
```

------------------------------------------------------------------------

# 144. What Should Feel Instant

These interactions should feel nearly immediate:

-   Open Home
-   Switch Home/Search/Library/Settings
-   Open Library
-   Search existing library
-   Play a cached/local track
-   Pause
-   Resume
-   Open Mini Player
-   Open Full Player
-   Open Queue
-   Add track to PlayCard
-   Change theme
-   Switch list/grid

------------------------------------------------------------------------

# 145. What Can Show Progress

These operations may legitimately take time:

-   Initial scan
-   Large library scan
-   Smart Sort analysis
-   Large file move
-   Song Space migration
-   Large metadata update
-   Large artwork processing
-   Backup/export

These operations need clear progress and recoverability.

------------------------------------------------------------------------

# 146. What Must Never Happen Silently

Spot must never silently:

-   Delete music
-   Overwrite a duplicate
-   Move a large collection
-   Change Song Space
-   Remove a library collection
-   Lose an unfinished file operation
-   Invent lyrics
-   Invent credits
-   Require internet for core playback
-   Reset the user's queue unexpectedly
-   Reset the user's library layout unexpectedly

------------------------------------------------------------------------

# 147. Product Boundary

Spot intentionally does **not** expand into:

-   Podcasts
-   Audiobooks
-   Social feeds
-   Artist following
-   Streaming
-   Advertising
-   Subscriptions
-   Cloud recommendations
-   AI DJ
-   Stories
-   Social sharing networks

The product remains:

> **A local music library and player with intelligent organization.**

------------------------------------------------------------------------

# 148. Final UX Principle

The visible application should stay simple:

``` text
Home
Search
Library
+
Settings
```

The complexity belongs underneath:

``` text
Song Space
Metadata
Smart Sort
File safety
Indexing
MediaSession
Queue
Native Android & iOS system integration
```

The user should not need to understand the underlying architecture to
use Spot.

------------------------------------------------------------------------

# 149. Final Experience

The ideal Spot experience is:

``` text
Install Spot
     ↓
Choose profile
     ↓
Choose Song Space
     ↓
Scan
     ↓
Music appears
     ↓
Tap a song
     ↓
Music plays
     ↓
Continue browsing
     ↓
Lock phone
     ↓
Android / iOS controls playback
     ↓
Return to Spot
     ↓
Everything is still there
```

For new music:

``` text
New music
     ↓
Add
     ↓
Smart Sort
     ↓
Preview
     ↓
Confirm
     ↓
Move
     ↓
Verify
     ↓
Library updated
```

For everyday listening:

``` text
Open
 ↓
Pick music
 ↓
Play
 ↓
Listen
```

------------------------------------------------------------------------

# 150. Final Product Statement

> **Spot should feel like Spotify if Spotify were designed specifically
> for people who own their music.**

The user gets the familiarity of:

-   Spotify-style navigation
-   Artwork-first browsing
-   Search
-   Mini Player
-   Full Player
-   Queue
-   Gestures
-   Native Android & iOS system media controls

while gaining:

-   **Song Space**
-   **Smart Sort**
-   Local metadata
-   Safe file organization
-   Offline-first behavior
-   User-controlled storage
-   PlayCards
-   Organization history
-   Professional Spot Studio theme

The core philosophy is:

``` text
Hide complexity.
Expose control.
Protect the user's files.
Keep playback effortless.
```

**End of SPOT --- Full App Flow**

------------------------------------------------------------------------

# 151. Master Behavioral Contract Matrix (Per-Flow Spec Summary)

Every major Spot Mobile flow satisfies the standardized behavioral contract below across both **Android** and **iOS** ([PRD.md](../Product/PRD.md)):

| Flow Domain | Entry Point | User Action -> UI Response | State & Data Changes | Permissions | Success / Failure / Cancel | Back & Playback Preservation | Platform Specifics |
|---|---|---|---|---|---|---|---|
| **Onboarding & Initial Scan** (`#06`–`#12`) | First launch | Tap Get Started -> pick folder -> live scan count -> Home | Sets `onboardingCompleted`, saves `MusicSource`, writes `AudioTrack`/`Album`/`Artist`/`ScanSession` | SAF tree (`OD-10`) / iOS `.fileImporter` bookmark | Success: Home ready. Failure: recovery prompt (`#09.3`). Cancel: stop scan safely / Continue Empty | Back inside onboarding steps back cleanly; no active playback yet | Android: `OpenDocumentTree` + `DocumentsContract`; iOS: `.minimalBookmark` + `NSFileCoordinator` |
| **Home Discovery** (`#14`–`#20`) | Bottom Nav `Home` | Tap track -> starts playing + Mini Player opens immediately | Updates `PlaybackState`, `QueueEntry`, `PlaybackHistory` | Active source read access for audio playback | Failure on missing track: actionable error alert + queue preserved | Back exits app (Android) or stays root; playback never stops | Android collapsing search pill (`OD-07`); iOS scroll offset + safe area insets |
| **Local Search** (`#21`–`#25`) | Search tab or Home Search Pill | Type query -> live debounced SQLite/FTS results | Reads `audio_tracks_fts` / normalized tokens; writes `SearchHistory` on open | None beyond existing index | Empty -> Recent Searches; No hits -> friendly empty state | Back from result preserves exact query, filter chip, & scroll; playback unchanged | Android Room FTS4/5; iOS normalized tokens / FTS5 (`OD-09`) |
| **Library Browsing & Context Actions** (`#26`–`#30`) | Bottom Nav `Library` | Toggle List/Grid; tap to play; long-press/`⋮` for Context Menu | Persists layout pref; `Remove from Library` deletes DB row only; `Delete File` deletes disk + DB | Physical delete requires explicit write permission | Delete confirm required (`#106`); read-only failure preserves file & DB | Back restores category tab & scroll; playback continues | Android `DocumentsContract.deleteDocument` / Trash API 30+; iOS `FileManager.trashItem`/`removeItem` |
| **PlayCards / Playlists** (`#56`–`#62`) | Library / `+` / Home | Create, add tracks, reorder, toggle List/Card view, delete | Writes `play_cards` & `play_card_entries` + `preferred_view_mode` | None (DB-only) | Deleting PlayCard preserves 100% of audio files; empty name rejected | Switching List/Card preserves identity, order & active playback | Native drag-reorder + accessible button reorder parity |
| **Global Playback, Full Player & Queue** (`#63`–`#89`) | Any track tap / Mini Player | Tap Mini Player -> smooth expand to Full Player; Seek/Shuffle/Repeat/Queue ops | Updates singleton `PlaybackState` & `QueueEntry` rows | Active file read access (`startAccessingSecurityScopedResource` on iOS) | Missing/corrupt -> `Error` state with `[Locate]`/`[Skip]`; unplug headphones -> immediate `Paused` | Back/Swipe-down closes Queue sheet first, then Full Player -> Mini Player remains; audio never drops | Android `Media3` + `MediaSessionService` + `AudioFocus`; iOS `AVFoundation` + `AVAudioSession` + `AVRoutePickerView` |
| **Smart Sort & Song Space Migration** (`#31`–`#55`, `#132`) | `+` Sheet / Settings | Select source -> Analyze -> Preview & resolve conflicts -> Confirm -> Execute & Verify | Creates `SortPlan`, `SortOperation`, `SortOperationJournal`; updates `AudioTrack.platformLocator` | Write access to both source & destination (`Song Space`) | Cancel at preview touches 0 files; mid-run kill recovers via `SortOperationJournal` (`Resume`/`Undo`/`Keep`) | Runs asynchronously without blocking active playback; Back during execution prompts safe pause/background | Android `WorkManager` + SAF copy-verify-delete; iOS `NSFileCoordinator` + `beginBackgroundTask` |
| **Settings, Theme Switch & Backup** (`#91`–`#100`, `#128`) | Settings tab / Header gear (`OD-06`) | Switch `Spot Music` <-> `Spot Studio`, toggle playback prefs, export/restore (`OD-16`) | Updates `AppPreference` (`DataStore`/`UserDefaults`) | Export/restore invokes OS file picker | Invalid restore archive rejected safely before DB write (`SECURITY.md`) | Live theme recomposition preserves exact playback ms, Queue, Search, & Nav stack | Android `WindowCompat` status bar icons; iOS `.preferredColorScheme` |
