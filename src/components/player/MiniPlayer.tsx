import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ChevronDown,
  ChevronUp,
  ListMusic,
  Maximize2,
  Plus,
  Square,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useAppStore } from '../../stores/useAppStore';
import { useLibraryStore } from '../../stores/useLibraryStore';
import { usePlayCardsStore } from '../../stores/usePlayCardsStore';
import { usePlaybackStore } from '../../stores/usePlaybackStore';
import { useSettingsStore } from '../../stores/useSettingsStore';
import { AudioFormatBadge } from '../badges/AudioFormatBadge';
import { TrackArtwork } from '../library/TrackArtwork';
import { ElasticSlider } from '../ui/ElasticSlider';
import { SpotLogo } from '../ui/SpotLogo';
import {
  AnimatedHeart,
  AnimatedPlayPause,
  AnimatedRepeat,
  AnimatedShuffle,
  AnimatedSkip,
  AnimatedVolumeIcon,
} from '../ui/animated-icons/AnimatedPlayerIcons';

function formatTime(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export const MiniPlayer: React.FC = () => {
  const rightPanel = useAppStore((s) => s.rightPanel);
  const toggleRightPanel = useAppStore((s) => s.toggleRightPanel);
  const setFullPlayerOpen = useAppStore((s) => s.setFullPlayerOpen);
  const openTrackDetails = useAppStore((s) => s.openTrackDetails);
  const miniPlayerOverride = useAppStore((s) => s.miniPlayerOverride);
  const splashRevealStage = useAppStore((s) => s.splashRevealStage);
  const showMiniPlayer = useAppStore((s) => s.showMiniPlayer);
  const hideMiniPlayer = useAppStore((s) => s.hideMiniPlayer);
  const openAddToPlayCardModal = usePlayCardsStore((s) => s.openAddToPlayCardModal);
  const reducedMotion = useSettingsStore((s) => s.settings.reducedMotion);
  const status = usePlaybackStore((s) => s.status);
  const currentTrack = usePlaybackStore((s) => s.currentTrack);
  const togglePlayPause = usePlaybackStore((s) => s.togglePlayPause);
  const stop = usePlaybackStore((s) => s.stop);
  const next = usePlaybackStore((s) => s.next);
  const previous = usePlaybackStore((s) => s.previous);
  const seek = usePlaybackStore((s) => s.seek);
  const toggleShuffle = usePlaybackStore((s) => s.toggleShuffle);
  const setRepeatMode = usePlaybackStore((s) => s.setRepeatMode);
  const toggleMute = usePlaybackStore((s) => s.toggleMute);
  const setVolume = usePlaybackStore((s) => s.setVolume);
  const toggleFavorite = useLibraryStore((s) => s.toggleFavorite);
  const liveTrack = useLibraryStore((s) =>
    currentTrack ? s.tracks.find((t) => t.id === currentTrack.id) ?? currentTrack : null
  );

  const isPlaying = status.state === 'playing';
  const isError = status.state === 'error';
  const hasTrack = Boolean(currentTrack);
  const hasActivePlayback =
    hasTrack && status.state !== 'idle' && status.state !== 'completed';

  const isVisible =
    miniPlayerOverride === 'shown'
      ? true
      : miniPlayerOverride === 'hidden'
        ? false
        : hasActivePlayback;

  const holdDockSettle = !reducedMotion && splashRevealStage === 'holding';
  const [bootDockSettling, setBootDockSettling] = useState(holdDockSettle);

  useEffect(() => {
    if (!holdDockSettle && bootDockSettling) {
      const timer = window.setTimeout(() => setBootDockSettling(false), 820);
      return () => window.clearTimeout(timer);
    }
    if (holdDockSettle) {
      setBootDockSettling(true);
    }
  }, [holdDockSettle, bootDockSettling]);

  const cycleRepeat = () => {
    const order = ['off', 'all', 'one'] as const;
    const nextMode = order[(order.indexOf(status.repeatMode) + 1) % order.length];
    void setRepeatMode(nextMode);
  };

  return (
    <>
      <footer
        aria-label="Persistent player bar"
        data-hidden={!isVisible ? 'true' : 'false'}
        aria-hidden={!isVisible}
        inert={!isVisible || undefined}
        className="pointer-events-none absolute bottom-3 left-0 right-0 px-4 z-30 flex justify-center"
      >
        <motion.div
          initial={false}
          animate={
            !isVisible
              ? { y: 110, opacity: 0, scale: 0.97 }
              : holdDockSettle
                ? { y: 10, opacity: 0.72, scale: 1 }
                : { y: 0, opacity: 1, scale: 1 }
          }
          transition={
            reducedMotion || holdDockSettle
              ? { duration: 0 }
              : bootDockSettling
                ? { duration: 0.68, delay: 0.1, ease: [0.22, 1, 0.36, 1] }
                : { type: 'spring', stiffness: 420, damping: 32 }
          }
          className={`${
            isVisible ? 'pointer-events-auto' : 'pointer-events-none'
          } glass-player w-full max-w-5xl h-[92px] rounded-[26px] px-4 py-0 flex items-center justify-between gap-2`}
        >
          {/* Left: Artwork & Track Info */}
          <div className="flex items-center gap-2 min-w-0 w-[29%]">
            {currentTrack ? (
              <motion.button
                type="button"
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.96 }}
                onClick={() => openTrackDetails(currentTrack.id)}
                className="shrink-0 cursor-pointer rounded-[var(--radius-md)] overflow-hidden shadow-sm"
                title="Inspect Track Details"
              >
                <TrackArtwork
                  trackId={currentTrack.id}
                  hasArtwork={currentTrack.hasArtwork}
                  alt={currentTrack.album}
                  smoothTransition
                  sizeClass="w-12 h-12"
                />
              </motion.button>
            ) : (
              <div className="w-12 h-12 rounded-[var(--radius-md)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-center justify-center shrink-0">
                <SpotLogo size={24} animateOnHover={false} />
              </div>
            )}

            <div className="min-w-0">
              <div className="text-sm font-semibold text-[var(--text-primary)] truncate flex items-center gap-1.5">
                <span className="truncate">
                  {currentTrack ? currentTrack.title : 'Nothing playing'}
                </span>
                {isError && status.errorMessage && (
                  <span title={status.errorMessage} className="text-[var(--danger)] shrink-0">
                    <AlertCircle className="w-3.5 h-3.5" />
                  </span>
                )}
              </div>
              <div className="text-xs text-[var(--text-secondary)] truncate flex items-center gap-2">
                <span className="truncate">
                  {currentTrack ? currentTrack.artist : 'Add a folder in Song Space to begin'}
                </span>
                {currentTrack && <AudioFormatBadge audio={currentTrack.audio} size="xs" />}
              </div>
            </div>

            {liveTrack && (
              <div className="flex items-center gap-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => void toggleFavorite(liveTrack.id)}
                  aria-label="Toggle favorite"
                  className={`p-1.5 rounded-full cursor-pointer transition-colors ${
                    liveTrack.isFavorite
                      ? 'text-[var(--accent)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <AnimatedHeart filled={liveTrack.isFavorite} className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => openAddToPlayCardModal([liveTrack.id])}
                  aria-label="Add current track to PlayCard"
                  title="Add to PlayCard"
                  className="p-1.5 rounded-full text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {/* Center: Lowered Transport (with Stop next to controls) & Seek */}
          <div className="flex flex-col items-center justify-end gap-1.5 flex-1 max-w-lg h-full pt-4 pb-1.5">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void toggleShuffle()}
                aria-label="Toggle shuffle"
                aria-pressed={status.shuffle}
                className={`p-1.5 rounded-full cursor-pointer transition-all duration-150 active:scale-95 ${
                  status.shuffle
                    ? 'text-[var(--accent)] bg-[var(--accent-soft)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <AnimatedShuffle active={status.shuffle} />
              </button>

              <button
                type="button"
                disabled={!hasTrack}
                onClick={() => void previous()}
                aria-label="Previous track"
                className="p-1.5 rounded-full text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed transition-colors"
              >
                <AnimatedSkip direction="back" />
              </button>

              <motion.button
                type="button"
                disabled={!hasTrack}
                whileHover={hasTrack ? { scale: 1.07 } : undefined}
                whileTap={hasTrack ? { scale: 0.93 } : undefined}
                onClick={() => void togglePlayPause()}
                aria-label={isPlaying ? 'Pause' : 'Play'}
                className="w-9 h-9 rounded-full bg-[var(--accent)] text-[var(--accent-foreground)] spot-cta-primary flex items-center justify-center hover:bg-[var(--accent-hover)] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed transition-colors"
              >
                <AnimatedPlayPause isPlaying={isPlaying} className="w-4 h-4" />
              </motion.button>

              <button
                type="button"
                disabled={!hasTrack}
                onClick={() => void next()}
                aria-label="Next track"
                className="p-1.5 rounded-full text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed transition-colors"
              >
                <AnimatedSkip direction="forward" />
              </button>

              <button
                type="button"
                onClick={cycleRepeat}
                aria-label={`Repeat mode: ${status.repeatMode}`}
                className={`p-1.5 rounded-full cursor-pointer transition-all duration-150 active:scale-95 ${
                  status.repeatMode !== 'off'
                    ? 'text-[var(--accent)] bg-[var(--accent-soft)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <AnimatedRepeat mode={status.repeatMode} />
              </button>

              <button
                type="button"
                disabled={!hasActivePlayback}
                onClick={() => void stop()}
                aria-label="Stop playback"
                title="Stop playback & auto-hide player"
                className="p-1.5 rounded-full text-[var(--text-secondary)] hover:text-[var(--danger)] hover:bg-[var(--danger-soft)] disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed transition-colors"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
              </button>
            </div>

            <div className="w-full flex items-center gap-2 text-[11px] font-mono-tech text-[var(--text-muted)]">
              <span className="w-10 text-right tabular-nums">{formatTime(status.positionMs)}</span>
              <div className="flex-1">
                <ElasticSlider
                  ariaLabel="Seek playback position"
                  min={0}
                  max={Math.max(1, status.durationMs)}
                  step={200}
                  disabled={!hasTrack || status.durationMs <= 0}
                  value={Math.min(status.positionMs, Math.max(1, status.durationMs))}
                  onChange={(val) => void seek(val)}
                  formatTooltip={formatTime}
                  trackHeight={4}
                  className="py-1"
                />
              </div>
              <span className="w-10 tabular-nums">{formatTime(status.durationMs)}</span>
            </div>
          </div>

          {/* Right: Volume, Queue, Expand, Hide */}
          <div className="flex items-center justify-end gap-1 w-[29%]">
            <button
              type="button"
              onClick={() => void toggleMute()}
              aria-label={status.isMuted ? 'Unmute' : 'Mute'}
              className="p-1.5 rounded-full text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
            >
              <AnimatedVolumeIcon muted={status.isMuted} volume={status.volume} />
            </button>

            <div className="w-20 hidden md:block">
              <ElasticSlider
                ariaLabel="Playback volume"
                min={0}
                max={1}
                step={0.01}
                value={status.isMuted ? 0 : status.volume}
                onChange={(val) => void setVolume(val)}
                formatTooltip={(v) => `${Math.round(v * 100)}%`}
                trackHeight={4}
                className="py-1.5"
              />
            </div>

            <button
              type="button"
              onClick={() => toggleRightPanel('queue')}
              aria-label="Open queue panel"
              className={`p-1.5 rounded-full cursor-pointer transition-colors ${
                rightPanel === 'queue'
                  ? 'text-[var(--accent)] bg-[var(--accent-soft)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
              }`}
            >
              <ListMusic className="w-4 h-4" />
            </button>

            <button
              type="button"
              disabled={!hasTrack}
              onClick={() => setFullPlayerOpen(true)}
              aria-label="Open full player"
              className="p-1.5 rounded-full text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed transition-colors"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => hideMiniPlayer()}
              aria-label="Hide player bar"
              title="Hide MiniPlayer (↓)"
              className="p-1.5 rounded-full text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer transition-colors"
            >
              <ChevronDown className="w-4 h-4" />
            </button>
          </div>
        </motion.div>
      </footer>

      {/* Recall Handle Pill when MiniPlayer is Hidden (ArrowUp or click restores it cleanly) */}
      <AnimatePresence>
        {!isVisible && (
          <motion.div
            initial={reducedMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-none absolute bottom-2 left-0 right-0 z-30 flex justify-center"
          >
            <button
              type="button"
              onClick={() => showMiniPlayer()}
              aria-label="Show player bar"
              title="Show MiniPlayer (↑)"
              className="pointer-events-auto glass-pill h-7 px-3 rounded-full flex items-center gap-1.5 text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] cursor-pointer transition-all active:scale-95"
            >
              <ChevronUp className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span>{currentTrack ? currentTrack.title : 'Player'}</span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
