import React, { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { useLibraryStore } from '../../stores/useLibraryStore';
import { formatTrackAvailabilityLabel, isTrackPlayable } from '../../utils/queue';
import { resolveFormatLabel, type AudioProperties, type TrackRow } from '../../types';

export const VIRTUALIZE_TRACK_THRESHOLD = 400;
const INITIAL_GRID_TILES = 30;
const GRID_MIN_TILE_PX = 176;
const GRID_COL_GAP_PX = 16;

export function resolveAutoFillColumns(width: number): number {
  if (!width || width <= 0) return 5;
  return Math.max(2, Math.floor((width + GRID_COL_GAP_PX) / (GRID_MIN_TILE_PX + GRID_COL_GAP_PX)));
}

export function chunkIntoRows<T>(items: T[], cols: number): T[][] {
  const safeCols = Math.max(1, cols);
  const rows: T[][] = [];
  for (let i = 0; i < items.length; i += safeCols) {
    rows.push(items.slice(i, i + safeCols));
  }
  return rows;
}

export function formatTrackDuration(ms?: number | null): string {
  if (!ms || ms <= 0) return '—';
  const totalSec = Math.floor(ms / 1000);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function formatGridCodecSpec(audio: AudioProperties): string {
  const codec = resolveFormatLabel(audio);
  if (!codec) return '';
  if (audio.isLossless) {
    if (audio.bitDepth && audio.sampleRateHz) {
      const khz = Number((audio.sampleRateHz / 1000).toFixed(1));
      return `${codec} ${audio.bitDepth}/${khz}`;
    }
    return codec;
  }
  if (audio.bitrateBps && audio.bitrateBps > 0) {
    return `${codec} ${Math.round(audio.bitrateBps / 1000)}`;
  }
  return codec;
}

export function resolveLibraryScrollElement(
  scrollContainerRef?: React.RefObject<HTMLDivElement | null>,
  el?: HTMLElement | null
): HTMLElement | null {
  return (
    scrollContainerRef?.current ??
    (el?.closest('#spot-library-scroll') as HTMLElement | null) ??
    (el?.closest('main') as HTMLElement | null) ??
    document.getElementById('spot-main-scroll')
  );
}

/**
 * Delays full DOM expansion beyond initial above-the-fold items for one animation frame
 * so route/tab transitions and pill indicator highlights paint before large grids commit.
 */
export function useProgressiveReady(needsBatching: boolean): boolean {
  const [renderAll, setRenderAll] = useState(!needsBatching);

  useEffect(() => {
    if (!needsBatching) {
      setRenderAll(true);
      return undefined;
    }
    if (renderAll) return undefined;
    if (typeof requestAnimationFrame !== 'function') {
      setRenderAll(true);
      return undefined;
    }
    const raf = requestAnimationFrame(() => setRenderAll(true));
    return () => cancelAnimationFrame(raf);
  }, [needsBatching, renderAll]);

  return !needsBatching || renderAll;
}

interface GridTileArtworkProps {
  trackId: string;
  hasArtwork?: boolean;
  label: string;
  eager?: boolean;
  round?: boolean;
}

/**
 * Direct artwork media node for borderless grid covers without outer card/box wrappers
 * or Lucide SVG fallback subtrees.
 */
export const GridTileArtwork: React.FC<GridTileArtworkProps> = memo(({
  trackId,
  hasArtwork = true,
  label,
  eager = false,
  round = false,
}) => {
  const artworkUrl = useLibraryStore((s) => s.artworkThumbUrls[trackId] ?? s.artworkUrls[trackId]);
  const ensureArtwork = useLibraryStore((s) => s.ensureArtwork);

  useEffect(() => {
    if (hasArtwork && artworkUrl === undefined) {
      void ensureArtwork(trackId);
    }
  }, [trackId, hasArtwork, artworkUrl, ensureArtwork]);

  if (artworkUrl) {
    return (
      <img
        src={artworkUrl}
        alt=""
        width={220}
        height={220}
        loading="eager"
        decoding="async"
        fetchPriority={eager ? 'high' : 'auto'}
        className={round ? 'spot-grid-img rounded-full' : 'spot-grid-img'}
      />
    );
  }

  const initial = label.trim().charAt(0).toUpperCase() || '♪';
  return (
    <span
      className={round ? 'spot-grid-placeholder rounded-full' : 'spot-grid-placeholder'}
      aria-hidden="true"
    >
      {initial}
    </span>
  );
});

GridTileArtwork.displayName = 'GridTileArtwork';

export interface LibraryTrackGridProps {
  displayedTracks: TrackRow[];
  scrollContainerRef: React.RefObject<HTMLDivElement | null>;
  layoutKey: string;
  currentTrackId: string | null;
  isPlaying: boolean;
  onPlayOrToggle: (track: TrackRow, isCurrent: boolean) => void;
  onToggleFavorite?: (trackId: string) => void;
  onInspect: (trackId: string) => void;
  onContextMenu: (e: React.MouseEvent, track: TrackRow) => void;
  onHoldStart: (e: React.PointerEvent, track: TrackRow) => void;
  onHoldCancel: (e?: React.PointerEvent) => void;
}

interface LibraryTrackTileProps {
  track: TrackRow;
  isCurrent: boolean;
  isPlaying: boolean;
  eager: boolean;
  onPlayOrToggle: (track: TrackRow, isCurrent: boolean) => void;
  onToggleFavorite: (trackId: string) => void;
  onInspect: (trackId: string) => void;
  onContextMenu: (e: React.MouseEvent, track: TrackRow) => void;
  onHoldStart: (e: React.PointerEvent, track: TrackRow) => void;
  onHoldCancel: (e?: React.PointerEvent) => void;
}

const LibraryTrackTile: React.FC<LibraryTrackTileProps> = memo(({
  track,
  isCurrent,
  isPlaying,
  eager,
  onPlayOrToggle,
  onToggleFavorite,
  onInspect,
  onContextMenu,
  onHoldStart,
  onHoldCancel,
}) => {
  const tilePlaying = isCurrent && isPlaying;
  const isUnavailable = !isTrackPlayable(track);
  const availabilityLabel = formatTrackAvailabilityLabel(track.availability);
  const specLabel = isUnavailable ? 'OFFLINE' : formatGridCodecSpec(track.audio);

  return (
    <article
      data-grid-track-id={track.id}
      data-active={isCurrent || undefined}
      data-playing={tilePlaying || undefined}
      data-fav={track.isFavorite || undefined}
      data-unavailable={isUnavailable || undefined}
      aria-label={isUnavailable ? `${track.title} (${availabilityLabel})` : undefined}
      onContextMenu={(e) => onContextMenu(e, track)}
      onPointerDown={(e) => onHoldStart(e, track)}
      onPointerMove={onHoldCancel}
      onPointerUp={() => onHoldCancel()}
      onPointerCancel={() => onHoldCancel()}
      className="spot-grid-tile"
    >
      <div className="spot-grid-media" data-morph-source={track.id}>
        <GridTileArtwork
          trackId={track.id}
          hasArtwork={track.hasArtwork}
          label={track.album || track.title}
          eager={eager}
        />
        {isUnavailable ? (
          <span
            role="status"
            title={track.lastError ?? `${availabilityLabel}: moved or deleted`}
            className="spot-grid-unavailable-badge"
          >
            {availabilityLabel}
          </span>
        ) : (
          <button
            type="button"
            onClick={() => onPlayOrToggle(track, isCurrent)}
            aria-label={tilePlaying ? `Pause ${track.title}` : `Play ${track.title}`}
            className="spot-grid-hit"
          >
            <span className="spot-grid-playbadge" aria-hidden="true" />
          </button>
        )}
        {specLabel && (
          <span className="spot-grid-spec" aria-hidden="true">
            {specLabel}
          </span>
        )}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite(track.id);
          }}
          onPointerDown={(e) => e.stopPropagation()}
          aria-label={
            track.isFavorite
              ? `Remove ${track.title} from Favorites`
              : `Favorite ${track.title}`
          }
          aria-pressed={track.isFavorite}
          title={track.isFavorite ? 'Remove from Favorites' : 'Add to Favorites'}
          className="spot-grid-fav-btn"
        >
          <span className="spot-grid-fav-icon" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onInspect(track.id);
          }}
          aria-label={`Details for ${track.title}`}
          className="spot-grid-details"
        >
          Details
        </button>
      </div>
      <div className="spot-grid-title" title={track.title}>
        {track.title}
      </div>
      <div className="spot-grid-meta">
        <span className="spot-grid-artist" title={track.artist}>
          {track.artist}
        </span>
        <span className="spot-grid-duration">
          {formatTrackDuration(track.audio.durationMs)}
        </span>
      </div>
    </article>
  );
});

