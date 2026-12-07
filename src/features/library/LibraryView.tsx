import React, { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { AnimatePresence } from 'motion/react';
import {
  AlertTriangle,
  Disc3,
  FolderSearch,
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
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { useAppStore, type LibraryTab } from '../../stores/useAppStore';
import { useLibraryStore } from '../../stores/useLibraryStore';
import { useLyricsStore } from '../../stores/useLyricsStore';
import { usePlayCardsStore } from '../../stores/usePlayCardsStore';
import { usePlaybackStore } from '../../stores/usePlaybackStore';
import { useSettingsStore } from '../../stores/useSettingsStore';
import {
  buildContextQueueFromTrack,
  formatTrackAvailabilityLabel,
  isTrackPlayable,
  partitionQueue,
} from '../../utils/queue';
import { TrackArtwork } from '../../components/library/TrackArtwork';
import { AudioFormatBadge } from '../../components/badges/AudioFormatBadge';
import { ErrorBanner } from '../../components/feedback/ErrorBanner';
import { RubberSegment } from '../../components/ui/RubberSegment';
import { GlideSelect } from '../../components/ui/GlideSelect';
import { SpotCheckbox } from '../../components/ui/SpotCheckbox';
import { FavoriteHeartButton } from '../../components/ui/FavoriteHeartButton';
import { RadialCommandRing } from '../../components/ui/RadialCommandRing';
import { QueueView } from '../queue/QueueView';
import { CollectionBranchedPanel, type CollectionKind } from './AlbumBranchedPanel';
import {
  chunkIntoRows,
  formatTrackDuration as formatDuration,
  GridTileArtwork,
  LibraryTrackGrid,
  resolveAutoFillColumns,
  resolveLibraryScrollElement as resolveLibraryScrollEl,
  useProgressiveReady,
  VIRTUALIZE_TRACK_THRESHOLD,
} from './LibraryGrid';
import {
  TrackContextMenu,
  type ContextMenuState,
} from '../../components/menus/TrackContextMenu';
import type { ArtistSummary, TrackRow } from '../../types';

type LayoutMode = 'list' | 'grid';

const INITIAL_LIST_ROWS = 28;

function resolveArtistGridColumns(width: number): number {
  if (width >= 768) return 3;
  if (width >= 640) return 2;
  return 1;
}

interface LibraryListRowProps {
  track: TrackRow;
  start?: number;
  size: number;
  density: 'comfortable' | 'compact';
  isCurrent: boolean;
  isPlaying: boolean;
  isSelected: boolean;
  onToggleSelect: (id: string) => void;
  onPlayOrToggle: (track: TrackRow, isCurrent: boolean) => void;
  onToggleFavorite: (trackId: string) => void;
  onAddToQueue: (track: TrackRow) => void;
  onRelocateTrack: (track: TrackRow) => void;
  onRemoveTrack: (track: TrackRow) => void;
  onOpenContextMenu: (x: number, y: number, track: TrackRow) => void;
}

const LibraryListRow: React.FC<LibraryListRowProps> = memo(({
  track,
  start,
  size,
  density,
  isCurrent,
  isPlaying,
  isSelected,
  onToggleSelect,
  onPlayOrToggle,
  onToggleFavorite,
  onAddToQueue,
  onRelocateTrack,
  onRemoveTrack,
  onOpenContextMenu,
}) => {
  const isUnavailable = !isTrackPlayable(track);
  const availabilityLabel = formatTrackAvailabilityLabel(track.availability);
  const rowPlaying = isCurrent && isPlaying;
  const rowStyle: React.CSSProperties =
    start !== undefined
      ? {
          position: 'absolute',
          top: 0,
          left: 0,
          width: '100%',
          height: `${size}px`,
          transform: `translateY(${start}px)`,
        }
      : {
          height: `${size}px`,
        };

  return (
    <div
      data-unavailable={isUnavailable || undefined}
      onContextMenu={(e) => {
        e.preventDefault();
        onOpenContextMenu(e.clientX, e.clientY, track);
      }}
      style={rowStyle}
      className={`px-4 flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] transition-colors ${
        isCurrent ? 'bg-[var(--bg-active)]' : 'hover:bg-[var(--bg-hover)]'
      }`}
    >
      <div className="flex items-center gap-3 min-w-0 flex-1">
        <SpotCheckbox
          checked={isSelected}
          onChange={() => onToggleSelect(track.id)}
          ariaLabel={`Select ${track.title}`}
        />

        {/* Track Artwork with Overlay Play/Pause Trigger (Playable Tracks Only) */}
        <div className={`relative group/art shrink-0 ${isUnavailable ? 'opacity-65 saturate-50' : ''}`}>
          <TrackArtwork
            trackId={track.id}
            hasArtwork={track.hasArtwork}
            alt={track.album}
            sizeClass={density === 'compact' ? 'w-8 h-8' : 'w-10 h-10'}
          />
          {!isUnavailable && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onPlayOrToggle(track, isCurrent);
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
          )}
        </div>

        {isUnavailable ? (
          <div
            aria-disabled="true"
            title={track.lastError ?? `${availabilityLabel}: ${track.path}`}
            className="min-w-0 flex-1 text-left"
          >
            <div className="text-sm font-medium truncate flex items-center gap-1.5">
              <span className="opacity-60 truncate">{track.title}</span>
              <span className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded bg-[var(--warning-soft)] text-[var(--warning)] shrink-0">
                <AlertTriangle className="w-3 h-3" />
                {availabilityLabel}
              </span>
            </div>
            <div className="text-xs text-[var(--text-secondary)] truncate opacity-75">
              {track.artist} • {track.album}
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => onPlayOrToggle(track, isCurrent)}
            className="min-w-0 flex-1 text-left cursor-pointer"
          >
            <div className="text-sm font-medium truncate flex items-center gap-1.5">
              <span>{track.title}</span>
            </div>
            <div className="text-xs text-[var(--text-secondary)] truncate">
              {track.artist} • {track.album}
            </div>
          </button>
        )}
      </div>

      {/* Reduced Row Controls (Locate/Remove when unavailable, Badge, Duration, Favorite, Queue, More Menu) */}
      <div className="flex items-center gap-1.5 shrink-0">
        {isUnavailable && (
          <>
            <button
              type="button"
              onClick={() => onRelocateTrack(track)}
              title="Locate moved file"
              aria-label={`Locate ${track.title}`}
              className="glass-btn inline-flex items-center gap-1 px-2.5 py-1 rounded-[var(--radius-pill)] text-[11px] font-medium cursor-pointer"
            >
              <FolderSearch className="w-3 h-3 text-[var(--accent)]" />
              <span>Locate</span>
            </button>
            <button
              type="button"
              onClick={() => onRemoveTrack(track)}
              title="Remove from index"
              aria-label={`Remove ${track.title} from index`}
              className="p-1.5 rounded-full text-[var(--text-secondary)] hover:text-[var(--danger)] hover:bg-[var(--danger-soft)] cursor-pointer transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </>
        )}
        <AudioFormatBadge audio={track.audio} size="xs" />
        <span className="text-xs font-mono-tech text-[var(--text-muted)] w-11 text-right">
          {formatDuration(track.audio.durationMs)}
        </span>
        <FavoriteHeartButton
          trackId={track.id}
          title={track.title}
          isFavorite={track.isFavorite}
          onToggle={onToggleFavorite}
          size="sm"
        />
        <button
          type="button"
          disabled={isUnavailable}
          onClick={() => {
            if (!isUnavailable) onAddToQueue(track);
          }}
          title={isUnavailable ? 'Unavailable tracks cannot be queued' : 'Add to Queue'}
          aria-label={isUnavailable ? `Cannot queue unavailable track ${track.title}` : `Queue ${track.title}`}
          className="p-1.5 rounded-full text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer transition-colors disabled:opacity-35 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-[var(--text-secondary)]"
        >
          <ListPlus className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            const rect = e.currentTarget.getBoundingClientRect();
            onOpenContextMenu(rect.right - 220, rect.bottom + 6, track);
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

LibraryListRow.displayName = 'LibraryListRow';

interface LibraryTrackListProps {
  displayedTracks: TrackRow[];
  scrollContainerRef: React.RefObject<HTMLDivElement | null>;
  layoutKey: string;
  density: 'comfortable' | 'compact';
  currentTrackId: string | null;
  isPlaying: boolean;
  selectedIds: Set<string>;
  onToggleSelect: (id: string) => void;
  onPlayOrToggle: (track: TrackRow, isCurrent: boolean) => void;
  onToggleFavorite: (trackId: string) => void;
  onAddToQueue: (track: TrackRow) => void;
  onRelocateTrack: (track: TrackRow) => void;
  onRemoveTrack: (track: TrackRow) => void;
  onOpenContextMenu: (x: number, y: number, track: TrackRow) => void;
}

const VirtualizedLibraryList: React.FC<LibraryTrackListProps> = memo(({
  displayedTracks,
  scrollContainerRef,
  layoutKey,
  density,
  currentTrackId,
  isPlaying,
  selectedIds,
  onToggleSelect,
  onPlayOrToggle,
  onToggleFavorite,
  onAddToQueue,
  onRelocateTrack,
  onRemoveTrack,
  onOpenContextMenu,
}) => {
  const listParentRef = useRef<HTMLDivElement>(null);
  const [listScrollMargin, setListScrollMargin] = useState(0);
  const rowHeight = density === 'compact' ? 46 : 58;

  useLayoutEffect(() => {
    const el = listParentRef.current;
    const scroller = scrollContainerRef.current;
    if (el) {
      setListScrollMargin(scroller ? el.offsetTop - scroller.offsetTop : el.offsetTop);
    }
  }, [scrollContainerRef, displayedTracks.length, layoutKey, density]);

  const getScrollElement = useCallback(
    () => resolveLibraryScrollEl(scrollContainerRef, listParentRef.current),
    [scrollContainerRef]
  );

  const listVirtualizer = useVirtualizer({
    count: displayedTracks.length,
    getScrollElement,
    estimateSize: () => rowHeight,
    scrollMargin: listScrollMargin,
    initialRect: { width: 800, height: 600 },
    overscan: 8,
    useFlushSync: false,
  });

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

  return (
    <div
      ref={listParentRef}
      className="bg-[var(--bg-surface)] border border-[var(--glass-border)] rounded-[var(--radius-lg)] overflow-hidden"
    >
      <div
        style={{
          height: `${listVirtualizer.getTotalSize()}px`,
          width: '100%',
          position: 'relative',
        }}
      >
        {itemsToRender.map(({ track, start, size }) => {
          if (!track) return null;
          const isCurrent = currentTrackId === track.id;
          return (
            <LibraryListRow
              key={track.id}
              track={track}
              start={start}
              size={size}
              density={density}
              isCurrent={isCurrent}
              isPlaying={isCurrent && isPlaying}
              isSelected={selectedIds.has(track.id)}
              onToggleSelect={onToggleSelect}
              onPlayOrToggle={onPlayOrToggle}
              onToggleFavorite={onToggleFavorite}
              onAddToQueue={onAddToQueue}
              onRelocateTrack={onRelocateTrack}
              onRemoveTrack={onRemoveTrack}
              onOpenContextMenu={onOpenContextMenu}
            />
          );
        })}
      </div>
    </div>
  );
});

VirtualizedLibraryList.displayName = 'VirtualizedLibraryList';

const LibraryTrackList: React.FC<LibraryTrackListProps> = memo((props) => {
  const {
    displayedTracks,
    density,
    currentTrackId,
    isPlaying,
    selectedIds,
    onToggleSelect,
    onPlayOrToggle,
    onToggleFavorite,
    onAddToQueue,
    onRelocateTrack,
    onRemoveTrack,
    onOpenContextMenu,
  } = props;

  const renderAllRows = useProgressiveReady(
    displayedTracks.length <= VIRTUALIZE_TRACK_THRESHOLD &&
      displayedTracks.length > INITIAL_LIST_ROWS
  );

  if (displayedTracks.length > VIRTUALIZE_TRACK_THRESHOLD) {
    return <VirtualizedLibraryList {...props} />;
  }

  const rowHeight = density === 'compact' ? 46 : 58;
  const visibleTracks = renderAllRows
    ? displayedTracks
    : displayedTracks.slice(0, INITIAL_LIST_ROWS);

  return (
    <div className="bg-[var(--bg-surface)] border border-[var(--glass-border)] rounded-[var(--radius-lg)] overflow-hidden">
      {visibleTracks.map((track) => {
        const isCurrent = currentTrackId === track.id;
        return (
          <LibraryListRow
            key={track.id}
            track={track}
            size={rowHeight}
            density={density}
            isCurrent={isCurrent}
            isPlaying={isCurrent && isPlaying}
            isSelected={selectedIds.has(track.id)}
            onToggleSelect={onToggleSelect}
            onPlayOrToggle={onPlayOrToggle}
            onToggleFavorite={onToggleFavorite}
            onAddToQueue={onAddToQueue}
            onRelocateTrack={onRelocateTrack}
            onRemoveTrack={onRemoveTrack}
            onOpenContextMenu={onOpenContextMenu}
          />
        );
      })}
    </div>
  );
});

LibraryTrackList.displayName = 'LibraryTrackList';

export const LibraryView: React.FC = () => {
  const openTrackDetails = useAppStore((s) => s.openTrackDetails);
  const navigate = useAppStore((s) => s.navigate);
  const tab = useAppStore((s) => s.libraryTab);
  const setTab = useAppStore((s) => s.setLibraryTab);
  const miniPlayerOverride = useAppStore((s) => s.miniPlayerOverride);
  const pendingLibraryFocus = useAppStore((s) => s.pendingLibraryFocus);
  const clearPendingLibraryFocus = useAppStore((s) => s.clearPendingLibraryFocus);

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
  const verifyAvailability = useLibraryStore((s) => s.verifyAvailability);
  const relocateTrackFile = useLibraryStore((s) => s.relocateTrackFile);
  const toggleFavorite = useLibraryStore((s) => s.toggleFavorite);
  const clearError = useLibraryStore((s) => s.clearError);

  const playTrack = usePlaybackStore((s) => s.playTrack);
  const togglePlayPause = usePlaybackStore((s) => s.togglePlayPause);
  const addToQueue = usePlaybackStore((s) => s.addToQueue);
  const currentTrackId = usePlaybackStore((s) => s.currentTrack?.id ?? null);
  const playbackState = usePlaybackStore((s) => s.status.state);
  const isPlaying = playbackState === 'playing';
  const hasActivePlayback =
    Boolean(currentTrackId) && playbackState !== 'idle' && playbackState !== 'completed';
  const isMiniPlayerVisible =
    miniPlayerOverride === 'shown'
      ? true
      : miniPlayerOverride === 'hidden'
        ? false
        : hasActivePlayback;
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
  const reducedMotion = useSettingsStore((s) => s.settings.reducedMotion);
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

  const libraryScrollRef = useRef<HTMLDivElement>(null);
  const albumsParentRef = useRef<HTMLDivElement>(null);
  const artistsParentRef = useRef<HTMLDivElement>(null);
  const pendingExpandedScrollRef = useRef<'album' | 'artist' | null>(null);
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

  const favoriteCount = useMemo(() => {
    let count = 0;
    for (const track of tracks) {
      if (track.isFavorite) count += 1;
    }
    return count;
  }, [tracks]);

  const unavailableCount = useMemo(() => {
    let count = 0;
    for (const track of tracks) {
      if (!isTrackPlayable(track)) count += 1;
    }
    return count;
  }, [tracks]);

  const tracksByAlbum = useMemo(() => {
    const map = new Map<string, TrackRow[]>();
    if (tab !== 'albums') return map;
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
  }, [tracks, tab]);

  const albumRows = useMemo(
    () => (tab === 'albums' ? chunkIntoRows(albums, albumCols) : []),
    [albums, albumCols, tab]
  );

  const tracksByArtist = useMemo(() => {
    const map = new Map<string, TrackRow[]>();
    if (tab !== 'artists') return map;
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
  }, [tracks, tab]);

  const artistRows = useMemo(
    () => (tab === 'artists' ? chunkIntoRows(artists, artistCols) : []),
    [artists, artistCols, tab]
  );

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
      const candidate = collectionTracks[startIndex];
      const playableList = collectionTracks.filter(isTrackPlayable);
      const target =
        candidate && isTrackPlayable(candidate) ? candidate : playableList[0];
      if (!target) return;
      void playTrack(target, buildContextQueueFromTrack(playableList, target));
    },
    [playTrack]
  );

  const queueCollection = useCallback(
    async (collectionTracks: TrackRow[], playNext: boolean) => {
      const playableList = collectionTracks.filter(isTrackPlayable);
      const ordered = playNext ? [...playableList].reverse() : playableList;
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

  const handleOpenListContextMenu = useCallback(
    (x: number, y: number, track: TrackRow) => {
      setContextMenu({ x, y, track });
    },
    []
  );

  const handleToggleFavoriteTrack = useCallback(
    (trackId: string) => {
      void toggleFavorite(trackId);
    },
    [toggleFavorite]
  );

  const handleQueueTrack = useCallback(
    (track: TrackRow) => {
      if (!isTrackPlayable(track)) return;
      void addToQueue(track, false);
    },
    [addToQueue]
  );

  const handleRelocateTrack = useCallback(
    (track: TrackRow) => {
      void relocateTrackFile(track.id);
    },
    [relocateTrackFile]
  );

  const handleRequestRemoveTrack = useCallback((track: TrackRow) => {
    setConfirmRemoveTrackId(track.id);
  }, []);

  const handlePlayOrToggle = useCallback(
    (track: TrackRow, isCurrent: boolean, contextList?: TrackRow[]) => {
      if (!isTrackPlayable(track)) return;
      if (isCurrent) void togglePlayPause();
      else if (contextList) {
        void playTrack(track, buildContextQueueFromTrack(contextList, track));
      } else {
        void playTrack(track);
      }
    },
    [playTrack, togglePlayPause]
  );

  // Track responsive album/artist grid column count
  useLayoutEffect(() => {
    if (albumsParentRef.current) {
      setAlbumCols(resolveAutoFillColumns(albumsParentRef.current.clientWidth || 1040));
    }
    if (artistsParentRef.current) {
      setArtistCols(resolveArtistGridColumns(artistsParentRef.current.clientWidth || 1040));
    }
  }, [tab, albums.length, artists.length]);

  useEffect(() => {
    if (tab !== 'albums' && tab !== 'artists') {
      setCollectionRadialTarget(null);
    }
  }, [tab]);

  useEffect(() => {
    if (!pendingLibraryFocus) return;
    if (pendingLibraryFocus.tab === 'albums' && tab === 'albums') {
      pendingExpandedScrollRef.current = 'album';
      setExpandedAlbumKey(pendingLibraryFocus.key);
      clearPendingLibraryFocus();
    } else if (pendingLibraryFocus.tab === 'artists' && tab === 'artists') {
      pendingExpandedScrollRef.current = 'artist';
      setExpandedArtistKey(pendingLibraryFocus.key);
      clearPendingLibraryFocus();
    }
  }, [pendingLibraryFocus, tab, clearPendingLibraryFocus]);

  useEffect(() => {
    const kind = pendingExpandedScrollRef.current;
    if (!kind) return;
    const selector =
      kind === 'album'
        ? '[data-testid="album-branched-panel"]'
        : '[data-testid="artist-branched-panel"]';
    const raf = window.requestAnimationFrame(() => {
      const panel = libraryScrollRef.current?.querySelector<HTMLElement>(selector);
      if (panel && typeof panel.scrollIntoView === 'function') {
        pendingExpandedScrollRef.current = null;
        panel.scrollIntoView({
          block: 'nearest',
          behavior: reducedMotion ? 'auto' : 'smooth',
        });
      }
    });
    return () => window.cancelAnimationFrame(raf);
  }, [expandedAlbumKey, expandedArtistKey, tab, reducedMotion]);

  useEffect(() => {
    const el =
      tab === 'albums'
        ? albumsParentRef.current
        : tab === 'artists'
          ? artistsParentRef.current
          : null;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width;
      if (!w) return;
      if (tab === 'albums') setAlbumCols(resolveAutoFillColumns(w));
      else if (tab === 'artists') setArtistCols(resolveArtistGridColumns(w));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [tab, albums.length, artists.length]);

  const isTrackTab = tab === 'tracks' || tab === 'favorites' || tab === 'unavailable';
  const trackLayoutKey = `${tab}-${selectedIds.size > 0 ? 1 : 0}-${confirmRemoveTrackId ? 1 : 0}-${batchError ? 1 : 0}-${error ? 1 : 0}`;

  return (
    <div className="flex flex-col flex-1 min-h-0 gap-3">
      <div className="shrink-0 -mx-2 px-3 py-2 bg-[var(--bg-surface)] border border-[var(--glass-border)] rounded-[var(--radius-lg)] flex flex-wrap items-center justify-between gap-3">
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
            {
              value: 'unavailable',
              label: unavailableCount > 0 ? `Unavailable (${unavailableCount})` : 'Unavailable',
            },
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
                className="glass-chip px-3 py-1.5 rounded-full text-xs uppercase font-mono-tech cursor-pointer"
              >
                {filter.order ?? 'asc'}
              </button>

              <div className="flex rounded-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-0.5">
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
                    : 'glass-chip text-[var(--text-primary)]'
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

      <div
        id="spot-library-scroll"
        ref={libraryScrollRef}
        style={{
          scrollbarGutter: 'stable',
          willChange: 'scroll-position',
          scrollPaddingBottom: isMiniPlayerVisible
            ? 'calc(92px + 1.75rem + env(safe-area-inset-bottom, 0px))'
            : '1.5rem',
        }}
        className={`flex-1 min-h-0 overflow-y-auto space-y-4 pr-0.5 ${
          isMiniPlayerVisible ? 'pb-32' : 'pb-12'
        }`}
      >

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
                  if (t && isTrackPlayable(t)) await addToQueue(t, false);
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

      {tab === 'unavailable' && (
        <div className="glass-card rounded-[var(--radius-md)] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs shrink-0">
          <div className="flex items-center gap-2 text-[var(--text-secondary)]">
            <AlertTriangle className="w-4 h-4 text-[var(--warning)] shrink-0" />
            <span>
              Tracks whose files or folders were moved, renamed, or deleted cannot be played until
              relocated or restored.
            </span>
          </div>
          <button
            type="button"
            onClick={() => void verifyAvailability()}
            className="glass-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--radius-pill)] font-medium cursor-pointer shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[var(--accent)]" />
            <span>Re-check Folders</span>
          </button>
        </div>
      )}

      <div className="spot-library-stage">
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
          <div ref={albumsParentRef} className="space-y-6 p-[3px]">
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
                        <article
                          key={`${alb.album}-${alb.representativeTrackId}`}
                          data-active={isExpanded || albumHasCurrent || undefined}
                          data-playing={albumPlaying || undefined}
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
                          className="spot-grid-tile"
                        >
                          <div className="spot-grid-media">
                            <GridTileArtwork
                              trackId={alb.representativeTrackId}
                              hasArtwork={alb.hasArtwork ?? albTracks.some((t) => t.hasArtwork)}
                              label={alb.album}
                              eager={rowIdx < 4}
                            />
                            <button
                              type="button"
                              aria-expanded={isExpanded}
                              aria-label={`Album ${alb.album} by ${alb.artist}`}
                              onClick={() =>
                                setExpandedAlbumKey((prev) =>
                                  prev === alb.album ? null : alb.album
                                )
                              }
                              className="spot-grid-hit"
                            />
                            <button
                              type="button"
                              disabled={!albTracks.some(isTrackPlayable)}
                              onClick={(e) => {
                                e.stopPropagation();
                                playCollection(albTracks);
                              }}
                              aria-label={`Play album ${alb.album}`}
                              title={`Play album ${alb.album}`}
                              className="spot-grid-play-btn disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                              {albumPlaying ? (
                                <Pause className="w-4 h-4 fill-current" />
                              ) : (
                                <Play className="w-4 h-4 ml-0.5 fill-current" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={(e) =>
                                openCollectionRadialMenu(e, 'album', alb.album, alb.album, albTracks)
                              }
                              aria-label={`Circular actions menu for album ${alb.album}`}
                              title="Open Circular Menu"
                              className="spot-grid-action-btn"
                            >
                              <MoreHorizontal className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <div className="spot-grid-title" title={alb.album}>
                            {alb.album}
                          </div>
                          <div className="spot-grid-meta">
                            <span className="spot-grid-artist" title={alb.artist}>
                              {alb.artist}
                            </span>
                            <span className="spot-grid-duration">
                              {alb.trackCount} {alb.trackCount === 1 ? 'track' : 'tracks'}
                            </span>
                          </div>
                        </article>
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
                        onToggleFavorite={handleToggleFavoriteTrack}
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
                        <article
                          key={art.artist}
                          data-active={isExpanded || artistHasCurrent || undefined}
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
                          className="spot-artist-tile group select-none"
                        >
                          <button
                            type="button"
                            aria-expanded={isExpanded}
                            aria-label={`Artist ${art.artist}`}
                            onClick={() =>
                              setExpandedArtistKey((prev) =>
                                prev === art.artist ? null : art.artist
                              )
                            }
                            className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer focus-visible:outline-none"
                          >
                            <span className="block w-11 h-11 rounded-full overflow-clip bg-[var(--bg-elevated)] outline outline-1 -outline-offset-1 outline-[var(--border-subtle)] shrink-0">
                              <GridTileArtwork
                                trackId={art.representativeTrackId}
                                hasArtwork={art.hasArtwork ?? artTracks.some((t) => t.hasArtwork)}
                                label={art.artist}
                                round
                              />
                            </span>
                            <span className="min-w-0">
                              <span className="block font-semibold text-sm truncate">
                                {art.artist}
                              </span>
                              <span className="block text-xs text-[var(--text-secondary)]">
                                {art.albumCount} albums • {art.trackCount} tracks
                              </span>
                            </span>
                          </button>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              disabled={!artTracks.some(isTrackPlayable)}
                              onClick={(e) => {
                                e.stopPropagation();
                                playCollection(artTracks);
                              }}
                              aria-label={`Play artist ${art.artist}`}
                              title={`Play artist ${art.artist}`}
                              className={`w-7 h-7 rounded-full bg-[var(--accent)] text-[var(--accent-foreground)] flex items-center justify-center transition-opacity cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                                artistPlaying
                                  ? 'opacity-100'
                                  : 'opacity-0 group-hover:opacity-100 focus:opacity-100'
                              }`}
                            >
                              {artistPlaying ? (
                                <Pause className="w-3.5 h-3.5 fill-current" />
                              ) : (
                                <Play className="w-3.5 h-3.5 ml-0.5 fill-current" />
                              )}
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
                              className="w-7 h-7 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-default)] text-[var(--text-primary)] flex items-center justify-center opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity cursor-pointer"
                            >
                              <MoreHorizontal className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </article>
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
                        onToggleFavorite={handleToggleFavoriteTrack}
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
        <LibraryTrackGrid
          displayedTracks={displayedTracks}
          scrollContainerRef={libraryScrollRef}
          layoutKey={trackLayoutKey}
          currentTrackId={currentTrackId}
          isPlaying={isPlaying}
          onPlayOrToggle={handlePlayOrToggle}
          onToggleFavorite={handleToggleFavoriteTrack}
          onInspect={openTrackDetails}
          onContextMenu={handleGridContextMenu}
          onHoldStart={handleGridHoldStart}
          onHoldCancel={handleGridHoldCancel}
        />
      ) : (
        <LibraryTrackList
          displayedTracks={displayedTracks}
          scrollContainerRef={libraryScrollRef}
          layoutKey={trackLayoutKey}
          density={density}
          currentTrackId={currentTrackId}
          isPlaying={isPlaying}
          selectedIds={selectedIds}
          onToggleSelect={toggleSelect}
          onPlayOrToggle={handlePlayOrToggle}
          onToggleFavorite={handleToggleFavoriteTrack}
          onAddToQueue={handleQueueTrack}
          onRelocateTrack={handleRelocateTrack}
          onRemoveTrack={handleRequestRemoveTrack}
          onOpenContextMenu={handleOpenListContextMenu}
        />
      )}
      </div>
      </div>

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
              if (isTrackPlayable(t)) void playTrack(t);
            } else if (actionId === 'next') {
              if (isTrackPlayable(t)) void addToQueue(t, true);
            } else if (actionId === 'locate') {
              void relocateTrackFile(t.id);
            } else if (actionId === 'fav') {
              void toggleFavorite(t.id);
            } else if (actionId === 'playcard') {
              openAddToPlayCardModal([t.id]);
            } else if (actionId === 'details') {
              openTrackDetails(t.id);
            }
          }}
          items={[
            {
              id: 'play',
              label: isTrackPlayable(radialTarget.track) ? 'Play' : 'Unavailable',
              icon: <Play />,
              disabled: !isTrackPlayable(radialTarget.track),
            },
            {
              id: 'next',
              label: 'Play Next',
              icon: <ListPlus />,
              disabled: !isTrackPlayable(radialTarget.track),
            },
            ...(!isTrackPlayable(radialTarget.track)
              ? [{ id: 'locate', label: 'Locate File', icon: <FolderSearch /> }]
              : []),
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
            if (actionId === 'play-track') {
              if (isTrackPlayable(t)) void playTrack(t);
            } else if (actionId === 'play-collection-here') {
              const idx = Math.max(
                0,
                target.collectionTracks.findIndex((item) => item.id === t.id)
              );
              playCollection(target.collectionTracks, idx);
            } else if (actionId === 'next') {
              if (isTrackPlayable(t)) void addToQueue(t, true);
            } else if (actionId === 'queue') {
              if (isTrackPlayable(t)) void addToQueue(t, false);
            } else if (actionId === 'locate') {
              void relocateTrackFile(t.id);
            } else if (actionId === 'fav') {
              void toggleFavorite(t.id);
            } else if (actionId === 'playcard') {
              openAddToPlayCardModal([t.id]);
            } else if (actionId === 'details') {
              openTrackDetails(t.id);
            }
          }}
          items={
            collectionRadialTarget.kind === 'collection'
              ? (() => {
                  const isAlbum = collectionRadialTarget.collectionType === 'album';
                  const isExpanded = isAlbum
                    ? expandedAlbumKey === collectionRadialTarget.key
                    : expandedArtistKey === collectionRadialTarget.key;
                  const hasPlayable = collectionRadialTarget.tracks.some(isTrackPlayable);
                  return [
                    {
                      id: 'play-collection',
                      label: isAlbum ? 'Play Album' : 'Play Artist',
                      icon: <Play />,
                      disabled: !hasPlayable,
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
                      disabled: !hasPlayable,
                    },
                    {
                      id: 'queue-end',
                      label: 'Add Queue',
                      icon: <ListEnd />,
                      disabled: !hasPlayable,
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
                  {
                    id: 'play-track',
                    label: isTrackPlayable(collectionRadialTarget.track)
                      ? 'Play Track'
                      : 'Unavailable',
                    icon: <Play />,
                    disabled: !isTrackPlayable(collectionRadialTarget.track),
                  },
                  {
                    id: 'play-collection-here',
                    label:
                      collectionRadialTarget.collectionType === 'album'
                        ? 'Play Album'
                        : 'Play Artist',
                    icon: <Disc3 />,
                    disabled: !collectionRadialTarget.collectionTracks.some(isTrackPlayable),
                  },
                  {
                    id: 'next',
                    label: 'Play Next',
                    icon: <ListPlus />,
                    disabled: !isTrackPlayable(collectionRadialTarget.track),
                  },
                  {
                    id: 'queue',
                    label: 'Add Queue',
                    icon: <ListEnd />,
                    disabled: !isTrackPlayable(collectionRadialTarget.track),
                  },
                  ...(!isTrackPlayable(collectionRadialTarget.track)
                    ? [{ id: 'locate', label: 'Locate File', icon: <FolderSearch /> }]
                    : []),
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
        onPlay={(t) => void playTrack(t)}
        onPlayNext={(t) => void addToQueue(t, true)}
        onAddToQueue={(t) => void addToQueue(t, false)}
        onAddToPlayCard={(t) => openAddToPlayCardModal([t.id])}
        onToggleFavorite={(t) => void toggleFavorite(t.id)}
        onInspect={(t) => openTrackDetails(t.id)}
        onReveal={(t) => void revealTrackInFolder(t.id)}
        onRelocate={(t) => void relocateTrackFile(t.id)}
        onRemoveFromIndex={(t) => setConfirmRemoveTrackId(t.id)}
      />
    </div>
  );
};
