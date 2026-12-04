import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Disc3, FolderOpen, Heart, Info, Library, ListPlus, Play, Search } from 'lucide-react';
import { useAppStore } from '../../stores/useAppStore';
import { useLibraryStore } from '../../stores/useLibraryStore';
import { usePlayCardsStore } from '../../stores/usePlayCardsStore';
import { usePlaybackStore } from '../../stores/usePlaybackStore';
import { useSettingsStore } from '../../stores/useSettingsStore';
import { TrackArtwork } from '../../components/library/TrackArtwork';
import { AudioFormatBadge } from '../../components/badges/AudioFormatBadge';
import { SpotLogo } from '../../components/ui/SpotLogo';
import { CountUp } from '../../components/ui/CountUp';
import { RadialCommandRing } from '../../components/ui/RadialCommandRing';
import { FavoriteHeartButton } from '../../components/ui/FavoriteHeartButton';
import type { TrackRow } from '../../types';

interface HomeTrackCardProps {
  track: TrackRow;
  accessory: React.ReactNode;
  onPlay: (track: TrackRow) => void;
  onToggleFavorite: (trackId: string) => void;
  onPointerDown: (e: React.PointerEvent, track: TrackRow) => void;
  onPointerMove: (e: React.PointerEvent) => void;
  onPointerUp: () => void;
  onPointerCancel: () => void;
  onContextMenu: (e: React.MouseEvent, track: TrackRow) => void;
}

const HomeTrackCard: React.FC<HomeTrackCardProps> = ({
  track,
  accessory,
  onPlay,
  onToggleFavorite,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
  onContextMenu,
}) => (
  <div
    onPointerDown={(e) => onPointerDown(e, track)}
    onPointerMove={onPointerMove}
    onPointerUp={onPointerUp}
    onPointerCancel={onPointerCancel}
    onContextMenu={(e) => onContextMenu(e, track)}
    className="w-full group glass-surface glass-surface-interactive rounded-[var(--radius-md)] flex items-center gap-2 p-2.5 text-left"
  >
    <button
      type="button"
      onClick={() => onPlay(track)}
      className="min-w-0 flex-1 flex items-center gap-3 text-left cursor-pointer"
    >
      <TrackArtwork
        trackId={track.id}
        hasArtwork={track.hasArtwork}
        alt={track.album}
        sizeClass="w-12 h-12"
        dataMorphSource={track.id}
      />
      <div className="min-w-0 flex-1">
        <div className="text-sm font-semibold truncate">{track.title}</div>
        <div className="text-xs text-[var(--text-secondary)] truncate">{track.artist}</div>
      </div>
    </button>
    <div className="flex items-center gap-1 shrink-0">
      <FavoriteHeartButton
        trackId={track.id}
        title={track.title}
        isFavorite={track.isFavorite}
        onToggle={onToggleFavorite}
        size="xs"
      />
      {accessory}
    </div>
  </div>
);

