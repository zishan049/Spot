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
  Mic,
  MoreHorizontal,
  Pause,
  Play,
} from 'lucide-react';
import { useAppStore, type LibraryTab } from '../../stores/useAppStore';
import { useLibraryStore } from '../../stores/useLibraryStore';
import { useLyricsStore } from '../../stores/useLyricsStore';
import { usePlayCardsStore } from '../../stores/usePlayCardsStore';
import { usePlaybackStore } from '../../stores/usePlaybackStore';
import { useSettingsStore } from '../../stores/useSettingsStore';
import { buildContextQueueFromTrack, partitionQueue } from '../../utils/queue';
import { TrackArtwork } from '../../components/library/TrackArtwork';
import { AudioFormatBadge } from '../../components/badges/AudioFormatBadge';
import { ErrorBanner } from '../../components/feedback/ErrorBanner';
import { RubberSegment } from '../../components/ui/RubberSegment';
import { GlideSelect } from '../../components/ui/GlideSelect';
import { SpotCheckbox } from '../../components/ui/SpotCheckbox';
import { RadialCommandRing } from '../../components/ui/RadialCommandRing';
import { QueueView } from '../queue/QueueView';
import { CollectionBranchedPanel, type CollectionKind } from './AlbumBranchedPanel';
import {
  TrackContextMenu,
  type ContextMenuState,
} from '../../components/menus/TrackContextMenu';
import type { ArtistSummary, TrackRow } from '../../types';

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

function resolveArtistGridColumns(width: number): number {
  if (width >= 768) return 3;
  if (width >= 640) return 2;
  return 1;
}

