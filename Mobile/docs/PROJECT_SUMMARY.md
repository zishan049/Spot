# SPOT --- Complete Project & Conversation Summary

> **Project:** Spot\
> **Tagline:** Your music. Your device. Nothing else.\
> **Product category:** Local-first music player, music library manager
> and organizer\
> **Primary platform:** Android\
> **Primary development stack:** Kotlin + Jetpack Compose\
> **Primary UI reference:** Spotify Android\
> **Additional inspiration:** Mage's music-file organization concepts\
> **Core workspace name:** Song Space\
> **Playlist terminology:** PlayCards

This document consolidates the product decisions, feature discussions,
visual references, UI/UX requirements, technical direction,
architecture, and additional ideas discussed throughout the Spot project
conversation.

It is intended to serve as a master reference for future product
planning and development. It describes the agreed direction and proposed
implementation; it does not imply that every feature has already been
implemented.

------------------------------------------------------------------------

# 1. Project Identity and Vision

## 1.1 What is Spot?

Spot is an independent, offline-first music player designed to provide
an experience very similar to Spotify's Android application, without
requiring the user to depend on a streaming service.

The idea is to take the familiar experience of Spotify and rebuild it
around the user's own music collection.

Instead of streaming songs from a remote catalogue, Spot uses music
stored locally on the device.

The user should be able to:

-   Import music from their device.
-   Select a dedicated music workspace.
-   Automatically organize music.
-   Browse songs, albums, artists and folders.
-   Create playlists and collections.
-   Play music with a polished interface.
-   Control playback outside the application.
-   Access playback controls through Android's notification and system
    media interfaces.
-   Customize the application's appearance.
-   Manage their entire music library without needing an internet
    connection.

**The central philosophy:**

> Spot should feel like Spotify, work like a premium local music player,
> and give the user complete ownership of their music library.

## 1.2 Project Independence

Spot is its own independent project.

It should not be treated as a module, extension, or rebranding of any
other application. Its relationship with Mage is limited to taking
inspiration from its music-file scanning and organization concepts.

Composer, SyncD and other projects should not automatically become
dependencies of Spot.

Spot should have its own:

-   Codebase.
-   Application architecture.
-   Database.
-   UI component system.
-   Design language.
-   Configuration.
-   Development roadmap.
-   Documentation.
-   Release cycle.

## 1.3 What Spot Is Not

Spot is not intended to become another streaming platform.

It does not need:

-   User accounts.
-   Cloud music libraries.
-   Streaming subscriptions.
-   Social feeds.
-   Artist-following systems.
-   Podcasts.
-   Advertising.
-   Server-side recommendation engines.
-   Mandatory internet connectivity.

The local music collection is the primary product.

------------------------------------------------------------------------

# 2. Product Terminology

The project has several deliberately chosen names.

  Conventional term              Spot terminology
  ------------------------------ ------------------
  Application                    Spot
  Workspace / music directory    Song Space
  Playlist                       PlayCard
  Automatic music organization   Smart Sort
  Dark theme                     Spot Music
  Light theme                    Spot Studio
  Music library                  Your Library
  Mini player                    Mini Player
  Full-screen playback           Full Player

These names should remain consistent throughout the application,
documentation and codebase.

## 2.1 Song Space

Song Space is the dedicated workspace where Spot manages the user's
local music collection.

It is not simply a playlist or an ordinary music folder. It acts as the
central location for:

-   Music files.
-   Organized artist directories.
-   Album directories.
-   Track metadata.
-   Artwork.
-   Library scanning.
-   Smart Sort operations.
-   File organization history.

The user selects the location of Song Space during onboarding.

Spot should remember the selected location and retain the required
Android storage permissions. The user should also be able to change the
Song Space location later.

## 2.2 PlayCards

PlayCards are Spot's playlist and collection system.

They should behave similarly to Spotify playlists.

Users should be able to:

-   Create PlayCards.
-   Rename them.
-   Delete them.
-   Add tracks.
-   Remove tracks.
-   Reorder tracks.
-   Change artwork.
-   Generate artwork collages.
-   Play all tracks.
-   Shuffle tracks.
-   Search within collections.
-   Switch between list and grid views.

The application should support a clean visual distinction between
PlayCards, albums and artists.

------------------------------------------------------------------------

# 3. Overall Application Experience

The primary user journey is:

``` text
Import Music
     |
     v
Song Space
Choose and manage the music workspace
     |
     v
Smart Sort
Scan, identify and organize music
     |
     v
Your Library
Browse songs, albums, artists and folders
     |
     v
PlayCards
Create personal music collections
     |
     v
Playback
Listen inside and outside Spot
```

The core loop is:

**Import → Organize → Browse → Play**

Every major feature should support this journey.

------------------------------------------------------------------------

# 4. UI/UX Design Philosophy

One of the most important decisions is that Spot's interface should
closely follow Spotify's Android UI.

The goal is to reproduce familiar interaction patterns, hierarchy,
spacing, navigation behavior and playback experience.

## 4.1 Primary Design Principles

  Principle         Meaning
  ----------------- -----------------------------------------------
  Familiar          Spotify-like interaction patterns
  Artwork-first     Album artwork is a major visual element
  Minimal           Avoid unnecessary controls and visual clutter
  Local-first       No streaming-oriented interface
  Fluid             Smooth transitions and gestures
  User-controlled   Customizable workspace and settings
  Consistent        Shared components across both themes

The application should feel like a polished music application rather
than a file manager with a music player attached.

## 4.2 Spotify-Inspired Design

The main visual references included:

-   Spotify's Android Home screen.
-   Spotify's search interface.
-   Spotify's library interface.
-   Spotify's full-screen player.
-   Spotify's playlist and album screens.
-   Spotify's settings hierarchy.
-   Spotify's Android mini-player.
-   Spotify's system-level playback widget.

