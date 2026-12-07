import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Disc3,
  FolderOpen,
  FolderSearch,
  History,
  Info,
  Library,
  ListPlus,
  Play,
  Search as SearchIcon,
  Layers,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { isTauriRuntime, libraryCommands } from '../../services/ipc';
import { formatTrackAvailabilityLabel, isTrackPlayable } from '../../utils/queue';
import { useAppStore } from '../../stores/useAppStore';
import { useLibraryStore } from '../../stores/useLibraryStore';
import { usePlayCardsStore } from '../../stores/usePlayCardsStore';
import { usePlaybackStore } from '../../stores/usePlaybackStore';
import { useReleaseNotesStore } from '../../stores/useReleaseNotesStore';
import { useSettingsStore } from '../../stores/useSettingsStore';
import { isValidVersionTag, normalizeVersionInput } from '../../data/bundledReleaseNotes';
import { TrackArtwork } from '../library/TrackArtwork';
import { AudioFormatBadge } from '../badges/AudioFormatBadge';
import { RubberSegment } from '../ui/RubberSegment';
import { LatticeLoader } from '../ui/LatticeLoader';
import { FavoriteHeartButton } from '../ui/FavoriteHeartButton';
import type { TrackRow } from '../../types';

type SearchScope = 'all' | 'tracks' | 'albums' | 'artists' | 'playcards';

interface GlobalSearchModalContentProps {
  reducedMotion: boolean;
}

