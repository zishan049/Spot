import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Info, ListPlus, Play, Search as SearchIcon, X } from 'lucide-react';
import { isTauriRuntime, libraryCommands } from '../../services/ipc';
import { useAppStore } from '../../stores/useAppStore';
import { useLibraryStore } from '../../stores/useLibraryStore';
import { usePlaybackStore } from '../../stores/usePlaybackStore';
import { buildContextQueueFromTrack } from '../../utils/queue';
import { TrackArtwork } from '../../components/library/TrackArtwork';
import { AudioFormatBadge } from '../../components/badges/AudioFormatBadge';
import { RubberSegment } from '../../components/ui/RubberSegment';
import { LatticeLoader } from '../../components/ui/LatticeLoader';
import type { TrackRow } from '../../types';

type SearchScope = 'all' | 'tracks' | 'albums' | 'artists';

export const SearchView: React.FC = () => {
  const inputRef = useRef<HTMLInputElement>(null);
  const { openTrackDetails } = useAppStore();
  const { tracks: localTracks, albums, artists } = useLibraryStore();
  const { playTrack, addToQueue } = usePlaybackStore();

  const [query, setQuery] = useState('');
  const [scope, setScope] = useState<SearchScope>('all');
  const [results, setResults] = useState<TrackRow[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
      setIsSearching(false);
      return;
    }

    const timer = window.setTimeout(() => {
      if (!isTauriRuntime()) {
        const lower = trimmed.toLowerCase();
        setResults(
          localTracks.filter(
            (t) =>
              t.title.toLowerCase().includes(lower) ||
              t.artist.toLowerCase().includes(lower) ||
              t.album.toLowerCase().includes(lower)
          )
        );
        return;
      }

      setIsSearching(true);
      libraryCommands
        .search(trimmed, 150)
        .then((rows) => setResults(rows))
        .finally(() => setIsSearching(false));
    }, 140);

    return () => window.clearTimeout(timer);
  }, [query, localTracks]);

  const matchingAlbums = useMemo(() => {
    const lower = query.trim().toLowerCase();
    if (!lower) return [];
    return albums.filter(
      (a) => a.album.toLowerCase().includes(lower) || a.artist.toLowerCase().includes(lower)
    );
  }, [query, albums]);

  const matchingArtists = useMemo(() => {
    const lower = query.trim().toLowerCase();
    if (!lower) return [];
    return artists.filter((a) => a.artist.toLowerCase().includes(lower));
  }, [query, artists]);

  const hasQuery = query.trim().length > 0;
  const noMatches =
    hasQuery &&
    !isSearching &&
    results.length === 0 &&
    matchingAlbums.length === 0 &&
    matchingArtists.length === 0;

  return (
    <div className="max-w-5xl space-y-6">
      <div className="relative">
        <SearchIcon className="w-4 h-4 text-[var(--text-secondary)] absolute left-4 top-1/2 -translate-y-1/2 z-10" />
        <input
          ref={inputRef}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search indexed tracks, albums, artists, or genres..."
          aria-label="Search local library"
          className="w-full pl-11 pr-12 py-3 rounded-[var(--radius-pill)] border border-[var(--border-default)] bg-[var(--bg-surface)] text-sm text-[var(--text-primary)] focus:border-[var(--accent)] transition-colors"
        />
        {isSearching ? (
          <span className="absolute right-4 top-1/2 -translate-y-1/2">
            <LatticeLoader size="sm" label="Searching local index" />
          </span>
        ) : (
          hasQuery && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search query"
              className="p-1 rounded-full text-[var(--text-secondary)] hover:text-[var(--text-primary)] absolute right-3.5 top-1/2 -translate-y-1/2 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )
        )}
      </div>

      <RubberSegment<SearchScope>
        ariaLabel="Search scope"
        size="sm"
        value={scope}
        onChange={setScope}
        options={[
          { value: 'all', label: 'All' },
          { value: 'tracks', label: 'Tracks' },
          { value: 'albums', label: 'Albums' },
          { value: 'artists', label: 'Artists' },
        ]}
      />

      {!hasQuery && (
        <div className="glass-card border-dashed p-10 text-center space-y-1">
          <p className="text-sm font-semibold">Search your offline library</p>
          <p className="text-xs text-[var(--text-secondary)]">
            Matches titles, artists, albums, and genres directly from your local SQLite FTS5 index.
          </p>
        </div>
      )}

      {noMatches && (
        <div className="rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-10 text-center space-y-1">
          <p className="text-sm font-semibold">No local matches for &ldquo;{query.trim()}&rdquo;</p>
          <p className="text-xs text-[var(--text-secondary)]">
            Try another title, artist, or album, or rescan your Song Space folders.
          </p>
        </div>
      )}

      {hasQuery && (scope === 'all' || scope === 'artists') && matchingArtists.length > 0 && (
        <section className="space-y-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            Artists ({matchingArtists.length})
          </h3>
          <div className="flex flex-wrap gap-2">
            {matchingArtists.slice(0, 12).map((a) => (
              <div
                key={a.artist}
                className="px-3 py-1.5 rounded-[var(--radius-pill)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs"
              >
                <span className="font-medium">{a.artist}</span>{' '}
                <span className="text-[var(--text-muted)]">• {a.trackCount} tracks</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {hasQuery && (scope === 'all' || scope === 'albums') && matchingAlbums.length > 0 && (
        <section className="space-y-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            Albums ({matchingAlbums.length})
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {matchingAlbums.slice(0, 8).map((alb) => (
              <div
                key={`${alb.album}-${alb.representativeTrackId}`}
                className="p-2.5 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex items-center gap-2.5"
              >
                <TrackArtwork
                  trackId={alb.representativeTrackId}
                  alt={alb.album}
                  sizeClass="w-10 h-10"
                />
                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate">{alb.album}</div>
                  <div className="text-[11px] text-[var(--text-secondary)] truncate">
                    {alb.artist}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {hasQuery && (scope === 'all' || scope === 'tracks') && results.length > 0 && (
        <section className="space-y-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            Tracks ({results.length})
          </h3>
          <div className="rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] divide-y divide-[var(--border-subtle)]">
            {results.map((track) => (
              <div
                key={track.id}
                className="px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-[var(--bg-hover)]"
              >
                <button
                  type="button"
                  onClick={() =>
                    void playTrack(track, buildContextQueueFromTrack(results, track))
                  }
                  className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                >
                  <TrackArtwork
                    trackId={track.id}
                    hasArtwork={track.hasArtwork}
                    alt={track.album}
                    sizeClass="w-9 h-9"
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-medium truncate">{track.title}</div>
                    <div className="text-xs text-[var(--text-secondary)] truncate">
                      {track.artist} • {track.album}
                    </div>
                  </div>
                </button>
                <div className="flex items-center gap-2 shrink-0">
                  <AudioFormatBadge audio={track.audio} size="xs" />
                  <button
                    type="button"
                    onClick={() =>
                      void playTrack(track, buildContextQueueFromTrack(results, track))
                    }
                    title="Play track"
                    aria-label={`Play ${track.title}`}
                    className="p-1.5 rounded text-[var(--text-secondary)] hover:text-[var(--accent)] cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void addToQueue(track, false)}
                    title="Add to Queue"
                    aria-label={`Add ${track.title} to queue`}
                    className="p-1.5 rounded text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    <ListPlus className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => openTrackDetails(track.id)}
                    title="Track Details"
                    aria-label={`Inspect ${track.title}`}
                    className="p-1.5 rounded text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    <Info className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
