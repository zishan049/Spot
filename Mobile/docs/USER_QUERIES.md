# Spot Desktop — User Queries, Search and Filtering

## 1. Purpose

Define deterministic local search behavior. This is not an AI/remote search system. Queries resolve against Spot's indexed library and local collection data.

## 2. Searchable domains

- Track title.
- Artist and album artist.
- Album.
- Genre.
- PlayCard title/description.
- Folder name and indexed relative path.
- Optional file format and known technical metadata filters.

## 3. Query lifecycle

1. Receive text input.
2. Trim leading/trailing whitespace.
3. Normalize case and Unicode for matching.
4. Debounce rapid keystrokes.
5. Query local index.
6. Rank exact/prefix/substring matches.
7. Group or filter by result type.
8. Render paginated/virtualized results.
9. Preserve original display text.

Never rewrite stored metadata merely to improve search.

## 4. Ranking proposal

1. Exact track title.
2. Exact artist/album/PlayCard.
3. Title or artist prefix.
4. Token match across title/artist/album.
5. Substring match.
6. Path/genre/other metadata match.

Tie-breakers should be deterministic, e.g. recently played or recently added only if product design chooses that behavior. Do not let ranking change unpredictably.

## 5. Filters

Proposed filters:
- Type: Songs, Albums, Artists, PlayCards, Genres, Folders.
- Format: FLAC, MP3, WAV, OPUS, AAC, ALAC, AIFF, OGG and detected supported formats.
- Duration range.
- Year range where known.
- Genre.
- Artist/album.
- Location/folder.
- Recently added / recently played.

Only show filters supported by indexed data.

## 6. Sorting

Track/library sort options:
- Title.
- Artist.
- Album.
- Album artist.
- Date added.
- Duration.
- Year.
- Format.
- File size.
- Track number within album.

Unknown values should sort consistently and not be silently treated as real values. User's chosen sort and direction should persist per view where practical.

## 7. Query examples

| User query | Expected behavior |
|---|---|
| `faded` | Find matching titles and relevant metadata |
| `alan walker` | Find artist and tracks/albums associated with artist |
| `4am` | Find matching PlayCard/album/title |
| `flac` | Search format metadata or apply format filter |
| `ambient` | Match genre and matching title/artist fields |
| `music vibe` | Find local artist metadata and related tracks |
| `unknown artist` | Find records whose artist field is missing/normalized fallback, if represented |

## 8. No-results behavior

- Echo the query.
- Explain no indexed match was found.
- Offer clear action to clear filters.
- Do not automatically trigger a full disk scan.
- If the library has not been scanned, offer Scan Library.

## 9. Search correctness tests

- Case-insensitive matching.
- Unicode and diacritic handling.
- Partial token matching.
- Empty query behavior.
- Whitespace-only query.
- Special characters in filenames/tags.
- Duplicate metadata values.
- Very large result sets.
- File removed after indexing.
- Search while scan is updating index.