The Spotify-inspired design is a primary requirement, not merely an
optional aesthetic reference.

Preserve familiar patterns such as:

-   Rounded artwork cards.
-   Horizontal carousels.
-   Compact track rows.
-   Persistent playback controls.
-   Familiar search interactions.
-   Bottom-sheet menus.
-   Context menus.
-   Playlist layouts.
-   Full-screen artwork.
-   Queue and playback controls.

Spot's identity should come from its terminology, local-first features,
Song Space, Smart Sort, PlayCards and themes.

------------------------------------------------------------------------

# 5. Themes

Spot will have two distinct visual themes.

## 5.1 Spot Music --- Primary Theme

**Direction:** Dark, immersive and musical.

-   Black and deep charcoal surfaces.
-   Green accent color.
-   White primary typography.
-   Muted secondary text.
-   Artwork-focused layouts.
-   Subtle shadows and depth.
-   Smooth transitions.

The visual reference is Spotify's dark Android interface.

## 5.2 Spot Studio --- Secondary Theme

**Direction:** Clean, editorial and professional.

Inspired by the clean and professional visual language of the Nandi
Studio CMS reference.

-   White and light-grey surfaces.
-   Muted accent colors.
-   Dark typography.
-   Subtle borders.
-   Structured layouts.
-   Clean cards.
-   Professional information hierarchy.

## 5.3 Theme Rules

Both themes must share the same:

-   Functionality.
-   Data.
-   Navigation.
-   Components.
-   Playback engine.
-   Library.
-   Settings.
-   Smart Sort behavior.

Only the visual presentation changes.

Spot Studio is not a separate application or a different mode of
operation.

The theme must be switchable through Settings and persist after
restarting Spot.

------------------------------------------------------------------------

# 6. Main Application Navigation

The intended navigation is based on Spotify's bottom-navigation pattern.

The discussed navigation contains:

1.  Home.
2.  Search.
3.  Your Library.
4.  Center `+` action.
5.  Settings.

The player is global and can be opened from anywhere.

## 6.1 Transparent Navigation Background

The bottom navigation background should be completely transparent,
matching the Spotify Android experience.

The navigation should not look like a separate opaque black or grey
container.

Instead:

-   The page content should visually continue behind the navigation.
-   Navigation icons should float above the content.
-   Labels should remain readable.
-   The active destination should have a clear visual state.
-   Any readability scrim should be extremely subtle and adaptive.

The desired visual effect is the Spotify Android experience, not a
conventional fixed navigation bar.

## 6.2 Navigation Icons

  Destination    Icon concept
  -------------- ----------------------
  Home           House
  Search         Magnifying glass
  Your Library   Library / collection
  `+`            Plus
  Settings       Gear

The active item should use high-contrast iconography and typography
without requiring an oversized filled pill.

## 6.3 Center Plus Action

The center `+` button is an action launcher.

When tapped, it should open a bottom sheet containing:

-   **Add Music:** Select individual music files.
-   **Import Folder:** Scan and import an entire folder.
-   **Create PlayCard:** Create a new music collection.
-   **Smart Sort:** Organize music automatically.

The default behavior should be opening this action sheet. A future
setting can allow the user to assign a specific action to the center
button.

------------------------------------------------------------------------

# 7. Home Screen

The Home screen is the primary entry point into Spot.

It should prioritize quick access to music rather than exposing every
library category immediately.

## 7.1 Header

The header should contain:

-   Profile pill or avatar.
-   Greeting.
-   Notifications or relevant actions if implemented.
-   Search access.

The design should remain compact and consistent with Spotify.

## 7.2 Profile Pill

The profile area provides access to the user's local Spot profile.

The profile can contain:

-   Display name.
-   Profile picture.
-   Basic application information.
-   Song Space shortcut.
-   Relevant profile preferences.

The profile is local and does not require account registration.

## 7.3 Search Pill

The Home screen should contain a prominent search pill.

When the user scrolls, the search pill should collapse into a compact
search control near the top-right area. This avoids consuming
unnecessary screen space.

## 7.4 Home Content Hierarchy

The intended Home sections are:

1.  Recently Played.
2.  Recently Added.
3.  PlayCards.
4.  Artists.
5.  Albums.
6.  Other relevant music collections.

The exact section visibility and order can be refined through
implementation.

### Recently Played

Shows recently played tracks, albums and collections.

### Recently Added

Shows music that has recently entered the library.

### PlayCards

Provides quick access to personal playlists and collections.

### Artists

Shows artists available in the local music library.

### Albums

Shows available albums using artwork-first cards.

## 7.5 Home Interactions

-   Tap artwork to play.
-   Tap a track to start playback.
-   Long press for contextual actions.
-   Open overflow menus for additional actions.
-   Horizontal scrolling for carousels.
-   Smooth transitions between sections.
-   Persistent mini-player when music is playing.

------------------------------------------------------------------------

# 8. Search

Search should provide fast access to the entire local music library.

The search experience should be familiar to Spotify users.

Searchable categories should include:

-   Songs.
-   Artists.
-   Albums.
-   PlayCards.
-   Genres.
-   Folders.

Search should work against Spot's indexed local database rather than
repeatedly scanning the entire filesystem. This is important for
performance, especially when the user has thousands of music files.

Search should also provide useful empty states and no-results feedback.

------------------------------------------------------------------------

# 9. Your Library

Your Library is the complete music collection available to Spot.

It should provide access to:

-   Songs.
-   Albums.
-   Artists.
-   Genres.
-   Folders.
-   PlayCards.
-   Downloaded/local music.

The user should be able to switch between two primary presentation
styles.

## 9.1 List View

Compact and information-oriented.

## 9.2 Grid View

