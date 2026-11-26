import React, { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { AnimatePresence } from 'motion/react';
import {
  AlertTriangle,
  Disc3,
  Grid,
  Heart,
  Info,
  List,
  ListEnd,
  ListPlus,
  MoreHorizontal,
  Pause,
  Play,
} from 'lucide-react';
import { useAppStore, type LibraryTab } from '../../stores/useAppStore';
import { useLibraryStore } from '../../stores/useLibraryStore';
import { usePlayCardsStore } from '../../stores/usePlayCardsStore';
import { usePlaybackStore } from '../../stores/usePlaybackStore';
import { useSettingsStore } from '../../stores/useSettingsStore';
import { TrackArtwork } from '../../components/library/TrackArtwork';
import { AudioFormatBadge } from '../../components/badges/AudioFormatBadge';
import { ErrorBanner } from '../../components/feedback/ErrorBanner';
import { RubberSegment } from '../../components/ui/RubberSegment';
import { GlideSelect } from '../../components/ui/GlideSelect';
import { RadialCommandRing } from '../../components/ui/RadialCommandRing';
import { QueueView } from '../queue/QueueView';
import { AlbumBranchedPanel } from './AlbumBranchedPanel';
import {
  TrackContextMenu,
  type ContextMenuState,
} from '../../components/menus/TrackContextMenu';
import type { AlbumSummary, TrackRow } from '../../types';

type LayoutMode = 'list' | 'grid';

function formatDuration(ms?: number | null): string {
  if (!ms || ms <= 0) return '—';
  const totalSec = Math.floor(ms / 1000);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function resolveGridColumns(width: number): number {
  if (width >= 1024) return 5;
  if (width >= 768) return 4;
  if (width >= 640) return 3;
  return 2;
}

interface GridTrackTileProps {
  track: TrackRow;
  isCurrent: boolean;
  isPlaying: boolean;
  onPlayOrToggle: (track: TrackRow, isCurrent: boolean) => void;
  onInspect: (trackId: string) => void;
  onContextMenu: (e: React.MouseEvent, track: TrackRow) => void;
  onHoldStart: (e: React.PointerEvent, track: TrackRow) => void;
  onHoldCancel: (e?: React.PointerEvent) => void;
}

const LibraryGridCard: React.FC<GridTrackTileProps> = memo(({
  track,
  isCurrent,
  isPlaying,
  onPlayOrToggle,
  onInspect,
  onContextMenu,
  onHoldStart,
  onHoldCancel,
}) => {
  const tilePlaying = isCurrent && isPlaying;
  return (
    <div
      data-grid-track-id={track.id}
      onContextMenu={(e) => onContextMenu(e, track)}
      onPointerDown={(e) => onHoldStart(e, track)}
      onPointerMove={onHoldCancel}
      onPointerUp={() => onHoldCancel()}
      onPointerCancel={() => onHoldCancel()}
      className={`library-tile p-3 space-y-2.5 select-none ${
        isCurrent ? 'border-[var(--accent)]/60 bg-[var(--bg-active)]/40' : ''
      }`}
    >
      <div className="relative group">
        <TrackArtwork
          trackId={track.id}
          hasArtwork={track.hasArtwork}
          alt={track.album}
          sizeClass="w-full aspect-square"
        />
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onPlayOrToggle(track, isCurrent);
          }}
          aria-label={tilePlaying ? `Pause ${track.title}` : `Play ${track.title}`}
          className={`absolute bottom-2 left-2 w-8 h-8 rounded-full bg-[var(--accent)] text-[var(--accent-foreground)] flex items-center justify-center transition-opacity cursor-pointer ${
            isCurrent ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
          }`}
        >
          {tilePlaying ? (
            <Pause className="w-4 h-4" />
          ) : (
            <Play className="w-4 h-4 ml-0.5" />
          )}
        </button>
        <div className="absolute bottom-2 right-2">
          <AudioFormatBadge audio={track.audio} size="xs" variant="overlay" />
        </div>
      </div>
      <div className="min-w-0">
        <div className="text-sm font-semibold truncate">{track.title}</div>
        <div className="text-xs text-[var(--text-secondary)] truncate">{track.artist}</div>
      </div>
      <div className="flex items-center justify-between text-xs">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onInspect(track.id);
          }}
          className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
        >
          Details
        </button>
        <span className="font-mono-tech text-[var(--text-muted)]">
          {formatDuration(track.audio.durationMs)}
        </span>
      </div>
    </div>
  );
});

LibraryGridCard.displayName = 'LibraryGridCard';