LibraryTrackTile.displayName = 'LibraryTrackTile';

interface VirtualizedGridRowProps {
  rowIndex: number;
  start: number;
  gridCols: number;
  rowTracks: TrackRow[];
  activeTrackId: string | null;
  rowIsPlaying: boolean;
  onPlayOrToggle: (track: TrackRow, isCurrent: boolean) => void;
  onToggleFavorite: (trackId: string) => void;
  onInspect: (trackId: string) => void;
  onContextMenu: (e: React.MouseEvent, track: TrackRow) => void;
  onHoldStart: (e: React.PointerEvent, track: TrackRow) => void;
  onHoldCancel: (e?: React.PointerEvent) => void;
}

const VirtualizedGridRow: React.FC<VirtualizedGridRowProps> = memo(({
  rowIndex,
  start,
  gridCols,
  rowTracks,
  activeTrackId,
  rowIsPlaying,
  onPlayOrToggle,
  onToggleFavorite,
  onInspect,
  onContextMenu,
  onHoldStart,
  onHoldCancel,
}) => (
  <div
    data-index={rowIndex}
    style={{
      position: 'absolute',
      top: 0,
      left: 0,
      width: '100%',
      paddingInline: '3px',
      paddingBottom: '22px',
      display: 'grid',
      gap: `${GRID_COL_GAP_PX}px`,
      transform: `translateY(${start}px)`,
      gridTemplateColumns: `repeat(${gridCols}, minmax(0, 1fr))`,
    }}
  >
    {rowTracks.map((track) => (
      <LibraryTrackTile
        key={track.id}
        track={track}
        isCurrent={activeTrackId === track.id}
        isPlaying={rowIsPlaying}
        eager={rowIndex < 5}
        onPlayOrToggle={onPlayOrToggle}
        onToggleFavorite={onToggleFavorite}
        onInspect={onInspect}
        onContextMenu={onContextMenu}
        onHoldStart={onHoldStart}
        onHoldCancel={onHoldCancel}
      />
    ))}
  </div>
));