Artwork-focused and visual.

The selected view should be remembered.

## 9.3 Library Actions

Users should be able to:

-   Play a track.
-   Add it to the queue.
-   Add it to a PlayCard.
-   Edit metadata.
-   Move files.
-   Delete files with confirmation.
-   View file information.
-   Sort and filter the collection.

------------------------------------------------------------------------

# 10. Mini Player

The Mini Player is a global component and one of the most important
persistent UI elements.

It should appear whenever a track is playing or playback is paused with
an active session.

It should remain accessible across the primary screens.

## 10.1 Layout

The mini-player should contain:

-   Album artwork.
-   Track title.
-   Artist name.
-   Playback progress.
-   Play/Pause.
-   Next track.
-   Optional output-device control.
-   Optional add-to-PlayCard action.

The design should be compact and closely resemble Spotify's mini-player.

## 10.2 Interaction

-   Tap the main player area to open the Full Player.
-   Tap Play/Pause to control playback.
-   Tap Next to skip.
-   Swipe gestures can dismiss or otherwise interact with it where
    appropriate.
-   Playback should continue when navigating between screens.

The mini-player should sit above the transparent navigation layer.

``` text
Screen content
      |
      v
Mini Player
      |
      v
Transparent Bottom Navigation
      |
      v
Android System Navigation
```

------------------------------------------------------------------------

# 11. Full Player

The Full Player should be one of Spot's most polished screens.

Its primary visual inspiration is Spotify's full-screen Android player.

## 11.1 Player Layout

The screen should contain:

1.  Top navigation and dismissal.
2.  Current playback context.
3.  Album artwork.
4.  Track title.
5.  Artist name.
6.  Add-to-PlayCard action.
7.  Seek bar.
8.  Elapsed time.
9.  Total duration.
10. Playback controls.
11. Shuffle.
12. Previous.
13. Play/Pause.
14. Next.
15. Repeat.
16. Audio output.
17. Queue access.
18. Lyrics section.
19. Credits section.
20. Technical track information.

The exact placement should preserve Spotify's visual hierarchy.

## 11.2 Artwork

Album artwork should be prominent and properly scaled.

The artwork should be:

-   Square.
-   High quality where available.
-   Properly cropped.
-   Cached for performance.
-   Extracted from embedded metadata when available.
-   Supported by fallback artwork when missing.

## 11.3 Dynamic Player Background

An additional visual idea is to derive the player background from the
current album artwork.

The interface may use:

-   Artwork-derived colors.
-   Darkened gradients.
-   Subtle color transitions.
-   Soft background blending.

This should remain restrained and must not reduce text or control
visibility.

## 11.4 Playback Controls

The player must support:

-   Play.
-   Pause.
-   Previous.
-   Next.
-   Seek.
-   Shuffle.
-   Repeat.
-   Queue management.

It should also handle interruptions and audio-focus changes properly.

## 11.5 Queue

The Queue should show:

-   Currently playing track.
-   Upcoming tracks.
-   Previous tracks where appropriate.
-   Track artwork.
-   Track title.
-   Artist.

Users should be able to:

-   Reorder tracks.
-   Remove tracks.
-   Add tracks.
-   Clear the queue.
-   Play a selected track.

## 11.6 Lyrics

The Full Player should include a lyrics section.

Possible support:

-   Embedded lyrics.
-   LRC files.
-   Synchronized lyrics where timestamps are available.
-   Static lyrics.

Lyrics should not be mandatory for playback.

## 11.7 Credits and Track Information

The player can provide a collapsible information area containing:

-   Artist.
-   Album.
-   Composer.
-   Other available credits.
-   Genre.
-   Release year.
-   Track number.
-   File location.
-   File size.
-   Audio format.
-   Bitrate.
-   Sample rate.
-   Bit depth.

Information should only be displayed when it is actually available.

------------------------------------------------------------------------

# 12. Android System-Level Playback

The user specifically wants Spot to offer the same kind of system-level
playback experience as Spotify.

Spot must not limit playback controls to its own application.

## 12.1 Home-Screen Media Widget / Media Card

When Spot is playing music, Android should be able to display its active
media session in supported system interfaces.

Depending on the Android version and launcher, this can include:

-   Home-screen media controls.
-   System media player.
-   Lock-screen playback controls.
-   Notification media controls.
-   Quick settings media controls.
-   Bluetooth playback controls.

The appearance and exact location are controlled partly by Android and
the device manufacturer, not entirely by Spot.

## 12.2 Required Functionality

The system media interface should provide:

-   Album artwork.
-   Track title.
-   Artist name.
-   Play/Pause.
-   Previous track.
-   Next track.
-   Seek where supported.
-   Output information where supported.

Spot should expose a proper Android MediaSession and media notification.

## 12.3 External Playback Control

Playback should continue even when:

-   The user exits Spot.
-   The screen turns off.
-   The user opens another application.
-   The user navigates to the Android home screen.

Additional controls should work through supported:

-   Bluetooth headphones.
-   Headsets.
-   Car audio systems.
-   Hardware media buttons.

**Technical distinction:** Spot supplies the media session, metadata and
playback actions. Android and the device launcher decide how to render
the system media interface.

------------------------------------------------------------------------

# 13. Smart Sort

Smart Sort is one of the most important features separating Spot from a
conventional offline music player.

The feature takes inspiration from the music-file scanning and
organization concepts of the separate project Mage. Spot must implement
its own independent sorting system.

## 13.1 Purpose

Smart Sort should identify music files, extract available metadata,
detect duplicates and propose an organized directory structure.

The goal is to eliminate the need to manually organize hundreds or
thousands of music files.

## 13.2 Basic Workflow

