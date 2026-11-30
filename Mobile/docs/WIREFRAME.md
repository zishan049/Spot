# Spot Desktop — Information Architecture and Low-Fidelity Wireframes

These are structural wireframes, not pixel-perfect mockups. Validate exact spacing, colors and proportions against the supplied desktop reference image.

## 1. Main window

```text
┌────────────────────────────────────────────────────────────────────────────┐
│ [Spot icon] Spot                                      [—] [□] [×]          │
├──────────────────────┬──────────────────────────────────────┬─────────────┤
│  SPOT                │  Home                                │             │
│                      │                                      │             │
│  ◉ Home              │  Good evening                         │  Queue      │
│  ⌕ Search            │                                      │  ─────────  │
│                      │  Recently played                      │  Track 1    │
│  YOUR LIBRARY        │  [art] [art] [art] [art]              │  Track 2    │
│  ♫ Songs             │                                      │  Track 3    │
│  ▦ Albums            │  Recently added                       │             │
│  ♙ Artists           │  [track row]                          │             │
│  ▤ Genres            │  [track row]                          │             │
│  ▣ Folders           │                                      │             │
│  ▧ PlayCards         │  Your PlayCards                       │             │
│                      │  [card] [card] [card]                 │             │
│  Song Space          │                                      │             │
│  Smart Sort          │                                      │             │
│  Settings            │                                      │             │
├──────────────────────┴──────────────────────────────────────┴─────────────┤
│ [art] Track title · Artist     [prev] [play] [next] ━━━━━━━  [queue] [⋯] │
└────────────────────────────────────────────────────────────────────────────┘
```

## 2. Search

```text
┌──────────────────────┬────────────────────────────────────────────────────┐
│ Sidebar              │ Search your library                                 │
│                      │ [ Search songs, artists, albums, PlayCards... ]     │
│                      │ [All] [Songs] [Artists] [Albums] [PlayCards]         │
│                      │                                                      │
│                      │ Top results                                         │
│                      │ [art] Track title · Artist                           │
│                      │ [art] Album title · Artist                           │
│                      │                                                      │
│                      │ Songs                                                │
│                      │ Title | Artist | Album | Format | Duration           │
└──────────────────────┴────────────────────────────────────────────────────┘
```

## 3. Library

```text
┌──────────────────────┬────────────────────────────────────────────────────┐
│ Sidebar              │ Your Library                                        │
│                      │ [Songs] [Albums] [Artists] [Genres] [Folders]       │
│                      │ [PlayCards]                                         │
│                      │ [Search in library...] [Filter] [Sort] [List/Grid]  │
│                      │                                                      │
│                      │ ☐ Title      Artist       Album       Format Length  │
│                      │ ☐ Track A    Artist A     Album A     FLAC   3:42    │
│                      │ ☐ Track B    Artist B     Album B     MP3    4:01    │
└──────────────────────┴────────────────────────────────────────────────────┘
```

## 4. Expanded player

```text
┌──────────────────────┬────────────────────────────────────────────────────┐
│ Sidebar              │ Now Playing                         [Queue] [⋯]     │
│                      │                                                      │
│                      │                 ┌──────────────┐                     │
│                      │                 │              │                     │
│                      │                 │   ARTWORK    │                     │
│                      │                 │              │                     │
│                      │                 └──────────────┘                     │
│                      │                 Track title                          │
│                      │                 Artist                               │
│                      │          [shuffle] [prev] [play] [next] [repeat]    │
│                      │          0:00 ━━━━━━━━━━━━━━━━━━━━━ 4:12            │
│                      │          [Lyrics] [Credits] [Track details]          │
└──────────────────────┴────────────────────────────────────────────────────┘
```

## 5. Smart Sort

```text
┌──────────────────────┬────────────────────────────────────────────────────┐
│ Sidebar              │ Smart Sort                                          │
│                      │ 1 Source → 2 Scan → 3 Review → 4 Preview → 5 Done  │
│                      │ Source: [Choose folder...]                          │
│                      │ Operation: (•) Move  ( ) Copy                       │
│                      │                                                      │
│                      │ Scan summary: 240 audio / 12 unsupported             │
│                      │                                                      │
│                      │ SOURCE                         DESTINATION           │
│                      │ old/track_01.flac  ──────────> Artist/Album/01.flac  │
│                      │ old/track_02.mp3   ──────────> Artist/Single/02.mp3  │
│                      │                                                      │
│                      │ [Edit] [Exclude] [Resolve duplicate] [Confirm]      │
└──────────────────────┴────────────────────────────────────────────────────┘
```

## 6. Settings

```text
┌──────────────────────┬────────────────────────────────────────────────────┐
│ Settings             │ Appearance                                          │
│  General             │ Theme: (•) Spot Music  ( ) Spot Studio              │
│  Library & Storage   │                                                      │
│  Playback            │ Library & Storage                                   │
│  Appearance          │ Song Space: D:\Music\Song Space [Change]             │
│  Audio               │ Scanning: [options]                                  │
│  Smart Sort          │                                                      │
│  Backup & Restore    │ Smart Sort                                           │
│  Interface           │ Move/Copy, naming templates, duplicate policy       │
│  About               │                                                      │
└──────────────────────┴────────────────────────────────────────────────────┘
```