VirtualizedGridRow.displayName = 'VirtualizedGridRow';

const VirtualizedLibraryTrackGrid: React.FC<
  LibraryTrackGridProps & { resolvedToggleFavorite: (trackId: string) => void }
> = memo(({
  displayedTracks,
  scrollContainerRef,
  layoutKey,
  currentTrackId,
  isPlaying,
  onPlayOrToggle,
  resolvedToggleFavorite,
  onInspect,
  onContextMenu,
  onHoldStart,
  onHoldCancel,
}) => {
  const gridParentRef = useRef<HTMLDivElement>(null);
  const [gridCols, setGridCols] = useState(5);
  const [gridWidth, setGridWidth] = useState(1040);
  const [gridScrollMargin, setGridScrollMargin] = useState(0);

  useLayoutEffect(() => {
    const el = gridParentRef.current;
    if (!el) return;
    const w = el.clientWidth || 1040;
    setGridWidth(w);
    setGridCols(resolveAutoFillColumns(w));
    const scroller = scrollContainerRef.current;
    setGridScrollMargin(scroller ? el.offsetTop - scroller.offsetTop : el.offsetTop);
  }, [scrollContainerRef, displayedTracks.length, layoutKey]);

  useEffect(() => {
    const el = gridParentRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width;
      if (!w) return;
      setGridCols(resolveAutoFillColumns(w));
      setGridWidth((prev) => (Math.abs(prev - w) >= 2 ? w : prev));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const gridRows = useMemo(
    () => chunkIntoRows(displayedTracks, gridCols),
    [displayedTracks, gridCols]
  );

  const estGridRowHeight = useMemo(() => {
    const tileW = Math.max(150, (gridWidth - 6 - (gridCols - 1) * GRID_COL_GAP_PX) / gridCols);
    // Cover square (tileW) + caption top margin/title/meta (~44px) + bottom row gap (22px)
    return Math.round(tileW + 66);
  }, [gridCols, gridWidth]);

  const getScrollElement = useCallback(
    () => resolveLibraryScrollElement(scrollContainerRef, gridParentRef.current),
    [scrollContainerRef]
  );

  const gridVirtualizer = useVirtualizer({
    count: gridRows.length,
    getScrollElement,
    estimateSize: () => estGridRowHeight,
    scrollMargin: gridScrollMargin,
    initialRect: { width: 1040, height: 650 },
    overscan: 4,
    useFlushSync: false,
  });

  const virtualRows = gridVirtualizer.getVirtualItems();
  const rowsToRender =
    virtualRows.length > 0
      ? virtualRows.map((vRow) => ({
          rowIndex: vRow.index,
          start: vRow.start - gridScrollMargin,
        }))
      : Array.from({ length: Math.min(gridRows.length, 6) }, (_, rowIndex) => ({
          rowIndex,
          start: rowIndex * estGridRowHeight,
        }));

  return (
    <div ref={gridParentRef}>
      <div
        style={{
          height: `${gridVirtualizer.getTotalSize()}px`,
          width: '100%',
          position: 'relative',
        }}
      >
        {rowsToRender.map(({ rowIndex, start }) => {
          const rowTracks = gridRows[rowIndex];
          if (!rowTracks) return null;
          const rowHasCurrent =
            currentTrackId !== null && rowTracks.some((t) => t.id === currentTrackId);
          return (
            <VirtualizedGridRow
              key={rowIndex}
              rowIndex={rowIndex}
              start={start}
              gridCols={gridCols}
              rowTracks={rowTracks}
              activeTrackId={rowHasCurrent ? currentTrackId : null}
              rowIsPlaying={rowHasCurrent && isPlaying}
              onPlayOrToggle={onPlayOrToggle}
              onToggleFavorite={resolvedToggleFavorite}
              onInspect={onInspect}
              onContextMenu={onContextMenu}
              onHoldStart={onHoldStart}
              onHoldCancel={onHoldCancel}
            />
          );
        })}
      </div>
    </div>
  );
});

VirtualizedLibraryTrackGrid.displayName = 'VirtualizedLibraryTrackGrid';

/**
 * Borderless Artwork-First track grid:
 * - Zero JS ResizeObserver or row wrappers up to 400 tracks (pure CSS auto-fill grid)
 * - Progressive first-frame batching so tab switching stays instant
 * - Non-blocking `@tanstack/react-virtual` (`useFlushSync: false`) for 400+ track libraries
 */
export const LibraryTrackGrid: React.FC<LibraryTrackGridProps> = memo((props) => {
  const {
    displayedTracks,
    currentTrackId,
    isPlaying,
    onPlayOrToggle,
    onToggleFavorite,
    onInspect,
    onContextMenu,
    onHoldStart,
    onHoldCancel,
  } = props;

  const fallbackToggleFavorite = useCallback((trackId: string) => {
    void useLibraryStore.getState().toggleFavorite(trackId);
  }, []);
  const resolvedToggleFavorite = onToggleFavorite ?? fallbackToggleFavorite;

  const isLargeLibrary = displayedTracks.length > VIRTUALIZE_TRACK_THRESHOLD;
  const renderAllTiles = useProgressiveReady(
    !isLargeLibrary && displayedTracks.length > INITIAL_GRID_TILES
  );

  if (isLargeLibrary) {
    return (
      <VirtualizedLibraryTrackGrid
        {...props}
        resolvedToggleFavorite={resolvedToggleFavorite}
      />
    );
  }

  const visibleTracks = renderAllTiles
    ? displayedTracks
    : displayedTracks.slice(0, INITIAL_GRID_TILES);

  return (
    <div className="spot-track-grid">
      {visibleTracks.map((track, idx) => {
        const isCurrent = currentTrackId === track.id;
        return (
          <LibraryTrackTile
            key={track.id}
            track={track}
            isCurrent={isCurrent}
            isPlaying={isCurrent && isPlaying}
            eager={idx < 24}
            onPlayOrToggle={onPlayOrToggle}
            onToggleFavorite={resolvedToggleFavorite}
            onInspect={onInspect}
            onContextMenu={onContextMenu}
            onHoldStart={onHoldStart}
            onHoldCancel={onHoldCancel}
          />
        );
      })}
    </div>
  );
});

LibraryTrackGrid.displayName = 'LibraryTrackGrid';