``` text
Choose music source
       |
       v
Scan files
       |
       v
Extract metadata
       |
       v
Normalize metadata
       |
       v
Generate organization plan
       |
       v
Detect duplicates
       |
       v
Show preview
       |
       v
User confirmation
       |
       v
Execute organization
       |
       v
Verify and record
```

### Step 1 --- Choose Music Source

Select files or folders to import into Song Space.

### Step 2 --- Scan Files

Detect supported audio files and inspect their metadata.

### Step 3 --- Extract Metadata

Read title, artist, album, artwork, format and other available
information.

### Step 4 --- Normalize Metadata

Handle inconsistent names, missing information and variations.

### Step 5 --- Generate Organization Plan

Determine suitable artist and album folders.

### Step 6 --- Detect Duplicates

Identify potential duplicate files.

### Step 7 --- Preview

Let the user inspect the proposed changes.

### Step 8 --- Execute Organization

Perform approved file operations.

### Step 9 --- Verify and Record

Confirm destination files and update the library database.

## 13.3 Proposed Directory Structure

An example of the intended organization:

``` text
Song Space/
│
├── Alan Walker/
│   ├── Different World/
│   │   ├── Faded.flac
│   │   ├── Alone.mp3
│   │   └── Sing Me To Sleep.mp3
│   │
│   └── World of Walker/
│       ├── Sorry.mp3
│       └── The Drum.flac
│
├── Music Vibe/
│   ├── 4AM/
│   │   ├── Track 01.wav
│   │   └── Track 02.flac
│   │
│   └── Singles/
│       └── Ark.mp3
│
├── Unknown Artist/
│   └── Unknown Album/
│       └── music123.mp3
│
└── Other/
```

This is an illustrative directory structure, not a finalized mandatory
sorting template.

The user should be able to configure organization rules.

## 13.4 Metadata Extraction

  Metadata       Purpose
  -------------- ------------------------
  Title          Track naming
  Artist         Artist folder
  Album          Album folder
  Album Artist   Album grouping
  Genre          Library categorization
  Year           Release information
  Track Number   Track ordering
  Artwork        Album artwork
  Duration       Playback information
  Format         File identification
  Bitrate        Technical information
  Sample Rate    Technical information
  Bit Depth      Technical information

Metadata should be extracted from the actual file wherever possible.

## 13.5 Missing Metadata

Not all music files contain complete metadata.

Smart Sort should not blindly invent missing information.

Example:

``` text
Input:
music123.mp3

Available:
Title: Unknown
Artist: Unknown
Album: Unknown

Suggested:
Unknown Artist/
    Unknown Album/
        music123.mp3
```

The user should be able to correct information before organizing the
file.

## 13.6 Confidence Levels

Smart Sort should distinguish between reliable metadata and uncertain
identification.

An example confidence model:

-   **High confidence:** Metadata clearly identifies the artist and
    album.
-   **Medium confidence:** Some information comes from filename
    interpretation.
-   **Low confidence:** Insufficient information to identify the correct
    destination.

These confidence levels should influence how much user confirmation is
required. The exact confidence scoring algorithm remains an
implementation decision.

## 13.7 Duplicate Detection

Duplicate detection is an essential part of Smart Sort.

The system should identify:

-   Exact duplicate files.
-   Same tracks with different filenames.
-   Potentially identical audio files with different metadata.
-   Similar files that require manual inspection.

File hashes and audio metadata can help identify duplicates.

However, different versions, remasters, edits and encodings should not
automatically be treated as identical.

The user must retain control over what gets deleted or retained.

## 13.8 Move Versus Copy

Smart Sort must distinguish between two operations.

-   **Move:** The original file is relocated into Song Space.
-   **Copy:** A duplicate is created inside Song Space while the
    original remains in place.

The user should be able to choose the desired behavior.

A preview should clearly communicate what will happen to the original
file.

## 13.9 Preview Screen

Before executing Smart Sort, the user should see the proposed changes.

Example:

  Original                 Destination
  ------------------------ -------------------------------------------
  Downloads/Faded.mp3      Alan Walker/Different World/Faded.mp3
  Music/track2.wav         Music Vibe/4AM/Track 02.wav
  Downloads/music123.mp3   Unknown Artist/Unknown Album/music123.mp3

The preview should allow users to:

-   Inspect changes.
-   Exclude selected files.
-   Edit destination folders.
-   Resolve duplicates.
-   Correct metadata.
-   Confirm the operation.

## 13.10 File-Operation Safety

Smart Sort should never perform uncontrolled destructive operations.

Recommended workflow:

``` text
Generate Plan
     |
     v
Validate Files
     |
     v
Show Preview
     |
     v
User Confirmation
     |
     v
Execute Move/Copy
     |
     v
Verify Destination
     |
     v
Update Database
     |
     v
Save Transaction History
```

Additional requirements:

-   Failed operations must not leave incorrect database entries.
-   Interrupted operations should be recoverable where possible.
-   The original file should not be deleted before destination
    verification.
-   Destructive operations must require confirmation.
-   Operation history should be available.
-   Undo should be supported where technically possible.

## 13.11 Smart Sort Settings

Smart Sort should have its own Settings section.

Potential options:

-   Default organization pattern.
-   Move or copy preference.
-   Duplicate handling.
-   Missing metadata handling.
-   Automatic scanning.
-   Organization preview.
-   Folder naming rules.
-   File naming rules.
-   Unknown artist handling.
-   Automatic organization mode.

Automatic organization should be introduced carefully and should not
bypass safety protections.

------------------------------------------------------------------------

# 14. Custom Audio-Format Pill Badges

This was an additional UI requirement.

Spot should have custom pill badges for different audio formats.

Rather than displaying file extensions as plain text, Spot should use a
dedicated reusable badge component.

## 14.1 Supported Format Examples

Initial examples discussed:

-   FLAC.
-   MP3.
-   WAV.
-   OPUS.
-   AAC.
-   ALAC.
-   AIFF.
-   OGG.

The final supported-format registry is still to be established.

## 14.2 Badge Appearance

  Property     Direction
  ------------ -------------------------
  Shape        Fully rounded pill
  Height       Approximately 20--24 dp
  Typography   10--12 sp
  Weight       Semibold
  Label        Uppercase extension
  Background   Muted tinted surface
  Text         Format-specific accent
  Animation    Subtle fade or scale

Badges should be small and visually restrained. They should not compete
with album artwork or track titles.

## 14.3 Badge Placement

  Screen         Placement
  -------------- ------------------------
  Home           Track card metadata
  Search         Track results
  Your Library   Track rows
  Album screen   Track list
  Full Player    Near track information
  Song Space     File listing
  Smart Sort     File preview
  File details   Technical information

The badges should be most visible in Song Space and Smart Sort, where
technical file information is particularly relevant.

## 14.4 Format Versus Technical Information

Format and audio properties should be treated as different pieces of
information.

Example:

``` text
[ FLAC ]  24-bit · 96 kHz
```

Here:

-   `FLAC` identifies the audio format.
-   `24-bit` identifies bit depth.
-   `96 kHz` identifies sample rate.

Other properties can include bitrate and file size.

A format badge must not automatically imply that a file is
high-resolution or lossless. The actual technical properties must be
verified.

## 14.5 Reusable Component

The implementation should use a shared component conceptually named:

`AudioFormatBadge`

It should support:

-   Format identification.
-   Theme-aware styling.
-   Consistent dimensions.
-   Accessibility labels.
-   Optional technical metadata.
-   Reusable presentation across the entire application.

The same component should work in Spot Music and Spot Studio.

------------------------------------------------------------------------

# 15. Settings

Settings should be organized into clear categories, using a familiar
Spotify-style layout.

## 15.1 Local Profile

-   Display name.
-   Profile picture.

## 15.2 Library & Storage

Controls for:

-   Song Space location.
-   Library scanning.
-   Music import.
-   Storage permissions.
-   Library management.
-   Organization settings.

## 15.3 Playback

Controls for:

-   Autoplay behavior if supported.
-   Shuffle and repeat preferences.
-   Resume playback.
-   Queue behavior.
-   Audio focus.
-   Background playback.

## 15.4 Appearance

Controls for:

-   Spot Music.
-   Spot Studio.
-   Theme switching.
-   Artwork-related visual effects.
-   Dynamic player background.
-   Appearance preferences.

## 15.5 Audio

Controls for supported audio-related features.

An equalizer, audio output controls and advanced audio settings may be
added according to the playback implementation and device capabilities.

## 15.6 Smart Sort

Controls for:

-   Folder structure.
-   Naming patterns.
-   Duplicate handling.
-   Move/copy preference.
-   Metadata handling.
-   Automatic scanning.
-   Organization confirmation.

## 15.7 Backup & Restore

This section can eventually provide:

-   Library database export.
-   PlayCard backup.
-   User settings backup.
-   Restore functionality.
-   Organization history backup.

Music-file backup and library-metadata backup should be treated
separately.

## 15.8 Interface

Controls for:

-   Navigation preferences.
-   Search behavior.
-   List/grid preferences.
-   Animation preferences.
-   Display density.
-   Badge visibility.

## 15.9 About

Contains:

-   Application version.
-   Build information.
-   Open-source licenses.
-   Diagnostics.
-   Relevant application information.

------------------------------------------------------------------------

# 16. Onboarding

The first-run experience should be simple, visually polished and short.

It should introduce Spot without overwhelming the user.

The discussed onboarding sequence consists of four primary stages.

## Screen 1 --- Welcome

Introduce Spot and its purpose.

Suggested message:

*Your music. Your device. Nothing else.*

A clear Get Started button.

## Screen 2 --- Profile

Let the user select a profile picture and enter a display name.

No account registration.

## Screen 3 --- Song Space

Let the user select the primary music workspace.

Explain why Spot needs access to this location.

## Screen 4 --- Initial Scan

Scan the selected workspace, identify music files, extract metadata and
prepare the library.

## Onboarding Completion

After the initial scan, Spot should open Home.

The application should remember the onboarding state so the user is not
repeatedly asked to configure everything.

If the selected Song Space becomes inaccessible, Spot should provide a
recovery flow.

------------------------------------------------------------------------

# 17. Empty, Loading and Error States

These are important parts of the UX, not optional finishing touches.

## 17.1 Empty States

  -----------------------------------------------------------------------
  Situation                           Expected experience
  ----------------------------------- -----------------------------------
  No music                            Explain how to import music

  No PlayCards                        Offer Create PlayCard

  No search results                   Show a clear no-results message

  No artwork                          Use fallback artwork

  No Song Space                       Offer workspace selection

  Missing metadata                    Show available information without
                                      inventing values
  -----------------------------------------------------------------------

## 17.2 Loading States

Loading states should be appropriate for:

-   Initial scan.
-   Metadata extraction.
-   Artwork extraction.
-   Search.
-   Smart Sort preview.
-   Large library loading.
-   Database initialization.

Avoid unnecessarily blocking the entire application during background
work.

## 17.3 Error States

Errors should explain:

-   What failed.
-   Which operation failed.
-   Whether the user's files are safe.
-   Whether the operation can be retried.
-   Whether manual intervention is required.

For example, a failed file move should not silently update the library
as though the move succeeded.

------------------------------------------------------------------------

# 18. Gestures and Interaction Design

Spot should use familiar touch interactions.

  Interaction        Expected action
  ------------------ ---------------------------------------
  Tap track          Play track
  Long press track   Contextual actions
  Tap artwork        Open relevant item
  Tap mini-player    Expand Full Player
  Swipe carousels    Browse horizontally
  Swipe player       Dismiss or navigate where appropriate
  Tap overflow       Open additional actions
  Tap search pill    Open Search

