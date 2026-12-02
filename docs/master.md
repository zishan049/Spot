SPOT MOBILE
Master Product, Design & Engineering Manual
Consolidated documentation · PRD · Architecture · MVP · Design · App Flow · QA · Security · Agent Instructions
INDEX
1. Project Overview
2. README
3. Product Requirements Document (PRD)
4. MVP Scope
5. Product Context
6. Architecture
7. Design System
8. App Flow
9. Onboarding
10. User Queries & Search
11. Wireframes
12. UI Wireframes
13. Security & Privacy
14. Authentication & Authorization
15. QA & Testing
16. AGENTS.md
17. Master Implementation Prompt
18. Development Rules
19. Implementation Roadmap
20. Open Decisions & Future Considerations

01 — PROJECT OVERVIEW
1.1 What is Spot?
Spot is a native, offline-first music player for Android and iOS.

Its purpose is to provide a focused music-listening experience without the unnecessary complexity, clutter, and dependency on online services found in many modern music applications.

Spot is designed around the user's personal music library. It should make discovering, organizing, managing, and playing locally stored music feel effortless.

The application should feel modern and polished, with an interface inspired by the visual clarity of Spotify while maintaining its own identity.
1.2 Product Philosophy
Spot follows five fundamental principles:
1. Local-first: The user's music library is the centre of the application.
2. Offline-first: Core functionality must work without an internet connection.
3. Minimalism: Every screen and interaction should have a clear purpose.
4. User control: Spot must never modify a user's music files without explicit permission.
5. Native experience: Android and iOS should each feel like applications designed specifically for their platform.
1.3 Platform Strategy
Platform	Technology	UI Framework
Android	Kotlin	Jetpack Compose
iOS	Swift	SwiftUI

These are two separate native applications.

They share product requirements, design principles, domain concepts, and expected behaviour. They do not share a cross-platform UI runtime.
1.4 What Spot Is Not
Spot is not intended to be:
- A music streaming service.
- A social music platform.
- A cloud music storage service.
- A complicated digital audio workstation.
- A recommendation platform dependent on user tracking.
- A file manager disguised as a music player.
- An application that requires an account to play local music.

02 — README
2.1 Project Description
Spot Mobile is a native local music player built for people who want a clean, reliable, and enjoyable way to manage their personal music collections.

It prioritizes:
- Local music playback.
- Music library management.
- Playlists and PlayCards.
- Song Space.
- Smart sorting.
- Format identification.
- Search.
- Customizable appearance.
- Background playback.
2.2 Core Features
Feature	Description
Home	Main music discovery and navigation screen
Search	Search through locally available music
Library	Browse and manage the music collection
Player	Full-screen music playback experience
Mini Player	Persistent playback controls
Playlists	Traditional music playlists
PlayCards	Alternative playlist presentation
Song Space	Dedicated workspace for a selected track
Smart Sort	Assisted organization of music files
Format Badges	Visual identification of audio formats
Themes	Spot Music and Spot Studio
Settings	Playback, appearance, scanning and app preferences

2.3 Platform Requirements
Android
- Kotlin
- Jetpack Compose
- AndroidX Media3
- MediaSession integration
- Android Storage Access Framework where appropriate
- Room for persistent local metadata
- DataStore for application preferences
- WorkManager where background work is appropriate
iOS
- Swift
- SwiftUI
- AVFoundation
- AVAudioSession
- MediaPlayer framework for system media controls
- SwiftData or Core Data for persistent local metadata
- Background audio capabilities where supported
The exact minimum OS versions and persistence implementation should be decided during project setup.
2.4 Documentation Structure
This manual contains the complete product specification and development guidance.

The PRD defines what Spot must do.

The Architecture defines how the application should be structured.

The Design section defines how Spot should look and behave.

The App Flow defines how users navigate through the application.

The Rules section defines constraints that developers and AI agents must follow.

03 — PRODUCT REQUIREMENTS DOCUMENT
3.1 Vision
Build a native music player that makes managing and listening to personal music collections feel simple, elegant, and intentional.

Spot should be visually polished without becoming resource-heavy or unnecessarily complicated.
3.2 Target Audience
- People with locally stored music collections.
- Users who prefer offline music playback.
- Users who want greater control over their music library.
- People who appreciate minimalist interfaces.
- Users who organize their own music files.
- Music enthusiasts who care about audio formats and metadata.
3.3 Primary Goals
1. Deliver reliable local music playback.
2. Make music discovery and navigation intuitive.
3. Provide flexible playlist management.
4. Make music organization easier through Smart Sort.
5. Display useful metadata without overwhelming the interface.
6. Deliver a consistent visual identity across Android and iOS.
7. Preserve user control over local files.
8. Keep core features functional offline.
3.4 Functional Requirements
FR-01: Music Library
Spot must be able to discover and display supported local audio files.

The library should support:
- Track title.
- Artist.
- Album.
- Album artwork.
- Duration.
- File format.
- File location when accessible.
- Track metadata.
- Playback availability.
Missing metadata should not prevent a track from appearing in the library.

Where metadata is unavailable, Spot should use a reasonable fallback rather than displaying broken or empty UI.
FR-02: Playback
The player must support:
- Play.
- Pause.
- Previous track.
- Next track.
- Seek.
- Queue management.
- Repeat.
- Shuffle.
- Playback progress.
- Background playback.
- Lock-screen controls where supported.
- Audio interruption handling.
Playback must continue when the user navigates between screens.
FR-03: Search
Search must operate against the local music library.

It should support searching by:
- Track title.
- Artist.
- Album.
- Playlist.
- Available metadata.
Search should update results as the user types.
FR-04: Playlists
Users should be able to:
- Create playlists.
- Rename playlists.
- Delete playlists.
- Add tracks.
- Remove tracks.
- Reorder tracks.
- Play a playlist.
- Shuffle a playlist.
Deleting a playlist must not delete the underlying music files.
FR-05: PlayCards
PlayCards provide an alternative visual presentation for playlists.

Users should be able to switch between:
- List view.
- Card view.
Both views represent the same playlist data.

Switching views must not duplicate playlists or alter their contents.
FR-06: Song Space
Song Space is a dedicated workspace for an individual track.

It should provide a more detailed view of a selected song.

Potential information includes:
- Track title.
- Artist.
- Album.
- Artwork.
- Duration.
- Audio format.
- File information.
- Available metadata.
- Related local library information.
- Actions related to the selected track.
Song Space should be designed as a useful workspace, not simply another player screen.
FR-07: Smart Sort
Smart Sort helps users organize their music files.

It should:
1. Identify accessible music files.
2. Read available metadata.
3. Analyze file and folder information.
4. Generate a proposed organization plan.
5. Show the proposed changes.
6. Let the user review the plan.
7. Require explicit confirmation before file operations.
8. Report completed and failed operations.
Critical safety requirement: Scanning a library must never automatically move, rename, delete, or modify music files.

Smart Sort must be a separate, explicitly initiated workflow.
FR-08: Audio Format Badges
Spot should use custom pill-shaped badges to identify audio formats.

Examples:
- FLAC
- WAV
- MP3
- AAC
- ALAC
- OGG
- OPUS
- M4A
- AIFF
Badges should be compact, readable, and visually consistent.

The badge must represent the detected format, not an assumed audio-quality rating.
FR-09: Themes
Spot supports two visual themes:

Spot Music
- Dark interface.
- Immersive presentation.
- Artwork-first design.
- Minimal visual clutter.
- Green accent colour.
Spot Studio
- Light interface.
- Editorial presentation.
- Structured layout.
- Professional visual language.
- Information-dense where appropriate.
Both themes must provide the same features and functionality.
FR-10: Settings
Settings should provide access to:
- Theme selection.
- Playback preferences.
- Library scanning.
- Library permissions.
- Sorting preferences.
- Search preferences.
- Storage information.
- App information.

04 — MVP SCOPE
4.1 MVP Philosophy
The first release should focus on reliability and a polished core experience.

Avoid building advanced features before the fundamentals are stable.
4.2 Priority Classification
P0 · Required for MVP
Feature	Requirement
Local library	Discover supported music
Playback	Reliable playback
Background audio	Continue playback outside the app
Home	Main navigation and discovery
Search	Search local music
Mini Player	Persistent playback access
Full Player	Complete playback controls
Playlists	Create and manage playlists
Queue	Manage upcoming tracks
Themes	Spot Music and Spot Studio
Format badges	Identify supported formats
Settings	Essential preferences

P1 · Important
- PlayCards.
- Song Space.
- Smart Sort preview and organization.
- Advanced library filters.
- More detailed track information.
- Improved metadata handling.
- Advanced queue interactions.
P2 · Later
- Advanced library analytics.
- Additional sorting templates.
- More sophisticated metadata editing.
- Advanced audio customization.
- Additional visual customization.
- Optional integrations.
These priorities are proposed implementation guidance. They should be reviewed against the intended first-release scope before development.
4.3 MVP Acceptance Criteria
The MVP is ready for release when:
- Users can access a local music library.
- Supported files appear correctly.
- Playback works reliably.
- Background playback works within platform constraints.
- The queue works correctly.
- Playlists can be created and modified.
- Search returns accurate local results.
- Theme switching works.
- Missing metadata does not crash the app.
- Scanning does not modify original files.
- Permission denial is handled gracefully.
- The app remains usable offline.

05 — PRODUCT CONTEXT
5.1 Core Product Decisions
Decision	Direction
Product	Spot Mobile
Android	Kotlin + Jetpack Compose
iOS	Swift + SwiftUI
Architecture	Native implementation per platform
Product model	Local-first
Core playback	Offline
UI direction	Minimal, polished, artwork-first
Themes	Spot Music and Spot Studio
Playlist presentation	List and card views
Music organization	Explicit Smart Sort workflow
File safety	No silent modification

5.2 Shared Product Model
Both applications must implement the same conceptual entities.

They may use platform-specific models and persistence technologies, but their behaviour should remain consistent.
Core Entities
AudioTrack

Represents one audio file in the music library.

Suggested properties:
- id
- title
- artist
- album
- duration
- artwork reference
- file URI or platform-specific source reference
- format
- file size
- metadata availability
- date added
MusicSource

Represents an accessible location or source containing music.

Suggested properties:
- id
- display name
- source reference
- permission status
- last scanned timestamp
Playlist

Represents a user-created collection of tracks.

Suggested properties:
- id
- name
- description
- artwork reference
- track references
- creation date
- modification date
PlayCard

Represents a playlist's alternative visual presentation.

It should reference the same underlying playlist rather than creating a separate music collection.

QueueEntry

Represents one item in the playback queue.

Suggested properties:
- id
- track reference
- queue position
- playback state
ScanSession

Represents one library scanning operation.

Suggested properties:
- id
- source reference
- start time
- completion time
- scanned count
- discovered count
- skipped count
- error count
- status
SortPlan

Represents a proposed file organization operation.

Suggested properties:
- id
- source
- proposed operations
- collision information
- review status
- execution status
AppPreference

Stores local user preferences such as theme and playback settings.

06 — ARCHITECTURE
6.1 Architectural Direction
Spot should use a modular native architecture.

The Android and iOS applications should be implemented independently while following the same product specification.

Do not force both platforms into one artificial shared implementation.
6.2 High-Level Architecture
#chatgpt-mermaid-_r_2jo_{font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";font-size:16px;fill:rgb(237, 237, 237);}@keyframes edge-animation-frame{from{stroke-dashoffset:0;}}@keyframes dash{to{stroke-dashoffset:0;}}#chatgpt-mermaid-_r_2jo_ .edge-animation-slow{stroke-dasharray:9,5!important;stroke-dashoffset:900;animation:dash 50s linear infinite;stroke-linecap:round;}#chatgpt-mermaid-_r_2jo_ .edge-animation-fast{stroke-dasharray:9,5!important;stroke-dashoffset:900;animation:dash 20s linear infinite;stroke-linecap:round;}#chatgpt-mermaid-_r_2jo_ .error-icon{fill:rgb(48, 48, 48);}#chatgpt-mermaid-_r_2jo_ .error-text{fill:rgb(237, 237, 237);stroke:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2jo_ .edge-thickness-normal{stroke-width:1px;}#chatgpt-mermaid-_r_2jo_ .edge-thickness-thick{stroke-width:3.5px;}#chatgpt-mermaid-_r_2jo_ .edge-pattern-solid{stroke-dasharray:0;}#chatgpt-mermaid-_r_2jo_ .edge-thickness-invisible{stroke-width:0;fill:none;}#chatgpt-mermaid-_r_2jo_ .edge-pattern-dashed{stroke-dasharray:3;}#chatgpt-mermaid-_r_2jo_ .edge-pattern-dotted{stroke-dasharray:2;}#chatgpt-mermaid-_r_2jo_ .marker{fill:rgb(175, 175, 175);stroke:rgb(175, 175, 175);}#chatgpt-mermaid-_r_2jo_ .marker.cross{stroke:rgb(175, 175, 175);}#chatgpt-mermaid-_r_2jo_ svg{font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";font-size:16px;}#chatgpt-mermaid-_r_2jo_ p{margin:0;}#chatgpt-mermaid-_r_2jo_ .label{font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";color:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2jo_ .cluster-label text{fill:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2jo_ .cluster-label span{color:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2jo_ .cluster-label span p{background-color:transparent;}#chatgpt-mermaid-_r_2jo_ .label text,#chatgpt-mermaid-_r_2jo_ span{fill:rgb(237, 237, 237);color:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2jo_ .node rect,#chatgpt-mermaid-_r_2jo_ .node circle,#chatgpt-mermaid-_r_2jo_ .node ellipse,#chatgpt-mermaid-_r_2jo_ .node polygon,#chatgpt-mermaid-_r_2jo_ .node path{fill:rgb(9, 23, 44);stroke:rgb(31, 78, 148);stroke-width:1px;}#chatgpt-mermaid-_r_2jo_ .rough-node .label text,#chatgpt-mermaid-_r_2jo_ .node .label text,#chatgpt-mermaid-_r_2jo_ .image-shape .label,#chatgpt-mermaid-_r_2jo_ .icon-shape .label{text-anchor:middle;}#chatgpt-mermaid-_r_2jo_ .node .katex path{fill:#000;stroke:#000;stroke-width:1px;}#chatgpt-mermaid-_r_2jo_ .rough-node .label,#chatgpt-mermaid-_r_2jo_ .node .label,#chatgpt-mermaid-_r_2jo_ .image-shape .label,#chatgpt-mermaid-_r_2jo_ .icon-shape .label{text-align:center;}#chatgpt-mermaid-_r_2jo_ .node.clickable{cursor:pointer;}#chatgpt-mermaid-_r_2jo_ .root .anchor path{fill:rgb(175, 175, 175)!important;stroke-width:0;stroke:rgb(175, 175, 175);}#chatgpt-mermaid-_r_2jo_ .arrowheadPath{fill:rgb(175, 175, 175);}#chatgpt-mermaid-_r_2jo_ .edgePath .path{stroke:rgb(175, 175, 175);stroke-width:1px;}#chatgpt-mermaid-_r_2jo_ .flowchart-link{stroke:rgb(175, 175, 175);fill:none;}#chatgpt-mermaid-_r_2jo_ .edgeLabel{background-color:rgb(0, 0, 0);text-align:center;}#chatgpt-mermaid-_r_2jo_ .edgeLabel p{background-color:rgb(0, 0, 0);}#chatgpt-mermaid-_r_2jo_ .edgeLabel rect{opacity:0.5;background-color:rgb(0, 0, 0);fill:rgb(0, 0, 0);}#chatgpt-mermaid-_r_2jo_ .labelBkg{background-color:rgba(0, 0, 0, 0.5);}#chatgpt-mermaid-_r_2jo_ .cluster rect{fill:rgb(48, 48, 48);stroke:rgba(255, 255, 255, 0.15);stroke-width:1px;}#chatgpt-mermaid-_r_2jo_ .cluster text{fill:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2jo_ .cluster span{color:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2jo_ div.mermaidTooltip{position:absolute;text-align:center;max-width:200px;padding:2px;font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";font-size:12px;background:rgb(48, 48, 48);border:1px solid rgba(255, 255, 255, 0.15);border-radius:2px;pointer-events:none;z-index:100;}#chatgpt-mermaid-_r_2jo_ .flowchartTitleText{text-anchor:middle;font-size:18px;fill:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2jo_ rect.text{fill:none;stroke-width:0;}#chatgpt-mermaid-_r_2jo_ .icon-shape,#chatgpt-mermaid-_r_2jo_ .image-shape{background-color:rgb(0, 0, 0);text-align:center;}#chatgpt-mermaid-_r_2jo_ .icon-shape p,#chatgpt-mermaid-_r_2jo_ .image-shape p{background-color:rgb(0, 0, 0);padding:2px;}#chatgpt-mermaid-_r_2jo_ .icon-shape .label rect,#chatgpt-mermaid-_r_2jo_ .image-shape .label rect{opacity:0.5;background-color:rgb(0, 0, 0);fill:rgb(0, 0, 0);}#chatgpt-mermaid-_r_2jo_ .label-icon{display:inline-block;height:1em;overflow:visible;vertical-align:-0.125em;}#chatgpt-mermaid-_r_2jo_ .node .label-icon path{fill:currentColor;stroke:revert;stroke-width:revert;}#chatgpt-mermaid-_r_2jo_ .node .neo-node{stroke:rgb(31, 78, 148);}#chatgpt-mermaid-_r_2jo_ [data-look="neo"].node rect,#chatgpt-mermaid-_r_2jo_ [data-look="neo"].cluster rect,#chatgpt-mermaid-_r_2jo_ [data-look="neo"].node polygon{stroke:url(#chatgpt-mermaid-_r_2jo_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-_r_2jo_ [data-look="neo"].swimlane.cluster rect{filter:none;}#chatgpt-mermaid-_r_2jo_ [data-look="neo"].node path{stroke:url(#chatgpt-mermaid-_r_2jo_-gradient);stroke-width:1px;}#chatgpt-mermaid-_r_2jo_ [data-look="neo"].node .outer-path{filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-_r_2jo_ [data-look="neo"].node .neo-line path{stroke:rgb(31, 78, 148);filter:none;}#chatgpt-mermaid-_r_2jo_ [data-look="neo"].node circle{stroke:url(#chatgpt-mermaid-_r_2jo_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-_r_2jo_ [data-look="neo"].node circle .state-start{fill:#000000;}#chatgpt-mermaid-_r_2jo_ [data-look="neo"].icon-shape .icon{fill:url(#chatgpt-mermaid-_r_2jo_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-_r_2jo_ [data-look="neo"].icon-shape .icon-neo path{stroke:url(#chatgpt-mermaid-_r_2jo_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-_r_2jo_ .node text{font-size:14px;font-weight:600;letter-spacing:normal;fill:rgb(153, 206, 255);}#chatgpt-mermaid-_r_2jo_ .edgeLabels text{font-size:13px;font-weight:600;letter-spacing:-0.08px;fill:rgb(153, 206, 255);}#chatgpt-mermaid-_r_2jo_ .node tspan[font-weight="normal"],#chatgpt-mermaid-_r_2jo_ .edgeLabels tspan[font-weight="normal"]{font-weight:600;}#chatgpt-mermaid-_r_2jo_ .edgeLabel .label rect{opacity:1;rx:13px;ry:13px;fill:rgb(0, 14, 26);stroke:rgb(26, 62, 95);stroke-width:1px;}#chatgpt-mermaid-_r_2jo_ .node rect,#chatgpt-mermaid-_r_2jo_ .node circle,#chatgpt-mermaid-_r_2jo_ .node ellipse,#chatgpt-mermaid-_r_2jo_ .node polygon,#chatgpt-mermaid-_r_2jo_ .node path{fill:rgb(0, 40, 77);stroke:rgba(255, 255, 255, 0.1);stroke-width:1px;}#chatgpt-mermaid-_r_2jo_ .node rect{rx:16px;ry:16px;}#chatgpt-mermaid-_r_2jo_ .mermaid-decision .label-container{fill:rgb(0, 14, 26);stroke:rgb(26, 62, 95);stroke-dasharray:2,2;}#chatgpt-mermaid-_r_2jo_ .edgePaths .flowchart-link{stroke:rgb(175, 175, 175);stroke-width:1px;stroke-linecap:round;stroke-linejoin:round;}#chatgpt-mermaid-_r_2jo_ .marker{fill:rgb(175, 175, 175);stroke:rgb(175, 175, 175);}#chatgpt-mermaid-_r_2jo_ :root{--mermaid-font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";}Spot MobileAndroid ApplicationiOS ApplicationKotlinJetpack ComposeAndroid Domain LayerAndroid Data LayerMedia3 PlaybackSwiftSwiftUIiOS Domain LayeriOS Data LayerAVFoundation PlaybackShared Product BehaviourLocal Storage