export const HomeView: React.FC = () => {
  const navigate = useAppStore((s) => s.navigate);
  const openSearch = useAppStore((s) => s.openSearch);
  const openLibraryBranch = useAppStore((s) => s.openLibraryBranch);
  const openTrackDetails = useAppStore((s) => s.openTrackDetails);
  const stats = useAppStore((s) => s.stats);
  const splashRevealStage = useAppStore((s) => s.splashRevealStage);
  const profileName = useSettingsStore((s) => s.settings.profileName);
  const reducedMotion = useSettingsStore((s) => s.settings.reducedMotion);
  const recentlyAdded = useLibraryStore((s) => s.recentlyAdded);
  const albums = useLibraryStore((s) => s.albums);
  const artists = useLibraryStore((s) => s.artists);
  const tracksCount = useLibraryStore((s) => s.tracks.length);
  const toggleFavorite = useLibraryStore((s) => s.toggleFavorite);
  const playcards = usePlayCardsStore((s) => s.playcards);
  const selectPlayCard = usePlayCardsStore((s) => s.selectPlayCard);
  const openAddToPlayCardModal = usePlayCardsStore((s) => s.openAddToPlayCardModal);
  const history = usePlaybackStore((s) => s.history);
  const playTrack = usePlaybackStore((s) => s.playTrack);
  const addToQueue = usePlaybackStore((s) => s.addToQueue);

  const greetingName = profileName?.trim();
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

  const startHold = useCallback(
    (e: React.PointerEvent, track: TrackRow) => {
      if (e.button !== 0) return;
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

  const recentPlayedTracks = useMemo(() => {
    const seen = new Set<string>();
    const out = [];
    for (const item of history) {
      if (!seen.has(item.track.id)) {
        seen.add(item.track.id);
        out.push(item.track);
      }
      if (out.length >= 6) break;
    }
    return out;
  }, [history]);

  const handleRadialAction = useCallback(
    (track: TrackRow, actionId: string) => {
      switch (actionId) {
        case 'play':
          void playTrack(track);
          break;
        case 'next':
          void addToQueue(track, true);
          break;
        case 'queue':
          void addToQueue(track, false);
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
    [addToQueue, openAddToPlayCardModal, openTrackDetails, playTrack, toggleFavorite]
  );

  const holdGlassSettle = !reducedMotion && splashRevealStage === 'holding';
  const getSectionSettleProps = (staggerIndex: number) => ({
    initial: false as const,
    animate: holdGlassSettle ? { y: 6, opacity: 0.78 } : { y: 0, opacity: 1 },
    transition:
      reducedMotion || holdGlassSettle
        ? { duration: 0 }
        : {
            duration: 0.72,
            delay: 0.035 * staggerIndex,
            ease: [0.22, 1, 0.36, 1] as [number, number, number, number],
          },
  });

  return (
    <div className="w-full space-y-8">
      <motion.section
        {...getSectionSettleProps(1)}
        className="glass-card p-6 sm:p-7 space-y-4"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-2">
            <p className="text-xs uppercase tracking-widest text-[var(--text-secondary)] font-semibold">
              Your music. Your device. Nothing else.
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
              {greetingName ? `Welcome back, ${greetingName}` : 'Welcome to Spot'}
            </h2>
            <p className="text-sm text-[var(--text-secondary)] max-w-2xl leading-relaxed">
              All your local music in one place — nothing is moved or uploaded. Search, PlayCards,
              Smart Sort, and lyrics all work right on your computer.
            </p>
          </div>
          <div className="hidden sm:block shrink-0 pt-1">
            <SpotLogo size={44} />
          </div>
        </div>

        <div className="pt-1 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => navigate('song-space')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-[var(--radius-pill)] bg-[var(--accent)] text-[var(--accent-foreground)] spot-cta-primary text-sm font-semibold hover:bg-[var(--accent-hover)] cursor-pointer transition-all duration-200 active:scale-[0.97]"
          >
            <FolderOpen className="w-4 h-4" />
            <span>Open Song Space</span>
          </button>

          <button
            type="button"
            onClick={() => openLibraryBranch('tracks')}
            className="glass-btn inline-flex items-center gap-2 px-4 py-2 rounded-[var(--radius-pill)] text-sm font-medium text-[var(--text-primary)] cursor-pointer"
          >
            <Library className="w-4 h-4 text-[var(--accent)]" />
            <span>Browse Library ({stats.trackCount})</span>
          </button>

          <button
            type="button"
            onClick={() => openSearch()}
            className="glass-btn inline-flex items-center gap-2 px-4 py-2 rounded-[var(--radius-pill)] text-sm font-medium text-[var(--text-primary)] cursor-pointer"
          >
            <Search className="w-4 h-4 text-[var(--text-secondary)]" />
            <span>Search</span>
          </button>
        </div>
      </motion.section>

      {stats.trackCount === 0 && tracksCount === 0 ? (
        <motion.section
          {...getSectionSettleProps(2)}
          className="glass-card p-10 text-center space-y-2.5 border-dashed"
        >
          <Disc3 className="w-9 h-9 mx-auto text-[var(--text-muted)]" />
          <h3 className="font-display text-lg font-semibold">Your local library is empty</h3>
          <p className="text-sm text-[var(--text-secondary)] max-w-md mx-auto">
            Add one or more music folders in Song Space to see your recently added tracks, albums,
            and artists here.
          </p>
        </motion.section>
      ) : (
        <>
          {recentPlayedTracks.length > 0 && (
            <motion.section {...getSectionSettleProps(2)} className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-xl font-bold">Recently Played</h3>
                <button
                  type="button"
                  onClick={() => openLibraryBranch('queue')}
                  className="text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
                >
                  Open Queue
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {recentPlayedTracks.map((track) => (
                  <HomeTrackCard
                    key={track.id}
                    track={track}
                    onPlay={(t) => void playTrack(t)}
                    onToggleFavorite={(id) => void toggleFavorite(id)}
                    onPointerDown={startHold}
                    onPointerMove={moveHold}
                    onPointerUp={clearHoldTimer}
                    onPointerCancel={clearHoldTimer}
                    onContextMenu={(e, t) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setRadialTarget({
                        track: t,
                        x: e.clientX,
                        y: e.clientY,
                      });
                    }}
                    accessory={
                      <Play className="w-4 h-4 text-[var(--accent)] opacity-0 group-hover:opacity-100 shrink-0 transition-opacity pointer-events-none" />
                    }
                  />
                ))}
              </div>
            </motion.section>
          )}

          {recentlyAdded.length > 0 && (
            <motion.section {...getSectionSettleProps(3)} className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-xl font-bold">Recently Added</h3>
                <button
                  type="button"
                  onClick={() => openLibraryBranch('tracks')}
                  className="text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
                >
                  View all
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {recentlyAdded.slice(0, 9).map((track) => (
                  <HomeTrackCard
                    key={track.id}
                    track={track}
                    onPlay={(t) => void playTrack(t)}
                    onToggleFavorite={(id) => void toggleFavorite(id)}
                    onPointerDown={startHold}
                    onPointerMove={moveHold}
                    onPointerUp={clearHoldTimer}
                    onPointerCancel={clearHoldTimer}
                    onContextMenu={(e, t) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setRadialTarget({
                        track: t,
                        x: e.clientX,
                        y: e.clientY,
                      });
                    }}
                    accessory={<AudioFormatBadge audio={track.audio} size="xs" />}
                  />
                ))}
              </div>
            </motion.section>
          )}

          {playcards.length > 0 && (
            <motion.section {...getSectionSettleProps(4)} className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-xl font-bold">PlayCards</h3>
                <button
                  type="button"
                  onClick={() => navigate('playcards')}
                  className="text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
                >
                  Open PlayCards
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                {playcards.slice(0, 4).map((pc) => (
                  <button
                    key={pc.id}
                    type="button"
                    onClick={() => {
                      void selectPlayCard(pc.id);
                      navigate('playcards');
                    }}
                    className="glass-surface glass-surface-interactive p-4 text-left cursor-pointer"
                  >
                    <div className="text-sm font-bold truncate">{pc.name}</div>
                    <div className="text-xs text-[var(--text-secondary)] mt-1">
                      <CountUp to={pc.trackCount} /> tracks
                    </div>
                  </button>
                ))}
              </div>
            </motion.section>
          )}

          {albums.length > 0 && (
            <motion.section {...getSectionSettleProps(5)} className="space-y-3">
              <h3 className="font-display text-xl font-bold">
                Albums (<CountUp to={albums.length} />)
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                {albums.slice(0, 10).map((album) => (
                  <button
                    key={`${album.album}-${album.representativeTrackId}`}
                    type="button"
                    onClick={() => openLibraryBranch('albums')}
                    className="glass-surface glass-surface-interactive p-3 text-left space-y-2.5 cursor-pointer"
                  >
                    <TrackArtwork
                      trackId={album.representativeTrackId}
                      hasArtwork={album.hasArtwork ?? true}
                      alt={album.album}
                      sizeClass="w-full aspect-square"
                    />
                    <div>
                      <div className="text-sm font-semibold truncate">{album.album}</div>
                      <div className="text-xs text-[var(--text-secondary)] truncate">
                        {album.artist} • {album.trackCount} tracks
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </motion.section>
          )}

          {artists.length > 0 && (
            <motion.section {...getSectionSettleProps(6)} className="space-y-3">
              <h3 className="font-display text-xl font-bold">
                Artists (<CountUp to={artists.length} />)
              </h3>
              <div className="flex flex-wrap gap-2">
                {artists.slice(0, 16).map((artist) => (
                  <button
                    key={artist.artist}
                    type="button"
                    onClick={() => openLibraryBranch('artists')}
                    className="glass-chip px-3.5 py-2 rounded-[var(--radius-pill)] text-xs font-medium cursor-pointer"
                  >
                    {artist.artist}{' '}
                    <span className="text-[var(--text-muted)]">({artist.trackCount})</span>
                  </button>
                ))}
              </div>
            </motion.section>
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
            { id: 'play', label: 'Play Now', icon: <Play /> },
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
    </div>
  );
};