Additional interactions:

-   Bottom sheets for quick actions.
-   Animated mini-player expansion.
-   Search-pill collapse and expansion.
-   Smooth transitions between screens.
-   Artwork transitions.
-   Subtle haptic feedback.

Gestures should be consistent and should not interfere with normal
Android navigation.

------------------------------------------------------------------------

# 19. Motion and Visual Polish

The visual experience should feel fluid and premium.

Recommended motion:

-   Spring-based transitions.
-   Shared-element artwork transitions.
-   Mini Player expansion.
-   Search collapse/expansion.
-   Bottom-sheet animations.
-   Progress-bar animations.
-   Subtle button scale effects.
-   Smooth theme transitions.

Motion should communicate state changes, not exist merely for
decoration.

Animations should also respect Android accessibility settings and
reduced-motion preferences.

## 19.1 Glass and Blur

Subtle glass effects may be used for selected surfaces, but they should
not turn Spot into a cyberpunk interface.

The application should maintain Spotify's relatively restrained visual
language.

Use blur and translucent surfaces only when they improve hierarchy or
depth.

------------------------------------------------------------------------

# 20. Android-Specific Design

Spot is an Android application, so its UI should integrate properly with
Android system behavior.

## Status Bar

-   Respect system insets.
-   Match status-bar icon contrast to the current theme.
-   Avoid overlapping important content.

## Navigation Area

-   Respect gesture navigation.
-   Support appropriate edge-to-edge rendering.
-   Avoid placing controls inside system gesture areas.

## Landscape and Tablets

The UI should adapt to:

-   Portrait phones.
-   Landscape phones.
-   Tablets.
-   Larger displays.

The experience should remain coherent across different screen sizes.

------------------------------------------------------------------------

# 21. Technical Architecture

The intended architecture separates the UI from the music library,
storage operations, sorting engine and playback engine.

The core architectural principle is:

``` text
UI
 |
 v
ViewModel
 |
 v
Domain Use Cases
 |
 v
Repositories
 |
 v
Local Engines
```

This separation is important because Spot should remain maintainable as
the number of features increases.

## 21.1 Recommended Technology Stack

  Area                  Technology
  --------------------- -------------------------------
  Language              Kotlin
  UI                    Jetpack Compose
  UI foundation         Material 3, customized
  Navigation            Navigation Compose
  State                 ViewModel + StateFlow
  Async work            Kotlin Coroutines
  Database              Room
  Preferences           DataStore
  File access           Storage Access Framework
  Music playback        Android Media3
  System controls       MediaSession
  Background playback   Media playback service
  Deferred jobs         WorkManager where appropriate
  Artwork loading       Coil or equivalent

These are the documented architectural recommendations, not a claim that
every dependency has already been implemented.

## 21.2 Main Architectural Layers

### Presentation Layer

Responsible for:

-   Compose screens.
-   Navigation.
-   UI state.
-   User interactions.
-   Animations.
-   Theme presentation.

It must not directly manipulate music files, parse metadata or execute
database queries.

### Domain Layer

Responsible for:

-   ImportMusic.
-   ScanSongSpace.
-   SmartSort.
-   MoveTrack.
-   UndoOrganization.
-   SearchLibrary.
-   CreatePlayCard.
-   AddToQueue.
-   PlayTrack.
-   UpdateSettings.

The domain layer should contain testable application behavior.

### Data Layer

Responsible for:

-   Room.
-   DataStore.
-   File access.
-   Metadata extraction.
-   Storage operations.
-   Playback repository.
-   Library repository.

------------------------------------------------------------------------

# 22. Song Space Technical Implementation

Song Space must work with Android's storage permission model.

The recommended approach is Android's Storage Access Framework.

The basic flow:

``` text
User selects folder
       |
       v
Android folder picker
       |
       v
Receive directory tree URI
       |
       v
Persist access permission
       |
       v
Save Song Space configuration
       |
       v
Start scanning
```

Spot should not assume that every Android storage location is available
through a normal filesystem path.

The selected directory reference and its persisted permissions should be
managed by the storage layer.

Song Space should store:

-   Selected directory URI.
-   Display name.
-   Setup state.
-   Last scan timestamp.
-   Organization preferences.

------------------------------------------------------------------------

# 23. Local Database

Room is the proposed database for Spot's indexed music library.

The database should represent:

-   Tracks.
-   Artists.
-   Albums.
-   PlayCards.
-   PlayCard-track relationships.
-   Playback history.
-   Smart Sort transactions.

Suggested entities:

``` text
TrackEntity
ArtistEntity
AlbumEntity
PlayCardEntity
PlayCardTrackEntity
PlaybackHistoryEntity
SortTransactionEntity
```

The database should provide fast access to library information.

The filesystem remains the source of the actual music files, while Room
stores their indexed metadata and application relationships.

Spot should reconcile database records with storage when files are
moved, deleted or become inaccessible.

------------------------------------------------------------------------

# 24. Suggested Project Structure

The intended Kotlin project structure is:

``` text
Spot/
│
├── app/
│   └── src/main/
│       ├── AndroidManifest.xml
│       └── kotlin/com/spot/
│
├── core/
│   ├── common/
│   ├── database/
│   ├── datastore/
│   ├── storage/
│   ├── metadata/
│   ├── sorting/
│   ├── playback/
│   └── design/
│
├── feature/
│   ├── onboarding/
│   ├── home/
│   ├── library/
│   ├── playcards/
│   ├── player/
│   ├── search/
│   ├── smartsort/
│   └── settings/
│
└── docs/
    ├── PRD.md
    ├── ARCHITECTURE.md
    ├── FILE_STRUCTURE.md
    └── DEVELOPMENT_PLAN.md
```