6.3 Android Architecture
Recommended structure:
android/
└── app/
    └── src/main/
        ├── java/
        │   └── spot/
        │       ├── core/
        │       │   ├── common/
        │       │   ├── design/
        │       │   └── permissions/
        │       ├── data/
        │       │   ├── local/
        │       │   ├── repository/
        │       │   └── scanner/
        │       ├── domain/
        │       │   ├── model/
        │       │   ├── repository/
        │       │   └── usecase/
        │       ├── playback/
        │       ├── features/
        │       │   ├── home/
        │       │   ├── search/
        │       │   ├── library/
        │       │   ├── player/
        │       │   ├── playlists/
        │       │   ├── songspace/
        │       │   ├── smartsort/
        │       │   └── settings/
        │       └── navigation/
        └── res/


Android Technology Responsibilities
Technology	Responsibility
Kotlin	Application language
Jetpack Compose	Native UI
Media3	Audio playback
MediaSession	System playback integration
Room	Local structured data
DataStore	Preferences
SAF	User-authorized file access
WorkManager	Appropriate background work

This is a recommended baseline, not a requirement to use every library in every feature.
6.4 iOS Architecture
Recommended structure:
ios/
└── Spot/
    ├── App/
    ├── Core/
    │   ├── Design/
    │   ├── Utilities/
    │   └── Permissions/
    ├── Data/
    │   ├── Persistence/
    │   ├── Repositories/
    │   └── Scanner/
    ├── Domain/
    │   ├── Models/
    │   ├── Repositories/
    │   └── UseCases/
    ├── Playback/
    ├── Features/
    │   ├── Home/
    │   ├── Search/
    │   ├── Library/
    │   ├── Player/
    │   ├── Playlists/
    │   ├── SongSpace/
    │   ├── SmartSort/
    │   └── Settings/
    └── Navigation/


iOS Technology Responsibilities
Technology	Responsibility
Swift	Application language
SwiftUI	Native UI
AVFoundation	Audio playback
AVAudioSession	Audio session management
MediaPlayer	System media controls
SwiftData or Core Data	Local persistence
File access APIs	User-authorized file access

The persistence choice should be confirmed against the deployment target and required file-access behaviour.
6.5 Playback Architecture
Playback should be controlled by one central playback service per platform.

UI components should observe playback state rather than creating independent playback instances.
#chatgpt-mermaid-_r_2k7_{font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";font-size:16px;fill:rgb(237, 237, 237);}@keyframes edge-animation-frame{from{stroke-dashoffset:0;}}@keyframes dash{to{stroke-dashoffset:0;}}#chatgpt-mermaid-_r_2k7_ .edge-animation-slow{stroke-dasharray:9,5!important;stroke-dashoffset:900;animation:dash 50s linear infinite;stroke-linecap:round;}#chatgpt-mermaid-_r_2k7_ .edge-animation-fast{stroke-dasharray:9,5!important;stroke-dashoffset:900;animation:dash 20s linear infinite;stroke-linecap:round;}#chatgpt-mermaid-_r_2k7_ .error-icon{fill:rgb(48, 48, 48);}#chatgpt-mermaid-_r_2k7_ .error-text{fill:rgb(237, 237, 237);stroke:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2k7_ .edge-thickness-normal{stroke-width:1px;}#chatgpt-mermaid-_r_2k7_ .edge-thickness-thick{stroke-width:3.5px;}#chatgpt-mermaid-_r_2k7_ .edge-pattern-solid{stroke-dasharray:0;}#chatgpt-mermaid-_r_2k7_ .edge-thickness-invisible{stroke-width:0;fill:none;}#chatgpt-mermaid-_r_2k7_ .edge-pattern-dashed{stroke-dasharray:3;}#chatgpt-mermaid-_r_2k7_ .edge-pattern-dotted{stroke-dasharray:2;}#chatgpt-mermaid-_r_2k7_ .marker{fill:rgb(175, 175, 175);stroke:rgb(175, 175, 175);}#chatgpt-mermaid-_r_2k7_ .marker.cross{stroke:rgb(175, 175, 175);}#chatgpt-mermaid-_r_2k7_ svg{font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";font-size:16px;}#chatgpt-mermaid-_r_2k7_ p{margin:0;}#chatgpt-mermaid-_r_2k7_ .label{font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";color:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2k7_ .cluster-label text{fill:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2k7_ .cluster-label span{color:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2k7_ .cluster-label span p{background-color:transparent;}#chatgpt-mermaid-_r_2k7_ .label text,#chatgpt-mermaid-_r_2k7_ span{fill:rgb(237, 237, 237);color:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2k7_ .node rect,#chatgpt-mermaid-_r_2k7_ .node circle,#chatgpt-mermaid-_r_2k7_ .node ellipse,#chatgpt-mermaid-_r_2k7_ .node polygon,#chatgpt-mermaid-_r_2k7_ .node path{fill:rgb(9, 23, 44);stroke:rgb(31, 78, 148);stroke-width:1px;}#chatgpt-mermaid-_r_2k7_ .rough-node .label text,#chatgpt-mermaid-_r_2k7_ .node .label text,#chatgpt-mermaid-_r_2k7_ .image-shape .label,#chatgpt-mermaid-_r_2k7_ .icon-shape .label{text-anchor:middle;}#chatgpt-mermaid-_r_2k7_ .node .katex path{fill:#000;stroke:#000;stroke-width:1px;}#chatgpt-mermaid-_r_2k7_ .rough-node .label,#chatgpt-mermaid-_r_2k7_ .node .label,#chatgpt-mermaid-_r_2k7_ .image-shape .label,#chatgpt-mermaid-_r_2k7_ .icon-shape .label{text-align:center;}#chatgpt-mermaid-_r_2k7_ .node.clickable{cursor:pointer;}#chatgpt-mermaid-_r_2k7_ .root .anchor path{fill:rgb(175, 175, 175)!important;stroke-width:0;stroke:rgb(175, 175, 175);}#chatgpt-mermaid-_r_2k7_ .arrowheadPath{fill:rgb(175, 175, 175);}#chatgpt-mermaid-_r_2k7_ .edgePath .path{stroke:rgb(175, 175, 175);stroke-width:1px;}#chatgpt-mermaid-_r_2k7_ .flowchart-link{stroke:rgb(175, 175, 175);fill:none;}#chatgpt-mermaid-_r_2k7_ .edgeLabel{background-color:rgb(0, 0, 0);text-align:center;}#chatgpt-mermaid-_r_2k7_ .edgeLabel p{background-color:rgb(0, 0, 0);}#chatgpt-mermaid-_r_2k7_ .edgeLabel rect{opacity:0.5;background-color:rgb(0, 0, 0);fill:rgb(0, 0, 0);}#chatgpt-mermaid-_r_2k7_ .labelBkg{background-color:rgba(0, 0, 0, 0.5);}#chatgpt-mermaid-_r_2k7_ .cluster rect{fill:rgb(48, 48, 48);stroke:rgba(255, 255, 255, 0.15);stroke-width:1px;}#chatgpt-mermaid-_r_2k7_ .cluster text{fill:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2k7_ .cluster span{color:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2k7_ div.mermaidTooltip{position:absolute;text-align:center;max-width:200px;padding:2px;font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";font-size:12px;background:rgb(48, 48, 48);border:1px solid rgba(255, 255, 255, 0.15);border-radius:2px;pointer-events:none;z-index:100;}#chatgpt-mermaid-_r_2k7_ .flowchartTitleText{text-anchor:middle;font-size:18px;fill:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2k7_ rect.text{fill:none;stroke-width:0;}#chatgpt-mermaid-_r_2k7_ .icon-shape,#chatgpt-mermaid-_r_2k7_ .image-shape{background-color:rgb(0, 0, 0);text-align:center;}#chatgpt-mermaid-_r_2k7_ .icon-shape p,#chatgpt-mermaid-_r_2k7_ .image-shape p{background-color:rgb(0, 0, 0);padding:2px;}#chatgpt-mermaid-_r_2k7_ .icon-shape .label rect,#chatgpt-mermaid-_r_2k7_ .image-shape .label rect{opacity:0.5;background-color:rgb(0, 0, 0);fill:rgb(0, 0, 0);}#chatgpt-mermaid-_r_2k7_ .label-icon{display:inline-block;height:1em;overflow:visible;vertical-align:-0.125em;}#chatgpt-mermaid-_r_2k7_ .node .label-icon path{fill:currentColor;stroke:revert;stroke-width:revert;}#chatgpt-mermaid-_r_2k7_ .node .neo-node{stroke:rgb(31, 78, 148);}#chatgpt-mermaid-_r_2k7_ [data-look="neo"].node rect,#chatgpt-mermaid-_r_2k7_ [data-look="neo"].cluster rect,#chatgpt-mermaid-_r_2k7_ [data-look="neo"].node polygon{stroke:url(#chatgpt-mermaid-_r_2k7_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-_r_2k7_ [data-look="neo"].swimlane.cluster rect{filter:none;}#chatgpt-mermaid-_r_2k7_ [data-look="neo"].node path{stroke:url(#chatgpt-mermaid-_r_2k7_-gradient);stroke-width:1px;}#chatgpt-mermaid-_r_2k7_ [data-look="neo"].node .outer-path{filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-_r_2k7_ [data-look="neo"].node .neo-line path{stroke:rgb(31, 78, 148);filter:none;}#chatgpt-mermaid-_r_2k7_ [data-look="neo"].node circle{stroke:url(#chatgpt-mermaid-_r_2k7_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-_r_2k7_ [data-look="neo"].node circle .state-start{fill:#000000;}#chatgpt-mermaid-_r_2k7_ [data-look="neo"].icon-shape .icon{fill:url(#chatgpt-mermaid-_r_2k7_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-_r_2k7_ [data-look="neo"].icon-shape .icon-neo path{stroke:url(#chatgpt-mermaid-_r_2k7_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-_r_2k7_ .node text{font-size:14px;font-weight:600;letter-spacing:normal;fill:rgb(153, 206, 255);}#chatgpt-mermaid-_r_2k7_ .edgeLabels text{font-size:13px;font-weight:600;letter-spacing:-0.08px;fill:rgb(153, 206, 255);}#chatgpt-mermaid-_r_2k7_ .node tspan[font-weight="normal"],#chatgpt-mermaid-_r_2k7_ .edgeLabels tspan[font-weight="normal"]{font-weight:600;}#chatgpt-mermaid-_r_2k7_ .edgeLabel .label rect{opacity:1;rx:13px;ry:13px;fill:rgb(0, 14, 26);stroke:rgb(26, 62, 95);stroke-width:1px;}#chatgpt-mermaid-_r_2k7_ .node rect,#chatgpt-mermaid-_r_2k7_ .node circle,#chatgpt-mermaid-_r_2k7_ .node ellipse,#chatgpt-mermaid-_r_2k7_ .node polygon,#chatgpt-mermaid-_r_2k7_ .node path{fill:rgb(0, 40, 77);stroke:rgba(255, 255, 255, 0.1);stroke-width:1px;}#chatgpt-mermaid-_r_2k7_ .node rect{rx:16px;ry:16px;}#chatgpt-mermaid-_r_2k7_ .mermaid-decision .label-container{fill:rgb(0, 14, 26);stroke:rgb(26, 62, 95);stroke-dasharray:2,2;}#chatgpt-mermaid-_r_2k7_ .edgePaths .flowchart-link{stroke:rgb(175, 175, 175);stroke-width:1px;stroke-linecap:round;stroke-linejoin:round;}#chatgpt-mermaid-_r_2k7_ .marker{fill:rgb(175, 175, 175);stroke:rgb(175, 175, 175);}#chatgpt-mermaid-_r_2k7_ :root{--mermaid-font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";}User ActionPlayback ControllerQueue ManagerAudio EngineAudio OutputPlayback StateMini PlayerFull PlayerLock Screen