export const LibraryView: React.FC = () => {
  const openTrackDetails = useAppStore((s) => s.openTrackDetails);
  const navigate = useAppStore((s) => s.navigate);
  const tab = useAppStore((s) => s.libraryTab);
  const setTab = useAppStore((s) => s.setLibraryTab);

  // Fine-grained selectors prevent 168x cascade re-renders when artworkUrls or playback position update
  const tracks = useLibraryStore((s) => s.tracks);
  const albums = useLibraryStore((s) => s.albums);
  const artists = useLibraryStore((s) => s.artists);
  const filter = useLibraryStore((s) => s.filter);
  const isLoading = useLibraryStore((s) => s.isLoading);
  const error = useLibraryStore((s) => s.error);
  const setFilter = useLibraryStore((s) => s.setFilter);
  const removeTrackFromIndex = useLibraryStore((s) => s.removeTrackFromIndex);
  const revealTrackInFolder = useLibraryStore((s) => s.revealTrackInFolder);
  const toggleFavorite = useLibraryStore((s) => s.toggleFavorite);
  const clearError = useLibraryStore((s) => s.clearError);

  const playTrack = usePlaybackStore((s) => s.playTrack);
  const togglePlayPause = usePlaybackStore((s) => s.togglePlayPause);
  const addToQueue = usePlaybackStore((s) => s.addToQueue);
  const currentTrackId = usePlaybackStore((s) => s.currentTrack?.id ?? null);
  const isPlaying = usePlaybackStore((s) => s.status.state === 'playing');
  const queueLength = usePlaybackStore((s) => s.queue.length);

  const openAddToPlayCardModal = usePlayCardsStore((s) => s.openAddToPlayCardModal);
  const density = useSettingsStore((s) => s.settings.density);

  const [layout, setLayout] = useState<LayoutMode>('list');
  const [formatFilter, setFormatFilter] = useState<string>('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [confirmRemoveTrackId, setConfirmRemoveTrackId] = useState<string | null>(null);
  const [radialTarget, setRadialTarget] = useState<{
    track: TrackRow;
    x: number;
    y: number;
  } | null>(null);
  const [expandedAlbumKey, setExpandedAlbumKey] = useState<string | null>(null);
  const [albumCols, setAlbumCols] = useState(5);
  const [albumRadialTarget, setAlbumRadialTarget] = useState<
    | { kind: 'album'; album: AlbumSummary; tracks: TrackRow[]; x: number; y: number }
    | {
        kind: 'track';
        track: TrackRow;
        album: AlbumSummary;
        albumTracks: TrackRow[];
        x: number;
        y: number;
      }
    | null
  >(null);

  const listParentRef = useRef<HTMLDivElement>(null);
  const gridParentRef = useRef<HTMLDivElement>(null);
  const albumsParentRef = useRef<HTMLDivElement>(null);
  const [listScrollMargin, setListScrollMargin] = useState(0);
  const [gridScrollMargin, setGridScrollMargin] = useState(0);
  const [gridCols, setGridCols] = useState(5);
  const holdTimerRef = useRef<number | null>(null);
  const holdStartPosRef = useRef<{ x: number; y: number } | null>(null);

  const displayedTracks = useMemo(() => {
    let list = tracks;
    if (tab === 'favorites') {
      list = list.filter((t) => t.isFavorite);
    } else if (tab === 'unavailable') {
      list = list.filter((t) => t.availability !== 'available');
    }
    if (formatFilter) {
      const upper = formatFilter.toUpperCase();
      list = list.filter(
        (t) =>
          t.audio.codec?.toUpperCase() === upper ||
          t.audio.fileExtension?.toUpperCase() === upper
      );
    }
    return list;
  }, [tracks, tab, formatFilter]);

  const favoriteCount = useMemo(() => tracks.filter((t) => t.isFavorite).length, [tracks]);

  const tracksByAlbum = useMemo(() => {
    const map = new Map<string, TrackRow[]>();
    for (const track of tracks) {
      const existing = map.get(track.album);
      if (existing) existing.push(track);
      else map.set(track.album, [track]);
    }
    for (const list of map.values()) {
      list.sort(
        (a, b) =>
          (a.discNumber ?? 1) - (b.discNumber ?? 1) ||
          (a.trackNumber ?? Number.MAX_SAFE_INTEGER) -
            (b.trackNumber ?? Number.MAX_SAFE_INTEGER) ||
          a.title.localeCompare(b.title)
      );
    }
    return map;
  }, [tracks]);

  const albumRows = useMemo(() => {
    const rows: AlbumSummary[][] = [];
    for (let i = 0; i < albums.length; i += albumCols) {
      rows.push(albums.slice(i, i + albumCols));
    }
    return rows;
  }, [albums, albumCols]);

  const toggleSelect = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const clearHoldTimer = useCallback(() => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    holdStartPosRef.current = null;
  }, []);

  useEffect(() => clearHoldTimer, [clearHoldTimer]);

  const resolveEventAnchor = useCallback(
    (e: React.MouseEvent | React.PointerEvent) => {
      if (e.clientX || e.clientY) {
        return { x: e.clientX, y: e.clientY };
      }
      const rect = e.currentTarget.getBoundingClientRect();
      return {
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2,
      };
    },
    []
  );

  const startRadialHold = useCallback(
    (e: React.PointerEvent, onFire: (x: number, y: number) => void) => {
      if (e.button !== 0) return;
      const el = e.target as HTMLElement | null;
      if (el?.closest('button, a, input') && e.currentTarget !== el.closest('button')) return;
      clearHoldTimer();
      const { x, y } = resolveEventAnchor(e);
      holdStartPosRef.current = { x, y };
      holdTimerRef.current = window.setTimeout(() => {
        holdTimerRef.current = null;
        onFire(x, y);
      }, 280);
    },
    [clearHoldTimer, resolveEventAnchor]
  );

  const handleGridHoldStart = useCallback(
    (e: React.PointerEvent, track: TrackRow) => {
      startRadialHold(e, (x, y) => setRadialTarget({ track, x, y }));
    },
    [startRadialHold]
  );

  const openAlbumRadialMenu = useCallback(
    (e: React.MouseEvent, album: AlbumSummary, albumTracks: TrackRow[]) => {
      e.preventDefault();
      e.stopPropagation();
      const { x, y } = resolveEventAnchor(e);
      setAlbumRadialTarget({ kind: 'album', album, tracks: albumTracks, x, y });
    },
    [resolveEventAnchor]
  );

  const openAlbumTrackRadialMenu = useCallback(
    (
      e: React.MouseEvent,
      track: TrackRow,
      album: AlbumSummary,
      albumTracks: TrackRow[]
    ) => {
      e.preventDefault();
      e.stopPropagation();
      const { x, y } = resolveEventAnchor(e);
      setAlbumRadialTarget({ kind: 'track', track, album, albumTracks, x, y });
    },
    [resolveEventAnchor]
  );

  const playAlbum = useCallback(
    (albumTracks: TrackRow[], startIndex = 0) => {
      const target = albumTracks[startIndex];
      if (!target) return;
      void playTrack(target, albumTracks);
    },
    [playTrack]
  );

  const queueAlbum = useCallback(
    async (albumTracks: TrackRow[], playNext: boolean) => {
      const ordered = playNext ? [...albumTracks].reverse() : albumTracks;
      for (const track of ordered) {
        await addToQueue(track, playNext);
      }
    },
    [addToQueue]
  );

  const handleGridHoldCancel = useCallback(
    (e?: React.PointerEvent) => {
      if (e && holdStartPosRef.current) {
        const dist = Math.hypot(
          e.clientX - holdStartPosRef.current.x,
          e.clientY - holdStartPosRef.current.y
        );
        if (dist <= 6) return;
      }
      clearHoldTimer();
    },
    [clearHoldTimer]
  );

  const handleGridContextMenu = useCallback((e: React.MouseEvent, track: TrackRow) => {
    e.preventDefault();
    setContextMenu({ x: e.clientX, y: e.clientY, track });
  }, []);

  const handlePlayOrToggle = useCallback(
    (track: TrackRow, isCurrent: boolean) => {
      if (isCurrent) void togglePlayPause();
      else void playTrack(track);
    },
    [playTrack, togglePlayPause]
  );

  // Track responsive grid column count & scroll offsets for both virtualizers
  useLayoutEffect(() => {
    if (listParentRef.current) {
      setListScrollMargin(listParentRef.current.offsetTop);
    }
    if (gridParentRef.current) {
      setGridScrollMargin(gridParentRef.current.offsetTop);
      setGridCols(resolveGridColumns(gridParentRef.current.clientWidth || 1024));
    }
    if (albumsParentRef.current) {
      setAlbumCols(resolveGridColumns(albumsParentRef.current.clientWidth || 1024));
    }
  }, [layout, tab, displayedTracks.length, albums.length, selectedIds.size, confirmRemoveTrackId]);

  useEffect(() => {
    if (tab !== 'albums') {
      setAlbumRadialTarget(null);
    }
  }, [tab]);

  useEffect(() => {
    const el = tab === 'albums' ? albumsParentRef.current : gridParentRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width;
      if (!w) return;
      const cols = resolveGridColumns(w);
      if (tab === 'albums') setAlbumCols(cols);
      else setGridCols(cols);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [layout, tab, albums.length]);

  const rowHeight = density === 'compact' ? 46 : 58;
  const gridRowCount = Math.ceil(displayedTracks.length / gridCols);
  const estGridCardHeight = useMemo(() => {
    const containerW = gridParentRef.current?.clientWidth || 1040;
    const tileW = Math.max(120, (containerW - (gridCols - 1) * 16) / gridCols);
    // Square artwork + tile padding (24px) + title/artist (~36px) + footer (~24px) + row gap (16px)
    return Math.round(tileW + 96);
  }, [gridCols]);

  const getMainScrollEl = useCallback(
    () =>
      (listParentRef.current?.closest('main') as HTMLElement | null) ??
      (gridParentRef.current?.closest('main') as HTMLElement | null) ??
      document.getElementById('spot-main-scroll'),
    []
  );

  const listVirtualizer = useVirtualizer({
    count: layout === 'list' ? displayedTracks.length : 0,
    getScrollElement: getMainScrollEl,
    estimateSize: () => rowHeight,
    scrollMargin: listScrollMargin,
    initialRect: { width: 800, height: 600 },
    overscan: 10,
  });

  const gridVirtualizer = useVirtualizer({
    count: layout === 'grid' ? gridRowCount : 0,
    getScrollElement: getMainScrollEl,
    estimateSize: () => estGridCardHeight,
    scrollMargin: gridScrollMargin,
    initialRect: { width: 1040, height: 650 },
    overscan: 3,
  });

  const isTrackTab = tab === 'tracks' || tab === 'favorites' || tab === 'unavailable';

  return (
    <div className="flex flex-col gap-4">
      <div className="sticky top-0 z-20 -mx-2 px-3 py-2 glass-card rounded-[var(--radius-lg)] flex flex-wrap items-center justify-between gap-3">
        <RubberSegment<LibraryTab>
          ariaLabel="Library views"
          size="sm"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'tracks', label: `All Tracks (${tracks.length})` },
            { value: 'favorites', label: `Favorites (${favoriteCount})` },
            { value: 'albums', label: `Albums (${albums.length})` },
            { value: 'artists', label: `Artists (${artists.length})` },
            { value: 'queue', label: `Queue (${queueLength})` },
            { value: 'unavailable', label: 'Unavailable' },
          ]}
        />

        <div className="flex flex-wrap items-center gap-2">
          {isTrackTab && (
            <>
              <GlideSelect
                ariaLabel="Filter by format"
                value={formatFilter}
                onChange={setFormatFilter}
                options={[
                  { value: '', label: 'All Formats' },
                  { value: 'FLAC', label: 'FLAC' },
                  { value: 'ALAC', label: 'ALAC' },
                  { value: 'WAV', label: 'WAV' },
                  { value: 'MP3', label: 'MP3' },
                  { value: 'AAC', label: 'AAC' },
                  { value: 'VORBIS', label: 'Vorbis' },
                ]}
              />

              <GlideSelect
                ariaLabel="Sort tracks by"
                value={filter.sortBy ?? 'title'}
                onChange={(v) =>
                  void setFilter({
                    sortBy: v as NonNullable<typeof filter.sortBy>,
                  })
                }
                options={[
                  { value: 'title', label: 'Title' },
                  { value: 'artist', label: 'Artist' },
                  { value: 'album', label: 'Album' },
                  { value: 'date_added', label: 'Date Added' },
                  { value: 'duration', label: 'Duration' },
                  { value: 'file_size', label: 'File Size' },
                ]}
              />

              <button
                type="button"
                onClick={() =>
                  void setFilter({ order: filter.order === 'desc' ? 'asc' : 'desc' })
                }
                className="glass-btn px-3 py-1.5 rounded-full text-xs uppercase font-mono-tech cursor-pointer"
              >
                {filter.order ?? 'asc'}
              </button>

              <div className="flex rounded-full glass-pill p-0.5">
                <button
                  type="button"
                  onClick={() => setLayout('list')}
                  aria-label="List view"
                  aria-pressed={layout === 'list'}
                  className={`p-1.5 rounded-full cursor-pointer transition-colors ${
                    layout === 'list'
                      ? 'bg-[var(--accent)] text-[var(--accent-foreground)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <List className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setLayout('grid')}
                  aria-label="Grid view"
                  aria-pressed={layout === 'grid'}
                  className={`p-1.5 rounded-full cursor-pointer transition-colors ${
                    layout === 'grid'
                      ? 'bg-[var(--accent)] text-[var(--accent-foreground)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Grid className="w-3.5 h-3.5" />
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {selectedIds.size > 0 && isTrackTab && (
        <div className="rounded-[var(--radius-md)] border border-[var(--accent)]/40 bg-[var(--accent-soft)] px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs shrink-0">
          <span className="font-semibold">{selectedIds.size} selected</span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={async () => {
                for (const id of selectedIds) {
                  const t = tracks.find((tr) => tr.id === id);
                  if (t) await addToQueue(t, false);
                }
                setSelectedIds(new Set());
              }}
              className="px-3 py-1 rounded-[var(--radius-pill)] bg-[var(--bg-surface)] border border-[var(--border-default)] font-medium cursor-pointer"
            >
              Add to Queue
            </button>
            <button
              type="button"
              onClick={() => {
                openAddToPlayCardModal(Array.from(selectedIds));
                setSelectedIds(new Set());
              }}
              className="px-3 py-1 rounded-[var(--radius-pill)] bg-[var(--accent)] text-[var(--accent-foreground)] font-semibold cursor-pointer"
            >
              Add to PlayCard
            </button>
            <button
              type="button"
              onClick={() => setSelectedIds(new Set())}
              className="px-2 py-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {error && <ErrorBanner error={error} onDismiss={clearError} />}

      {confirmRemoveTrackId && (
        <div className="glass-card rounded-[var(--radius-md)] p-3 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
          <span>
            Remove this track from Spot&apos;s index? The physical audio file on disk will{' '}
            <strong>not</strong> be deleted.
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setConfirmRemoveTrackId(null)}
              className="px-2.5 py-1 rounded border border-[var(--border-default)] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                const id = confirmRemoveTrackId;
                setConfirmRemoveTrackId(null);
                void removeTrackFromIndex(id);
              }}
              className="px-2.5 py-1 rounded bg-[var(--danger)] text-white font-semibold cursor-pointer"
            >
              Remove from Index
            </button>
          </div>
        </div>
      )}

      {isLoading ? (
        <div className="p-8 text-sm text-[var(--text-secondary)]">Loading local library...</div>
      ) : tab === 'queue' ? (
        <QueueView />
      ) : tab === 'albums' ? (
        albums.length === 0 ? (
          <div className="glass-card rounded-[var(--radius-lg)] border-dashed p-10 text-center text-sm text-[var(--text-secondary)]">
            No albums indexed yet. Add folders in Song Space.
          </div>
        ) : (
          <div ref={albumsParentRef} className="space-y-4">
            {albumRows.map((rowAlbums, rowIdx) => {
              const expandedAlbum =
                rowAlbums.find((alb) => alb.album === expandedAlbumKey) ?? null;
              const expandedTracks = expandedAlbum
                ? tracksByAlbum.get(expandedAlbum.album) ?? []
                : [];

              return (
                <div key={rowAlbums.map((a) => a.album).join('|') || rowIdx} className="space-y-4">
                  <div
                    style={{ gridTemplateColumns: `repeat(${albumCols}, minmax(0, 1fr))` }}
                    className="grid gap-4 content-start"
                  >
                    {rowAlbums.map((alb) => {
                      const albTracks = tracksByAlbum.get(alb.album) ?? [];
                      const isExpanded = expandedAlbumKey === alb.album;
                      const albumHasCurrent = albTracks.some((t) => t.id === currentTrackId);
                      const albumPlaying = albumHasCurrent && isPlaying;

                      return (
                        <div
                          key={`${alb.album}-${alb.representativeTrackId}`}
                          role="button"
                          tabIndex={0}
                          aria-expanded={isExpanded}
                          aria-label={`Album ${alb.album} by ${alb.artist}`}
                          onClick={() =>
                            setExpandedAlbumKey((prev) =>
                              prev === alb.album ? null : alb.album
                            )
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setExpandedAlbumKey((prev) =>
                                prev === alb.album ? null : alb.album
                              );
                            }
                          }}
                          onContextMenu={(e) => openAlbumRadialMenu(e, alb, albTracks)}
                          onPointerDown={(e) =>
                            startRadialHold(e, (x, y) =>
                              setAlbumRadialTarget({
                                kind: 'album',
                                album: alb,
                                tracks: albTracks,
                                x,
                                y,
                              })
                            )
                          }
                          onPointerMove={handleGridHoldCancel}
                          onPointerUp={() => handleGridHoldCancel()}
                          onPointerCancel={() => handleGridHoldCancel()}
                          className={`library-tile p-3 space-y-2.5 text-left cursor-pointer select-none ${
                            isExpanded || albumHasCurrent
                              ? 'border-[var(--accent)]/65 bg-[var(--bg-active)]/35'
                              : ''
                          }`}
                        >
                          <div className="relative group">
                            <TrackArtwork
                              trackId={alb.representativeTrackId}
                              alt={alb.album}
                              sizeClass="w-full aspect-square"
                            />
                            <button
                              type="button"
                              disabled={albTracks.length === 0}
                              onClick={(e) => {
                                e.stopPropagation();
                                playAlbum(albTracks);
                              }}
                              aria-label={`Play album ${alb.album}`}
                              title={`Play album ${alb.album}`}
                              className={`absolute bottom-2 left-2 w-8 h-8 rounded-full bg-[var(--accent)] text-[var(--accent-foreground)] flex items-center justify-center transition-opacity cursor-pointer disabled:opacity-40 ${
                                albumPlaying
                                  ? 'opacity-100'
                                  : 'opacity-0 group-hover:opacity-100'
                              }`}
                            >
                              <Play className="w-4 h-4 ml-0.5 fill-current" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => openAlbumRadialMenu(e, alb, albTracks)}
                              aria-label={`Circular actions menu for album ${alb.album}`}
                              title="Open Circular Menu"
                              className="absolute bottom-2 right-2 w-7 h-7 rounded-full glass-pill text-[var(--text-primary)] flex items-center justify-center opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity cursor-pointer"
                            >
                              <MoreHorizontal className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <div>
                            <div className="text-sm font-semibold truncate">{alb.album}</div>
                            <div className="text-xs text-[var(--text-secondary)] truncate">
                              {alb.artist} • {alb.trackCount} tracks
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <AnimatePresence>
                    {expandedAlbum && (
                      <AlbumBranchedPanel
                        key={expandedAlbum.album}
                        album={expandedAlbum}
                        tracks={expandedTracks}
                        currentTrackId={currentTrackId}
                        isPlaying={isPlaying}
                        onPlayAlbum={(list) => playAlbum(list)}
                        onPlayOrToggleTrack={(track) =>
                          handlePlayOrToggle(track, currentTrackId === track.id)
                        }
                        onOpenAlbumRadialMenu={openAlbumRadialMenu}
                        onOpenTrackRadialMenu={(e, track, list) =>
                          openAlbumTrackRadialMenu(e, track, expandedAlbum, list)
                        }
                        onHoldTrackStart={(e, track, list) =>
                          startRadialHold(e, (x, y) =>
                            setAlbumRadialTarget({
                              kind: 'track',
                              track,
                              album: expandedAlbum,
                              albumTracks: list,
                              x,
                              y,
                            })
                          )
                        }
                        onHoldCancel={handleGridHoldCancel}
                        onClose={() => setExpandedAlbumKey(null)}
                      />
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        )
      ) : tab === 'artists' ? (
        artists.length === 0 ? (
          <div className="glass-card rounded-[var(--radius-lg)] border-dashed p-10 text-center text-sm text-[var(--text-secondary)]">
            No artists indexed yet. Add folders in Song Space.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 content-start">
            {artists.map((art) => (
              <div
                key={art.artist}
                className="library-tile p-4 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-sm truncate">{art.artist}</div>
                  <div className="text-xs text-[var(--text-secondary)]">
                    {art.albumCount} albums • {art.trackCount} tracks
                  </div>
                </div>
              </div>
            ))}
          </div>
        )
      ) : displayedTracks.length === 0 ? (
        <div className="glass-card rounded-[var(--radius-lg)] border-dashed p-10 text-center space-y-3">
          <p className="text-sm font-semibold">
            {tab === 'favorites'
              ? 'No favorite tracks yet'
              : tab === 'unavailable'
                ? 'No unavailable tracks'
                : 'No indexed tracks match'}
          </p>
          <p className="text-xs text-[var(--text-secondary)]">
            {tab === 'favorites'
              ? 'Click the heart icon on any track to save it to Favorites.'
              : tab === 'unavailable'
                ? 'All indexed files are currently accessible on disk.'
                : 'Add a music folder in Song Space or clear your format filter.'}
          </p>
          {tab === 'tracks' && !formatFilter && (
            <button
              type="button"
              onClick={() => navigate('song-space')}
              className="px-4 py-2 rounded-[var(--radius-pill)] bg-[var(--accent)] text-[var(--accent-foreground)] text-xs font-semibold cursor-pointer"
            >
              Open Song Space
            </button>
          )}
        </div>
      ) : layout === 'grid' ? (
        <div ref={gridParentRef}>
          <div
            style={{
              height: `${gridVirtualizer.getTotalSize()}px`,
              width: '100%',
              position: 'relative',
            }}
          >
            {(() => {
              const virtualRows = gridVirtualizer.getVirtualItems();
              const rowsToRender =
                virtualRows.length > 0
                  ? virtualRows.map((vRow) => ({
                      rowIndex: vRow.index,
                      start: vRow.start - gridScrollMargin,
                    }))
                  : Array.from({ length: Math.min(gridRowCount, 6) }, (_, rowIndex) => ({
                      rowIndex,
                      start: rowIndex * estGridCardHeight,
                    }));

              return rowsToRender.map(({ rowIndex, start }) => {
                const sliceStart = rowIndex * gridCols;
                const rowTracks = displayedTracks.slice(sliceStart, sliceStart + gridCols);
                return (
                  <div
                    key={rowIndex}
                    ref={gridVirtualizer.measureElement}
                    data-index={rowIndex}
                    style={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      width: '100%',
                      transform: `translateY(${start}px)`,
                      gridTemplateColumns: `repeat(${gridCols}, minmax(0, 1fr))`,
                    }}
                    className="grid gap-4 pb-4"
                  >
                    {rowTracks.map((track) => (
                      <LibraryGridCard
                        key={track.id}
                        track={track}
                        isCurrent={currentTrackId === track.id}
                        isPlaying={isPlaying}
                        onPlayOrToggle={handlePlayOrToggle}
                        onInspect={openTrackDetails}
                        onContextMenu={handleGridContextMenu}
                        onHoldStart={handleGridHoldStart}
                        onHoldCancel={handleGridHoldCancel}
                      />
                    ))}
                  </div>
                );
              });
            })()}
          </div>
        </div>
      ) : (
        <div
          ref={listParentRef}
          className="glass-card rounded-[var(--radius-lg)] overflow-hidden"
        >
          <div
            style={{
              height: `${listVirtualizer.getTotalSize()}px`,
              width: '100%',
              position: 'relative',
            }}
          >
            {(() => {
              const virtualItems = listVirtualizer.getVirtualItems();
              const itemsToRender =
                virtualItems.length > 0
                  ? virtualItems.map((vRow) => ({
                      track: displayedTracks[vRow.index],
                      start: vRow.start - listScrollMargin,
                      size: vRow.size,
                    }))
                  : displayedTracks.slice(0, 25).map((track, idx) => ({
                      track,
                      start: idx * rowHeight,
                      size: rowHeight,
                    }));

              return itemsToRender.map(({ track, start, size }) => {
                const isUnavailable = track.availability !== 'available';
                const isCurrent = currentTrackId === track.id;
                const isSelected = selectedIds.has(track.id);
                const rowPlaying = isCurrent && isPlaying;

                return (
                  <div
                    key={track.id}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      setContextMenu({ x: e.clientX, y: e.clientY, track });
                    }}
                    style={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      width: '100%',
                      height: `${size}px`,
                      transform: `translateY(${start}px)`,
                    }}
                    className={`px-4 flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] transition-colors ${
                      isCurrent ? 'bg-[var(--bg-active)]' : 'hover:bg-[var(--bg-hover)]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleSelect(track.id)}
                        aria-label={`Select ${track.title}`}
                        className="w-3.5 h-3.5 accent-[var(--accent)] shrink-0 cursor-pointer"
                      />

                      {/* Track Artwork with Overlay Play/Pause Trigger */}
                      <div className="relative group/art shrink-0">
                        <TrackArtwork
                          trackId={track.id}
                          hasArtwork={track.hasArtwork}
                          alt={track.album}
                          sizeClass={density === 'compact' ? 'w-8 h-8' : 'w-10 h-10'}
                        />
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (isCurrent) void togglePlayPause();
                            else void playTrack(track);
                          }}
                          aria-label={rowPlaying ? `Pause ${track.title}` : `Play ${track.title}`}
                          title={rowPlaying ? 'Pause' : 'Play'}
                          className={`absolute inset-0 rounded-[var(--radius-sm)] bg-black/55 text-white flex items-center justify-center transition-opacity duration-150 cursor-pointer ${
                            rowPlaying
                              ? 'opacity-100'
                              : 'opacity-0 group-hover/art:opacity-100 focus:opacity-100'
                          }`}
                        >
                          {rowPlaying ? (
                            <Pause className="w-3.5 h-3.5 fill-current" />
                          ) : (
                            <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                          )}
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          if (isCurrent) void togglePlayPause();
                          else void playTrack(track);
                        }}
                        className="min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <div className="text-sm font-medium truncate flex items-center gap-1.5">
                          <span className={isUnavailable ? 'opacity-60' : ''}>{track.title}</span>
                          {isUnavailable && (
                            <span
                              title={track.lastError ?? 'File unavailable'}
                              className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded bg-[var(--warning-soft)] text-[var(--warning)]"
                            >
                              <AlertTriangle className="w-3 h-3" />
                              {track.availability.replace('_', ' ')}
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-[var(--text-secondary)] truncate">
                          {track.artist} • {track.album}
                        </div>
                      </button>
                    </div>

                    {/* Reduced Row Controls (Badge, Duration, Favorite, Queue, More Menu) */}
                    <div className="flex items-center gap-1.5 shrink-0">
                      <AudioFormatBadge audio={track.audio} size="xs" />
                      <span className="text-xs font-mono-tech text-[var(--text-muted)] w-11 text-right">
                        {formatDuration(track.audio.durationMs)}
                      </span>
                      <button
                        type="button"
                        onClick={() => void toggleFavorite(track.id)}
                        aria-label={`Favorite ${track.title}`}
                        aria-pressed={track.isFavorite}
                        className={`p-1.5 rounded-full cursor-pointer transition-colors ${
                          track.isFavorite
                            ? 'text-[var(--accent)]'
                            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        <Heart className={`w-3.5 h-3.5 ${track.isFavorite ? 'fill-current' : ''}`} />
                      </button>
                      <button
                        type="button"
                        onClick={() => void addToQueue(track, false)}
                        title="Add to Queue"
                        aria-label={`Queue ${track.title}`}
                        className="p-1.5 rounded-full text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer transition-colors"
                      >
                        <ListPlus className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          const rect = e.currentTarget.getBoundingClientRect();
                          setContextMenu({ x: rect.right - 220, y: rect.bottom + 6, track });
                        }}
                        title="More actions"
                        aria-label={`Actions menu for ${track.title}`}
                        className="p-1.5 rounded-full text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer transition-colors"
                      >
                        <MoreHorizontal className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              });
            })()}
          </div>
        </div>
      )}

      {/* Single shared RadialCommandRing instance instead of 1 per library card */}
      {radialTarget && (
        <RadialCommandRing
          open={true}
          anchor={{ x: radialTarget.x, y: radialTarget.y }}
          onOpenChange={(open) => {
            if (!open) setRadialTarget(null);
          }}
          onSelect={(actionId) => {
            const t = radialTarget.track;
            setRadialTarget(null);
            if (actionId === 'play') void playTrack(t);
            else if (actionId === 'next') void addToQueue(t, true);
            else if (actionId === 'fav') void toggleFavorite(t.id);
            else if (actionId === 'playcard') openAddToPlayCardModal([t.id]);
            else if (actionId === 'details') openTrackDetails(t.id);
          }}
          items={[
            { id: 'play', label: 'Play', icon: <Play /> },
            { id: 'next', label: 'Play Next', icon: <ListPlus /> },
            {
              id: 'fav',
              label: radialTarget.track.isFavorite ? 'Unfavorite' : 'Favorite',
              icon: <Heart />,
            },
            { id: 'playcard', label: 'PlayCard', icon: <Disc3 /> },
            { id: 'details', label: 'Details', icon: <Info /> },
          ]}
        />
      )}

      {/* Circular Context Menu for Albums & tracks inside Album Branched Menu */}
      {albumRadialTarget && (
        <RadialCommandRing
          open={true}
          anchor={{ x: albumRadialTarget.x, y: albumRadialTarget.y }}
          onOpenChange={(open) => {
            if (!open) setAlbumRadialTarget(null);
          }}
          onSelect={(actionId) => {
            const target = albumRadialTarget;
            setAlbumRadialTarget(null);
            if (target.kind === 'album') {
              if (actionId === 'play-album') playAlbum(target.tracks);
              else if (actionId === 'toggle-branch') {
                setExpandedAlbumKey((prev) =>
                  prev === target.album.album ? null : target.album.album
                );
              } else if (actionId === 'queue-next') void queueAlbum(target.tracks, true);
              else if (actionId === 'queue-end') void queueAlbum(target.tracks, false);
              else if (actionId === 'playcard' && target.tracks.length > 0) {
                openAddToPlayCardModal(target.tracks.map((t) => t.id));
              }
              return;
            }

            const t = target.track;
            if (actionId === 'play-track') void playTrack(t);
            else if (actionId === 'play-album-here') {
              const idx = Math.max(0, target.albumTracks.findIndex((item) => item.id === t.id));
              playAlbum(target.albumTracks, idx);
            } else if (actionId === 'next') void addToQueue(t, true);
            else if (actionId === 'queue') void addToQueue(t, false);
            else if (actionId === 'fav') void toggleFavorite(t.id);
            else if (actionId === 'playcard') openAddToPlayCardModal([t.id]);
            else if (actionId === 'details') openTrackDetails(t.id);
          }}
          items={
            albumRadialTarget.kind === 'album'
              ? [
                  {
                    id: 'play-album',
                    label: 'Play Album',
                    icon: <Play />,
                    disabled: albumRadialTarget.tracks.length === 0,
                  },
                  {
                    id: 'toggle-branch',
                    label:
                      expandedAlbumKey === albumRadialTarget.album.album
                        ? 'Hide Tracks'
                        : 'View Tracks',
                    icon: <Disc3 />,
                  },
                  {
                    id: 'queue-next',
                    label: 'Play Next',
                    icon: <ListPlus />,
                    disabled: albumRadialTarget.tracks.length === 0,
                  },
                  {
                    id: 'queue-end',
                    label: 'Add Queue',
                    icon: <ListEnd />,
                    disabled: albumRadialTarget.tracks.length === 0,
                  },
                  {
                    id: 'playcard',
                    label: 'PlayCard',
                    icon: <Disc3 />,
                    disabled: albumRadialTarget.tracks.length === 0,
                  },
                ]
              : [
                  { id: 'play-track', label: 'Play Track', icon: <Play /> },
                  { id: 'play-album-here', label: 'Play Album', icon: <Disc3 /> },
                  { id: 'next', label: 'Play Next', icon: <ListPlus /> },
                  { id: 'queue', label: 'Add Queue', icon: <ListEnd /> },
                  {
                    id: 'fav',
                    label: albumRadialTarget.track.isFavorite ? 'Unfavorite' : 'Favorite',
                    icon: <Heart />,
                  },
                  { id: 'playcard', label: 'PlayCard', icon: <Disc3 /> },
                  { id: 'details', label: 'Details', icon: <Info /> },
                ]
          }
        />
      )}

      <TrackContextMenu
        menu={contextMenu}
        onClose={() => setContextMenu(null)}
        onPlay={(t) => void playTrack(t)}
        onPlayNext={(t) => void addToQueue(t, true)}
        onAddToQueue={(t) => void addToQueue(t, false)}
        onAddToPlayCard={(t) => openAddToPlayCardModal([t.id])}
        onToggleFavorite={(t) => void toggleFavorite(t.id)}
        onInspect={(t) => openTrackDetails(t.id)}
        onReveal={(t) => void revealTrackInFolder(t.id)}
        onRemoveFromIndex={(t) => setConfirmRemoveTrackId(t.id)}
      />
    </div>
  );
};
