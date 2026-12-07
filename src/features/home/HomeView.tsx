import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Disc3,
  FolderOpen,
  Heart,
  Info,
  Library,
  ListEnd,
  ListPlus,
  MoreHorizontal,
  Pause,
  Play,
  RefreshCw,
  Search,
  Shuffle,
} from 'lucide-react';
import { useAppStore } from '../../stores/useAppStore';
import { useLibraryStore } from '../../stores/useLibraryStore';
import { usePlayCardsStore } from '../../stores/usePlayCardsStore';
import { usePlaybackStore } from '../../stores/usePlaybackStore';
import { useSettingsStore } from '../../stores/useSettingsStore';
import {
  buildContextQueueFromTrack,
  formatTrackAvailabilityLabel,
  isTrackPlayable,
} from '../../utils/queue';
import { TrackArtwork } from '../../components/library/TrackArtwork';
import { AudioFormatBadge } from '../../components/badges/AudioFormatBadge';
import { SpotLogo } from '../../components/ui/SpotLogo';
import { CountUp } from '../../components/ui/CountUp';
import { RadialCommandRing } from '../../components/ui/RadialCommandRing';
import { FavoriteHeartButton } from '../../components/ui/FavoriteHeartButton';
import {
  formatGridCodecSpec,
  formatTrackDuration,
  GridTileArtwork,
} from '../library/LibraryGrid';
import { HomeShelfCarousel } from './HomeShelfCarousel';
import type { AlbumSummary, PlayCard, TrackRow } from '../../types';

const RECENTLY_PLAYED_LIMIT = 8;
const RECENTLY_ADDED_LIMIT = 12;
const FAVORITES_SHELF_LIMIT = 12;
const REDISCOVER_SHELF_LIMIT = 10;
const PLAYCARDS_SHELF_LIMIT = 8;
const ALBUMS_SHELF_LIMIT = 12;
const ARTISTS_CHIP_LIMIT = 16;