Playback States
#chatgpt-mermaid-_r_2ke_{font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";font-size:16px;fill:rgb(237, 237, 237);}@keyframes edge-animation-frame{from{stroke-dashoffset:0;}}@keyframes dash{to{stroke-dashoffset:0;}}#chatgpt-mermaid-_r_2ke_ .edge-animation-slow{stroke-dasharray:9,5!important;stroke-dashoffset:900;animation:dash 50s linear infinite;stroke-linecap:round;}#chatgpt-mermaid-_r_2ke_ .edge-animation-fast{stroke-dasharray:9,5!important;stroke-dashoffset:900;animation:dash 20s linear infinite;stroke-linecap:round;}#chatgpt-mermaid-_r_2ke_ .error-icon{fill:rgb(48, 48, 48);}#chatgpt-mermaid-_r_2ke_ .error-text{fill:rgb(237, 237, 237);stroke:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2ke_ .edge-thickness-normal{stroke-width:1px;}#chatgpt-mermaid-_r_2ke_ .edge-thickness-thick{stroke-width:3.5px;}#chatgpt-mermaid-_r_2ke_ .edge-pattern-solid{stroke-dasharray:0;}#chatgpt-mermaid-_r_2ke_ .edge-thickness-invisible{stroke-width:0;fill:none;}#chatgpt-mermaid-_r_2ke_ .edge-pattern-dashed{stroke-dasharray:3;}#chatgpt-mermaid-_r_2ke_ .edge-pattern-dotted{stroke-dasharray:2;}#chatgpt-mermaid-_r_2ke_ .marker{fill:rgb(175, 175, 175);stroke:rgb(175, 175, 175);}#chatgpt-mermaid-_r_2ke_ .marker.cross{stroke:rgb(175, 175, 175);}#chatgpt-mermaid-_r_2ke_ svg{font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";font-size:16px;}#chatgpt-mermaid-_r_2ke_ p{margin:0;}#chatgpt-mermaid-_r_2ke_ defs [id$="-barbEnd"]{fill:rgb(175, 175, 175);stroke:rgb(175, 175, 175);}#chatgpt-mermaid-_r_2ke_ g.stateGroup text{fill:rgb(31, 78, 148);stroke:none;font-size:10px;}#chatgpt-mermaid-_r_2ke_ g.stateGroup text{fill:rgb(237, 237, 237);stroke:none;font-size:10px;}#chatgpt-mermaid-_r_2ke_ g.stateGroup .state-title{font-weight:bolder;fill:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2ke_ g.stateGroup rect{fill:rgb(9, 23, 44);stroke:rgb(31, 78, 148);}#chatgpt-mermaid-_r_2ke_ g.stateGroup line{stroke:rgb(175, 175, 175);stroke-width:1;}#chatgpt-mermaid-_r_2ke_ .transition{stroke:rgb(175, 175, 175);stroke-width:1;fill:none;}#chatgpt-mermaid-_r_2ke_ .stateGroup .composit{fill:transparent;border-bottom:1px;}#chatgpt-mermaid-_r_2ke_ .stateGroup .alt-composit{fill:#e0e0e0;border-bottom:1px;}#chatgpt-mermaid-_r_2ke_ .state-note{stroke:rgb(58, 132, 63);fill:rgb(48, 48, 48);}#chatgpt-mermaid-_r_2ke_ .state-note text{fill:rgb(237, 237, 237);stroke:none;font-size:10px;}#chatgpt-mermaid-_r_2ke_ .stateLabel .box{stroke:none;stroke-width:0;fill:rgb(9, 23, 44);opacity:0.5;}#chatgpt-mermaid-_r_2ke_ .edgeLabel .label rect{fill:rgb(9, 23, 44);opacity:0.5;}#chatgpt-mermaid-_r_2ke_ .edgeLabel{background-color:rgb(0, 0, 0);text-align:center;}#chatgpt-mermaid-_r_2ke_ .edgeLabel p{background-color:rgb(0, 0, 0);}#chatgpt-mermaid-_r_2ke_ .edgeLabel rect{opacity:0.5;background-color:rgb(0, 0, 0);fill:rgb(0, 0, 0);}#chatgpt-mermaid-_r_2ke_ .edgeLabel .label text{fill:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2ke_ .label div .edgeLabel{color:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2ke_ .stateLabel text{fill:rgb(237, 237, 237);font-size:10px;font-weight:bold;}#chatgpt-mermaid-_r_2ke_ .node circle.state-start{fill:rgb(175, 175, 175);stroke:rgb(175, 175, 175);}#chatgpt-mermaid-_r_2ke_ .node .fork-join{fill:rgb(175, 175, 175);stroke:rgb(175, 175, 175);}#chatgpt-mermaid-_r_2ke_ .node circle.state-end{fill:rgb(31, 78, 148);stroke:transparent;stroke-width:1.5;}#chatgpt-mermaid-_r_2ke_ .end-state-inner{fill:transparent;stroke-width:1.5;}#chatgpt-mermaid-_r_2ke_ .node rect{fill:rgb(9, 23, 44);stroke:rgb(31, 78, 148);stroke-width:1px;}#chatgpt-mermaid-_r_2ke_ .node polygon{fill:rgb(9, 23, 44);stroke:rgb(31, 78, 148);stroke-width:1px;}#chatgpt-mermaid-_r_2ke_ [id$="-barbEnd"]{fill:rgb(175, 175, 175);}#chatgpt-mermaid-_r_2ke_ .statediagram-cluster rect{fill:rgb(9, 23, 44);stroke:rgb(31, 78, 148);stroke-width:1px;}#chatgpt-mermaid-_r_2ke_ .cluster-label,#chatgpt-mermaid-_r_2ke_ .nodeLabel{color:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2ke_ .statediagram-cluster rect.outer{rx:5px;ry:5px;}#chatgpt-mermaid-_r_2ke_ .statediagram-state .divider{stroke:rgb(31, 78, 148);}#chatgpt-mermaid-_r_2ke_ .statediagram-state .title-state{rx:5px;ry:5px;}#chatgpt-mermaid-_r_2ke_ .statediagram-cluster.statediagram-cluster .inner{fill:transparent;}#chatgpt-mermaid-_r_2ke_ .statediagram-cluster.statediagram-cluster-alt .inner{fill:rgb(48, 48, 48);}#chatgpt-mermaid-_r_2ke_ .statediagram-cluster .inner{rx:0;ry:0;}#chatgpt-mermaid-_r_2ke_ .statediagram-state rect.basic{rx:5px;ry:5px;}#chatgpt-mermaid-_r_2ke_ .statediagram-state rect.divider{stroke-dasharray:10,10;fill:rgb(48, 48, 48);}#chatgpt-mermaid-_r_2ke_ .note-edge{stroke-dasharray:5;}#chatgpt-mermaid-_r_2ke_ .statediagram-note rect{fill:rgb(48, 48, 48);stroke:rgb(58, 132, 63);stroke-width:1px;rx:0;ry:0;}#chatgpt-mermaid-_r_2ke_ .statediagram-note rect{fill:rgb(48, 48, 48);stroke:rgb(58, 132, 63);stroke-width:1px;rx:0;ry:0;}#chatgpt-mermaid-_r_2ke_ .statediagram-note text{fill:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2ke_ .statediagram-note .nodeLabel{color:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2ke_ .statediagram .edgeLabel{color:red;}#chatgpt-mermaid-_r_2ke_ [id$="-dependencyStart"],#chatgpt-mermaid-_r_2ke_ [id$="-dependencyEnd"]{fill:rgb(175, 175, 175);stroke:rgb(175, 175, 175);stroke-width:1;}#chatgpt-mermaid-_r_2ke_ .statediagramTitleText{text-anchor:middle;font-size:18px;fill:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2ke_ [data-look="neo"].statediagram-cluster rect{fill:rgb(9, 23, 44);stroke:url(#chatgpt-mermaid-_r_2ke_-gradient);stroke-width:1;}#chatgpt-mermaid-_r_2ke_ [data-look="neo"].statediagram-cluster rect.outer{rx:5px;ry:5px;filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-_r_2ke_ .node .neo-node{stroke:rgb(31, 78, 148);}#chatgpt-mermaid-_r_2ke_ [data-look="neo"].node rect,#chatgpt-mermaid-_r_2ke_ [data-look="neo"].cluster rect,#chatgpt-mermaid-_r_2ke_ [data-look="neo"].node polygon{stroke:url(#chatgpt-mermaid-_r_2ke_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-_r_2ke_ [data-look="neo"].swimlane.cluster rect{filter:none;}#chatgpt-mermaid-_r_2ke_ [data-look="neo"].node path{stroke:url(#chatgpt-mermaid-_r_2ke_-gradient);stroke-width:1px;}#chatgpt-mermaid-_r_2ke_ [data-look="neo"].node .outer-path{filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-_r_2ke_ [data-look="neo"].node .neo-line path{stroke:rgb(31, 78, 148);filter:none;}#chatgpt-mermaid-_r_2ke_ [data-look="neo"].node circle{stroke:url(#chatgpt-mermaid-_r_2ke_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-_r_2ke_ [data-look="neo"].node circle .state-start{fill:#000000;}#chatgpt-mermaid-_r_2ke_ [data-look="neo"].icon-shape .icon{fill:url(#chatgpt-mermaid-_r_2ke_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-_r_2ke_ [data-look="neo"].icon-shape .icon-neo path{stroke:url(#chatgpt-mermaid-_r_2ke_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-_r_2ke_ :root{--mermaid-font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";}IdleLoadingPlayingErrorPausedBufferingEnded





The playback controller must handle:
- Track loading failures.
- Missing or inaccessible files.
- Audio interruptions.
- Headphone disconnection.
- Queue exhaustion.
- App backgrounding.
- Audio session changes.
6.6 Library Scanning Architecture
#chatgpt-mermaid-_r_2kf_{font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";font-size:16px;fill:rgb(237, 237, 237);}@keyframes edge-animation-frame{from{stroke-dashoffset:0;}}@keyframes dash{to{stroke-dashoffset:0;}}#chatgpt-mermaid-_r_2kf_ .edge-animation-slow{stroke-dasharray:9,5!important;stroke-dashoffset:900;animation:dash 50s linear infinite;stroke-linecap:round;}#chatgpt-mermaid-_r_2kf_ .edge-animation-fast{stroke-dasharray:9,5!important;stroke-dashoffset:900;animation:dash 20s linear infinite;stroke-linecap:round;}#chatgpt-mermaid-_r_2kf_ .error-icon{fill:rgb(48, 48, 48);}#chatgpt-mermaid-_r_2kf_ .error-text{fill:rgb(237, 237, 237);stroke:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2kf_ .edge-thickness-normal{stroke-width:1px;}#chatgpt-mermaid-_r_2kf_ .edge-thickness-thick{stroke-width:3.5px;}#chatgpt-mermaid-_r_2kf_ .edge-pattern-solid{stroke-dasharray:0;}#chatgpt-mermaid-_r_2kf_ .edge-thickness-invisible{stroke-width:0;fill:none;}#chatgpt-mermaid-_r_2kf_ .edge-pattern-dashed{stroke-dasharray:3;}#chatgpt-mermaid-_r_2kf_ .edge-pattern-dotted{stroke-dasharray:2;}#chatgpt-mermaid-_r_2kf_ .marker{fill:rgb(175, 175, 175);stroke:rgb(175, 175, 175);}#chatgpt-mermaid-_r_2kf_ .marker.cross{stroke:rgb(175, 175, 175);}#chatgpt-mermaid-_r_2kf_ svg{font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";font-size:16px;}#chatgpt-mermaid-_r_2kf_ p{margin:0;}#chatgpt-mermaid-_r_2kf_ .label{font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";color:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2kf_ .cluster-label text{fill:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2kf_ .cluster-label span{color:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2kf_ .cluster-label span p{background-color:transparent;}#chatgpt-mermaid-_r_2kf_ .label text,#chatgpt-mermaid-_r_2kf_ span{fill:rgb(237, 237, 237);color:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2kf_ .node rect,#chatgpt-mermaid-_r_2kf_ .node circle,#chatgpt-mermaid-_r_2kf_ .node ellipse,#chatgpt-mermaid-_r_2kf_ .node polygon,#chatgpt-mermaid-_r_2kf_ .node path{fill:rgb(9, 23, 44);stroke:rgb(31, 78, 148);stroke-width:1px;}#chatgpt-mermaid-_r_2kf_ .rough-node .label text,#chatgpt-mermaid-_r_2kf_ .node .label text,#chatgpt-mermaid-_r_2kf_ .image-shape .label,#chatgpt-mermaid-_r_2kf_ .icon-shape .label{text-anchor:middle;}#chatgpt-mermaid-_r_2kf_ .node .katex path{fill:#000;stroke:#000;stroke-width:1px;}#chatgpt-mermaid-_r_2kf_ .rough-node .label,#chatgpt-mermaid-_r_2kf_ .node .label,#chatgpt-mermaid-_r_2kf_ .image-shape .label,#chatgpt-mermaid-_r_2kf_ .icon-shape .label{text-align:center;}#chatgpt-mermaid-_r_2kf_ .node.clickable{cursor:pointer;}#chatgpt-mermaid-_r_2kf_ .root .anchor path{fill:rgb(175, 175, 175)!important;stroke-width:0;stroke:rgb(175, 175, 175);}#chatgpt-mermaid-_r_2kf_ .arrowheadPath{fill:rgb(175, 175, 175);}#chatgpt-mermaid-_r_2kf_ .edgePath .path{stroke:rgb(175, 175, 175);stroke-width:1px;}#chatgpt-mermaid-_r_2kf_ .flowchart-link{stroke:rgb(175, 175, 175);fill:none;}#chatgpt-mermaid-_r_2kf_ .edgeLabel{background-color:rgb(0, 0, 0);text-align:center;}#chatgpt-mermaid-_r_2kf_ .edgeLabel p{background-color:rgb(0, 0, 0);}#chatgpt-mermaid-_r_2kf_ .edgeLabel rect{opacity:0.5;background-color:rgb(0, 0, 0);fill:rgb(0, 0, 0);}#chatgpt-mermaid-_r_2kf_ .labelBkg{background-color:rgba(0, 0, 0, 0.5);}#chatgpt-mermaid-_r_2kf_ .cluster rect{fill:rgb(48, 48, 48);stroke:rgba(255, 255, 255, 0.15);stroke-width:1px;}#chatgpt-mermaid-_r_2kf_ .cluster text{fill:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2kf_ .cluster span{color:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2kf_ div.mermaidTooltip{position:absolute;text-align:center;max-width:200px;padding:2px;font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";font-size:12px;background:rgb(48, 48, 48);border:1px solid rgba(255, 255, 255, 0.15);border-radius:2px;pointer-events:none;z-index:100;}#chatgpt-mermaid-_r_2kf_ .flowchartTitleText{text-anchor:middle;font-size:18px;fill:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2kf_ rect.text{fill:none;stroke-width:0;}#chatgpt-mermaid-_r_2kf_ .icon-shape,#chatgpt-mermaid-_r_2kf_ .image-shape{background-color:rgb(0, 0, 0);text-align:center;}#chatgpt-mermaid-_r_2kf_ .icon-shape p,#chatgpt-mermaid-_r_2kf_ .image-shape p{background-color:rgb(0, 0, 0);padding:2px;}#chatgpt-mermaid-_r_2kf_ .icon-shape .label rect,#chatgpt-mermaid-_r_2kf_ .image-shape .label rect{opacity:0.5;background-color:rgb(0, 0, 0);fill:rgb(0, 0, 0);}#chatgpt-mermaid-_r_2kf_ .label-icon{display:inline-block;height:1em;overflow:visible;vertical-align:-0.125em;}#chatgpt-mermaid-_r_2kf_ .node .label-icon path{fill:currentColor;stroke:revert;stroke-width:revert;}#chatgpt-mermaid-_r_2kf_ .node .neo-node{stroke:rgb(31, 78, 148);}#chatgpt-mermaid-_r_2kf_ [data-look="neo"].node rect,#chatgpt-mermaid-_r_2kf_ [data-look="neo"].cluster rect,#chatgpt-mermaid-_r_2kf_ [data-look="neo"].node polygon{stroke:url(#chatgpt-mermaid-_r_2kf_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-_r_2kf_ [data-look="neo"].swimlane.cluster rect{filter:none;}#chatgpt-mermaid-_r_2kf_ [data-look="neo"].node path{stroke:url(#chatgpt-mermaid-_r_2kf_-gradient);stroke-width:1px;}#chatgpt-mermaid-_r_2kf_ [data-look="neo"].node .outer-path{filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-_r_2kf_ [data-look="neo"].node .neo-line path{stroke:rgb(31, 78, 148);filter:none;}#chatgpt-mermaid-_r_2kf_ [data-look="neo"].node circle{stroke:url(#chatgpt-mermaid-_r_2kf_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-_r_2kf_ [data-look="neo"].node circle .state-start{fill:#000000;}#chatgpt-mermaid-_r_2kf_ [data-look="neo"].icon-shape .icon{fill:url(#chatgpt-mermaid-_r_2kf_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-_r_2kf_ [data-look="neo"].icon-shape .icon-neo path{stroke:url(#chatgpt-mermaid-_r_2kf_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-_r_2kf_ .node text{font-size:14px;font-weight:600;letter-spacing:normal;fill:rgb(153, 206, 255);}#chatgpt-mermaid-_r_2kf_ .edgeLabels text{font-size:13px;font-weight:600;letter-spacing:-0.08px;fill:rgb(153, 206, 255);}#chatgpt-mermaid-_r_2kf_ .node tspan[font-weight="normal"],#chatgpt-mermaid-_r_2kf_ .edgeLabels tspan[font-weight="normal"]{font-weight:600;}#chatgpt-mermaid-_r_2kf_ .edgeLabel .label rect{opacity:1;rx:13px;ry:13px;fill:rgb(0, 14, 26);stroke:rgb(26, 62, 95);stroke-width:1px;}#chatgpt-mermaid-_r_2kf_ .node rect,#chatgpt-mermaid-_r_2kf_ .node circle,#chatgpt-mermaid-_r_2kf_ .node ellipse,#chatgpt-mermaid-_r_2kf_ .node polygon,#chatgpt-mermaid-_r_2kf_ .node path{fill:rgb(0, 40, 77);stroke:rgba(255, 255, 255, 0.1);stroke-width:1px;}#chatgpt-mermaid-_r_2kf_ .node rect{rx:16px;ry:16px;}#chatgpt-mermaid-_r_2kf_ .mermaid-decision .label-container{fill:rgb(0, 14, 26);stroke:rgb(26, 62, 95);stroke-dasharray:2,2;}#chatgpt-mermaid-_r_2kf_ .edgePaths .flowchart-link{stroke:rgb(175, 175, 175);stroke-width:1px;stroke-linecap:round;stroke-linejoin:round;}#chatgpt-mermaid-_r_2kf_ .marker{fill:rgb(175, 175, 175);stroke:rgb(175, 175, 175);}#chatgpt-mermaid-_r_2kf_ :root{--mermaid-font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";}User Starts ScanValidate Source AccessEnumerate Audio FilesRead MetadataNormalize Track DataUpdate Local IndexReconcile Missing ItemsDisplay Scan Summary