## 24.1 Package Responsibilities

  Package       Responsibility
  ------------- -------------------------------------
  `common`      Shared utilities and error handling
  `database`    Room entities, DAOs and migrations
  `datastore`   Application settings and profile
  `storage`     Song Space and filesystem access
  `metadata`    Metadata and artwork extraction
  `sorting`     Smart Sort engine
  `playback`    Media3 and MediaSession
  `design`      Shared components and themes
  `feature`     User-facing screens and workflows

A modular architecture is recommended, although an initial single-module
prototype is acceptable if its package boundaries remain clean.

------------------------------------------------------------------------

# 25. Shared UI Component System

Spot should have reusable components rather than independently
implementing the same visual elements on every screen.

Recommended components:

  Component              Purpose
  ---------------------- -------------------------
  `SpotSearchPill`       Search input
  `ProfilePill`          User profile
  `ArtworkCard`          Album and track artwork
  `TrackRow`             Music list item
  `AlbumCard`            Album presentation
  `ArtistCard`           Artist presentation
  `PlayCard`             Playlist presentation
  `MiniPlayer`           Persistent playback
  `FullPlayer`           Full-screen playback
  `BottomNavigation`     Main navigation
  `CenterActionButton`   Add/create actions
  `AudioFormatBadge`     Audio-format indicator

## 25.1 Theme Components

``` text
design/
├── SpotTheme.kt
├── SpotMusicTheme.kt
├── SpotStudioTheme.kt
├── SpotColors.kt
├── SpotTypography.kt
├── SpotShapes.kt
├── SpotDimensions.kt
│
└── components/
    ├── ArtworkCard.kt
    ├── TrackRow.kt
    ├── MiniPlayer.kt
    ├── FullPlayer.kt
    ├── AudioFormatBadge.kt
    └── ...
```

The component system should ensure that a single design improvement
propagates consistently throughout the application.

------------------------------------------------------------------------

# 26. Development Roadmap

The development process should follow functional dependencies rather
than simply implementing screens in visual order.

## Phase 0 --- Product Specification

-   Finalize terminology.
-   Finalize navigation.
-   Define Song Space behavior.
-   Define Smart Sort rules.
-   Establish design tokens.
-   Define database schema.

## Phase 1 --- Android Foundation

-   Create Kotlin project.
-   Configure Compose.
-   Set up architecture.
-   Configure Room and DataStore.
-   Integrate Media3.
-   Establish navigation and themes.

## Phase 2 --- Onboarding and Song Space

-   Welcome screen.
-   Profile setup.
-   Workspace selection.
-   Storage permissions.
-   Initial scan state.

## Phase 3 --- Scanner and Database

-   Recursive scanning.
-   Audio-file detection.
-   Metadata extraction.
-   Artwork extraction.
-   Metadata normalization.
-   Database indexing.

## Phase 4 --- Smart Sort

-   Destination planning.
-   Folder rules.
-   Duplicate detection.
-   Metadata handling.
-   Preview interface.
-   Safe move/copy.
-   Transaction history.
-   Undo.

## Phase 5 --- Playback Engine

-   Media3.
-   Playback service.
-   Queue.
-   Seek.
-   Shuffle and repeat.
-   MediaSession.
-   Notification.
-   Lock-screen controls.
-   Bluetooth integration.

## Phase 6 --- Library and Search

-   Songs.
-   Albums.
-   Artists.
-   Genres.
-   Folders.
-   Search.
-   List/grid views.

## Phase 7 --- PlayCards

-   Creation.
-   Editing.
-   Reordering.
-   Artwork.
-   Playlist management.

## Phase 8 --- Home

-   Profile pill.
-   Search pill.
-   Recently Played.
-   Recently Added.
-   Carousels.
-   Mini Player.

## Phase 9 --- Full Player

-   Artwork.
-   Controls.
-   Queue.
-   Lyrics.
-   Credits.
-   Technical metadata.
-   Dynamic background.

## Phase 10 --- Settings

-   Playback.
-   Library.
-   Appearance.
-   Audio.
-   Smart Sort.
-   Backup.
-   Interface.

## Phase 11 --- Spot Studio

-   Light theme.
-   Shared component adaptation.
-   Theme switching.
-   Persistence.
-   Visual QA.

## Phase 12 --- Automation

-   Song Space monitoring.
-   New music detection.
-   Optional automatic organization.
-   Background reconciliation.

## Phase 13 --- Testing and Hardening

-   Large libraries.
-   Storage permissions.
-   Interrupted operations.
-   Playback recovery.
-   Bluetooth edge cases.
-   Accessibility.
-   Performance.

## Phase 14 --- Release

-   App icon.
-   Splash screen.
-   Release build.
-   Privacy review.
-   Diagnostics.
-   Documentation.

## 26.1 MVP Completion Criteria

The first usable version should support:

-   [ ] Onboarding.
-   [ ] Song Space.
-   [ ] Music importing.
-   [ ] Music scanning.
-   [ ] Metadata extraction.
-   [ ] Basic Smart Sort.
-   [ ] Duplicate detection.
-   [ ] Safe file organization.
-   [ ] Your Library.
-   [ ] Search.
-   [ ] PlayCards.
-   [ ] Full Player.
-   [ ] Background playback.
-   [ ] Android system playback controls.
-   [ ] Spot Music theme.

Spot Studio, advanced lyrics, advanced sorting and automatic monitoring
can follow after the core experience works reliably.

------------------------------------------------------------------------

# 27. Non-Negotiable Product Requirements

