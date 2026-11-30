# Spot Mobile — User Queries & Local Search Specification

**Document Status:** Authoritative Search Behaviour Specification  
**Applies To:** Spot Mobile (Native Android & Native iOS)  
**Cross-References:** [SPOT_APP_FLOW.md](../UX-Design/SPOT_APP_FLOW.md) · [DATABASE.md](../Architecture/DATABASE.md) · [AUDIO_COMPATIBILITY.md](../Architecture/AUDIO_COMPATIBILITY.md) · [QA.md](../Quality/QA.md)

---

## 1. Search Philosophy

Spot Mobile search is **100% local, instant, predictable, and offline-first**.
- Queries execute exclusively against Spot's indexed SQLite/FTS database ([DATABASE.md](../Architecture/DATABASE.md)), **never** walking the filesystem per keystroke and **never** calling any network API.
- Natural-language search remains strictly a **future P2 consideration** and is **not** a dependency or blocker for initial search delivery.

---

## 2. Search Categories & Filtering

Search queries match across all indexed local entities and expose category filter chips ([SPOT_APP_FLOW.md](../UX-Design/SPOT_APP_FLOW.md) §23):
- **`All`** (grouped top hits across categories)
- **`Songs`** (`AudioTrack.title`, `MetadataOverride`, filename fallback)
- **`Artists`** (`Artist.name`, `albumArtist`)
- **`Albums`** (`Album.title`)
- **`PlayCards`** (`PlayCard.name`, `description`)
- **`Genres`** (`AudioTrack.genre`)
- **`Folders`** (`AudioTrack.relativePath` / source folder segment)
- **Format Filtering:** Matching `AudioTrack.detectedFormat` (e.g., querying `"FLAC"` or selecting a format filter pill surfaces verified FLAC tracks).

---

## 3. Search Behaviour & Edge Cases

| Behaviour | Required Specification |
|---|---|
| **Live Update & Debouncing** | Results update incrementally as the user types (debounced cleanly e.g. 100–150 ms on background thread, cancelling stale in-flight queries on new keystrokes). |
| **Case & Diacritic Insensitivity** | `"alan walker"`, `"ALAN"`, and `"Café"` match `"Alan Walker"` and `"Cafe"` consistently via normalized Unicode folding / SQLite `UNICODE61` tokenizer. |
| **Partial & Prefix Matching** | Prefix matching (`"fad"` -> `"Faded"`) works via FTS prefix tokens (`fad*`), supplemented by substring `LIKE` fallback for mid-word matches when short query length permits. |
| **Search Ranking** | Prioritized tier order: (1) Exact full-field match (`title` / `artist` / `album`), (2) Prefix match on primary `title` / `artist` / `album` / `PlayCard`, (3) Substring/secondary metadata match (`genre`, `filename`, `relativePath`). |
| **Empty Query & Search History** | Empty query displays `Recent Searches` (persisted locally in `search_history` with per-item delete & `[Clear All]`) — never fake streaming recommendations! |
| **Missing Metadata Handling** | Tracks lacking ID3/Vorbis tags remain searchable by their indexed fallback `title` (cleaned filename) and `relativePath` / folder name. |
| **Duplicate Record Suppression** | Identical track rows are deduplicated by `AudioTrack.id` even if multiple tokens match (`title` + `album` + `artist` all contain the keyword). |
| **No-Results State** | Shows clear message (*"Nothing found. Try another song, artist, or album."*) with quick reset action; never shows SQLite/technical error strings. |
| **State & Scroll Preservation** | Navigating from search results into an Album, Artist, PlayCard, or Full Player and pressing Back **must preserve** the search query, active category filter chip, and scroll position. |
| **Result Actions** | **Tap Song:** Starts playback immediately via global `PlaybackController` and displays Mini Player (without forcing Full Player). **Tap Artist/Album/PlayCard:** Opens detail screen. **Long Press / `⋮`:** Opens full Track Context Menu (`Play Next`, `Add to Queue`, `Add to PlayCard`, `Track Info`, etc.). |
| **Large-Library Performance** | Queries must use indexed DB / FTS tables and paginated/lazy lists so 10,000+ track libraries remain smooth and sub-100ms ([QA.md](../Quality/QA.md)). |
| **Index Updates & Metadata Edits** | Completed `ScanSession` updates, `Smart Sort` path changes, and `MetadataOverride` edits (`OD-15`) atomically refresh the search index/FTS table so search never displays stale titles or broken paths. |

---

## 4. Example Queries & Expected Results

| Query | Category / Behaviour | Expected Behaviour |
|---|---|---|
| `Night Changes` | Exact / Multi-word Track | Ranks track `"Night Changes"` first under Songs & All; also matches if part of album/PlayCard name. |
| `Alan Walker` | Artist + Associated Works | Surfaces Artist `"Alan Walker"` as top hit alongside matching tracks and albums by Alan Walker. |
| `FLAC` | Format / Metadata | Matches tracks with `detectedFormat == "FLAC"` (and any track/album legitimately named `"FLAC"`), displaying `[FLAC]` Format Badge. |
| `Chill` | PlayCard / Genre | Surfaces matching PlayCard `"Chill"` and tracks tagged with genre/title containing `"Chill"`. |
| `Different World` | Album | Surfaces Album `"Different World"` and constituent tracks cleanly without duplicate track rows. |
| `music123` | Missing Tags Fallback | Finds untagged file indexed via filename fallback (`metadataStatus = FILENAME_ONLY`). |

---

## 5. Future Natural-Language Search (Non-MVP)

Queries such as *"Show me my recently added songs"* or *"Find all my FLAC tracks"* may be explored in **P2** via strictly offline deterministic intent/filter rules. They are explicitly **out of scope for MVP** and must never introduce network/LLM dependencies.