Scanning Rules
- Scanning must be read-only.
- Do not move files.
- Do not rename files.
- Do not delete files.
- Do not rewrite metadata.
- Handle inaccessible files gracefully.
- Avoid duplicate records.
- Support incremental scanning.
- Report errors without terminating the entire scan.
The exact scanning mechanism must follow each platform's storage and permission model.
6.7 Smart Sort Architecture
#chatgpt-mermaid-_r_2ks_{font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";font-size:16px;fill:rgb(237, 237, 237);}@keyframes edge-animation-frame{from{stroke-dashoffset:0;}}@keyframes dash{to{stroke-dashoffset:0;}}#chatgpt-mermaid-_r_2ks_ .edge-animation-slow{stroke-dasharray:9,5!important;stroke-dashoffset:900;animation:dash 50s linear infinite;stroke-linecap:round;}#chatgpt-mermaid-_r_2ks_ .edge-animation-fast{stroke-dasharray:9,5!important;stroke-dashoffset:900;animation:dash 20s linear infinite;stroke-linecap:round;}#chatgpt-mermaid-_r_2ks_ .error-icon{fill:rgb(48, 48, 48);}#chatgpt-mermaid-_r_2ks_ .error-text{fill:rgb(237, 237, 237);stroke:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2ks_ .edge-thickness-normal{stroke-width:1px;}#chatgpt-mermaid-_r_2ks_ .edge-thickness-thick{stroke-width:3.5px;}#chatgpt-mermaid-_r_2ks_ .edge-pattern-solid{stroke-dasharray:0;}#chatgpt-mermaid-_r_2ks_ .edge-thickness-invisible{stroke-width:0;fill:none;}#chatgpt-mermaid-_r_2ks_ .edge-pattern-dashed{stroke-dasharray:3;}#chatgpt-mermaid-_r_2ks_ .edge-pattern-dotted{stroke-dasharray:2;}#chatgpt-mermaid-_r_2ks_ .marker{fill:rgb(175, 175, 175);stroke:rgb(175, 175, 175);}#chatgpt-mermaid-_r_2ks_ .marker.cross{stroke:rgb(175, 175, 175);}#chatgpt-mermaid-_r_2ks_ svg{font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";font-size:16px;}#chatgpt-mermaid-_r_2ks_ p{margin:0;}#chatgpt-mermaid-_r_2ks_ .label{font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";color:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2ks_ .cluster-label text{fill:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2ks_ .cluster-label span{color:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2ks_ .cluster-label span p{background-color:transparent;}#chatgpt-mermaid-_r_2ks_ .label text,#chatgpt-mermaid-_r_2ks_ span{fill:rgb(237, 237, 237);color:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2ks_ .node rect,#chatgpt-mermaid-_r_2ks_ .node circle,#chatgpt-mermaid-_r_2ks_ .node ellipse,#chatgpt-mermaid-_r_2ks_ .node polygon,#chatgpt-mermaid-_r_2ks_ .node path{fill:rgb(9, 23, 44);stroke:rgb(31, 78, 148);stroke-width:1px;}#chatgpt-mermaid-_r_2ks_ .rough-node .label text,#chatgpt-mermaid-_r_2ks_ .node .label text,#chatgpt-mermaid-_r_2ks_ .image-shape .label,#chatgpt-mermaid-_r_2ks_ .icon-shape .label{text-anchor:middle;}#chatgpt-mermaid-_r_2ks_ .node .katex path{fill:#000;stroke:#000;stroke-width:1px;}#chatgpt-mermaid-_r_2ks_ .rough-node .label,#chatgpt-mermaid-_r_2ks_ .node .label,#chatgpt-mermaid-_r_2ks_ .image-shape .label,#chatgpt-mermaid-_r_2ks_ .icon-shape .label{text-align:center;}#chatgpt-mermaid-_r_2ks_ .node.clickable{cursor:pointer;}#chatgpt-mermaid-_r_2ks_ .root .anchor path{fill:rgb(175, 175, 175)!important;stroke-width:0;stroke:rgb(175, 175, 175);}#chatgpt-mermaid-_r_2ks_ .arrowheadPath{fill:rgb(175, 175, 175);}#chatgpt-mermaid-_r_2ks_ .edgePath .path{stroke:rgb(175, 175, 175);stroke-width:1px;}#chatgpt-mermaid-_r_2ks_ .flowchart-link{stroke:rgb(175, 175, 175);fill:none;}#chatgpt-mermaid-_r_2ks_ .edgeLabel{background-color:rgb(0, 0, 0);text-align:center;}#chatgpt-mermaid-_r_2ks_ .edgeLabel p{background-color:rgb(0, 0, 0);}#chatgpt-mermaid-_r_2ks_ .edgeLabel rect{opacity:0.5;background-color:rgb(0, 0, 0);fill:rgb(0, 0, 0);}#chatgpt-mermaid-_r_2ks_ .labelBkg{background-color:rgba(0, 0, 0, 0.5);}#chatgpt-mermaid-_r_2ks_ .cluster rect{fill:rgb(48, 48, 48);stroke:rgba(255, 255, 255, 0.15);stroke-width:1px;}#chatgpt-mermaid-_r_2ks_ .cluster text{fill:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2ks_ .cluster span{color:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2ks_ div.mermaidTooltip{position:absolute;text-align:center;max-width:200px;padding:2px;font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";font-size:12px;background:rgb(48, 48, 48);border:1px solid rgba(255, 255, 255, 0.15);border-radius:2px;pointer-events:none;z-index:100;}#chatgpt-mermaid-_r_2ks_ .flowchartTitleText{text-anchor:middle;font-size:18px;fill:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2ks_ rect.text{fill:none;stroke-width:0;}#chatgpt-mermaid-_r_2ks_ .icon-shape,#chatgpt-mermaid-_r_2ks_ .image-shape{background-color:rgb(0, 0, 0);text-align:center;}#chatgpt-mermaid-_r_2ks_ .icon-shape p,#chatgpt-mermaid-_r_2ks_ .image-shape p{background-color:rgb(0, 0, 0);padding:2px;}#chatgpt-mermaid-_r_2ks_ .icon-shape .label rect,#chatgpt-mermaid-_r_2ks_ .image-shape .label rect{opacity:0.5;background-color:rgb(0, 0, 0);fill:rgb(0, 0, 0);}#chatgpt-mermaid-_r_2ks_ .label-icon{display:inline-block;height:1em;overflow:visible;vertical-align:-0.125em;}#chatgpt-mermaid-_r_2ks_ .node .label-icon path{fill:currentColor;stroke:revert;stroke-width:revert;}#chatgpt-mermaid-_r_2ks_ .node .neo-node{stroke:rgb(31, 78, 148);}#chatgpt-mermaid-_r_2ks_ [data-look="neo"].node rect,#chatgpt-mermaid-_r_2ks_ [data-look="neo"].cluster rect,#chatgpt-mermaid-_r_2ks_ [data-look="neo"].node polygon{stroke:url(#chatgpt-mermaid-_r_2ks_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-_r_2ks_ [data-look="neo"].swimlane.cluster rect{filter:none;}#chatgpt-mermaid-_r_2ks_ [data-look="neo"].node path{stroke:url(#chatgpt-mermaid-_r_2ks_-gradient);stroke-width:1px;}#chatgpt-mermaid-_r_2ks_ [data-look="neo"].node .outer-path{filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-_r_2ks_ [data-look="neo"].node .neo-line path{stroke:rgb(31, 78, 148);filter:none;}#chatgpt-mermaid-_r_2ks_ [data-look="neo"].node circle{stroke:url(#chatgpt-mermaid-_r_2ks_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-_r_2ks_ [data-look="neo"].node circle .state-start{fill:#000000;}#chatgpt-mermaid-_r_2ks_ [data-look="neo"].icon-shape .icon{fill:url(#chatgpt-mermaid-_r_2ks_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-_r_2ks_ [data-look="neo"].icon-shape .icon-neo path{stroke:url(#chatgpt-mermaid-_r_2ks_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-_r_2ks_ .node text{font-size:14px;font-weight:600;letter-spacing:normal;fill:rgb(153, 206, 255);}#chatgpt-mermaid-_r_2ks_ .edgeLabels text{font-size:13px;font-weight:600;letter-spacing:-0.08px;fill:rgb(153, 206, 255);}#chatgpt-mermaid-_r_2ks_ .node tspan[font-weight="normal"],#chatgpt-mermaid-_r_2ks_ .edgeLabels tspan[font-weight="normal"]{font-weight:600;}#chatgpt-mermaid-_r_2ks_ .edgeLabel .label rect{opacity:1;rx:13px;ry:13px;fill:rgb(0, 14, 26);stroke:rgb(26, 62, 95);stroke-width:1px;}#chatgpt-mermaid-_r_2ks_ .node rect,#chatgpt-mermaid-_r_2ks_ .node circle,#chatgpt-mermaid-_r_2ks_ .node ellipse,#chatgpt-mermaid-_r_2ks_ .node polygon,#chatgpt-mermaid-_r_2ks_ .node path{fill:rgb(0, 40, 77);stroke:rgba(255, 255, 255, 0.1);stroke-width:1px;}#chatgpt-mermaid-_r_2ks_ .node rect{rx:16px;ry:16px;}#chatgpt-mermaid-_r_2ks_ .mermaid-decision .label-container{fill:rgb(0, 14, 26);stroke:rgb(26, 62, 95);stroke-dasharray:2,2;}#chatgpt-mermaid-_r_2ks_ .edgePaths .flowchart-link{stroke:rgb(175, 175, 175);stroke-width:1px;stroke-linecap:round;stroke-linejoin:round;}#chatgpt-mermaid-_r_2ks_ .marker{fill:rgb(175, 175, 175);stroke:rgb(175, 175, 175);}#chatgpt-mermaid-_r_2ks_ :root{--mermaid-font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";}Open Smart SortSelect SourceAnalyze FilesGenerate Sort PlanPreview ChangesUser Confirms?Cancel PlanRevalidate AccessExecute OperationsVerify ResultsShow ReportNoYes





Smart Sort must not run automatically during scanning.

It must distinguish between:
- Proposed operation.
- Approved operation.
- Completed operation.
- Failed operation.
- Skipped operation.
File collisions must never result in silent overwriting.

07 — DESIGN SYSTEM
7.1 Design Philosophy
Spot should feel:
- Modern.
- Minimal.
- Immersive.
- Smooth.
- Premium.
- Functional.
- Consistent.
Avoid excessive decoration, unnecessary gradients, crowded layouts, and visual noise.

The UI should prioritize music and artwork.
7.2 Theme 01 — Spot Music
Primary dark theme






















16











Visual Direction
- Dark backgrounds.
- Artwork-focused layouts.
- Minimal text hierarchy.
- Green accent.
- Subtle separators.
- Rounded surfaces.
- Clear playback controls.
- Immersive full-screen player.
The interface should not look like a cyberpunk dashboard.

The green accent should be used intentionally, not applied to every interactive element.
7.3 Theme 02 — Spot Studio
Light editorial theme






















17











Visual Direction
- Light surfaces.
- Editorial typography.
- Structured spacing.
- Professional layout.
- Clear metadata hierarchy.
- Subtle borders.
- Controlled accent usage.
Spot Studio is not a separate application.

It is an alternate theme with the same functionality.
7.4 Theme Architecture
Both themes must use the same:
- Navigation structure.
- Feature set.
- Data.
- Playback logic.
- Interaction behaviour.
- Component hierarchy.
Only presentation tokens and theme-specific styling should change.
7.5 Design Tokens
Use centralized design tokens.

Suggested categories:
Colors/
    Background
    Surface
    SurfaceElevated
    Primary
    Secondary
    Accent
    TextPrimary
    TextSecondary
    Divider
    Error
    Success

Typography/
    Display
    Heading
    Title
    Body
    Caption
    Label

Spacing/
    XS
    SM
    MD
    LG
    XL
    XXL

Radius/
    Small
    Medium
    Large
    Pill


Exact numerical values should be established from the final reference design and platform-specific layout testing.
7.6 Navigation Bar
The navigation bar should follow the transparent Spotify-inspired direction.

Requirements:
- Avoid an unnecessarily heavy opaque background.
- Use a transparent or visually integrated surface.
- Maintain readable icons and labels.
- Respect safe areas.
- Preserve clear selected-state feedback.
- Avoid competing with the main content.
The actual implementation must respect platform conventions. Android and iOS need not use identical system-level navigation mechanisms.
7.7 Home Search Pill
The Home screen search element should behave as follows:
1. Initially appears as a prominent search pill.
2. User scrolls through Home content.
3. The search element transitions into a compact pill near the top-right.
4. The compact control remains accessible.
5. Tapping it opens Search.
The transition should feel smooth and intentional.

It must not cause sudden layout jumps or obscure the content.
7.8 Audio Format Badges
Audio format badges should use custom pill-shaped components.

Examples:
FLAC
WAV
MP3
AAC
ALAC
OPUS

Design requirements:
- Compact pill shape.
- Consistent typography.
- Clear format label.
- No excessive glow.
- Good contrast in both themes.
- No misleading quality claims.
7.9 Motion and Interaction
Animations should be subtle and functional.

Recommended interactions:
- Smooth screen transitions.
- Mini Player expansion.
- Artwork transitions.
- Search pill collapse.
- Playlist view switching.
- Play/pause feedback.
- Bottom sheet transitions.
- Press-state feedback.
Avoid animation that delays basic actions or reduces responsiveness.