function chunkIntoRows<T>(items: T[], cols: number): T[][] {
  const safeCols = Math.max(1, cols);
  const rows: T[][] = [];
  for (let i = 0; i < items.length; i += safeCols) {
    rows.push(items.slice(i, i + safeCols));
  }
  return rows;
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
        <div className="absolute bottom-2 right-2 pointer-events-none">
          <AudioFormatBadge audio={track.audio} size="sm" variant="overlay" />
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
  const queue = usePlaybackStore((s) => s.queue);
  const statusQueueIndex = usePlaybackStore((s) => s.status.queueIndex);
  const explicitQueueIndices = usePlaybackStore((s) => s.status.explicitQueueIndices);
  const queueLength = useMemo(
    () =>
      partitionQueue(queue, currentTrackId, statusQueueIndex, explicitQueueIndices)
        .upNextItems.length,
    [queue, currentTrackId, statusQueueIndex, explicitQueueIndices]
  );

  const openAddToPlayCardModal = usePlayCardsStore((s) => s.openAddToPlayCardModal);
  const density = useSettingsStore((s) => s.settings.density);
  const layout = useSettingsStore((s) => s.settings.libraryLayout);
  const formatFilter = useSettingsStore((s) => s.settings.libraryFormatFilter);
  const scheduleUpdateSettings = useSettingsStore((s) => s.scheduleUpdateSettings);

  const isBatchTranscribing = useLyricsStore((s) => s.isBatchTranscribing);
  const batchProgress = useLyricsStore((s) => s.batchProgress);
  const batchError = useLyricsStore((s) => s.batchError);
  const startBatchTranscribe = useLyricsStore((s) => s.startBatchTranscribe);
  const cancelBatchTranscribe = useLyricsStore((s) => s.cancelBatchTranscribe);

  const setLayout = useCallback(
    (next: LayoutMode) => scheduleUpdateSettings({ libraryLayout: next }, 50),
    [scheduleUpdateSettings]
  );
  const setFormatFilter = useCallback(
    (next: string) => scheduleUpdateSettings({ libraryFormatFilter: next }, 50),
    [scheduleUpdateSettings]
  );

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [confirmRemoveTrackId, setConfirmRemoveTrackId] = useState<string | null>(null);
  const [radialTarget, setRadialTarget] = useState<{
    track: TrackRow;
    x: number;
    y: number;
  } | null>(null);
  const [expandedAlbumKey, setExpandedAlbumKey] = useState<string | null>(null);
  const [expandedArtistKey, setExpandedArtistKey] = useState<string | null>(null);
  const [albumCols, setAlbumCols] = useState(5);
  const [artistCols, setArtistCols] = useState(3);
  const [collectionRadialTarget, setCollectionRadialTarget] = useState<
    | {
        kind: 'collection';
        collectionType: CollectionKind;
        key: string;
        label: string;
        tracks: TrackRow[];
        x: number;
        y: number;
      }
    | {
        kind: 'track';
        collectionType: CollectionKind;
        track: TrackRow;
        collectionTracks: TrackRow[];
        x: number;
        y: number;
      }
    | null
  >(null);

  const listParentRef = useRef<HTMLDivElement>(null);
  const gridParentRef = useRef<HTMLDivElement>(null);
  const albumsParentRef = useRef<HTMLDivElement>(null);
  const artistsParentRef = useRef<HTMLDivElement>(null);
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

  const albumRows = useMemo(() => chunkIntoRows(albums, albumCols), [albums, albumCols]);

  const tracksByArtist = useMemo(() => {
    const map = new Map<string, TrackRow[]>();
    for (const track of tracks) {
      const existing = map.get(track.artist);
      if (existing) existing.push(track);
      else map.set(track.artist, [track]);
    }
    for (const list of map.values()) {
      list.sort(
        (a, b) =>
          a.album.localeCompare(b.album) ||
          (a.discNumber ?? 1) - (b.discNumber ?? 1) ||
          (a.trackNumber ?? Number.MAX_SAFE_INTEGER) -
            (b.trackNumber ?? Number.MAX_SAFE_INTEGER) ||
          a.title.localeCompare(b.title)
      );
    }
    return map;
  }, [tracks]);

  const artistRows = useMemo(() => chunkIntoRows(artists, artistCols), [artists, artistCols]);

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

  const openCollectionRadialMenu = useCallback(
    (
      e: React.MouseEvent,
      collectionType: CollectionKind,
      key: string,
      label: string,
      collectionTracks: TrackRow[]
    ) => {
      e.preventDefault();
      e.stopPropagation();
      const { x, y } = resolveEventAnchor(e);
      setCollectionRadialTarget({
        kind: 'collection',
        collectionType,
        key,
        label,
        tracks: collectionTracks,
        x,
        y,
      });
    },
    [resolveEventAnchor]
  );

  const openCollectionTrackRadialMenu = useCallback(
    (
      e: React.MouseEvent,
      collectionType: CollectionKind,
      track: TrackRow,
      collectionTracks: TrackRow[]
    ) => {
      e.preventDefault();
      e.stopPropagation();
      const { x, y } = resolveEventAnchor(e);
      setCollectionRadialTarget({
        kind: 'track',
        collectionType,
        track,
        collectionTracks,
        x,
        y,
      });
    },
    [resolveEventAnchor]
  );

  const playCollection = useCallback(
    (collectionTracks: TrackRow[], startIndex = 0) => {
      const target = collectionTracks[startIndex];
      if (!target) return;
      void playTrack(target, buildContextQueueFromTrack(collectionTracks, target));
    },
    [playTrack]
  );

  const queueCollection = useCallback(
    async (collectionTracks: TrackRow[], playNext: boolean) => {
      const ordered = playNext ? [...collectionTracks].reverse() : collectionTracks;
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
    (track: TrackRow, isCurrent: boolean, contextList: TrackRow[] = displayedTracks) => {
      if (isCurrent) void togglePlayPause();
      else void playTrack(track, buildContextQueueFromTrack(contextList, track));
    },
    [displayedTracks, playTrack, togglePlayPause]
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
    if (artistsParentRef.current) {
      setArtistCols(resolveArtistGridColumns(artistsParentRef.current.clientWidth || 1024));
    }
  }, [layout, tab, displayedTracks.length, albums.length, artists.length, selectedIds.size, confirmRemoveTrackId]);

  useEffect(() => {
    if (tab !== 'albums' && tab !== 'artists') {
      setCollectionRadialTarget(null);
    }
  }, [tab]);

  useEffect(() => {
    const el =
      tab === 'albums'
        ? albumsParentRef.current
        : tab === 'artists'
          ? artistsParentRef.current
          : gridParentRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width;
      if (!w) return;
      if (tab === 'albums') setAlbumCols(resolveGridColumns(w));
      else if (tab === 'artists') setArtistCols(resolveArtistGridColumns(w));
      else setGridCols(resolveGridColumns(w));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [layout, tab, albums.length, artists.length]);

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

              <button
                type="button"
                disabled={tracks.length === 0 && !isBatchTranscribing}
                onClick={() =>
                  void (isBatchTranscribing ? cancelBatchTranscribe() : startBatchTranscribe())
                }
                title={
                  isBatchTranscribing
                    ? `Click to stop (${batchProgress?.transcribed ?? 0} done, ${batchProgress?.skipped ?? 0} skipped)`
                    : 'Get lyrics for all library songs in the background'
                }
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium cursor-pointer transition-colors disabled:opacity-40 ${
                  isBatchTranscribing
                    ? 'bg-[var(--accent-soft)] border border-[var(--accent)]/50 text-[var(--accent)]'
                    : 'glass-btn text-[var(--text-primary)]'
                }`}
              >
                <Mic
                  className={`w-3.5 h-3.5 text-[var(--accent)] ${
                    isBatchTranscribing ? 'animate-pulse' : ''
                  }`}
                />
                <span>
                  {isBatchTranscribing
                    ? batchProgress && batchProgress.total > 0
                      ? `Getting Lyrics ${batchProgress.processed}/${batchProgress.total}`
                      : 'Getting Lyrics...'
                    : 'Get Lyrics'}
                </span>
              </button>
            </>
          )}
        </div>
      </div>

      {batchError && (
        <div className="rounded-[var(--radius-md)] border border-[var(--danger)]/40 bg-[var(--danger-soft)] px-4 py-2 text-xs text-[var(--danger)] shrink-0">
          {batchError}
        </div>
      )}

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
                          onContextMenu={(e) =>
                            openCollectionRadialMenu(e, 'album', alb.album, alb.album, albTracks)
                          }
                          onPointerDown={(e) =>
                            startRadialHold(e, (x, y) =>
                              setCollectionRadialTarget({
                                kind: 'collection',
                                collectionType: 'album',
                                key: alb.album,
                                label: alb.album,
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
                                playCollection(albTracks);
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
                              onClick={(e) =>
                                openCollectionRadialMenu(e, 'album', alb.album, alb.album, albTracks)
                              }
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
                      <CollectionBranchedPanel
                        key={`album-${expandedAlbum.album}`}
                        kind="album"
                        title={expandedAlbum.album}
                        subtitle={`${expandedAlbum.artist} • ${expandedTracks.length} ${
                          expandedTracks.length === 1 ? 'track' : 'tracks'
                        }${expandedAlbum.year ? ` • ${expandedAlbum.year}` : ''}`}
                        representativeTrackId={expandedAlbum.representativeTrackId}
                        tracks={expandedTracks}
                        currentTrackId={currentTrackId}
                        isPlaying={isPlaying}
                        onPlayCollection={(list) => playCollection(list)}
                        onPlayOrToggleTrack={(track) =>
                          handlePlayOrToggle(track, currentTrackId === track.id, expandedTracks)
                        }
                        onOpenCollectionRadialMenu={(e) =>
                          openCollectionRadialMenu(
                            e,
                            'album',
                            expandedAlbum.album,
                            expandedAlbum.album,
                            expandedTracks
                          )
                        }
                        onOpenTrackRadialMenu={(e, track) =>
                          openCollectionTrackRadialMenu(e, 'album', track, expandedTracks)
                        }
                        onHoldTrackStart={(e, track) =>
                          startRadialHold(e, (x, y) =>
                            setCollectionRadialTarget({
                              kind: 'track',
                              collectionType: 'album',
                              track,
                              collectionTracks: expandedTracks,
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
          <div ref={artistsParentRef} className="space-y-4">
            {artistRows.map((rowArtists, rowIdx) => {
              const expandedArtist =
                rowArtists.find((art) => art.artist === expandedArtistKey) ?? null;
              const expandedTracks = expandedArtist
                ? tracksByArtist.get(expandedArtist.artist) ?? []
                : [];

              return (
                <div key={rowArtists.map((a) => a.artist).join('|') || rowIdx} className="space-y-4">
                  <div
                    style={{ gridTemplateColumns: `repeat(${artistCols}, minmax(0, 1fr))` }}
                    className="grid gap-3 content-start"
                  >
                    {rowArtists.map((art: ArtistSummary) => {
                      const artTracks = tracksByArtist.get(art.artist) ?? [];
                      const isExpanded = expandedArtistKey === art.artist;
                      const artistHasCurrent = artTracks.some((t) => t.id === currentTrackId);
                      const artistPlaying = artistHasCurrent && isPlaying;

                      return (
                        <div
                          key={art.artist}
                          role="button"
                          tabIndex={0}
                          aria-expanded={isExpanded}
                          aria-label={`Artist ${art.artist}`}
                          onClick={() =>
                            setExpandedArtistKey((prev) =>
                              prev === art.artist ? null : art.artist
                            )
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setExpandedArtistKey((prev) =>
                                prev === art.artist ? null : art.artist
                              );
                            }
                          }}
                          onContextMenu={(e) =>
                            openCollectionRadialMenu(
                              e,
                              'artist',
                              art.artist,
                              art.artist,
                              artTracks
                            )
                          }
                          onPointerDown={(e) =>
                            startRadialHold(e, (x, y) =>
                              setCollectionRadialTarget({
                                kind: 'collection',
                                collectionType: 'artist',
                                key: art.artist,
                                label: art.artist,
                                tracks: artTracks,
                                x,
                                y,
                              })
                            )
                          }
                          onPointerMove={handleGridHoldCancel}
                          onPointerUp={() => handleGridHoldCancel()}
                          onPointerCancel={() => handleGridHoldCancel()}
                          className={`library-tile group p-3.5 flex items-center justify-between gap-3 cursor-pointer select-none ${
                            isExpanded || artistHasCurrent
                              ? 'border-[var(--accent)]/65 bg-[var(--bg-active)]/35'
                              : ''
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <TrackArtwork
                              trackId={art.representativeTrackId}
                              alt={art.artist}
                              sizeClass="w-11 h-11 rounded-full"
                            />
                            <div className="min-w-0">
                              <div className="font-semibold text-sm truncate">{art.artist}</div>
                              <div className="text-xs text-[var(--text-secondary)]">
                                {art.albumCount} albums • {art.trackCount} tracks
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              disabled={artTracks.length === 0}
                              onClick={(e) => {
                                e.stopPropagation();
                                playCollection(artTracks);
                              }}
                              aria-label={`Play artist ${art.artist}`}
                              title={`Play artist ${art.artist}`}
                              className={`w-7 h-7 rounded-full bg-[var(--accent)] text-[var(--accent-foreground)] flex items-center justify-center transition-opacity cursor-pointer disabled:opacity-40 ${
                                artistPlaying
                                  ? 'opacity-100'
                                  : 'opacity-0 group-hover:opacity-100 focus:opacity-100'
                              }`}
                            >
                              <Play className="w-3.5 h-3.5 ml-0.5 fill-current" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) =>
                                openCollectionRadialMenu(
                                  e,
                                  'artist',
                                  art.artist,
                                  art.artist,
                                  artTracks
                                )
                              }
                              aria-label={`Circular actions menu for artist ${art.artist}`}
                              title="Open Circular Menu"
                              className="w-7 h-7 rounded-full glass-pill text-[var(--text-primary)] flex items-center justify-center opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity cursor-pointer"
                            >
                              <MoreHorizontal className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <AnimatePresence>
                    {expandedArtist && (
                      <CollectionBranchedPanel
                        key={`artist-${expandedArtist.artist}`}
                        kind="artist"
                        title={expandedArtist.artist}
                        subtitle={`${expandedArtist.albumCount} ${
                          expandedArtist.albumCount === 1 ? 'album' : 'albums'
                        } • ${expandedTracks.length} ${
                          expandedTracks.length === 1 ? 'track' : 'tracks'
                        }`}
                        representativeTrackId={expandedArtist.representativeTrackId}
                        tracks={expandedTracks}
                        currentTrackId={currentTrackId}
                        isPlaying={isPlaying}
                        onPlayCollection={(list) => playCollection(list)}
                        onPlayOrToggleTrack={(track) =>
                          handlePlayOrToggle(track, currentTrackId === track.id, expandedTracks)
                        }
                        onOpenCollectionRadialMenu={(e) =>
                          openCollectionRadialMenu(
                            e,
                            'artist',
                            expandedArtist.artist,
                            expandedArtist.artist,
                            expandedTracks
                          )
                        }
                        onOpenTrackRadialMenu={(e, track) =>
                          openCollectionTrackRadialMenu(e, 'artist', track, expandedTracks)
                        }
                        onHoldTrackStart={(e, track) =>
                          startRadialHold(e, (x, y) =>
                            setCollectionRadialTarget({
                              kind: 'track',
                              collectionType: 'artist',
                              track,
                              collectionTracks: expandedTracks,
                              x,
                              y,
                            })
                          )
                        }
                        onHoldCancel={handleGridHoldCancel}
                        onClose={() => setExpandedArtistKey(null)}
                      />
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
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
                      <SpotCheckbox
                        checked={isSelected}
                        onChange={() => toggleSelect(track.id)}
                        ariaLabel={`Select ${track.title}`}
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
                            handlePlayOrToggle(track, isCurrent);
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
                        onClick={() => handlePlayOrToggle(track, isCurrent)}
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
            if (actionId === 'play') {
              void playTrack(t, buildContextQueueFromTrack(displayedTracks, t));
            }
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

      {/* Circular Context Menu for Albums, Artists & BranchedMenu tracks */}
      {collectionRadialTarget && (
        <RadialCommandRing
          open={true}
          anchor={{ x: collectionRadialTarget.x, y: collectionRadialTarget.y }}
          onOpenChange={(open) => {
            if (!open) setCollectionRadialTarget(null);
          }}
          onSelect={(actionId) => {
            const target = collectionRadialTarget;
            setCollectionRadialTarget(null);
            const isAlbum = target.collectionType === 'album';

            if (target.kind === 'collection') {
              if (actionId === 'play-collection') playCollection(target.tracks);
              else if (actionId === 'toggle-branch') {
                if (isAlbum) {
                  setExpandedAlbumKey((prev) => (prev === target.key ? null : target.key));
                } else {
                  setExpandedArtistKey((prev) => (prev === target.key ? null : target.key));
                }
              } else if (actionId === 'queue-next') void queueCollection(target.tracks, true);
              else if (actionId === 'queue-end') void queueCollection(target.tracks, false);
              else if (actionId === 'playcard' && target.tracks.length > 0) {
                openAddToPlayCardModal(target.tracks.map((t) => t.id));
              }
              return;
            }

            const t = target.track;
            if (actionId === 'play-track') void playTrack(t);
            else if (actionId === 'play-collection-here') {
              const idx = Math.max(
                0,
                target.collectionTracks.findIndex((item) => item.id === t.id)
              );
              playCollection(target.collectionTracks, idx);
            } else if (actionId === 'next') void addToQueue(t, true);
            else if (actionId === 'queue') void addToQueue(t, false);
            else if (actionId === 'fav') void toggleFavorite(t.id);
            else if (actionId === 'playcard') openAddToPlayCardModal([t.id]);
            else if (actionId === 'details') openTrackDetails(t.id);
          }}
          items={
            collectionRadialTarget.kind === 'collection'
              ? (() => {
                  const isAlbum = collectionRadialTarget.collectionType === 'album';
                  const isExpanded = isAlbum
                    ? expandedAlbumKey === collectionRadialTarget.key
                    : expandedArtistKey === collectionRadialTarget.key;
                  return [
                    {
                      id: 'play-collection',
                      label: isAlbum ? 'Play Album' : 'Play Artist',
                      icon: <Play />,
                      disabled: collectionRadialTarget.tracks.length === 0,
                    },
                    {
                      id: 'toggle-branch',
                      label: isExpanded ? 'Hide Tracks' : 'View Tracks',
                      icon: <Disc3 />,
                    },
                    {
                      id: 'queue-next',
                      label: 'Play Next',
                      icon: <ListPlus />,
                      disabled: collectionRadialTarget.tracks.length === 0,
                    },
                    {
                      id: 'queue-end',
                      label: 'Add Queue',
                      icon: <ListEnd />,
                      disabled: collectionRadialTarget.tracks.length === 0,
                    },
                    {
                      id: 'playcard',
                      label: 'PlayCard',
                      icon: <Disc3 />,
                      disabled: collectionRadialTarget.tracks.length === 0,
                    },
                  ];
                })()
              : [
                  { id: 'play-track', label: 'Play Track', icon: <Play /> },
                  {
                    id: 'play-collection-here',
                    label:
                      collectionRadialTarget.collectionType === 'album'
                        ? 'Play Album'
                        : 'Play Artist',
                    icon: <Disc3 />,
                  },
                  { id: 'next', label: 'Play Next', icon: <ListPlus /> },
                  { id: 'queue', label: 'Add Queue', icon: <ListEnd /> },
                  {
                    id: 'fav',
                    label: collectionRadialTarget.track.isFavorite ? 'Unfavorite' : 'Favorite',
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
        onPlay={(t) => void playTrack(t, buildContextQueueFromTrack(displayedTracks, t))}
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