These are the rules that should guide future development.

  -----------------------------------------------------------------------
  ID                                  Requirement
  ----------------------------------- -----------------------------------
  SP-01                               Spot is an independent application.

  SP-02                               Spot is local-first and
                                      offline-capable.

  SP-03                               Song Space is user-controlled.

  SP-04                               Smart Sort must be safe and
                                      previewable.

  SP-05                               Playback must continue outside the
                                      app.

  SP-06                               Android MediaSession integration is
                                      required.

  SP-07                               The interface should closely follow
                                      Spotify's Android UX.

  SP-08                               Bottom navigation must be
                                      transparent.

  SP-09                               Mini Player must remain globally
                                      accessible.

  SP-10                               Spot Music and Spot Studio share
                                      functionality.

  SP-11                               PlayCards replace conventional
                                      playlist terminology.

  SP-12                               Song Space replaces conventional
                                      workspace terminology.

  SP-13                               Audio-format pills must be reusable
                                      components.

  SP-14                               UI must not directly manipulate
                                      music files.

  SP-15                               Files must not be destructively
                                      modified without appropriate
                                      safeguards.

  SP-16                               Library browsing and search should
                                      use indexed data.

  SP-17                               Missing metadata must not be
                                      fabricated.

  SP-18                               Playback and storage logic must
                                      remain separate.
  -----------------------------------------------------------------------

------------------------------------------------------------------------

# 28. Important Design Decisions and Distinctions

## 28.1 Spotify Similarity Versus Spot Identity

The goal is to reproduce Spotify's familiar interaction patterns and
overall visual experience.

Spot should not introduce an entirely different navigation system just
to appear unique.

Its unique identity should come from its features and terminology rather
than unnecessary UI experimentation.

## 28.2 Local-First Does Not Mean File-Manager-First

Even though Spot manages files, the user should primarily experience it
as a music player.

Smart Sort and Song Space should be powerful underneath, but they should
not overwhelm everyday listening.

## 28.3 Technical Information Should Not Clutter Playback

Audio format badges are useful, but the Home screen and Player should
remain artwork-first.

More detailed information belongs in expandable technical-information
areas and Song Space.

## 28.4 Smart Sort Must Never Become Unpredictable

The user should understand where files are going and what is happening
to their originals.

Automatic sorting should be transparent and recoverable.

## 28.5 Android Controls Are Part of the Product

The system media experience is not a secondary feature.

A proper local music player should work naturally with the home screen,
lock screen, notifications and supported Bluetooth controls.

------------------------------------------------------------------------

# 29. Decisions Versus Items Still Requiring Finalization

Not everything discussed has been technically finalized. The following
distinction will help avoid accidental assumptions during
implementation.

  Area                             Current status
  -------------------------------- ----------------
  Product name: Spot               Decided
  Independent project              Decided
  Song Space terminology           Decided
  PlayCards terminology            Decided
  Smart Sort concept               Decided
  Spotify-inspired Android UX      Decided
  Transparent bottom navigation    Decided
  Spot Music theme                 Decided
  Spot Studio theme                Decided
  Android system playback          Required
  Custom format badges             Decided
  Exact format color palette       To finalize
  Final sorting directory rules    To finalize
  Duplicate resolution algorithm   To finalize
  Exact audio format support       To finalize
  Equalizer implementation         To finalize
  Backup implementation            To finalize
  Automatic scanning behavior      To finalize
  Final database schema            To implement

------------------------------------------------------------------------

# 30. Existing Documentation and Design References

There are already several Spot documents and assets from the earlier
work.

## 30.1 UI/UX Design Master Plan

`SPOT_UI_UX_DESIGN_MASTER_PLAN.md`

This contains the detailed screen-by-screen design direction,
interaction patterns, component hierarchy, visual tokens, themes,
onboarding and Android system integration.

Previously generated: approximately 37 KB.

## 30.2 Previously Created Project Documentation

-   `PRD.md` --- Product requirements.
-   `ARCHITECTURE.md` --- Technical architecture.
-   `DEVELOPMENT_PLAN.md` --- Development roadmap.
-   `FILE_STRUCTURE.md` --- Project structure.
-   `README.md` --- Project introduction.

## 30.3 Design References

The reference images supplied in the conversation should remain part of
the design reference collection, particularly the Spotify Android
screenshots showing:

-   Home screen.
-   Transparent bottom navigation.
-   Android playback widget.
-   Full-screen player.
-   Library and playlist layouts.
-   The two Spot theme directions.

------------------------------------------------------------------------

# 31. Final Product Definition

## SPOT

### Your music. Your device. Nothing else.

Spot is a local-first Android music player that combines a familiar
Spotify-inspired interface with a powerful local music management
system.

It gives users control over their music through Song Space, organizes
their collection using Smart Sort, presents music through PlayCards and
delivers a polished playback experience both inside and outside the
application.

With Spot Music and Spot Studio, users can choose their preferred visual
environment without changing how the application works.

**The objective is simple: make managing and listening to locally owned
music feel as good as using Spotify.**

## Overall Development Recommendation

Prioritize Spot in three layers:

### 1. The Listening Experience

Spotify-like Home, Search, Library, Mini Player, Full Player and Android
system controls.

### 2. The Music Management Experience

Song Space, scanning, Smart Sort, metadata, duplicates and safe
organization.

### 3. The Personalization Experience

PlayCards, Spot Music, Spot Studio and custom audio-format badges.

The first layer makes Spot enjoyable to use every day. The second makes
it genuinely useful. The third gives it a recognizable identity.

**Important development rule:** Build and validate the playback and
storage foundations before spending too much time polishing the visual
interface. The application needs to be a reliable music player first,
with the visual quality to match.

------------------------------------------------------------------------

*This is a consolidated summary of the Spot discussions and existing
project direction, not a claim that every proposed feature has already
been implemented or that every technical detail has been finalized.*