08 — APP FLOW
8.1 Main Navigation
The primary application structure consists of:
#chatgpt-mermaid-_r_2mq_{font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";font-size:16px;fill:rgb(237, 237, 237);}@keyframes edge-animation-frame{from{stroke-dashoffset:0;}}@keyframes dash{to{stroke-dashoffset:0;}}#chatgpt-mermaid-_r_2mq_ .edge-animation-slow{stroke-dasharray:9,5!important;stroke-dashoffset:900;animation:dash 50s linear infinite;stroke-linecap:round;}#chatgpt-mermaid-_r_2mq_ .edge-animation-fast{stroke-dasharray:9,5!important;stroke-dashoffset:900;animation:dash 20s linear infinite;stroke-linecap:round;}#chatgpt-mermaid-_r_2mq_ .error-icon{fill:rgb(48, 48, 48);}#chatgpt-mermaid-_r_2mq_ .error-text{fill:rgb(237, 237, 237);stroke:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2mq_ .edge-thickness-normal{stroke-width:1px;}#chatgpt-mermaid-_r_2mq_ .edge-thickness-thick{stroke-width:3.5px;}#chatgpt-mermaid-_r_2mq_ .edge-pattern-solid{stroke-dasharray:0;}#chatgpt-mermaid-_r_2mq_ .edge-thickness-invisible{stroke-width:0;fill:none;}#chatgpt-mermaid-_r_2mq_ .edge-pattern-dashed{stroke-dasharray:3;}#chatgpt-mermaid-_r_2mq_ .edge-pattern-dotted{stroke-dasharray:2;}#chatgpt-mermaid-_r_2mq_ .marker{fill:rgb(175, 175, 175);stroke:rgb(175, 175, 175);}#chatgpt-mermaid-_r_2mq_ .marker.cross{stroke:rgb(175, 175, 175);}#chatgpt-mermaid-_r_2mq_ svg{font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";font-size:16px;}#chatgpt-mermaid-_r_2mq_ p{margin:0;}#chatgpt-mermaid-_r_2mq_ .label{font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";color:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2mq_ .cluster-label text{fill:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2mq_ .cluster-label span{color:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2mq_ .cluster-label span p{background-color:transparent;}#chatgpt-mermaid-_r_2mq_ .label text,#chatgpt-mermaid-_r_2mq_ span{fill:rgb(237, 237, 237);color:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2mq_ .node rect,#chatgpt-mermaid-_r_2mq_ .node circle,#chatgpt-mermaid-_r_2mq_ .node ellipse,#chatgpt-mermaid-_r_2mq_ .node polygon,#chatgpt-mermaid-_r_2mq_ .node path{fill:rgb(9, 23, 44);stroke:rgb(31, 78, 148);stroke-width:1px;}#chatgpt-mermaid-_r_2mq_ .rough-node .label text,#chatgpt-mermaid-_r_2mq_ .node .label text,#chatgpt-mermaid-_r_2mq_ .image-shape .label,#chatgpt-mermaid-_r_2mq_ .icon-shape .label{text-anchor:middle;}#chatgpt-mermaid-_r_2mq_ .node .katex path{fill:#000;stroke:#000;stroke-width:1px;}#chatgpt-mermaid-_r_2mq_ .rough-node .label,#chatgpt-mermaid-_r_2mq_ .node .label,#chatgpt-mermaid-_r_2mq_ .image-shape .label,#chatgpt-mermaid-_r_2mq_ .icon-shape .label{text-align:center;}#chatgpt-mermaid-_r_2mq_ .node.clickable{cursor:pointer;}#chatgpt-mermaid-_r_2mq_ .root .anchor path{fill:rgb(175, 175, 175)!important;stroke-width:0;stroke:rgb(175, 175, 175);}#chatgpt-mermaid-_r_2mq_ .arrowheadPath{fill:rgb(175, 175, 175);}#chatgpt-mermaid-_r_2mq_ .edgePath .path{stroke:rgb(175, 175, 175);stroke-width:1px;}#chatgpt-mermaid-_r_2mq_ .flowchart-link{stroke:rgb(175, 175, 175);fill:none;}#chatgpt-mermaid-_r_2mq_ .edgeLabel{background-color:rgb(0, 0, 0);text-align:center;}#chatgpt-mermaid-_r_2mq_ .edgeLabel p{background-color:rgb(0, 0, 0);}#chatgpt-mermaid-_r_2mq_ .edgeLabel rect{opacity:0.5;background-color:rgb(0, 0, 0);fill:rgb(0, 0, 0);}#chatgpt-mermaid-_r_2mq_ .labelBkg{background-color:rgba(0, 0, 0, 0.5);}#chatgpt-mermaid-_r_2mq_ .cluster rect{fill:rgb(48, 48, 48);stroke:rgba(255, 255, 255, 0.15);stroke-width:1px;}#chatgpt-mermaid-_r_2mq_ .cluster text{fill:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2mq_ .cluster span{color:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2mq_ div.mermaidTooltip{position:absolute;text-align:center;max-width:200px;padding:2px;font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";font-size:12px;background:rgb(48, 48, 48);border:1px solid rgba(255, 255, 255, 0.15);border-radius:2px;pointer-events:none;z-index:100;}#chatgpt-mermaid-_r_2mq_ .flowchartTitleText{text-anchor:middle;font-size:18px;fill:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2mq_ rect.text{fill:none;stroke-width:0;}#chatgpt-mermaid-_r_2mq_ .icon-shape,#chatgpt-mermaid-_r_2mq_ .image-shape{background-color:rgb(0, 0, 0);text-align:center;}#chatgpt-mermaid-_r_2mq_ .icon-shape p,#chatgpt-mermaid-_r_2mq_ .image-shape p{background-color:rgb(0, 0, 0);padding:2px;}#chatgpt-mermaid-_r_2mq_ .icon-shape .label rect,#chatgpt-mermaid-_r_2mq_ .image-shape .label rect{opacity:0.5;background-color:rgb(0, 0, 0);fill:rgb(0, 0, 0);}#chatgpt-mermaid-_r_2mq_ .label-icon{display:inline-block;height:1em;overflow:visible;vertical-align:-0.125em;}#chatgpt-mermaid-_r_2mq_ .node .label-icon path{fill:currentColor;stroke:revert;stroke-width:revert;}#chatgpt-mermaid-_r_2mq_ .node .neo-node{stroke:rgb(31, 78, 148);}#chatgpt-mermaid-_r_2mq_ [data-look="neo"].node rect,#chatgpt-mermaid-_r_2mq_ [data-look="neo"].cluster rect,#chatgpt-mermaid-_r_2mq_ [data-look="neo"].node polygon{stroke:url(#chatgpt-mermaid-_r_2mq_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-_r_2mq_ [data-look="neo"].swimlane.cluster rect{filter:none;}#chatgpt-mermaid-_r_2mq_ [data-look="neo"].node path{stroke:url(#chatgpt-mermaid-_r_2mq_-gradient);stroke-width:1px;}#chatgpt-mermaid-_r_2mq_ [data-look="neo"].node .outer-path{filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-_r_2mq_ [data-look="neo"].node .neo-line path{stroke:rgb(31, 78, 148);filter:none;}#chatgpt-mermaid-_r_2mq_ [data-look="neo"].node circle{stroke:url(#chatgpt-mermaid-_r_2mq_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-_r_2mq_ [data-look="neo"].node circle .state-start{fill:#000000;}#chatgpt-mermaid-_r_2mq_ [data-look="neo"].icon-shape .icon{fill:url(#chatgpt-mermaid-_r_2mq_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-_r_2mq_ [data-look="neo"].icon-shape .icon-neo path{stroke:url(#chatgpt-mermaid-_r_2mq_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-_r_2mq_ .node text{font-size:14px;font-weight:600;letter-spacing:normal;fill:rgb(153, 206, 255);}#chatgpt-mermaid-_r_2mq_ .edgeLabels text{font-size:13px;font-weight:600;letter-spacing:-0.08px;fill:rgb(153, 206, 255);}#chatgpt-mermaid-_r_2mq_ .node tspan[font-weight="normal"],#chatgpt-mermaid-_r_2mq_ .edgeLabels tspan[font-weight="normal"]{font-weight:600;}#chatgpt-mermaid-_r_2mq_ .edgeLabel .label rect{opacity:1;rx:13px;ry:13px;fill:rgb(0, 14, 26);stroke:rgb(26, 62, 95);stroke-width:1px;}#chatgpt-mermaid-_r_2mq_ .node rect,#chatgpt-mermaid-_r_2mq_ .node circle,#chatgpt-mermaid-_r_2mq_ .node ellipse,#chatgpt-mermaid-_r_2mq_ .node polygon,#chatgpt-mermaid-_r_2mq_ .node path{fill:rgb(0, 40, 77);stroke:rgba(255, 255, 255, 0.1);stroke-width:1px;}#chatgpt-mermaid-_r_2mq_ .node rect{rx:16px;ry:16px;}#chatgpt-mermaid-_r_2mq_ .mermaid-decision .label-container{fill:rgb(0, 14, 26);stroke:rgb(26, 62, 95);stroke-dasharray:2,2;}#chatgpt-mermaid-_r_2mq_ .edgePaths .flowchart-link{stroke:rgb(175, 175, 175);stroke-width:1px;stroke-linecap:round;stroke-linejoin:round;}#chatgpt-mermaid-_r_2mq_ .marker{fill:rgb(175, 175, 175);stroke:rgb(175, 175, 175);}#chatgpt-mermaid-_r_2mq_ :root{--mermaid-font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";}Launch SpotHomeSearchLibraryPlaylistsSettingsMini PlayerFull PlayerSong SpacePlaylist DetailsPlayCards ViewSmart Sort





8.2 Home
Home should provide quick access to:
- Recently played music.
- Recently added tracks.
- Playlists.
- Library shortcuts.
- Search.
- Current playback.
Home should not become a dashboard filled with unnecessary statistics.
8.3 Search
#chatgpt-mermaid-_r_2mr_{font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";font-size:16px;fill:rgb(237, 237, 237);}@keyframes edge-animation-frame{from{stroke-dashoffset:0;}}@keyframes dash{to{stroke-dashoffset:0;}}#chatgpt-mermaid-_r_2mr_ .edge-animation-slow{stroke-dasharray:9,5!important;stroke-dashoffset:900;animation:dash 50s linear infinite;stroke-linecap:round;}#chatgpt-mermaid-_r_2mr_ .edge-animation-fast{stroke-dasharray:9,5!important;stroke-dashoffset:900;animation:dash 20s linear infinite;stroke-linecap:round;}#chatgpt-mermaid-_r_2mr_ .error-icon{fill:rgb(48, 48, 48);}#chatgpt-mermaid-_r_2mr_ .error-text{fill:rgb(237, 237, 237);stroke:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2mr_ .edge-thickness-normal{stroke-width:1px;}#chatgpt-mermaid-_r_2mr_ .edge-thickness-thick{stroke-width:3.5px;}#chatgpt-mermaid-_r_2mr_ .edge-pattern-solid{stroke-dasharray:0;}#chatgpt-mermaid-_r_2mr_ .edge-thickness-invisible{stroke-width:0;fill:none;}#chatgpt-mermaid-_r_2mr_ .edge-pattern-dashed{stroke-dasharray:3;}#chatgpt-mermaid-_r_2mr_ .edge-pattern-dotted{stroke-dasharray:2;}#chatgpt-mermaid-_r_2mr_ .marker{fill:rgb(175, 175, 175);stroke:rgb(175, 175, 175);}#chatgpt-mermaid-_r_2mr_ .marker.cross{stroke:rgb(175, 175, 175);}#chatgpt-mermaid-_r_2mr_ svg{font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";font-size:16px;}#chatgpt-mermaid-_r_2mr_ p{margin:0;}#chatgpt-mermaid-_r_2mr_ .label{font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";color:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2mr_ .cluster-label text{fill:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2mr_ .cluster-label span{color:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2mr_ .cluster-label span p{background-color:transparent;}#chatgpt-mermaid-_r_2mr_ .label text,#chatgpt-mermaid-_r_2mr_ span{fill:rgb(237, 237, 237);color:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2mr_ .node rect,#chatgpt-mermaid-_r_2mr_ .node circle,#chatgpt-mermaid-_r_2mr_ .node ellipse,#chatgpt-mermaid-_r_2mr_ .node polygon,#chatgpt-mermaid-_r_2mr_ .node path{fill:rgb(9, 23, 44);stroke:rgb(31, 78, 148);stroke-width:1px;}#chatgpt-mermaid-_r_2mr_ .rough-node .label text,#chatgpt-mermaid-_r_2mr_ .node .label text,#chatgpt-mermaid-_r_2mr_ .image-shape .label,#chatgpt-mermaid-_r_2mr_ .icon-shape .label{text-anchor:middle;}#chatgpt-mermaid-_r_2mr_ .node .katex path{fill:#000;stroke:#000;stroke-width:1px;}#chatgpt-mermaid-_r_2mr_ .rough-node .label,#chatgpt-mermaid-_r_2mr_ .node .label,#chatgpt-mermaid-_r_2mr_ .image-shape .label,#chatgpt-mermaid-_r_2mr_ .icon-shape .label{text-align:center;}#chatgpt-mermaid-_r_2mr_ .node.clickable{cursor:pointer;}#chatgpt-mermaid-_r_2mr_ .root .anchor path{fill:rgb(175, 175, 175)!important;stroke-width:0;stroke:rgb(175, 175, 175);}#chatgpt-mermaid-_r_2mr_ .arrowheadPath{fill:rgb(175, 175, 175);}#chatgpt-mermaid-_r_2mr_ .edgePath .path{stroke:rgb(175, 175, 175);stroke-width:1px;}#chatgpt-mermaid-_r_2mr_ .flowchart-link{stroke:rgb(175, 175, 175);fill:none;}#chatgpt-mermaid-_r_2mr_ .edgeLabel{background-color:rgb(0, 0, 0);text-align:center;}#chatgpt-mermaid-_r_2mr_ .edgeLabel p{background-color:rgb(0, 0, 0);}#chatgpt-mermaid-_r_2mr_ .edgeLabel rect{opacity:0.5;background-color:rgb(0, 0, 0);fill:rgb(0, 0, 0);}#chatgpt-mermaid-_r_2mr_ .labelBkg{background-color:rgba(0, 0, 0, 0.5);}#chatgpt-mermaid-_r_2mr_ .cluster rect{fill:rgb(48, 48, 48);stroke:rgba(255, 255, 255, 0.15);stroke-width:1px;}#chatgpt-mermaid-_r_2mr_ .cluster text{fill:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2mr_ .cluster span{color:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2mr_ div.mermaidTooltip{position:absolute;text-align:center;max-width:200px;padding:2px;font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";font-size:12px;background:rgb(48, 48, 48);border:1px solid rgba(255, 255, 255, 0.15);border-radius:2px;pointer-events:none;z-index:100;}#chatgpt-mermaid-_r_2mr_ .flowchartTitleText{text-anchor:middle;font-size:18px;fill:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2mr_ rect.text{fill:none;stroke-width:0;}#chatgpt-mermaid-_r_2mr_ .icon-shape,#chatgpt-mermaid-_r_2mr_ .image-shape{background-color:rgb(0, 0, 0);text-align:center;}#chatgpt-mermaid-_r_2mr_ .icon-shape p,#chatgpt-mermaid-_r_2mr_ .image-shape p{background-color:rgb(0, 0, 0);padding:2px;}#chatgpt-mermaid-_r_2mr_ .icon-shape .label rect,#chatgpt-mermaid-_r_2mr_ .image-shape .label rect{opacity:0.5;background-color:rgb(0, 0, 0);fill:rgb(0, 0, 0);}#chatgpt-mermaid-_r_2mr_ .label-icon{display:inline-block;height:1em;overflow:visible;vertical-align:-0.125em;}#chatgpt-mermaid-_r_2mr_ .node .label-icon path{fill:currentColor;stroke:revert;stroke-width:revert;}#chatgpt-mermaid-_r_2mr_ .node .neo-node{stroke:rgb(31, 78, 148);}#chatgpt-mermaid-_r_2mr_ [data-look="neo"].node rect,#chatgpt-mermaid-_r_2mr_ [data-look="neo"].cluster rect,#chatgpt-mermaid-_r_2mr_ [data-look="neo"].node polygon{stroke:url(#chatgpt-mermaid-_r_2mr_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-_r_2mr_ [data-look="neo"].swimlane.cluster rect{filter:none;}#chatgpt-mermaid-_r_2mr_ [data-look="neo"].node path{stroke:url(#chatgpt-mermaid-_r_2mr_-gradient);stroke-width:1px;}#chatgpt-mermaid-_r_2mr_ [data-look="neo"].node .outer-path{filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-_r_2mr_ [data-look="neo"].node .neo-line path{stroke:rgb(31, 78, 148);filter:none;}#chatgpt-mermaid-_r_2mr_ [data-look="neo"].node circle{stroke:url(#chatgpt-mermaid-_r_2mr_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-_r_2mr_ [data-look="neo"].node circle .state-start{fill:#000000;}#chatgpt-mermaid-_r_2mr_ [data-look="neo"].icon-shape .icon{fill:url(#chatgpt-mermaid-_r_2mr_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-_r_2mr_ [data-look="neo"].icon-shape .icon-neo path{stroke:url(#chatgpt-mermaid-_r_2mr_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-_r_2mr_ .node text{font-size:14px;font-weight:600;letter-spacing:normal;fill:rgb(153, 206, 255);}#chatgpt-mermaid-_r_2mr_ .edgeLabels text{font-size:13px;font-weight:600;letter-spacing:-0.08px;fill:rgb(153, 206, 255);}#chatgpt-mermaid-_r_2mr_ .node tspan[font-weight="normal"],#chatgpt-mermaid-_r_2mr_ .edgeLabels tspan[font-weight="normal"]{font-weight:600;}#chatgpt-mermaid-_r_2mr_ .edgeLabel .label rect{opacity:1;rx:13px;ry:13px;fill:rgb(0, 14, 26);stroke:rgb(26, 62, 95);stroke-width:1px;}#chatgpt-mermaid-_r_2mr_ .node rect,#chatgpt-mermaid-_r_2mr_ .node circle,#chatgpt-mermaid-_r_2mr_ .node ellipse,#chatgpt-mermaid-_r_2mr_ .node polygon,#chatgpt-mermaid-_r_2mr_ .node path{fill:rgb(0, 40, 77);stroke:rgba(255, 255, 255, 0.1);stroke-width:1px;}#chatgpt-mermaid-_r_2mr_ .node rect{rx:16px;ry:16px;}#chatgpt-mermaid-_r_2mr_ .mermaid-decision .label-container{fill:rgb(0, 14, 26);stroke:rgb(26, 62, 95);stroke-dasharray:2,2;}#chatgpt-mermaid-_r_2mr_ .edgePaths .flowchart-link{stroke:rgb(175, 175, 175);stroke-width:1px;stroke-linecap:round;stroke-linejoin:round;}#chatgpt-mermaid-_r_2mr_ .marker{fill:rgb(175, 175, 175);stroke:rgb(175, 175, 175);}#chatgpt-mermaid-_r_2mr_ :root{--mermaid-font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";}Tap SearchSearch ScreenEnter QuerySearch Local IndexDisplay ResultsSelect TrackOpen Song Space or Play