const GlobalSearchModalContent: React.FC<GlobalSearchModalContentProps> = ({ reducedMotion }) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const closeSearch = useAppStore((s) => s.closeSearch);
  const navigate = useAppStore((s) => s.navigate);
  const openLibraryBranch = useAppStore((s) => s.openLibraryBranch);
  const openTrackDetails = useAppStore((s) => s.openTrackDetails);
  const setFullPlayerOpen = useAppStore((s) => s.setFullPlayerOpen);
  const localTracks = useLibraryStore((s) => s.tracks);
  const albums = useLibraryStore((s) => s.albums);
  const artists = useLibraryStore((s) => s.artists);
  const relocateTrackFile = useLibraryStore((s) => s.relocateTrackFile);
  const playcards = usePlayCardsStore((s) => s.playcards);
  const selectPlayCard = usePlayCardsStore((s) => s.selectPlayCard);
  const playTrack = usePlaybackStore((s) => s.playTrack);
  const addToQueue = usePlaybackStore((s) => s.addToQueue);
  const releases = useReleaseNotesStore((s) => s.releases);
  const currentAppVersion = useReleaseNotesStore((s) => s.currentVersion);
  const openReleaseNotesForVersion = useReleaseNotesStore((s) => s.openForVersion);

  const [query, setQuery] = useState('');
  const [scope, setScope] = useState<SearchScope>('all');
  const [results, setResults] = useState<TrackRow[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  useEffect(() => {
    const t = window.setTimeout(() => inputRef.current?.focus(), 40);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeSearch();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('keydown', onKey);
    };
  }, [closeSearch]);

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
              t.album.toLowerCase().includes(lower) ||
              (t.genre?.toLowerCase().includes(lower) ?? false)
          )
        );
        return;
      }

      setIsSearching(true);
      libraryCommands
        .search(trimmed, 100)
        .then((rows) => setResults(rows))
        .finally(() => setIsSearching(false));
    }, 120);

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

  const matchingPlayCards = useMemo(() => {
    const lower = query.trim().toLowerCase();
    if (!lower) return [];
    return playcards.filter(
      (p) =>
        p.name.toLowerCase().includes(lower) ||
        (p.description?.toLowerCase().includes(lower) ?? false)
    );
  }, [query, playcards]);

  const matchingReleases = useMemo(() => {
    const trimmed = query.trim();
    const lower = trimmed.toLowerCase();
    if (!lower) return [];

    const isReleaseKeyword =
      /(?:^|\s)(?:release|releases|changelog|what'?s new|notes|version|v\d)/i.test(trimmed);
    const normQuery = normalizeVersionInput(trimmed);
    const looksLikeVersion =
      /^v?\d+(?:\.\d+){0,2}(?:-[a-z0-9.]+)?$/i.test(trimmed) && isValidVersionTag(normQuery);

    const directMatches = releases.filter((rel) => {
      const relVer = normalizeVersionInput(rel.version).toLowerCase();
      const normLower = normQuery.toLowerCase();
      return (
        relVer.includes(normLower) ||
        rel.tag.toLowerCase().includes(lower) ||
        rel.title.toLowerCase().includes(lower) ||
        (isReleaseKeyword && rel.body.toLowerCase().includes(lower))
      );
    });

    if (directMatches.length > 0) {
      return directMatches.slice(0, 4);
    }

    if (isReleaseKeyword && !looksLikeVersion) {
      return releases.slice(0, 3);
    }

    if (looksLikeVersion) {
      return [
        {
          version: normQuery,
          tag: `v${normQuery}`,
          title: `Spot v${normQuery}`,
          publishedAt: null,
          body: `Look up release notes for Spot v${normQuery}`,
          source: 'lookup',
          htmlUrl: null,
          isPrerelease: normQuery.includes('-'),
        },
      ];
    }

    return [];
  }, [query, releases]);

  const hasQuery = query.trim().length > 0;
  const hasVisibleReleases = scope === 'all' && matchingReleases.length > 0;
  const noMatches =
    hasQuery &&
    !isSearching &&
    !hasVisibleReleases &&
    results.length === 0 &&
    matchingAlbums.length === 0 &&
    matchingArtists.length === 0 &&
    matchingPlayCards.length === 0;

  return (
    <div
      key="global-search-modal"
      role="dialog"
      aria-modal="true"
      aria-label="Global Search"
      className="fixed inset-0 z-[70] flex flex-col items-center pt-12 px-4"
    >
          {/* Dimmed backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reducedMotion ? 0 : 0.15 }}
            onClick={closeSearch}
            className="fixed inset-0 bg-black/55 backdrop-blur-xs"
            aria-hidden="true"
          />

          {/* Glass Dropdown Modal anchored neatly beneath the Search pill */}
          <motion.div
            initial={reducedMotion ? false : { opacity: 0, y: -10, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 460, damping: 32 }}
            className="relative z-10 w-full max-w-2xl glass-panel rounded-[22px] overflow-hidden shadow-[var(--shadow-elevated)]"
          >
            {/* Input Bar */}
            <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex items-center gap-3">
              <span className="w-8 h-8 rounded-full bg-[var(--accent-soft)] border border-[var(--accent)]/30 flex items-center justify-center text-[var(--accent)] shrink-0">
                <SearchIcon className="w-4 h-4" />
              </span>

              <input
                ref={inputRef}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search indexed tracks, albums, artists, or PlayCards..."
                aria-label="Search local library"
                className="flex-1 bg-transparent border-none text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none min-w-0"
              />

              {isSearching ? (
                <LatticeLoader size="sm" label="Searching" />
              ) : hasQuery ? (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Clear search query"
                  className="p-1.5 rounded-full text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              ) : (
                <kbd className="text-[10px] font-mono-tech text-[var(--text-muted)] px-2 py-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
                  ESC
                </kbd>
              )}
            </div>

            {/* Scope Filter */}
            <div className="px-4 py-2 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2">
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
                  { value: 'playcards', label: 'PlayCards' },
                ]}
              />
              {hasQuery && (
                <span className="text-[11px] font-mono-tech text-[var(--text-muted)]">
                  {results.length} matches
                </span>
              )}
            </div>

            {/* Results / Quick Jumps */}
            <div className="max-h-[420px] overflow-y-auto p-3 space-y-4">
              {!hasQuery && (
                <div className="space-y-2">
                  <div className="px-2 flex items-center justify-between gap-2">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Quick Jumps
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        closeSearch();
                        openReleaseNotesForVersion(currentAppVersion, 'browse');
                      }}
                      className="text-[11px] font-mono-tech text-[var(--accent)] hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <History className="w-3 h-3" />
                      <span>Release Notes · v{normalizeVersionInput(currentAppVersion)}</span>
                    </button>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {[
                      {
                        label: 'All Tracks',
                        icon: Library,
                        onClick: () => {
                          setFullPlayerOpen(false);
                          openLibraryBranch('tracks');
                          closeSearch();
                        },
                      },
                      {
                        label: 'Play Queue',
                        icon: Disc3,
                        onClick: () => {
                          setFullPlayerOpen(false);
                          openLibraryBranch('queue');
                          closeSearch();
                        },
                      },
                      {
                        label: 'Song Space',
                        icon: FolderOpen,
                        onClick: () => {
                          setFullPlayerOpen(false);
                          navigate('song-space');
                          closeSearch();
                        },
                      },
                      {
                        label: 'Smart Sort',
                        icon: Layers,
                        onClick: () => {
                          setFullPlayerOpen(false);
                          navigate('smart-sort');
                          closeSearch();
                        },
                      },
                    ].map((q) => {
                      const Icon = q.icon;
                      return (
                        <button
                          key={q.label}
                          type="button"
                          onClick={q.onClick}
                          className="glass-btn px-3 py-2.5 rounded-[var(--radius-md)] flex items-center gap-2 text-xs font-medium text-[var(--text-primary)] cursor-pointer"
                        >
                          <Icon className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
                          <span className="truncate">{q.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {noMatches && (
                <div className="py-10 text-center space-y-1">
                  <p className="text-sm font-semibold">
                    No local matches for &ldquo;{query.trim()}&rdquo;
                  </p>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Try another title, artist, album, or PlayCard name.
                  </p>
                </div>
              )}

              {hasVisibleReleases && (
                <section className="space-y-1.5">
                  <h3 className="px-2 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Release Notes ({matchingReleases.length})
                  </h3>
                  <div className="space-y-1">
                    {matchingReleases.map((rel) => (
                      <button
                        key={rel.version}
                        type="button"
                        onClick={() => {
                          closeSearch();
                          openReleaseNotesForVersion(rel.version, 'browse');
                        }}
                        className="w-full px-2.5 py-2 rounded-[var(--radius-md)] flex items-center justify-between gap-3 text-left hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="w-7 h-7 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center shrink-0">
                            <History className="w-3.5 h-3.5" />
                          </span>
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-[var(--text-primary)] truncate">
                              {rel.title || `Spot ${rel.tag}`}
                            </div>
                            <div className="text-[11px] text-[var(--text-muted)] truncate">
                              {rel.source === 'lookup'
                                ? `Fetch release notes for ${rel.tag}`
                                : `View changelog for ${rel.tag}`}
                            </div>
                          </div>
                        </div>
                        <span className="px-2 py-0.5 rounded-[var(--radius-pill)] text-[10px] font-mono-tech bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-secondary)] shrink-0">
                          {rel.tag}
                        </span>
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {hasQuery &&
                (scope === 'all' || scope === 'playcards') &&
                matchingPlayCards.length > 0 && (
                  <section className="space-y-1.5">
                    <h3 className="px-2 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      PlayCards ({matchingPlayCards.length})
                    </h3>
                    <div className="flex flex-wrap gap-2 px-1">
                      {matchingPlayCards.map((pc) => (
                        <button
                          key={pc.id}
                          type="button"
                          onClick={() => {
                            void selectPlayCard(pc.id);
                            setFullPlayerOpen(false);
                            navigate('playcards');
                            closeSearch();
                          }}
                          className="glass-btn px-3 py-1.5 rounded-full text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                        >
                          <Disc3 className="w-3.5 h-3.5 text-[var(--accent)]" />
                          <span>{pc.name}</span>
                          <span className="text-[10px] text-[var(--text-muted)]">
                            ({pc.trackCount})
                          </span>
                        </button>
                      ))}
                    </div>
                  </section>
                )}

              {hasQuery &&
                (scope === 'all' || scope === 'artists') &&
                matchingArtists.length > 0 && (
                  <section className="space-y-1.5">
                    <h3 className="px-2 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Artists ({matchingArtists.length})
                    </h3>
                    <div className="flex flex-wrap gap-2 px-1">
                      {matchingArtists.slice(0, 10).map((a) => (
                        <button
                          key={a.artist}
                          type="button"
                          onClick={() => {
                            setFullPlayerOpen(false);
                            openLibraryBranch('artists');
                            closeSearch();
                          }}
                          className="glass-btn px-3 py-1.5 rounded-full text-xs cursor-pointer"
                        >
                          <span className="font-medium">{a.artist}</span>{' '}
                          <span className="text-[var(--text-muted)]">• {a.trackCount}</span>
                        </button>
                      ))}
                    </div>
                  </section>
                )}

              {hasQuery &&
                (scope === 'all' || scope === 'albums') &&
                matchingAlbums.length > 0 && (
                  <section className="space-y-1.5">
                    <h3 className="px-2 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Albums ({matchingAlbums.length})
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 px-1">
                      {matchingAlbums.slice(0, 6).map((alb) => (
                        <button
                          key={`${alb.album}-${alb.representativeTrackId}`}
                          type="button"
                          onClick={() => {
                            setFullPlayerOpen(false);
                            openLibraryBranch('albums');
                            closeSearch();
                          }}
                          className="glass-card glass-card-interactive p-2 rounded-[var(--radius-md)] flex items-center gap-2.5 text-left cursor-pointer"
                        >
                          <TrackArtwork
                            trackId={alb.representativeTrackId}
                            hasArtwork={alb.hasArtwork ?? true}
                            alt={alb.album}
                            sizeClass="w-9 h-9"
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold truncate">{alb.album}</div>
                            <div className="text-[11px] text-[var(--text-secondary)] truncate">
                              {alb.artist}
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                  </section>
                )}

              {hasQuery && (scope === 'all' || scope === 'tracks') && results.length > 0 && (
                <section className="space-y-1.5">
                  <h3 className="px-2 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Tracks ({results.length})
                  </h3>
                  <div className="divide-y divide-[var(--border-subtle)] rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-surface)]/80 overflow-hidden">
                    {results.map((track) => {
                      const isUnavailable = !isTrackPlayable(track);
                      return (
                      <div
                        key={track.id}
                        className="px-3 py-2 flex items-center justify-between gap-2 hover:bg-[var(--bg-hover)] transition-colors"
                      >
                        {isUnavailable ? (
                          <div
                            aria-disabled="true"
                            title={track.lastError ?? 'Track file is unavailable'}
                            className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
                          >
                            <div className="opacity-60 saturate-50 shrink-0">
                              <TrackArtwork
                                trackId={track.id}
                                hasArtwork={track.hasArtwork}
                                alt={track.album}
                                sizeClass="w-9 h-9"
                              />
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs font-semibold truncate flex items-center gap-1.5">
                                <span className="opacity-60 truncate">{track.title}</span>
                                <span className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded bg-[var(--warning-soft)] text-[var(--warning)] shrink-0">
                                  <AlertTriangle className="w-3 h-3" />
                                  {formatTrackAvailabilityLabel(track.availability)}
                                </span>
                              </div>
                              <div className="text-[11px] text-[var(--text-secondary)] truncate opacity-75">
                                {track.artist} • {track.album}
                              </div>
                            </div>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              void playTrack(track);
                              closeSearch();
                            }}
                            className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                          >
                            <TrackArtwork
                              trackId={track.id}
                              hasArtwork={track.hasArtwork}
                              alt={track.album}
                              sizeClass="w-9 h-9"
                            />
                            <div className="min-w-0">
                              <div className="text-xs font-semibold truncate">{track.title}</div>
                              <div className="text-[11px] text-[var(--text-secondary)] truncate">
                                {track.artist} • {track.album}
                              </div>
                            </div>
                          </button>
                        )}

                        <div className="flex items-center gap-1.5 shrink-0">
                          {isUnavailable && (
                            <button
                              type="button"
                              onClick={() => {
                                void relocateTrackFile(track.id);
                              }}
                              title="Locate moved file"
                              aria-label={`Locate ${track.title}`}
                              className="glass-btn inline-flex items-center gap-1 px-2 py-1 rounded-[var(--radius-pill)] text-[11px] font-medium cursor-pointer"
                            >
                              <FolderSearch className="w-3 h-3 text-[var(--accent)]" />
                              <span>Locate</span>
                            </button>
                          )}
                          <AudioFormatBadge audio={track.audio} size="xs" />
                          <FavoriteHeartButton
                            trackId={track.id}
                            title={track.title}
                            isFavorite={track.isFavorite}
                            size="sm"
                          />
                          <button
                            type="button"
                            disabled={isUnavailable}
                            onClick={() => {
                              if (isUnavailable) return;
                              void playTrack(track);
                              closeSearch();
                            }}
                            title={isUnavailable ? 'Unavailable track cannot play' : 'Play track'}
                            aria-label={
                              isUnavailable
                                ? `Unavailable track ${track.title}`
                                : `Play ${track.title}`
                            }
                            className="p-1.5 rounded-full text-[var(--text-secondary)] hover:text-[var(--accent)] hover:bg-[var(--bg-elevated)] cursor-pointer transition-colors disabled:opacity-35 disabled:cursor-not-allowed"
                          >
                            <Play className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={isUnavailable}
                            onClick={() => {
                              if (!isUnavailable) void addToQueue(track, false);
                            }}
                            title={isUnavailable ? 'Unavailable track cannot be queued' : 'Add to Queue'}
                            aria-label={
                              isUnavailable
                                ? `Cannot queue unavailable track ${track.title}`
                                : `Add ${track.title} to queue`
                            }
                            className="p-1.5 rounded-full text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer transition-colors disabled:opacity-35 disabled:cursor-not-allowed"
                          >
                            <ListPlus className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setFullPlayerOpen(false);
                              openTrackDetails(track.id);
                              closeSearch();
                            }}
                            title="Inspect track"
                            aria-label={`Inspect ${track.title}`}
                            className="p-1.5 rounded-full text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer transition-colors"
                          >
                            <Info className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      );
                    })}
                  </div>
                </section>
              )}
            </div>
          </motion.div>
        </div>
  );
};

/**
 * Dropdown Global Search Modal anchored smoothly directly under the top Search pill.
 * Replaces dedicated full-page Search navigation.
 */
export const GlobalSearchModal: React.FC = () => {
  const isSearchOpen = useAppStore((s) => s.isSearchOpen);
  const reducedMotion = useSettingsStore((s) => s.settings.reducedMotion);

  return (
    <AnimatePresence>
      {isSearchOpen && <GlobalSearchModalContent reducedMotion={reducedMotion} />}
    </AnimatePresence>
  );
};