function formatTotalDuration(ms: number): string {
  if (!ms || ms <= 0) return '0m';
  const totalMin = Math.floor(ms / 60000);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

function shuffleWithSeed<T>(items: T[], seed: number): T[] {
  const copy = [...items];
  let state = (seed + 1) * 2654435761;
  for (let i = copy.length - 1; i > 0; i--) {
    state = (state * 1664525 + 1013904223) >>> 0;
    const j = state % (i + 1);
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

function sortAlbumTracks(tracks: TrackRow[]): TrackRow[] {
  return [...tracks].sort(
    (a, b) =>
      (a.discNumber ?? 1) - (b.discNumber ?? 1) ||
      (a.trackNumber ?? Number.MAX_SAFE_INTEGER) -
        (b.trackNumber ?? Number.MAX_SAFE_INTEGER) ||
      a.title.localeCompare(b.title)
  );
}

const LiveEqualizerBars: React.FC<{ isPlaying: boolean }> = ({ isPlaying }) => (
  <span className="spot-eq-bars" data-playing={isPlaying ? 'true' : 'false'} aria-hidden="true">
    <span className="spot-eq-bar" />
    <span className="spot-eq-bar" />
    <span className="spot-eq-bar" />
  </span>
);

interface TrackGestureProps {
  onPointerDown: (e: React.PointerEvent, track: TrackRow) => void;
  onPointerMove: (e: React.PointerEvent) => void;
  onPointerCancel: () => void;
  onContextMenu: (e: React.MouseEvent, track: TrackRow) => void;
  onOpenMenuFromButton: (e: React.MouseEvent<HTMLButtonElement>, track: TrackRow) => void;
}

interface HomeRecentCardProps extends TrackGestureProps {
  track: TrackRow;
  isCurrent: boolean;
  isPlaying: boolean;
  onPlayOrToggle: (track: TrackRow) => void;
  onToggleFavorite: (trackId: string) => void;
}

const HomeRecentCard: React.FC<HomeRecentCardProps> = ({
  track,
  isCurrent,
  isPlaying,
  onPlayOrToggle,
  onToggleFavorite,
  onPointerDown,
  onPointerMove,
  onPointerCancel,
  onContextMenu,
  onOpenMenuFromButton,
}) => {
  const rowPlaying = isCurrent && isPlaying;
  const isUnavailable = !isTrackPlayable(track);

  return (
    <article
      data-active={isCurrent || undefined}
      data-playing={rowPlaying || undefined}
      data-unavailable={isUnavailable || undefined}
      onPointerDown={(e) => onPointerDown(e, track)}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerCancel}
      onPointerCancel={onPointerCancel}
      onContextMenu={(e) => onContextMenu(e, track)}
      className="spot-home-recent-card spot-home-card group"
    >
      <div className="spot-home-recent-art">
        <TrackArtwork
          trackId={track.id}
          hasArtwork={track.hasArtwork}
          alt={track.album}
          sizeClass="w-12 h-12"
          dataMorphSource={track.id}
        />
        {!isUnavailable && (
          <span className="spot-home-recent-overlay" aria-hidden="true">
            {rowPlaying ? (
              <Pause className="w-4 h-4 fill-current" />
            ) : isCurrent ? (
              <LiveEqualizerBars isPlaying={false} />
            ) : (
              <Play className="w-4 h-4 fill-current ml-0.5" />
            )}
          </span>
        )}
      </div>

      {isUnavailable ? (
        <div
          aria-disabled="true"
          title={track.lastError ?? 'Track file is unavailable'}
          className="min-w-0 flex-1"
        >
          <div className="text-sm font-semibold truncate flex items-center gap-1.5 opacity-65">
            <span className="truncate">{track.title}</span>
            <span className="px-1.5 py-0.5 rounded bg-[var(--warning-soft)] text-[var(--warning)] text-[10px] font-semibold shrink-0">
              {formatTrackAvailabilityLabel(track.availability)}
            </span>
          </div>
          <div className="text-xs text-[var(--text-secondary)] truncate flex items-center gap-1.5 mt-0.5 opacity-70">
            <span className="truncate">{track.artist}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tech text-[11px] text-[var(--text-muted)] tabular-nums shrink-0">
              {formatTrackDuration(track.audio.durationMs)}
            </span>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => onPlayOrToggle(track)}
          aria-label={rowPlaying ? `Pause ${track.title}` : `Play ${track.title}`}
          className="spot-home-card-hit min-w-0 flex-1"
        >
          <div className="text-sm font-semibold truncate flex items-center gap-1.5">
            {rowPlaying && (
              <span className="text-[var(--accent)] shrink-0">
                <LiveEqualizerBars isPlaying />
              </span>
            )}
            <span className={isCurrent ? 'text-[var(--accent)] truncate' : 'truncate'}>
              {track.title}
            </span>
          </div>
          <div className="text-xs text-[var(--text-secondary)] truncate flex items-center gap-1.5 mt-0.5">
            <span className="truncate">{track.artist}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tech text-[11px] text-[var(--text-muted)] tabular-nums shrink-0">
              {formatTrackDuration(track.audio.durationMs)}
            </span>
          </div>
        </button>
      )}

      <div className="flex items-center gap-0.5 shrink-0">
        <FavoriteHeartButton
          trackId={track.id}
          title={track.title}
          isFavorite={track.isFavorite}
          onToggle={onToggleFavorite}
          size="sm"
        />
        <button
          type="button"
          onClick={(e) => onOpenMenuFromButton(e, track)}
          onPointerDown={(e) => e.stopPropagation()}
          aria-label={`More actions for ${track.title}`}
          title="Track actions"
          className="spot-home-secondary-btn spot-home-reveal-ctrl"
        >
          <MoreHorizontal className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </article>
  );
};

interface HomeTrackTileProps extends TrackGestureProps {
  track: TrackRow;
  isCurrent: boolean;
  isPlaying: boolean;
  eager: boolean;
  onPlayOrToggle: (track: TrackRow) => void;
  onToggleFavorite: (trackId: string) => void;
}

const HomeTrackTile: React.FC<HomeTrackTileProps> = ({
  track,
  isCurrent,
  isPlaying,
  eager,
  onPlayOrToggle,
  onToggleFavorite,
  onPointerDown,
  onPointerMove,
  onPointerCancel,
  onContextMenu,
  onOpenMenuFromButton,
}) => {
  const tilePlaying = isCurrent && isPlaying;
  const isUnavailable = !isTrackPlayable(track);
  const specLabel = isUnavailable ? 'OFFLINE' : formatGridCodecSpec(track.audio);

  return (
    <article
      data-active={isCurrent || undefined}
      data-playing={tilePlaying || undefined}
      data-fav={track.isFavorite || undefined}
      data-unavailable={isUnavailable || undefined}
      aria-label={
        isUnavailable ? `${track.title} (${formatTrackAvailabilityLabel(track.availability)})` : undefined
      }
      onContextMenu={(e) => onContextMenu(e, track)}
      onPointerDown={(e) => onPointerDown(e, track)}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerCancel}
      onPointerCancel={onPointerCancel}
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
            title={
              track.lastError ?? `${formatTrackAvailabilityLabel(track.availability)}: moved or deleted`
            }
            className="spot-grid-unavailable-badge"
          >
            {formatTrackAvailabilityLabel(track.availability)}
          </span>
        ) : (
          <button
            type="button"
            onClick={() => onPlayOrToggle(track)}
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
          onClick={(e) => onOpenMenuFromButton(e, track)}
          onPointerDown={(e) => e.stopPropagation()}
          aria-label={`More actions for ${track.title}`}
          title="Track actions"
          className="spot-grid-action-btn"
        >
          <MoreHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>
      <div className="spot-grid-title-2" title={track.title}>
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
};

interface HomePlayCardTileProps {
  playcard: PlayCard;
  previewTracks: TrackRow[];
  onOpen: (id: string) => void;
  onPlay: (playcard: PlayCard) => void;
}

const HomePlayCardTile: React.FC<HomePlayCardTileProps> = ({
  playcard,
  previewTracks,
  onOpen,
  onPlay,
}) => {
  const artworkSlots = useMemo(() => {
    const withArt = previewTracks.filter((t) => t.hasArtwork);
    const pool = withArt.length > 0 ? withArt : previewTracks;
    if (pool.length === 0) return [];
    return [0, 1, 2, 3].map((slot) => pool[slot % pool.length]);
  }, [previewTracks]);

  const hasCollage = artworkSlots.some((t) => t.hasArtwork);

  return (
    <article className="spot-grid-tile">
      <div className={`spot-playcard-mosaic ${hasCollage ? 'has-collage' : ''}`}>
        {hasCollage ? (
          artworkSlots.map((t, slot) => (
            <div
              key={`${playcard.id}-${t.id}-${slot}`}
              className="w-full h-full overflow-hidden bg-[var(--bg-elevated)]"
            >
              <GridTileArtwork
                trackId={t.id}
                hasArtwork={t.hasArtwork}
                label={playcard.name}
                eager
              />
            </div>
          ))
        ) : (
          <Disc3 className="w-9 h-9 text-[var(--text-muted)]" aria-hidden="true" />
        )}

        <button
          type="button"
          onClick={() => onOpen(playcard.id)}
          aria-label={`Open PlayCard ${playcard.name}`}
          className="spot-grid-hit"
        />

        <button
          type="button"
          disabled={playcard.trackCount === 0}
          onClick={(e) => {
            e.stopPropagation();
            onPlay(playcard);
          }}
          aria-label={`Play PlayCard ${playcard.name}`}
          title={`Play ${playcard.name}`}
          className="spot-grid-play-btn disabled:opacity-40"
        >
          <Play className="w-4 h-4 ml-0.5 fill-current" aria-hidden="true" />
        </button>
      </div>

      <div className="spot-grid-title-2" title={playcard.name}>
        {playcard.name}
      </div>
      <div className="spot-grid-meta">
        <span className="spot-grid-artist">
          <CountUp to={playcard.trackCount} /> {playcard.trackCount === 1 ? 'track' : 'tracks'}
        </span>
        <span className="spot-grid-duration">
          {formatTotalDuration(playcard.totalDurationMs)}
        </span>
      </div>
    </article>
  );
};

export const HomeView: React.FC = () => {
  const navigate = useAppStore((s) => s.navigate);
  const openSearch = useAppStore((s) => s.openSearch);
  const openLibraryBranch = useAppStore((s) => s.openLibraryBranch);
  const openTrackDetails = useAppStore((s) => s.openTrackDetails);
  const stats = useAppStore((s) => s.stats);

  const profileName = useSettingsStore((s) => s.settings.profileName);
  const reducedMotion = useSettingsStore((s) => s.settings.reducedMotion);

  const tracks = useLibraryStore((s) => s.tracks);
  const recentlyAdded = useLibraryStore((s) => s.recentlyAdded);
  const albums = useLibraryStore((s) => s.albums);
  const artists = useLibraryStore((s) => s.artists);
  const isScanning = useLibraryStore((s) => s.isScanning);
  const scanProgress = useLibraryStore((s) => s.scanProgress);
  const toggleFavorite = useLibraryStore((s) => s.toggleFavorite);
  const relocateTrackFile = useLibraryStore((s) => s.relocateTrackFile);

  const playcards = usePlayCardsStore((s) => s.playcards);
  const selectedPlayCardId = usePlayCardsStore((s) => s.selectedId);
  const selectedPlayCardTracks = usePlayCardsStore((s) => s.selectedTracks);
  const cardTracksById = usePlayCardsStore((s) => s.cardTracksById);
  const selectPlayCard = usePlayCardsStore((s) => s.selectPlayCard);
  const ensurePlayCardTracks = usePlayCardsStore((s) => s.ensurePlayCardTracks);
  const openAddToPlayCardModal = usePlayCardsStore((s) => s.openAddToPlayCardModal);

  const currentTrack = usePlaybackStore((s) => s.currentTrack);
  const playbackState = usePlaybackStore((s) => s.status.state);
  const history = usePlaybackStore((s) => s.history);
  const playTrack = usePlaybackStore((s) => s.playTrack);
  const togglePlayPause = usePlaybackStore((s) => s.togglePlayPause);
  const addToQueue = usePlaybackStore((s) => s.addToQueue);

  const greetingName = profileName?.trim();
  const isPlaying = playbackState === 'playing';
  const hasActiveSession =
    Boolean(currentTrack) && playbackState !== 'idle' && playbackState !== 'completed';
  const currentTrackId = currentTrack?.id ?? null;

  const displayTrackCount = tracks.length || stats.trackCount;
  const displayAlbumCount = albums.length || stats.albumCount;
  const displayArtistCount = artists.length || stats.artistCount;
  const isLibraryEmpty = displayTrackCount === 0 && recentlyAdded.length === 0;

  const [rediscoverSeed, setRediscoverSeed] = useState(0);
  const [radialTarget, setRadialTarget] = useState<{
    track: TrackRow;
    x: number;
    y: number;
  } | null>(null);
  const holdTimerRef = useRef<number | null>(null);
  const holdStartRef = useRef<{ x: number; y: number } | null>(null);

  const clearHoldTimer = useCallback(() => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    holdStartRef.current = null;
  }, []);

  useEffect(() => clearHoldTimer, [clearHoldTimer]);

  useEffect(() => {
    if (playcards.length === 0) return;
    for (const pc of playcards.slice(0, PLAYCARDS_SHELF_LIMIT)) {
      if (!(pc.id in cardTracksById)) {
        void ensurePlayCardTracks(pc.id);
      }
    }
  }, [playcards, cardTracksById, ensurePlayCardTracks]);

  const startHold = useCallback(
    (e: React.PointerEvent, track: TrackRow) => {
      if (e.button !== 0) return;
      const el = e.target as HTMLElement | null;
      if (el?.closest('.spot-home-secondary-btn, .spot-grid-fav-btn, .spot-grid-action-btn')) {
        return;
      }
      clearHoldTimer();
      const pt = { x: e.clientX, y: e.clientY };
      holdStartRef.current = pt;
      holdTimerRef.current = window.setTimeout(() => {
        holdTimerRef.current = null;
        setRadialTarget({ track, x: pt.x, y: pt.y });
      }, 260);
    },
    [clearHoldTimer]
  );

  const moveHold = useCallback(
    (e: React.PointerEvent) => {
      if (!holdStartRef.current) return;
      if (Math.hypot(e.clientX - holdStartRef.current.x, e.clientY - holdStartRef.current.y) > 8) {
        clearHoldTimer();
      }
    },
    [clearHoldTimer]
  );

  const openTrackContextMenu = useCallback((e: React.MouseEvent, track: TrackRow) => {
    e.preventDefault();
    e.stopPropagation();
    setRadialTarget({ track, x: e.clientX, y: e.clientY });
  }, []);

  const openTrackMenuFromButton = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>, track: TrackRow) => {
      e.stopPropagation();
      const rect = e.currentTarget.getBoundingClientRect();
      setRadialTarget({
        track,
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2,
      });
    },
    []
  );

  const recentPlayedTracks = useMemo(() => {
    const seen = new Set<string>();
    const out: TrackRow[] = [];
    for (const item of history) {
      if (!seen.has(item.track.id)) {
        seen.add(item.track.id);
        out.push(item.track);
      }
      if (out.length >= RECENTLY_PLAYED_LIMIT) break;
    }
    return out;
  }, [history]);

  const recentlyAddedShelf = useMemo(
    () => recentlyAdded.slice(0, RECENTLY_ADDED_LIMIT),
    [recentlyAdded]
  );

  const favoriteTracks = useMemo(
    () => tracks.filter((t) => t.isFavorite).slice(0, FAVORITES_SHELF_LIMIT),
    [tracks]
  );

  const rediscoverTracks = useMemo(() => {
    if (favoriteTracks.length > 0) return [];
    const available = tracks.filter((t) => t.availability === 'available');
    if (available.length < 3) return [];
    const recentIds = new Set<string>([
      ...recentPlayedTracks.map((t) => t.id),
      ...recentlyAddedShelf.slice(0, 6).map((t) => t.id),
    ]);
    const freshPool = available.filter((t) => !recentIds.has(t.id));
    const pool = freshPool.length >= 3 ? freshPool : available;
    return shuffleWithSeed(pool, rediscoverSeed).slice(0, REDISCOVER_SHELF_LIMIT);
  }, [favoriteTracks.length, tracks, recentPlayedTracks, recentlyAddedShelf, rediscoverSeed]);

  const tracksByAlbum = useMemo(() => {
    const map = new Map<string, TrackRow[]>();
    for (const track of tracks) {
      const existing = map.get(track.album);
      if (existing) existing.push(track);
      else map.set(track.album, [track]);
    }
    return map;
  }, [tracks]);

  const spotlightTrack = useMemo(() => {
    if (currentTrack && isTrackPlayable(currentTrack)) {
      const live = tracks.find((t) => t.id === currentTrack.id);
      if (!live || isTrackPlayable(live)) return live ?? currentTrack;
    }
    return (
      recentPlayedTracks.find(isTrackPlayable) ??
      recentlyAddedShelf.find(isTrackPlayable) ??
      tracks.find(isTrackPlayable) ??
      null
    );
  }, [currentTrack, tracks, recentPlayedTracks, recentlyAddedShelf]);

  const handlePlayOrToggleTrack = useCallback(
    (track: TrackRow, contextList?: TrackRow[]) => {
      if (!isTrackPlayable(track)) return;
      if (currentTrackId === track.id) {
        void togglePlayPause();
        return;
      }
      if (contextList && contextList.length > 0) {
        void playTrack(track, buildContextQueueFromTrack(contextList, track));
      } else {
        void playTrack(track);
      }
    },
    [currentTrackId, playTrack, togglePlayPause]
  );

  const handleShufflePool = useCallback(
    (sourceList: TrackRow[]) => {
      const playable = sourceList.filter(isTrackPlayable);
      if (playable.length === 0) return;
      const shuffled = shuffleWithSeed(playable, Math.floor(Math.random() * 10000));
      void playTrack(shuffled[0], shuffled);
    },
    [playTrack]
  );

  const handlePlayPlayCard = useCallback(
    async (pc: PlayCard) => {
      const cached =
        cardTracksById[pc.id] ??
        (selectedPlayCardId === pc.id ? selectedPlayCardTracks : undefined);
      const list = cached ?? (await ensurePlayCardTracks(pc.id));
      const playable = list.filter(isTrackPlayable);
      if (playable.length === 0) {
        void selectPlayCard(pc.id);
        navigate('playcards');
        return;
      }
      void playTrack(playable[0], playable);
    },
    [
      cardTracksById,
      selectedPlayCardId,
      selectedPlayCardTracks,
      ensurePlayCardTracks,
      selectPlayCard,
      navigate,
      playTrack,
    ]
  );

  const handlePlayAlbum = useCallback(
    (album: AlbumSummary) => {
      const albumTracks = tracksByAlbum.get(album.album) ?? [];
      const exactArtist = albumTracks.filter((t) => t.artist === album.artist);
      const sorted = sortAlbumTracks(exactArtist.length > 0 ? exactArtist : albumTracks);
      const playable = sorted.filter(isTrackPlayable);
      if (playable.length > 0) {
        void playTrack(playable[0], playable);
      } else {
        openLibraryBranch('albums', album.album);
      }
    },
    [tracksByAlbum, playTrack, openLibraryBranch]
  );

  const handleToggleFavorite = useCallback(
    (trackId: string) => {
      void toggleFavorite(trackId);
    },
    [toggleFavorite]
  );

  const handleRadialAction = useCallback(
    (track: TrackRow, actionId: string) => {
      const trackPlayable = isTrackPlayable(track);
      switch (actionId) {
        case 'play':
          if (trackPlayable) handlePlayOrToggleTrack(track);
          break;
        case 'next':
          if (trackPlayable) void addToQueue(track, true);
          break;
        case 'queue':
          if (trackPlayable) void addToQueue(track, false);
          break;
        case 'locate':
          void relocateTrackFile(track.id);
          break;
        case 'fav':
          void toggleFavorite(track.id);
          break;
        case 'playcard':
          openAddToPlayCardModal([track.id]);
          break;
        case 'details':
          openTrackDetails(track.id);
          break;
      }
    },
    [
      addToQueue,
      handlePlayOrToggleTrack,
      openAddToPlayCardModal,
      openTrackDetails,
      relocateTrackFile,
      toggleFavorite,
    ]
  );

  const scanPct =
    scanProgress && scanProgress.total > 0
      ? Math.min(100, Math.round((scanProgress.processed / scanProgress.total) * 100))
      : undefined;

  const gestureProps: TrackGestureProps = {
    onPointerDown: startHold,
    onPointerMove: moveHold,
    onPointerCancel: clearHoldTimer,
    onContextMenu: openTrackContextMenu,
    onOpenMenuFromButton: openTrackMenuFromButton,
  };

  return (
    <div className="spot-home-root w-full space-y-7">
      {isLibraryEmpty ? (
        <section className="spot-home-command">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-2 min-w-0">
              <p className="text-xs uppercase tracking-widest text-[var(--text-secondary)] font-semibold">
                Your music. Your device. Nothing else.
              </p>
              <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
                {greetingName ? `Welcome back, ${greetingName}` : 'Welcome to Spot'}
              </h1>
              <p className="text-sm text-[var(--text-secondary)] max-w-2xl leading-relaxed">
                All your local music in one place — nothing is moved or uploaded. Search,
                PlayCards, Smart Sort, and lyrics all work right on your computer.
              </p>
            </div>
            <div className="hidden sm:block shrink-0 pt-1">
              <SpotLogo size={42} />
            </div>
          </div>

          {isScanning && scanProgress && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
                <span className="truncate">Scanning: {scanProgress.currentFile}</span>
                <span className="font-mono-tech tabular-nums shrink-0">
                  {scanProgress.processed}
                  {scanProgress.total > 0 ? ` / ${scanProgress.total}` : ''}
                </span>
              </div>
              <progress
                className="spot-progress"
                value={scanPct}
                max={scanPct !== undefined ? 100 : undefined}
              />
            </div>
          )}

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => navigate('song-space')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-[var(--radius-pill)] bg-[var(--accent)] text-[var(--accent-foreground)] spot-cta-primary text-sm font-semibold hover:bg-[var(--accent-hover)] cursor-pointer transition-all duration-150 active:scale-[0.97]"
            >
              <FolderOpen className="w-4 h-4" aria-hidden="true" />
              <span>Open Song Space</span>
            </button>

            <button
              type="button"
              onClick={() => openLibraryBranch('tracks')}
              className="glass-btn inline-flex items-center gap-2 px-4 py-2 rounded-[var(--radius-pill)] text-sm font-medium text-[var(--text-primary)] cursor-pointer"
            >
              <Library className="w-4 h-4 text-[var(--accent)]" aria-hidden="true" />
              <span>Browse Library ({displayTrackCount})</span>
            </button>

            <button
              type="button"
              onClick={() => openSearch()}
              className="glass-btn inline-flex items-center gap-2 px-4 py-2 rounded-[var(--radius-pill)] text-sm font-medium text-[var(--text-primary)] cursor-pointer"
            >
              <Search className="w-4 h-4 text-[var(--text-secondary)]" aria-hidden="true" />
              <span>Search</span>
            </button>
          </div>
        </section>
      ) : (
        <section className={`spot-home-command ${spotlightTrack ? 'has-spotlight' : ''}`}>
          <div className="space-y-3 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              {isScanning && scanProgress ? (
                <span className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[11px] font-semibold">
                  <RefreshCw className="w-3 h-3 animate-spin" aria-hidden="true" />
                  <span>
                    Scanning {scanProgress.processed}
                    {scanProgress.total > 0 ? ` / ${scanProgress.total}` : ''}
                  </span>
                </span>
              ) : hasActiveSession ? (
                <span className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[11px] font-semibold">
                  <LiveEqualizerBars isPlaying={isPlaying} />
                  <span>{isPlaying ? 'Now Playing' : 'Paused'}</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-wider font-semibold text-[var(--text-secondary)]">
                  <SpotLogo size={16} animateOnHover={false} />
                  <span>Local Listening Space</span>
                </span>
              )}
            </div>

            <div className="space-y-1">
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
                {greetingName ? `Welcome back, ${greetingName}` : 'Your Listening Space'}
              </h1>
              <p className="text-xs sm:text-sm text-[var(--text-secondary)] tabular-nums">
                {displayTrackCount} {displayTrackCount === 1 ? 'track' : 'tracks'}
                {displayAlbumCount > 0 &&
                  ` · ${displayAlbumCount} ${displayAlbumCount === 1 ? 'album' : 'albums'}`}
                {displayArtistCount > 0 &&
                  ` · ${displayArtistCount} ${displayArtistCount === 1 ? 'artist' : 'artists'}`}
                {favoriteTracks.length > 0 && ` · ${favoriteTracks.length} favorites`}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-0.5">
              {spotlightTrack && (
                <button
                  type="button"
                  onClick={() => handlePlayOrToggleTrack(spotlightTrack)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-[var(--radius-pill)] bg-[var(--accent)] text-[var(--accent-foreground)] spot-cta-primary text-xs sm:text-sm font-semibold hover:bg-[var(--accent-hover)] cursor-pointer transition-all duration-150 active:scale-[0.97]"
                >
                  {currentTrackId === spotlightTrack.id && isPlaying ? (
                    <>
                      <Pause className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                      <span>Pause</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                      <span>
                        {hasActiveSession
                          ? 'Resume'
                          : recentPlayedTracks.length > 0
                            ? 'Resume Recent'
                            : 'Play Latest'}
                      </span>
                    </>
                  )}
                </button>
              )}

              <button
                type="button"
                disabled={
                  !tracks.some(isTrackPlayable) && !recentlyAddedShelf.some(isTrackPlayable)
                }
                onClick={() =>
                  handleShufflePool(tracks.length > 0 ? tracks : recentlyAddedShelf)
                }
                className="glass-btn inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[var(--radius-pill)] text-xs sm:text-sm font-medium text-[var(--text-primary)] disabled:opacity-40 cursor-pointer"
              >
                <Shuffle className="w-3.5 h-3.5 text-[var(--accent)]" aria-hidden="true" />
                <span>Shuffle Play</span>
              </button>

              <button
                type="button"
                onClick={() => openLibraryBranch('tracks')}
                className="glass-btn inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[var(--radius-pill)] text-xs sm:text-sm font-medium text-[var(--text-primary)] cursor-pointer"
              >
                <Library className="w-3.5 h-3.5 text-[var(--text-secondary)]" aria-hidden="true" />
                <span>Browse Library ({displayTrackCount})</span>
              </button>
            </div>
          </div>

          {spotlightTrack && (
            <article
              data-active={currentTrackId === spotlightTrack.id || undefined}
              data-playing={
                (currentTrackId === spotlightTrack.id && isPlaying) || undefined
              }
              onPointerDown={(e) => startHold(e, spotlightTrack)}
              onPointerMove={moveHold}
              onPointerUp={clearHoldTimer}
              onPointerCancel={clearHoldTimer}
              onContextMenu={(e) => openTrackContextMenu(e, spotlightTrack)}
              className={`spot-home-spotlight spot-home-card ${
                spotlightTrack.hasArtwork ? 'has-artwork' : ''
              }`}
            >
              {spotlightTrack.hasArtwork && (
                <TrackArtwork
                  trackId={spotlightTrack.id}
                  hasArtwork={spotlightTrack.hasArtwork}
                  alt={spotlightTrack.album}
                  sizeClass="w-16 h-16 sm:w-20 sm:h-20"
                  dataMorphSource={spotlightTrack.id}
                />
              )}

              <button
                type="button"
                onClick={() => handlePlayOrToggleTrack(spotlightTrack)}
                aria-label={
                  currentTrackId === spotlightTrack.id && isPlaying
                    ? `Pause spotlight track ${spotlightTrack.title}`
                    : `Play spotlight track ${spotlightTrack.title}`
                }
                className="spot-home-card-hit min-w-0 space-y-1"
              >
                <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  <span>
                    {hasActiveSession
                      ? isPlaying
                        ? 'Active Track'
                        : 'Paused Track'
                      : recentPlayedTracks.length > 0
                        ? 'Last Played'
                        : 'Fresh Addition'}
                  </span>
                  <span className="font-mono-tech tabular-nums">
                    {formatTrackDuration(spotlightTrack.audio.durationMs)}
                  </span>
                </div>
                <div className="text-sm sm:text-base font-bold leading-snug line-clamp-2">
                  {spotlightTrack.title}
                </div>
                <div className="text-xs text-[var(--text-secondary)] truncate">
                  {spotlightTrack.artist} · {spotlightTrack.album}
                </div>
                <div className="pt-0.5">
                  <AudioFormatBadge audio={spotlightTrack.audio} size="xs" />
                </div>
              </button>

              <div className="flex flex-col items-center gap-1 shrink-0">
                <FavoriteHeartButton
                  trackId={spotlightTrack.id}
                  title={spotlightTrack.title}
                  isFavorite={spotlightTrack.isFavorite}
                  onToggle={handleToggleFavorite}
                  size="sm"
                />
                <button
                  type="button"
                  onClick={(e) => openTrackMenuFromButton(e, spotlightTrack)}
                  onPointerDown={(e) => e.stopPropagation()}
                  aria-label={`More actions for ${spotlightTrack.title}`}
                  title="Track actions"
                  className="spot-home-secondary-btn"
                >
                  <MoreHorizontal className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </article>
          )}
        </section>
      )}

      {!isLibraryEmpty && (
        <>
          {recentPlayedTracks.length > 0 && (
            <HomeShelfCarousel
              title="Recently Played"
              count={recentPlayedTracks.length}
              itemCount={recentPlayedTracks.length}
              reducedMotion={reducedMotion}
              headerActions={
                <button
                  type="button"
                  onClick={() => openLibraryBranch('queue')}
                  className="text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
                >
                  Open Queue
                </button>
              }
            >
              {recentPlayedTracks.map((track) => (
                <li key={track.id} className="spot-home-shelf-item--wide">
                  <HomeRecentCard
                    track={track}
                    isCurrent={currentTrackId === track.id}
                    isPlaying={isPlaying}
                    onPlayOrToggle={(t) => handlePlayOrToggleTrack(t, recentPlayedTracks)}
                    onToggleFavorite={handleToggleFavorite}
                    {...gestureProps}
                  />
                </li>
              ))}
            </HomeShelfCarousel>
          )}

          {playcards.length > 0 && (
            <HomeShelfCarousel
              title="PlayCards"
              count={playcards.length}
              itemCount={Math.min(playcards.length, PLAYCARDS_SHELF_LIMIT)}
              reducedMotion={reducedMotion}
              headerActions={
                <button
                  type="button"
                  onClick={() => navigate('playcards')}
                  className="text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
                >
                  Open PlayCards
                </button>
              }
            >
              {playcards.slice(0, PLAYCARDS_SHELF_LIMIT).map((pc) => (
                <li key={pc.id} className="spot-home-shelf-item">
                  <HomePlayCardTile
                    playcard={pc}
                    previewTracks={
                      cardTracksById[pc.id] ??
                      (selectedPlayCardId === pc.id ? selectedPlayCardTracks : [])
                    }
                    onOpen={(id) => {
                      void selectPlayCard(id);
                      navigate('playcards');
                    }}
                    onPlay={(card) => void handlePlayPlayCard(card)}
                  />
                </li>
              ))}
            </HomeShelfCarousel>
          )}

          {recentlyAddedShelf.length > 0 && (
            <HomeShelfCarousel
              title="Recently Added"
              count={recentlyAddedShelf.length}
              itemCount={recentlyAddedShelf.length}
              reducedMotion={reducedMotion}
              headerActions={
                <button
                  type="button"
                  onClick={() => openLibraryBranch('tracks')}
                  className="text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
                >
                  View all
                </button>
              }
            >
              {recentlyAddedShelf.map((track, idx) => (
                <li key={track.id} className="spot-home-shelf-item">
                  <HomeTrackTile
                    track={track}
                    isCurrent={currentTrackId === track.id}
                    isPlaying={isPlaying}
                    eager={idx < 8}
                    onPlayOrToggle={(t) => handlePlayOrToggleTrack(t, recentlyAddedShelf)}
                    onToggleFavorite={handleToggleFavorite}
                    {...gestureProps}
                  />
                </li>
              ))}
            </HomeShelfCarousel>
          )}

          {favoriteTracks.length > 0 ? (
            <HomeShelfCarousel
              title="Saved Favorites"
              count={favoriteTracks.length}
              itemCount={favoriteTracks.length}
              reducedMotion={reducedMotion}
              headerActions={
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => handleShufflePool(favoriteTracks)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline cursor-pointer"
                  >
                    <Shuffle className="w-3 h-3" aria-hidden="true" />
                    <span>Shuffle</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openLibraryBranch('favorites')}
                    className="text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
                  >
                    View all
                  </button>
                </div>
              }
            >
              {favoriteTracks.map((track, idx) => (
                <li key={track.id} className="spot-home-shelf-item">
                  <HomeTrackTile
                    track={track}
                    isCurrent={currentTrackId === track.id}
                    isPlaying={isPlaying}
                    eager={idx < 6}
                    onPlayOrToggle={(t) => handlePlayOrToggleTrack(t, favoriteTracks)}
                    onToggleFavorite={handleToggleFavorite}
                    {...gestureProps}
                  />
                </li>
              ))}
            </HomeShelfCarousel>
          ) : (
            rediscoverTracks.length > 0 && (
              <HomeShelfCarousel
                title="Rediscover Mix"
                subtitle="From across your local folders"
                itemCount={rediscoverTracks.length}
                reducedMotion={reducedMotion}
                headerActions={
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setRediscoverSeed((s) => s + 1)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
                    >
                      <RefreshCw className="w-3 h-3" aria-hidden="true" />
                      <span>Refresh</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleShufflePool(rediscoverTracks)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline cursor-pointer"
                    >
                      <Play className="w-3 h-3 fill-current" aria-hidden="true" />
                      <span>Play Mix</span>
                    </button>
                  </div>
                }
              >
                {rediscoverTracks.map((track, idx) => (
                  <li key={track.id} className="spot-home-shelf-item">
                    <HomeTrackTile
                      track={track}
                      isCurrent={currentTrackId === track.id}
                      isPlaying={isPlaying}
                      eager={idx < 6}
                      onPlayOrToggle={(t) => handlePlayOrToggleTrack(t, rediscoverTracks)}
                      onToggleFavorite={handleToggleFavorite}
                      {...gestureProps}
                    />
                  </li>
                ))}
              </HomeShelfCarousel>
            )
          )}

          {albums.length > 0 && (
            <HomeShelfCarousel
              title="Albums"
              count={displayAlbumCount}
              itemCount={Math.min(albums.length, ALBUMS_SHELF_LIMIT)}
              reducedMotion={reducedMotion}
              headerActions={
                <button
                  type="button"
                  onClick={() => openLibraryBranch('albums')}
                  className="text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
                >
                  All Albums
                </button>
              }
            >
              {albums.slice(0, ALBUMS_SHELF_LIMIT).map((album, idx) => (
                <li
                  key={`${album.album}-${album.representativeTrackId}`}
                  className="spot-home-shelf-item"
                >
                  <article className="spot-grid-tile">
                    <div className="spot-grid-media">
                      <GridTileArtwork
                        trackId={album.representativeTrackId}
                        hasArtwork={album.hasArtwork ?? true}
                        label={album.album}
                        eager={idx < 8}
                      />
                      <button
                        type="button"
                        onClick={() => openLibraryBranch('albums', album.album)}
                        aria-label={`Open album ${album.album} by ${album.artist}`}
                        className="spot-grid-hit"
                      />
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handlePlayAlbum(album);
                        }}
                        aria-label={`Play album ${album.album}`}
                        title={`Play ${album.album}`}
                        className="spot-grid-play-btn"
                      >
                        <Play className="w-4 h-4 ml-0.5 fill-current" aria-hidden="true" />
                      </button>
                    </div>
                    <div className="spot-grid-title-2" title={album.album}>
                      {album.album}
                    </div>
                    <div className="spot-grid-meta">
                      <span className="spot-grid-artist" title={album.artist}>
                        {album.artist}
                      </span>
                      <span className="spot-grid-duration">
                        {album.trackCount} {album.trackCount === 1 ? 'track' : 'tracks'}
                      </span>
                    </div>
                  </article>
                </li>
              ))}
            </HomeShelfCarousel>
          )}

          {artists.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-baseline gap-2.5">
                  <h2 className="font-display text-lg sm:text-xl font-bold tracking-tight">
                    Artists
                  </h2>
                  <span className="text-xs font-mono-tech text-[var(--text-muted)] tabular-nums">
                    {displayArtistCount}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => openLibraryBranch('artists')}
                  className="text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
                >
                  All Artists
                </button>
              </div>

              <ul className="spot-home-artist-list">
                {artists.slice(0, ARTISTS_CHIP_LIMIT).map((artist) => (
                  <li key={artist.artist}>
                    <button
                      type="button"
                      onClick={() => openLibraryBranch('artists', artist.artist)}
                      aria-label={`Open artist ${artist.artist}`}
                      className="spot-home-artist-chip"
                    >
                      <span className="w-6 h-6 rounded-full overflow-clip bg-[var(--bg-elevated)] border border-[var(--border-subtle)] shrink-0">
                        <GridTileArtwork
                          trackId={artist.representativeTrackId}
                          hasArtwork={artist.hasArtwork ?? true}
                          label={artist.artist}
                          round
                        />
                      </span>
                      <span className="truncate max-w-[180px]">{artist.artist}</span>
                      <span className="font-mono-tech text-[11px] text-[var(--text-muted)] tabular-nums">
                        {artist.trackCount}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}

      {radialTarget && (
        <RadialCommandRing
          open={true}
          anchor={{ x: radialTarget.x, y: radialTarget.y }}
          onOpenChange={(open) => {
            if (!open) setRadialTarget(null);
          }}
          onSelect={(actionId) => {
            const { track } = radialTarget;
            setRadialTarget(null);
            handleRadialAction(track, actionId);
          }}
          items={[
            {
              id: 'play',
              label:
                !isTrackPlayable(radialTarget.track)
                  ? 'Unavailable'
                  : currentTrackId === radialTarget.track.id && isPlaying
                    ? 'Pause'
                    : 'Play Now',
              icon:
                currentTrackId === radialTarget.track.id && isPlaying ? <Pause /> : <Play />,
              disabled: !isTrackPlayable(radialTarget.track),
            },
            {
              id: 'next',
              label: 'Play Next',
              icon: <ListPlus />,
              disabled: !isTrackPlayable(radialTarget.track),
            },
            {
              id: 'queue',
              label: 'Add Queue',
              icon: <ListEnd />,
              disabled: !isTrackPlayable(radialTarget.track),
            },
            ...(!isTrackPlayable(radialTarget.track)
              ? [{ id: 'locate', label: 'Locate File', icon: <FolderOpen /> }]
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
    </div>
  );
};