Search should support an empty state, loading state when necessary, no-results state, and normal results state.
8.4 Library
The Library provides access to the user's indexed music.

Potential browsing categories:
- All tracks.
- Artists.
- Albums.
- Recently added.
- Folders or sources, where available.
- Formats.
The final category arrangement should be confirmed during UI design.
8.5 Playlist Flow
#chatgpt-mermaid-_r_2n8_{font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";font-size:16px;fill:rgb(237, 237, 237);}@keyframes edge-animation-frame{from{stroke-dashoffset:0;}}@keyframes dash{to{stroke-dashoffset:0;}}#chatgpt-mermaid-_r_2n8_ .edge-animation-slow{stroke-dasharray:9,5!important;stroke-dashoffset:900;animation:dash 50s linear infinite;stroke-linecap:round;}#chatgpt-mermaid-_r_2n8_ .edge-animation-fast{stroke-dasharray:9,5!important;stroke-dashoffset:900;animation:dash 20s linear infinite;stroke-linecap:round;}#chatgpt-mermaid-_r_2n8_ .error-icon{fill:rgb(48, 48, 48);}#chatgpt-mermaid-_r_2n8_ .error-text{fill:rgb(237, 237, 237);stroke:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2n8_ .edge-thickness-normal{stroke-width:1px;}#chatgpt-mermaid-_r_2n8_ .edge-thickness-thick{stroke-width:3.5px;}#chatgpt-mermaid-_r_2n8_ .edge-pattern-solid{stroke-dasharray:0;}#chatgpt-mermaid-_r_2n8_ .edge-thickness-invisible{stroke-width:0;fill:none;}#chatgpt-mermaid-_r_2n8_ .edge-pattern-dashed{stroke-dasharray:3;}#chatgpt-mermaid-_r_2n8_ .edge-pattern-dotted{stroke-dasharray:2;}#chatgpt-mermaid-_r_2n8_ .marker{fill:rgb(175, 175, 175);stroke:rgb(175, 175, 175);}#chatgpt-mermaid-_r_2n8_ .marker.cross{stroke:rgb(175, 175, 175);}#chatgpt-mermaid-_r_2n8_ svg{font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";font-size:16px;}#chatgpt-mermaid-_r_2n8_ p{margin:0;}#chatgpt-mermaid-_r_2n8_ .label{font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";color:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2n8_ .cluster-label text{fill:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2n8_ .cluster-label span{color:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2n8_ .cluster-label span p{background-color:transparent;}#chatgpt-mermaid-_r_2n8_ .label text,#chatgpt-mermaid-_r_2n8_ span{fill:rgb(237, 237, 237);color:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2n8_ .node rect,#chatgpt-mermaid-_r_2n8_ .node circle,#chatgpt-mermaid-_r_2n8_ .node ellipse,#chatgpt-mermaid-_r_2n8_ .node polygon,#chatgpt-mermaid-_r_2n8_ .node path{fill:rgb(9, 23, 44);stroke:rgb(31, 78, 148);stroke-width:1px;}#chatgpt-mermaid-_r_2n8_ .rough-node .label text,#chatgpt-mermaid-_r_2n8_ .node .label text,#chatgpt-mermaid-_r_2n8_ .image-shape .label,#chatgpt-mermaid-_r_2n8_ .icon-shape .label{text-anchor:middle;}#chatgpt-mermaid-_r_2n8_ .node .katex path{fill:#000;stroke:#000;stroke-width:1px;}#chatgpt-mermaid-_r_2n8_ .rough-node .label,#chatgpt-mermaid-_r_2n8_ .node .label,#chatgpt-mermaid-_r_2n8_ .image-shape .label,#chatgpt-mermaid-_r_2n8_ .icon-shape .label{text-align:center;}#chatgpt-mermaid-_r_2n8_ .node.clickable{cursor:pointer;}#chatgpt-mermaid-_r_2n8_ .root .anchor path{fill:rgb(175, 175, 175)!important;stroke-width:0;stroke:rgb(175, 175, 175);}#chatgpt-mermaid-_r_2n8_ .arrowheadPath{fill:rgb(175, 175, 175);}#chatgpt-mermaid-_r_2n8_ .edgePath .path{stroke:rgb(175, 175, 175);stroke-width:1px;}#chatgpt-mermaid-_r_2n8_ .flowchart-link{stroke:rgb(175, 175, 175);fill:none;}#chatgpt-mermaid-_r_2n8_ .edgeLabel{background-color:rgb(0, 0, 0);text-align:center;}#chatgpt-mermaid-_r_2n8_ .edgeLabel p{background-color:rgb(0, 0, 0);}#chatgpt-mermaid-_r_2n8_ .edgeLabel rect{opacity:0.5;background-color:rgb(0, 0, 0);fill:rgb(0, 0, 0);}#chatgpt-mermaid-_r_2n8_ .labelBkg{background-color:rgba(0, 0, 0, 0.5);}#chatgpt-mermaid-_r_2n8_ .cluster rect{fill:rgb(48, 48, 48);stroke:rgba(255, 255, 255, 0.15);stroke-width:1px;}#chatgpt-mermaid-_r_2n8_ .cluster text{fill:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2n8_ .cluster span{color:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2n8_ div.mermaidTooltip{position:absolute;text-align:center;max-width:200px;padding:2px;font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";font-size:12px;background:rgb(48, 48, 48);border:1px solid rgba(255, 255, 255, 0.15);border-radius:2px;pointer-events:none;z-index:100;}#chatgpt-mermaid-_r_2n8_ .flowchartTitleText{text-anchor:middle;font-size:18px;fill:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2n8_ rect.text{fill:none;stroke-width:0;}#chatgpt-mermaid-_r_2n8_ .icon-shape,#chatgpt-mermaid-_r_2n8_ .image-shape{background-color:rgb(0, 0, 0);text-align:center;}#chatgpt-mermaid-_r_2n8_ .icon-shape p,#chatgpt-mermaid-_r_2n8_ .image-shape p{background-color:rgb(0, 0, 0);padding:2px;}#chatgpt-mermaid-_r_2n8_ .icon-shape .label rect,#chatgpt-mermaid-_r_2n8_ .image-shape .label rect{opacity:0.5;background-color:rgb(0, 0, 0);fill:rgb(0, 0, 0);}#chatgpt-mermaid-_r_2n8_ .label-icon{display:inline-block;height:1em;overflow:visible;vertical-align:-0.125em;}#chatgpt-mermaid-_r_2n8_ .node .label-icon path{fill:currentColor;stroke:revert;stroke-width:revert;}#chatgpt-mermaid-_r_2n8_ .node .neo-node{stroke:rgb(31, 78, 148);}#chatgpt-mermaid-_r_2n8_ [data-look="neo"].node rect,#chatgpt-mermaid-_r_2n8_ [data-look="neo"].cluster rect,#chatgpt-mermaid-_r_2n8_ [data-look="neo"].node polygon{stroke:url(#chatgpt-mermaid-_r_2n8_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-_r_2n8_ [data-look="neo"].swimlane.cluster rect{filter:none;}#chatgpt-mermaid-_r_2n8_ [data-look="neo"].node path{stroke:url(#chatgpt-mermaid-_r_2n8_-gradient);stroke-width:1px;}#chatgpt-mermaid-_r_2n8_ [data-look="neo"].node .outer-path{filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-_r_2n8_ [data-look="neo"].node .neo-line path{stroke:rgb(31, 78, 148);filter:none;}#chatgpt-mermaid-_r_2n8_ [data-look="neo"].node circle{stroke:url(#chatgpt-mermaid-_r_2n8_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-_r_2n8_ [data-look="neo"].node circle .state-start{fill:#000000;}#chatgpt-mermaid-_r_2n8_ [data-look="neo"].icon-shape .icon{fill:url(#chatgpt-mermaid-_r_2n8_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-_r_2n8_ [data-look="neo"].icon-shape .icon-neo path{stroke:url(#chatgpt-mermaid-_r_2n8_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-_r_2n8_ .node text{font-size:14px;font-weight:600;letter-spacing:normal;fill:rgb(153, 206, 255);}#chatgpt-mermaid-_r_2n8_ .edgeLabels text{font-size:13px;font-weight:600;letter-spacing:-0.08px;fill:rgb(153, 206, 255);}#chatgpt-mermaid-_r_2n8_ .node tspan[font-weight="normal"],#chatgpt-mermaid-_r_2n8_ .edgeLabels tspan[font-weight="normal"]{font-weight:600;}#chatgpt-mermaid-_r_2n8_ .edgeLabel .label rect{opacity:1;rx:13px;ry:13px;fill:rgb(0, 14, 26);stroke:rgb(26, 62, 95);stroke-width:1px;}#chatgpt-mermaid-_r_2n8_ .node rect,#chatgpt-mermaid-_r_2n8_ .node circle,#chatgpt-mermaid-_r_2n8_ .node ellipse,#chatgpt-mermaid-_r_2n8_ .node polygon,#chatgpt-mermaid-_r_2n8_ .node path{fill:rgb(0, 40, 77);stroke:rgba(255, 255, 255, 0.1);stroke-width:1px;}#chatgpt-mermaid-_r_2n8_ .node rect{rx:16px;ry:16px;}#chatgpt-mermaid-_r_2n8_ .mermaid-decision .label-container{fill:rgb(0, 14, 26);stroke:rgb(26, 62, 95);stroke-dasharray:2,2;}#chatgpt-mermaid-_r_2n8_ .edgePaths .flowchart-link{stroke:rgb(175, 175, 175);stroke-width:1px;stroke-linecap:round;stroke-linejoin:round;}#chatgpt-mermaid-_r_2n8_ .marker{fill:rgb(175, 175, 175);stroke:rgb(175, 175, 175);}#chatgpt-mermaid-_r_2n8_ :root{--mermaid-font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";}Open PlaylistsChoose List or Card ViewSelect PlaylistPlaylist DetailsPlayShuffleEdit Playlist





List and card views must always stay synchronized.
8.6 Player Flow
The Mini Player should be persistent while music is playing.
#chatgpt-mermaid-_r_2n9_{font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";font-size:16px;fill:rgb(237, 237, 237);}@keyframes edge-animation-frame{from{stroke-dashoffset:0;}}@keyframes dash{to{stroke-dashoffset:0;}}#chatgpt-mermaid-_r_2n9_ .edge-animation-slow{stroke-dasharray:9,5!important;stroke-dashoffset:900;animation:dash 50s linear infinite;stroke-linecap:round;}#chatgpt-mermaid-_r_2n9_ .edge-animation-fast{stroke-dasharray:9,5!important;stroke-dashoffset:900;animation:dash 20s linear infinite;stroke-linecap:round;}#chatgpt-mermaid-_r_2n9_ .error-icon{fill:rgb(48, 48, 48);}#chatgpt-mermaid-_r_2n9_ .error-text{fill:rgb(237, 237, 237);stroke:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2n9_ .edge-thickness-normal{stroke-width:1px;}#chatgpt-mermaid-_r_2n9_ .edge-thickness-thick{stroke-width:3.5px;}#chatgpt-mermaid-_r_2n9_ .edge-pattern-solid{stroke-dasharray:0;}#chatgpt-mermaid-_r_2n9_ .edge-thickness-invisible{stroke-width:0;fill:none;}#chatgpt-mermaid-_r_2n9_ .edge-pattern-dashed{stroke-dasharray:3;}#chatgpt-mermaid-_r_2n9_ .edge-pattern-dotted{stroke-dasharray:2;}#chatgpt-mermaid-_r_2n9_ .marker{fill:rgb(175, 175, 175);stroke:rgb(175, 175, 175);}#chatgpt-mermaid-_r_2n9_ .marker.cross{stroke:rgb(175, 175, 175);}#chatgpt-mermaid-_r_2n9_ svg{font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";font-size:16px;}#chatgpt-mermaid-_r_2n9_ p{margin:0;}#chatgpt-mermaid-_r_2n9_ .label{font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";color:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2n9_ .cluster-label text{fill:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2n9_ .cluster-label span{color:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2n9_ .cluster-label span p{background-color:transparent;}#chatgpt-mermaid-_r_2n9_ .label text,#chatgpt-mermaid-_r_2n9_ span{fill:rgb(237, 237, 237);color:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2n9_ .node rect,#chatgpt-mermaid-_r_2n9_ .node circle,#chatgpt-mermaid-_r_2n9_ .node ellipse,#chatgpt-mermaid-_r_2n9_ .node polygon,#chatgpt-mermaid-_r_2n9_ .node path{fill:rgb(9, 23, 44);stroke:rgb(31, 78, 148);stroke-width:1px;}#chatgpt-mermaid-_r_2n9_ .rough-node .label text,#chatgpt-mermaid-_r_2n9_ .node .label text,#chatgpt-mermaid-_r_2n9_ .image-shape .label,#chatgpt-mermaid-_r_2n9_ .icon-shape .label{text-anchor:middle;}#chatgpt-mermaid-_r_2n9_ .node .katex path{fill:#000;stroke:#000;stroke-width:1px;}#chatgpt-mermaid-_r_2n9_ .rough-node .label,#chatgpt-mermaid-_r_2n9_ .node .label,#chatgpt-mermaid-_r_2n9_ .image-shape .label,#chatgpt-mermaid-_r_2n9_ .icon-shape .label{text-align:center;}#chatgpt-mermaid-_r_2n9_ .node.clickable{cursor:pointer;}#chatgpt-mermaid-_r_2n9_ .root .anchor path{fill:rgb(175, 175, 175)!important;stroke-width:0;stroke:rgb(175, 175, 175);}#chatgpt-mermaid-_r_2n9_ .arrowheadPath{fill:rgb(175, 175, 175);}#chatgpt-mermaid-_r_2n9_ .edgePath .path{stroke:rgb(175, 175, 175);stroke-width:1px;}#chatgpt-mermaid-_r_2n9_ .flowchart-link{stroke:rgb(175, 175, 175);fill:none;}#chatgpt-mermaid-_r_2n9_ .edgeLabel{background-color:rgb(0, 0, 0);text-align:center;}#chatgpt-mermaid-_r_2n9_ .edgeLabel p{background-color:rgb(0, 0, 0);}#chatgpt-mermaid-_r_2n9_ .edgeLabel rect{opacity:0.5;background-color:rgb(0, 0, 0);fill:rgb(0, 0, 0);}#chatgpt-mermaid-_r_2n9_ .labelBkg{background-color:rgba(0, 0, 0, 0.5);}#chatgpt-mermaid-_r_2n9_ .cluster rect{fill:rgb(48, 48, 48);stroke:rgba(255, 255, 255, 0.15);stroke-width:1px;}#chatgpt-mermaid-_r_2n9_ .cluster text{fill:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2n9_ .cluster span{color:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2n9_ div.mermaidTooltip{position:absolute;text-align:center;max-width:200px;padding:2px;font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";font-size:12px;background:rgb(48, 48, 48);border:1px solid rgba(255, 255, 255, 0.15);border-radius:2px;pointer-events:none;z-index:100;}#chatgpt-mermaid-_r_2n9_ .flowchartTitleText{text-anchor:middle;font-size:18px;fill:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2n9_ rect.text{fill:none;stroke-width:0;}#chatgpt-mermaid-_r_2n9_ .icon-shape,#chatgpt-mermaid-_r_2n9_ .image-shape{background-color:rgb(0, 0, 0);text-align:center;}#chatgpt-mermaid-_r_2n9_ .icon-shape p,#chatgpt-mermaid-_r_2n9_ .image-shape p{background-color:rgb(0, 0, 0);padding:2px;}#chatgpt-mermaid-_r_2n9_ .icon-shape .label rect,#chatgpt-mermaid-_r_2n9_ .image-shape .label rect{opacity:0.5;background-color:rgb(0, 0, 0);fill:rgb(0, 0, 0);}#chatgpt-mermaid-_r_2n9_ .label-icon{display:inline-block;height:1em;overflow:visible;vertical-align:-0.125em;}#chatgpt-mermaid-_r_2n9_ .node .label-icon path{fill:currentColor;stroke:revert;stroke-width:revert;}#chatgpt-mermaid-_r_2n9_ .node .neo-node{stroke:rgb(31, 78, 148);}#chatgpt-mermaid-_r_2n9_ [data-look="neo"].node rect,#chatgpt-mermaid-_r_2n9_ [data-look="neo"].cluster rect,#chatgpt-mermaid-_r_2n9_ [data-look="neo"].node polygon{stroke:url(#chatgpt-mermaid-_r_2n9_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-_r_2n9_ [data-look="neo"].swimlane.cluster rect{filter:none;}#chatgpt-mermaid-_r_2n9_ [data-look="neo"].node path{stroke:url(#chatgpt-mermaid-_r_2n9_-gradient);stroke-width:1px;}#chatgpt-mermaid-_r_2n9_ [data-look="neo"].node .outer-path{filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-_r_2n9_ [data-look="neo"].node .neo-line path{stroke:rgb(31, 78, 148);filter:none;}#chatgpt-mermaid-_r_2n9_ [data-look="neo"].node circle{stroke:url(#chatgpt-mermaid-_r_2n9_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-_r_2n9_ [data-look="neo"].node circle .state-start{fill:#000000;}#chatgpt-mermaid-_r_2n9_ [data-look="neo"].icon-shape .icon{fill:url(#chatgpt-mermaid-_r_2n9_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-_r_2n9_ [data-look="neo"].icon-shape .icon-neo path{stroke:url(#chatgpt-mermaid-_r_2n9_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-_r_2n9_ .node text{font-size:14px;font-weight:600;letter-spacing:normal;fill:rgb(153, 206, 255);}#chatgpt-mermaid-_r_2n9_ .edgeLabels text{font-size:13px;font-weight:600;letter-spacing:-0.08px;fill:rgb(153, 206, 255);}#chatgpt-mermaid-_r_2n9_ .node tspan[font-weight="normal"],#chatgpt-mermaid-_r_2n9_ .edgeLabels tspan[font-weight="normal"]{font-weight:600;}#chatgpt-mermaid-_r_2n9_ .edgeLabel .label rect{opacity:1;rx:13px;ry:13px;fill:rgb(0, 14, 26);stroke:rgb(26, 62, 95);stroke-width:1px;}#chatgpt-mermaid-_r_2n9_ .node rect,#chatgpt-mermaid-_r_2n9_ .node circle,#chatgpt-mermaid-_r_2n9_ .node ellipse,#chatgpt-mermaid-_r_2n9_ .node polygon,#chatgpt-mermaid-_r_2n9_ .node path{fill:rgb(0, 40, 77);stroke:rgba(255, 255, 255, 0.1);stroke-width:1px;}#chatgpt-mermaid-_r_2n9_ .node rect{rx:16px;ry:16px;}#chatgpt-mermaid-_r_2n9_ .mermaid-decision .label-container{fill:rgb(0, 14, 26);stroke:rgb(26, 62, 95);stroke-dasharray:2,2;}#chatgpt-mermaid-_r_2n9_ .edgePaths .flowchart-link{stroke:rgb(175, 175, 175);stroke-width:1px;stroke-linecap:round;stroke-linejoin:round;}#chatgpt-mermaid-_r_2n9_ .marker{fill:rgb(175, 175, 175);stroke:rgb(175, 175, 175);}#chatgpt-mermaid-_r_2n9_ :root{--mermaid-font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";}Track StartsMini Player VisibleTap Mini PlayerFull PlayerPlayback ControlsQueueTrack Details





8.7 Smart Sort Flow
Smart Sort should be launched deliberately by the user.

It must show the proposed file operations before execution.

No destructive operation should occur without clear approval.

09 — ONBOARDING
9.1 Onboarding Goal
Onboarding should explain Spot's purpose and help the user make their local music available.

It should be short and practical.

Do not introduce account creation as a mandatory step.
9.2 Proposed Onboarding Sequence
#chatgpt-mermaid-_r_2na_{font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";font-size:16px;fill:rgb(237, 237, 237);}@keyframes edge-animation-frame{from{stroke-dashoffset:0;}}@keyframes dash{to{stroke-dashoffset:0;}}#chatgpt-mermaid-_r_2na_ .edge-animation-slow{stroke-dasharray:9,5!important;stroke-dashoffset:900;animation:dash 50s linear infinite;stroke-linecap:round;}#chatgpt-mermaid-_r_2na_ .edge-animation-fast{stroke-dasharray:9,5!important;stroke-dashoffset:900;animation:dash 20s linear infinite;stroke-linecap:round;}#chatgpt-mermaid-_r_2na_ .error-icon{fill:rgb(48, 48, 48);}#chatgpt-mermaid-_r_2na_ .error-text{fill:rgb(237, 237, 237);stroke:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2na_ .edge-thickness-normal{stroke-width:1px;}#chatgpt-mermaid-_r_2na_ .edge-thickness-thick{stroke-width:3.5px;}#chatgpt-mermaid-_r_2na_ .edge-pattern-solid{stroke-dasharray:0;}#chatgpt-mermaid-_r_2na_ .edge-thickness-invisible{stroke-width:0;fill:none;}#chatgpt-mermaid-_r_2na_ .edge-pattern-dashed{stroke-dasharray:3;}#chatgpt-mermaid-_r_2na_ .edge-pattern-dotted{stroke-dasharray:2;}#chatgpt-mermaid-_r_2na_ .marker{fill:rgb(175, 175, 175);stroke:rgb(175, 175, 175);}#chatgpt-mermaid-_r_2na_ .marker.cross{stroke:rgb(175, 175, 175);}#chatgpt-mermaid-_r_2na_ svg{font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";font-size:16px;}#chatgpt-mermaid-_r_2na_ p{margin:0;}#chatgpt-mermaid-_r_2na_ .label{font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";color:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2na_ .cluster-label text{fill:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2na_ .cluster-label span{color:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2na_ .cluster-label span p{background-color:transparent;}#chatgpt-mermaid-_r_2na_ .label text,#chatgpt-mermaid-_r_2na_ span{fill:rgb(237, 237, 237);color:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2na_ .node rect,#chatgpt-mermaid-_r_2na_ .node circle,#chatgpt-mermaid-_r_2na_ .node ellipse,#chatgpt-mermaid-_r_2na_ .node polygon,#chatgpt-mermaid-_r_2na_ .node path{fill:rgb(9, 23, 44);stroke:rgb(31, 78, 148);stroke-width:1px;}#chatgpt-mermaid-_r_2na_ .rough-node .label text,#chatgpt-mermaid-_r_2na_ .node .label text,#chatgpt-mermaid-_r_2na_ .image-shape .label,#chatgpt-mermaid-_r_2na_ .icon-shape .label{text-anchor:middle;}#chatgpt-mermaid-_r_2na_ .node .katex path{fill:#000;stroke:#000;stroke-width:1px;}#chatgpt-mermaid-_r_2na_ .rough-node .label,#chatgpt-mermaid-_r_2na_ .node .label,#chatgpt-mermaid-_r_2na_ .image-shape .label,#chatgpt-mermaid-_r_2na_ .icon-shape .label{text-align:center;}#chatgpt-mermaid-_r_2na_ .node.clickable{cursor:pointer;}#chatgpt-mermaid-_r_2na_ .root .anchor path{fill:rgb(175, 175, 175)!important;stroke-width:0;stroke:rgb(175, 175, 175);}#chatgpt-mermaid-_r_2na_ .arrowheadPath{fill:rgb(175, 175, 175);}#chatgpt-mermaid-_r_2na_ .edgePath .path{stroke:rgb(175, 175, 175);stroke-width:1px;}#chatgpt-mermaid-_r_2na_ .flowchart-link{stroke:rgb(175, 175, 175);fill:none;}#chatgpt-mermaid-_r_2na_ .edgeLabel{background-color:rgb(0, 0, 0);text-align:center;}#chatgpt-mermaid-_r_2na_ .edgeLabel p{background-color:rgb(0, 0, 0);}#chatgpt-mermaid-_r_2na_ .edgeLabel rect{opacity:0.5;background-color:rgb(0, 0, 0);fill:rgb(0, 0, 0);}#chatgpt-mermaid-_r_2na_ .labelBkg{background-color:rgba(0, 0, 0, 0.5);}#chatgpt-mermaid-_r_2na_ .cluster rect{fill:rgb(48, 48, 48);stroke:rgba(255, 255, 255, 0.15);stroke-width:1px;}#chatgpt-mermaid-_r_2na_ .cluster text{fill:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2na_ .cluster span{color:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2na_ div.mermaidTooltip{position:absolute;text-align:center;max-width:200px;padding:2px;font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";font-size:12px;background:rgb(48, 48, 48);border:1px solid rgba(255, 255, 255, 0.15);border-radius:2px;pointer-events:none;z-index:100;}#chatgpt-mermaid-_r_2na_ .flowchartTitleText{text-anchor:middle;font-size:18px;fill:rgb(237, 237, 237);}#chatgpt-mermaid-_r_2na_ rect.text{fill:none;stroke-width:0;}#chatgpt-mermaid-_r_2na_ .icon-shape,#chatgpt-mermaid-_r_2na_ .image-shape{background-color:rgb(0, 0, 0);text-align:center;}#chatgpt-mermaid-_r_2na_ .icon-shape p,#chatgpt-mermaid-_r_2na_ .image-shape p{background-color:rgb(0, 0, 0);padding:2px;}#chatgpt-mermaid-_r_2na_ .icon-shape .label rect,#chatgpt-mermaid-_r_2na_ .image-shape .label rect{opacity:0.5;background-color:rgb(0, 0, 0);fill:rgb(0, 0, 0);}#chatgpt-mermaid-_r_2na_ .label-icon{display:inline-block;height:1em;overflow:visible;vertical-align:-0.125em;}#chatgpt-mermaid-_r_2na_ .node .label-icon path{fill:currentColor;stroke:revert;stroke-width:revert;}#chatgpt-mermaid-_r_2na_ .node .neo-node{stroke:rgb(31, 78, 148);}#chatgpt-mermaid-_r_2na_ [data-look="neo"].node rect,#chatgpt-mermaid-_r_2na_ [data-look="neo"].cluster rect,#chatgpt-mermaid-_r_2na_ [data-look="neo"].node polygon{stroke:url(#chatgpt-mermaid-_r_2na_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-_r_2na_ [data-look="neo"].swimlane.cluster rect{filter:none;}#chatgpt-mermaid-_r_2na_ [data-look="neo"].node path{stroke:url(#chatgpt-mermaid-_r_2na_-gradient);stroke-width:1px;}#chatgpt-mermaid-_r_2na_ [data-look="neo"].node .outer-path{filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-_r_2na_ [data-look="neo"].node .neo-line path{stroke:rgb(31, 78, 148);filter:none;}#chatgpt-mermaid-_r_2na_ [data-look="neo"].node circle{stroke:url(#chatgpt-mermaid-_r_2na_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-_r_2na_ [data-look="neo"].node circle .state-start{fill:#000000;}#chatgpt-mermaid-_r_2na_ [data-look="neo"].icon-shape .icon{fill:url(#chatgpt-mermaid-_r_2na_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-_r_2na_ [data-look="neo"].icon-shape .icon-neo path{stroke:url(#chatgpt-mermaid-_r_2na_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-_r_2na_ .node text{font-size:14px;font-weight:600;letter-spacing:normal;fill:rgb(153, 206, 255);}#chatgpt-mermaid-_r_2na_ .edgeLabels text{font-size:13px;font-weight:600;letter-spacing:-0.08px;fill:rgb(153, 206, 255);}#chatgpt-mermaid-_r_2na_ .node tspan[font-weight="normal"],#chatgpt-mermaid-_r_2na_ .edgeLabels tspan[font-weight="normal"]{font-weight:600;}#chatgpt-mermaid-_r_2na_ .edgeLabel .label rect{opacity:1;rx:13px;ry:13px;fill:rgb(0, 14, 26);stroke:rgb(26, 62, 95);stroke-width:1px;}#chatgpt-mermaid-_r_2na_ .node rect,#chatgpt-mermaid-_r_2na_ .node circle,#chatgpt-mermaid-_r_2na_ .node ellipse,#chatgpt-mermaid-_r_2na_ .node polygon,#chatgpt-mermaid-_r_2na_ .node path{fill:rgb(0, 40, 77);stroke:rgba(255, 255, 255, 0.1);stroke-width:1px;}#chatgpt-mermaid-_r_2na_ .node rect{rx:16px;ry:16px;}#chatgpt-mermaid-_r_2na_ .mermaid-decision .label-container{fill:rgb(0, 14, 26);stroke:rgb(26, 62, 95);stroke-dasharray:2,2;}#chatgpt-mermaid-_r_2na_ .edgePaths .flowchart-link{stroke:rgb(175, 175, 175);stroke-width:1px;stroke-linecap:round;stroke-linejoin:round;}#chatgpt-mermaid-_r_2na_ .marker{fill:rgb(175, 175, 175);stroke:rgb(175, 175, 175);}#chatgpt-mermaid-_r_2na_ :root{--mermaid-font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";}WelcomeIntroduce SpotExplain Local Music AccessRequest Source PermissionPermission Granted?Scan MusicExplain How to Grant AccessShow Scan SummaryHomeYesNo





9.3 Welcome Screen
Explain:
- Spot is designed for personal music collections.
- Core playback works offline.
- The user's files remain under their control.
9.4 Permissions
Permission requests should be contextual.

Do not request unrelated permissions during the initial launch.

If permission is denied:
- Explain what cannot work.
- Provide a way to retry.
- Keep other accessible parts of the app usable.
9.5 First Library Scan
The first scan should:
1. Explain what Spot will scan.
2. Obtain the required access.
3. Identify supported files.
4. Read available metadata.
5. Build the local index.
6. Show the number of tracks discovered.
7. Navigate to Home.
The scan must not reorganize the user's folders.

10 — USER QUERIES & SEARCH
10.1 Search Philosophy
Search should be fast, local, predictable, and easy to use.

It should not require a network connection.
10.2 Search Categories
- Track.
- Artist.
- Album.
- Playlist.
- Available metadata.
10.3 Search Behaviour
Search should:
- Update results as the user types.
- Handle capitalization differences.
- Handle missing metadata.
- Avoid duplicate results.
- Support empty queries.
- Display a useful no-results state.
- Preserve the user's query when returning from a result.
10.4 Example Queries
Query	Expected Behaviour
Night Changes	Find matching tracks
Alan Walker	Find matching artist entries
FLAC	Filter or find tracks by format if format search is supported
Chill	Find matching playlists or metadata
Album Name	Find matching albums

10.5 Natural Language Search
Natural-language search such as:
- "Show me my recently added songs."
- "Find all my FLAC tracks."
- "Show songs by this artist."
may be considered as a future enhancement.

It should not be a dependency for the initial search implementation.

11 — WIREFRAMES
These are structural wireframes, not final pixel-perfect designs.
11.1 Home
┌─────────────────────────────┐
│ Spot                 Search │
│                             │
│ Good evening                │
│                             │
│ ┌─────────────┐ ┌─────────┐ │
│ │ Recent Mix  │ │ Album   │ │
│ └─────────────┘ └─────────┘ │
│                             │
│ Recently Played             │
│                             │
│ ┌─────────────────────────┐ │
│ │ Artwork  Track Name     │ │
│ │          Artist         │ │
│ └─────────────────────────┘ │
│                             │
│ Made for your library       │
│                             │
│ ┌─────────────────────────┐ │
│ │ Artwork  Playlist       │ │
│ └─────────────────────────┘ │
│                             │
│ ─────────────────────────── │
│ Mini Player                 │
│ ─────────────────────────── │
│ Home   Search   Library     │
└─────────────────────────────┘


11.2 Search
┌─────────────────────────────┐
│ ← Search                    │
│                             │
│ ┌─────────────────────────┐ │
│ │ Search your music...    │ │
│ └─────────────────────────┘ │
│                             │
│ Recent Searches             │
│                             │
│ Results                     │
│                             │
│ ┌─────────────────────────┐ │
│ │ Artwork  Track Name     │ │
│ │          Artist         │ │
│ │          FLAC           │ │
│ └─────────────────────────┘ │
│                             │
│ Mini Player                 │
└─────────────────────────────┘


11.3 Library
┌─────────────────────────────┐
│ Your Library          +     │
│                             │
│ [Tracks] [Albums] [Artists] │
│                             │
│ Sort                    ⋮   │
│                             │
│ ┌─────────────────────────┐ │
│ │ Artwork  Track Name     │ │
│ │          Artist         │ │
│ │          FLAC            │ │
│ └─────────────────────────┘ │
│                             │
│ ┌─────────────────────────┐ │
│ │ Artwork  Track Name     │ │
│ │          Artist         │ │
│ │          MP3             │ │
│ └─────────────────────────┘ │
│                             │
│ Mini Player                 │
│ Navigation                  │
└─────────────────────────────┘


11.4 Playlist
┌─────────────────────────────┐
│ ← Playlist                  │
│                             │
│       [Artwork]             │
│                             │
│       Playlist Name         │
│       24 Tracks              │
│                             │
│ [Shuffle]       [Play]      │
│                             │
│ Tracks                      │
│                             │
│ Track 01              ⋮     │
│ Track 02              ⋮     │
│ Track 03              ⋮     │
│ Track 04              ⋮     │
│                             │
│ Mini Player                 │
└─────────────────────────────┘


11.5 Full Player
┌─────────────────────────────┐
│           Playing           │
│                             │
│                             │
│       ┌─────────────┐       │
│       │             │       │
│       │   Artwork   │       │
│       │             │       │
│       └─────────────┘       │
│                             │
│ Track Name             ♡    │
│ Artist Name                 │
│                             │
│ ━━━━━━━━━●━━━━━━━━━━━━      │
│ 01:24              03:42    │
│                             │
│       ↻  ◀  ▶  ▶▶  🔀       │
│                             │
│ Queue                 ⋮     │
└─────────────────────────────┘


11.6 Song Space
┌─────────────────────────────┐
│ ← Song Space                │
│                             │
│       ┌─────────────┐       │
│       │   Artwork   │       │
│       └─────────────┘       │
│                             │
│ Track Name                  │
│ Artist                      │
│ Album                       │
│                             │
│ Audio Information           │
│ Format: FLAC                │
│ Duration: 03:42             │
│                             │
│ File Information            │
│ Location: Available source  │
│                             │
│ [Play]          [More]      │
└─────────────────────────────┘


11.7 Smart Sort
┌─────────────────────────────┐
│ ← Smart Sort                │
│                             │
│ Organize your music         │
│                             │
│ Selected Source             │
│ Music Folder                │
│                             │
│ [Analyze Files]             │
│                             │
│ Proposed Organization       │
│                             │
│ Artist/Album/Track           │
│                             │
│ 120 Files                   │
│ 3 Conflicts                 │
│                             │
│ [Review Changes]            │
│                             │
│ [Confirm and Organize]      │
└─────────────────────────────┘



12 — UI WIREFRAMES & INTERACTION SPECIFICATION
12.1 Home Interaction
- Search begins as a prominent pill.
- Search collapses into a compact top-right pill as the user scrolls.
- Home content should remain scrollable.
- Mini Player stays accessible.
- Tapping a track should start playback or open its relevant detail view according to the interaction context.
12.2 Mini Player
The Mini Player should display:
- Artwork thumbnail.
- Track title.
- Artist.
- Play/pause control.
- Optional progress indicator.
Tapping the main Mini Player area opens the Full Player.

The playback controller must remain independent of the screen lifecycle.
12.3 Full Player
The Full Player should prioritize:
1. Artwork.
2. Track title.
3. Artist.
4. Playback progress.
5. Playback controls.
6. Queue and additional actions.
Controls must remain easy to reach.
12.4 Playlist Views
The user can switch between List and Card presentations.

The switch must preserve:
- Playlist identity.
- Playlist contents.
- Track order.
- Playback state.
- Selected playlist.
12.5 Song Space
Song Space should provide more detailed track information than a normal track row.

It should not duplicate the entire Full Player.

The user should be able to access relevant track actions without navigating through multiple unrelated screens.
12.6 Settings
Settings should be grouped logically.

Suggested groups:
- Appearance.
- Playback.
- Library.
- Storage and permissions.
- Smart Sort.
- About Spot.
Avoid placing unrelated options into one long, unstructured list.

13 — SECURITY & PRIVACY
13.1 Privacy Philosophy
Spot should minimize collection and transmission of user data.

The local music library is personal user data and should be treated accordingly.
13.2 Local-First Requirements
- Core library information should remain local.
- Playback should not require network access.
- Search should operate locally.
- Playlist data should remain local.
- User preferences should remain local.
- No unnecessary telemetry should be introduced.
Any future network functionality must be documented separately and must clearly explain what information leaves the device.
13.3 File Safety
Spot must never silently:
- Delete user music.
- Move user music.
- Rename user music.
- Rewrite metadata.
- Overwrite files.
All file operations must be explicitly initiated and approved.
13.4 Permission Safety
Use platform-approved permission mechanisms.

Request access only when required.

Handle:
- Denied permissions.
- Revoked permissions.
- Inaccessible files.
- Deleted files.
- Unavailable external storage.
- Invalid source references.
13.5 Metadata Safety
Metadata is untrusted input.

The application should handle:
- Invalid strings.
- Unusually large metadata fields.
- Missing artwork.
- Corrupted metadata.
- Unsupported encodings.
- Malformed files.
Metadata must never be treated as executable instructions or trusted paths.
13.6 Error Logging
Logs should not unnecessarily contain:
- Private file paths.
- Sensitive user information.
- Personal metadata.
- Unnecessary library contents.

14 — AUTHENTICATION & AUTHORIZATION
14.1 Authentication
The initial Spot product model does not require a user account.

There should be no mandatory:
- Email registration.
- Password.
- Social login.
- Cloud identity.
- Online account verification.
A user should be able to launch Spot and use its core features without creating an account.
14.2 Authorization
Authorization is based on the operating system's file-access permissions.
Android
Use the appropriate Android permission or Storage Access Framework mechanism for the selected source.
iOS
Use supported file access and document-picker mechanisms.

Maintain access only within the permissions granted by the user and the platform.
14.3 Future Authentication
If cloud synchronization or account-based features are introduced later, they must be designed as a separate product decision.

Do not build a cloud authentication system into the MVP without approval.

15 — QA & TESTING
15.1 Testing Philosophy
Spot must be tested for both functional correctness and user experience.

Testing should cover real devices, different music libraries, storage conditions, and lifecycle events.
15.2 Core Test Matrix
Area	Test
Launch	App launches without errors
Permissions	Denied permission handled
Scanning	Supported files discovered
Metadata	Missing metadata handled
Duplicates	Duplicate records avoided
Playback	Play and pause work
Queue	Next and previous work
Background	Playback continues when supported
Interruptions	Audio interruption handled
Search	Results match local library
Playlists	Create, edit and delete work
PlayCards	Views remain synchronized
Themes	Switching themes works
Format badges	Correct format displayed
Smart Sort	Preview appears before execution
File safety	Scan does not modify files
Offline	Core functionality works offline

15.3 Playback Tests
Test:
- Starting playback.
- Pausing.
- Resuming.
- Seeking.
- Changing tracks.
- Empty queues.
- Missing files.
- Corrupted files.
- Headphone disconnection.
- Incoming calls or other audio interruptions.
- App backgrounding.
- App termination and relaunch.
15.4 Storage Tests
Test:
- Empty libraries.
- Large libraries.
- Multiple sources.
- Permission revocation.
- Removed files.
- Unavailable files.
- Duplicate files.
- Invalid metadata.
- Unsupported formats.
15.5 Smart Sort Tests
Test:
- No files selected.
- No valid metadata.
- Conflicting destination names.
- Permission loss.
- User cancellation.
- Partial operation failure.
- Recovery after interruption.
- Verification after file operations.
No test should assume that scanning itself changes file locations.
15.6 Release Gate
A build should not be considered release-ready until:
- Core playback tests pass.
- Library scanning is stable.
- File-safety tests pass.
- Permission handling works.
- No critical crashes remain.
- Both themes are usable.
- Background playback works within platform limitations.
- Offline operation is verified.

16 — AGENTS.md
Instructions for AI Coding Agents
You are working on Spot Mobile.

Your job is to implement the product described in this manual while preserving its design principles and platform requirements.
16.1 Platform Identity
Android must use:
- Kotlin.
- Jetpack Compose.
- Native Android APIs.
iOS must use:
- Swift.
- SwiftUI.
- Native iOS APIs.
Do not introduce Flutter, React Native, or another cross-platform UI runtime.
16.2 Product Identity
Spot is:
- A local music player.
- Offline-first.
- Minimal.
- Native.
- User-controlled.
Do not turn it into a streaming application or social network.
16.3 Architecture Rules
- Keep UI separate from business logic.
- Keep playback logic centralized.
- Keep persistence behind repositories.
- Avoid unnecessary dependencies.
- Keep platform-specific implementation native.
- Maintain consistent product behaviour across platforms.
- Avoid duplicated business logic within the same platform.
16.4 UI Rules
- Follow the Spot design system.
- Maintain both themes.
- Keep the interface minimal.
- Use consistent spacing and typography.
- Avoid unnecessary visual effects.
- Preserve accessibility.
- Support system safe areas.
- Keep controls responsive.
16.5 File Safety Rules
These are mandatory:
1. Scanning is read-only.
2. Scanning must never move files.
3. Scanning must never rename files.
4. Scanning must never delete files.
5. Smart Sort requires a preview.
6. File operations require explicit confirmation.
7. Never silently overwrite files.
8. Report failures clearly.
16.6 Implementation Rules
Before implementing a feature:
1. Read the relevant product requirements.
2. Read the architecture section.
3. Check the existing codebase.
4. Understand existing patterns.
5. Identify platform constraints.
6. Plan the implementation.
7. Implement the smallest coherent change.
8. Test the change.
9. Report what changed.
Do not rewrite unrelated code.
16.7 Agent Reporting
After completing a task, report:
- Files changed.
- Features implemented.
- Architectural decisions.
- Tests performed.
- Test results.
- Known limitations.
- Remaining work.
Never claim a test passed if it was not executed.

17 — MASTER IMPLEMENTATION PROMPT
Prompt for an AI Coding Agent
You are the lead native mobile engineer responsible for building Spot Mobile.

Read this entire documentation manual before making changes.

Your responsibility is to implement Spot as a polished, reliable, offline-first music player for Android and iOS.
Platform Requirements
For Android, use Kotlin and Jetpack Compose.

For iOS, use Swift and SwiftUI.

Do not introduce a cross-platform UI framework.

Each platform should have a native implementation.
Product Requirements
Spot must prioritize:
- Local music playback.
- Offline functionality.
- Music library management.
- Search.
- Playlists.
- PlayCards.
- Song Space.
- Smart Sort.
- Audio format badges.
- Spot Music theme.
- Spot Studio theme.
Engineering Requirements
Use modular architecture.

Separate:
- Presentation.
- Domain logic.
- Data access.
- Playback.
- Navigation.
- Permissions.
Do not allow UI components to own independent playback engines.
Design Requirements
Follow the Spot design direction:

Spot Music: Dark, immersive, artwork-first, minimal, green accent.

Spot Studio: Light, editorial, structured, professional.

Both themes must share the same functionality.
File Safety
Scanning must be read-only.

Smart Sort must preview operations and require confirmation.

Never silently modify user files.
Development Process
Do not attempt to implement the entire application in one uncontrolled change.

Work feature by feature.

For each feature:
1. Inspect the current implementation.
2. Identify dependencies.
3. Define acceptance criteria.
4. Implement the feature.
5. Test it.
6. Check regressions.
7. Document the result.
Definition of Done
A feature is complete only when:
- It meets its acceptance criteria.
- It works with the existing architecture.
- It handles errors.
- It respects permissions.
- It follows the design system.
- It has appropriate tests.
- It does not break existing functionality.
Do not replace working architecture simply because a different approach seems more convenient.

Do not invent product requirements that are not documented.

When a requirement is unclear, identify the uncertainty and propose the smallest safe implementation.

18 — DEVELOPMENT RULES
18.1 General Rules
- Prioritize maintainability.
- Avoid unnecessary abstractions.
- Avoid premature optimization.
- Avoid oversized dependencies.
- Keep naming consistent.
- Write readable code.
- Handle errors explicitly.
- Preserve existing working features.
18.2 UI Rules
- Reuse design tokens.
- Reuse components where appropriate.
- Avoid duplicated UI implementations.
- Support both themes.
- Maintain accessible contrast.
- Respect native platform conventions.
18.3 Data Rules
- Keep local data consistent.
- Avoid duplicate track records.
- Handle missing metadata.
- Handle inaccessible files.
- Do not assume every track has artwork.
- Do not assume every file has complete tags.
18.4 Playback Rules
- Maintain one authoritative playback state.
- Keep queue state consistent.
- Handle audio interruptions.
- Handle missing files.
- Do not stop playback unnecessarily during navigation.
- Respect operating system background-audio restrictions.
18.5 Performance Rules
- Do not load every artwork image at full resolution simultaneously.
- Use appropriate image caching.
- Avoid blocking the main UI thread.
- Process large scans incrementally.
- Avoid unnecessary database queries.
- Keep scrolling smooth.
18.6 Cross-Platform Consistency
Android and iOS should share:
- Feature definitions.
- Product terminology.
- Core workflows.
- Data concepts.
- Design principles.
- Expected results.
They may differ in:
- Navigation implementation.
- Permission handling.
- Background execution.
- Storage access.
- System media controls.
- Native interaction patterns.

19 — IMPLEMENTATION ROADMAP
Phase 1: Foundation
- Create Android project.
- Create iOS project.
- Establish design tokens.
- Establish navigation.
- Implement theme switching.
- Establish persistence.
- Establish domain models.
Phase 2: Music Library
- Implement source selection.
- Implement scanning.
- Implement metadata parsing.
- Implement local indexing.
- Implement library browsing.
- Implement format badges.
Phase 3: Playback
- Implement playback controller.
- Implement queue.
- Implement Mini Player.
- Implement Full Player.
- Implement background playback.
- Implement system media controls.
Phase 4: Library Experience
- Implement Search.
- Implement playlists.
- Implement playlist editing.
- Implement PlayCards.
- Implement Song Space.
Phase 5: Smart Sort
- Implement file analysis.
- Implement sort-plan generation.
- Implement preview.
- Implement confirmation.
- Implement operation execution.
- Implement verification and error reporting.
Phase 6: Polish
- Refine animations.
- Refine artwork handling.
- Improve empty states.
- Improve error states.
- Improve accessibility.
- Improve performance.
Phase 7: Testing and Release
- Unit tests.
- Integration tests.
- UI tests.
- Playback tests.
- Storage tests.
- Permission tests.
- Real-device testing.
- Release preparation.

20 — OPEN DECISIONS & FUTURE CONSIDERATIONS
The following decisions should not be silently assumed by developers or AI agents.
Topic	Decision needed
Minimum Android version	TBD
Minimum iOS version	TBD
iOS persistence	SwiftData or Core Data
Android storage strategy	Confirm supported source model
Supported audio codecs	Define and test per platform
Gapless playback	Confirm MVP or later
ReplayGain	Future consideration
Equalizer	Future consideration
Lyrics	Confirm whether in scope
Metadata editing	Confirm whether in scope
Smart Sort templates	Define exact folder structures
File collision policy	Define skip/rename/replace behaviour
Backup and restore	Future consideration
Cloud sync	Not part of initial product model
Account system	Not required for initial product model

20.1 Important Implementation Principle
A feature should not be added simply because it is common in other music players.

It should be added because it improves Spot's core purpose.
20.2 Final Product Definition
Spot is a native, offline-first music player built around the user's personal music collection.

It combines a minimal listening experience with practical library management, flexible playlists, detailed track information, and safe music organization.

Its identity comes from simplicity, control, and a carefully designed interface.

Spot should make listening to your own music feel effortless.

End of master manual.