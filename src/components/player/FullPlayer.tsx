import React, { useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Disc3,
  FolderOpen,
  Heart,
  Info,
  ListPlus,
  Palette,
  Pause,
  Play,
  Plus,
  Repeat,
  Search,
  Shuffle,
  SkipBack,
  SkipForward,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useAppStore } from '../../stores/useAppStore';
import { useLibraryStore } from '../../stores/useLibraryStore';
import { usePlayCardsStore } from '../../stores/usePlayCardsStore';
import { usePlaybackStore } from '../../stores/usePlaybackStore';
import { useSettingsStore } from '../../stores/useSettingsStore';
import { partitionQueue, type QueueEntryItem } from '../../utils/queue';
import { AudioFormatBadge } from '../badges/AudioFormatBadge';
import { AudioQualityBadge } from '../badges/AudioQualityBadge';
import { TrackArtwork } from '../library/TrackArtwork';
import { ElasticSlider } from '../ui/ElasticSlider';
import { RubberSegment } from '../ui/RubberSegment';
import { RadialCommandRing } from '../ui/RadialCommandRing';
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuSeparator,
  ContextMenuShortcut,
  ContextMenuTrigger,
} from '../ui/ContextMenu';
import {
  TrackContextMenu,
  type ContextMenuState,
} from '../menus/TrackContextMenu';
import type { TrackRow } from '../../types';
import {
  AnimatedHeart,
  AnimatedPlayPause,
  AnimatedRepeat,
  AnimatedShuffle,
  AnimatedSkip,
} from '../ui/animated-icons/AnimatedPlayerIcons';

type FullTab = 'queue' | 'lyrics' | 'credits' | 'details';

function formatTime(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export const FullPlayer: React.FC = () => {
  const {
    isFullPlayerOpen,
    setFullPlayerOpen,
    fullPlayerTab: tab,
    setFullPlayerTab: setTab,
    openTrackDetails,
    openSearch,
  } = useAppStore();
  const {
    status,
    currentTrack,
    queue,
    togglePlayPause,
    next,
    previous,
    seek,
    toggleShuffle,
    setRepeatMode,
    playQueueIndex,
    addToQueue,
    removeFromQueue,
  } = usePlaybackStore();
  const artworkUrl = useLibraryStore((s) =>
    currentTrack ? s.artworkUrls[currentTrack.id] : null
  );
  const { tracks, toggleFavorite, revealTrackInFolder } = useLibraryStore();
  const { openAddToPlayCardModal } = usePlayCardsStore();
  const { settings, toggleTheme } = useSettingsStore();

  const [queueMenu, setQueueMenu] = useState<(ContextMenuState & { queueIndex: number }) | null>(
    null
  );
  const [showEarlier, setShowEarlier] = useState(false);

  useEffect(() => {
    if (!isFullPlayerOpen) setQueueMenu(null);
  }, [isFullPlayerOpen]);

  const { currentItem, earlierItems, upNextItems } = partitionQueue(
    queue,
    currentTrack?.id ?? null,
    status.queueIndex,
    status.explicitQueueIndices
  );

  const liveTrack = currentTrack
    ? tracks.find((t) => t.id === currentTrack.id) ?? currentTrack
    : null;

  const isPlaying = status.state === 'playing';
  const showAmbience = settings.artworkAmbience && Boolean(artworkUrl);

  const totalDurMs =
    status.durationMs > 0 ? status.durationMs : currentTrack?.audio.durationMs ?? 0;
  const clampedPositionMs = totalDurMs > 0 ? Math.min(status.positionMs, totalDurMs) : 0;
  const progressPct =
    currentTrack && totalDurMs > 0
      ? Math.min(100, Math.max(0, (clampedPositionMs / totalDurMs) * 100))
      : 0;

  const cycleRepeat = () => {
    const order = ['off', 'all', 'one'] as const;
    const nextMode = order[(order.indexOf(status.repeatMode) + 1) % order.length];
    void setRepeatMode(nextMode);
  };

  const renderQueueRow = (
    entry: QueueEntryItem,
    opts?: { active?: boolean; dimmed?: boolean }
  ) => {
    const active = Boolean(opts?.active);
    const dimmed = Boolean(opts?.dimmed);
    return (
      <li key={`${entry.track.id}-${entry.origIdx}`}>
        <button
          type="button"
          onClick={() => void playQueueIndex(entry.origIdx)}
          onContextMenu={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setQueueMenu({
              x: e.clientX,
              y: e.clientY,
              track: entry.track,
              queueIndex: entry.origIdx,
            });
          }}
          className={`relative overflow-hidden w-full px-3 py-2 rounded-[var(--radius-md)] flex items-center justify-between gap-2 text-left cursor-pointer transition-colors ${
            active
              ? 'bg-[var(--bg-surface)] border border-[var(--accent)]/30 font-semibold'
              : dimmed
                ? 'opacity-70 hover:opacity-100 hover:bg-[var(--bg-hover)]'
                : 'hover:bg-[var(--bg-hover)]'
          }`}
        >
          {active && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-0 bg-[var(--accent)]/18 transition-[width] duration-200"
              style={{ width: `${progressPct}%` }}
            />
          )}
          <div className="relative z-10 min-w-0">
            <div className="min-w-0 flex items-center gap-1.5">
              <span className="truncate">{entry.track.title}</span>
              {entry.isExplicit && !active && (
                <span className="shrink-0 text-[9px] uppercase tracking-wide px-1.5 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent)] font-mono-tech">
                  Queued
                </span>
              )}
            </div>
            <div className="text-xs text-[var(--text-secondary)] truncate">
              {entry.track.artist}
            </div>
          </div>
          <div className="relative z-10 flex items-center gap-2 shrink-0">
            {active && (
              <span className="text-[10px] font-mono-tech text-[var(--accent)]">
                {formatTime(status.positionMs)} / {formatTime(totalDurMs)}
              </span>
            )}
            <AudioFormatBadge audio={entry.track.audio} size="xs" />
          </div>
        </button>
      </li>
    );
  };

  const activeTrackForMenu = liveTrack ?? currentTrack;

  return (
    <>
      <AnimatePresence>
        {isFullPlayerOpen && currentTrack && (
          <motion.div
            key="full-player-shell"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            transition={{
              duration: settings.reducedMotion ? 0 : 0.24,
              ease: [0.22, 1, 0.36, 1],
            }}
            className="fixed inset-x-0 top-10 bottom-0 z-40 flex flex-col overflow-hidden"
          >
            <ContextMenu
              onOpenChange={(open) => {
                if (open) setQueueMenu(null);
              }}
            >
              <ContextMenuTrigger asChild>
                <div
                  role="dialog"
                  aria-modal="true"
                  aria-label="Full Player"
                  className="relative flex-1 bg-[var(--bg-base)] text-[var(--text-primary)] flex flex-col overflow-hidden"
                >
          {/* Subtle theme-aware artwork ambience */}
          {showAmbience && artworkUrl && (
            <div
              aria-hidden="true"
              className="absolute inset-0 pointer-events-none overflow-hidden"
              style={{ opacity: 'var(--ambience-opacity)' }}
            >
              <img
                src={artworkUrl}
                alt=""
                className="w-full h-full object-cover scale-110 blur-3xl"
              />
            </div>
          )}

          {/* Header strip cleanly below persistent TitleBar (Search + Window + Theme remain accessible in TitleBar) */}
          <header className="relative z-10 h-12 px-6 border-b border-[var(--border-subtle)] flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setFullPlayerOpen(false)}
                aria-label="Close full player"
                className="glass-btn inline-flex items-center gap-2 px-3.5 py-1.5 rounded-[var(--radius-pill)] text-xs font-medium cursor-pointer"
              >
                <ChevronDown className="w-4 h-4" />
                <span>Back to Library</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              {liveTrack && (
                <>
                  <button
                    type="button"
                    onClick={() => void toggleFavorite(liveTrack.id)}
                    aria-label="Favorite current track"
                    className={`p-2 rounded-full glass-pill cursor-pointer ${
                      liveTrack.isFavorite ? 'text-[var(--accent)]' : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    <AnimatedHeart filled={liveTrack.isFavorite} className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => openAddToPlayCardModal([liveTrack.id])}
                    aria-label="Add to PlayCard"
                    className="p-2 rounded-full glass-pill text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </>
              )}
              <AudioFormatBadge audio={currentTrack.audio} size="sm" />
            </div>
          </header>

          {/* Main Split Body */}
          <div className="relative z-10 flex-1 grid grid-cols-1 lg:grid-cols-2 gap-8 p-8 overflow-y-auto items-center max-w-6xl w-full mx-auto">
            {/* Left: Artwork with RadialCommandRing + Elastic Transport */}
            <div className="flex flex-col items-center space-y-6">
              <RadialCommandRing
                openOn="both"
                radius={122}
                onSelect={(id) => {
                  if (id === 'fav' && liveTrack) void toggleFavorite(liveTrack.id);
                  else if (id === 'playcard' && liveTrack) openAddToPlayCardModal([liveTrack.id]);
                  else if (id === 'next') void next();
                  else if (id === 'shuffle') void toggleShuffle();
                  else if (id === 'queue') setTab('queue');
                }}
                items={[
                  { id: 'fav', label: liveTrack?.isFavorite ? 'Unfavorite' : 'Favorite', icon: <Heart /> },
                  { id: 'next', label: 'Skip Next', icon: <SkipForward /> },
                  { id: 'playcard', label: 'PlayCard', icon: <Disc3 /> },
                  { id: 'shuffle', label: 'Shuffle', icon: <Shuffle /> },
                  { id: 'queue', label: 'Queue Tab', icon: <ListPlus /> },
                ]}
              >
                <motion.div
                  animate={
                    !settings.reducedMotion && isPlaying
                      ? { scale: 1.02 }
                      : { scale: 0.98 }
                  }
                  transition={{ type: 'spring', stiffness: 220, damping: 24 }}
                  className="rounded-[24px] overflow-hidden shadow-[var(--shadow-elevated)] border border-[var(--glass-border)]"
                >
                  <TrackArtwork
                    trackId={currentTrack.id}
                    hasArtwork={currentTrack.hasArtwork}
                    alt={currentTrack.album}
                    sizeClass="w-72 h-72 sm:w-80 sm:h-80 rounded-[24px] border-0"
                  />
                </motion.div>
              </RadialCommandRing>

              <div className="text-center space-y-1 max-w-md w-full">
                <h2 className="font-display text-2xl font-bold tracking-tight truncate">
                  {currentTrack.title}
                </h2>
                <p className="text-sm text-[var(--text-secondary)] truncate">
                  {currentTrack.artist} • {currentTrack.album}
                </p>
              </div>

              {/* Elastic Seek */}
              <div className="w-full max-w-md space-y-1">
                <ElasticSlider
                  ariaLabel="Full player seek"
                  min={0}
                  max={Math.max(1, status.durationMs)}
                  step={200}
                  disabled={status.durationMs <= 0}
                  value={Math.min(status.positionMs, Math.max(1, status.durationMs))}
                  onChange={(v) => void seek(v)}
                  formatTooltip={formatTime}
                  trackHeight={6}
                />
                <div className="flex justify-between text-xs font-mono-tech text-[var(--text-muted)]">
                  <span>{formatTime(status.positionMs)}</span>
                  <span>{formatTime(status.durationMs)}</span>
                </div>
              </div>

              {/* Transport */}
              <div className="flex items-center gap-5">
                <button
                  type="button"
                  onClick={() => void toggleShuffle()}
                  aria-label="Toggle shuffle"
                  className={`p-2.5 rounded-full cursor-pointer transition-colors ${
                    status.shuffle
                      ? 'text-[var(--accent)] bg-[var(--accent-soft)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <AnimatedShuffle active={status.shuffle} className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={() => void previous()}
                  aria-label="Previous track"
                  className="p-2.5 rounded-full text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  <AnimatedSkip direction="back" className="w-6 h-6" />
                </button>
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.07 }}
                  whileTap={{ scale: 0.93 }}
                  onClick={() => void togglePlayPause()}
                  aria-label={isPlaying ? 'Pause' : 'Play'}
                  className="w-14 h-14 rounded-full bg-[var(--accent)] text-[var(--accent-foreground)] spot-cta-primary flex items-center justify-center hover:bg-[var(--accent-hover)] cursor-pointer"
                >
                  <AnimatedPlayPause isPlaying={isPlaying} className="w-6 h-6" />
                </motion.button>
                <button
                  type="button"
                  onClick={() => void next()}
                  aria-label="Next track"
                  className="p-2.5 rounded-full text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  <AnimatedSkip direction="forward" className="w-6 h-6" />
                </button>
                <button
                  type="button"
                  onClick={cycleRepeat}
                  aria-label="Cycle repeat"
                  className={`p-2.5 rounded-full cursor-pointer transition-colors ${
                    status.repeatMode !== 'off'
                      ? 'text-[var(--accent)] bg-[var(--accent-soft)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <AnimatedRepeat mode={status.repeatMode} className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Right: Queue / Lyrics / Credits / Details Glass Card */}
            <div className="glass-card p-5 h-[460px] flex flex-col overflow-hidden">
              <div className="pb-3 border-b border-[var(--border-subtle)] shrink-0">
                <RubberSegment<FullTab>
                  ariaLabel="Full player tabs"
                  size="sm"
                  value={tab}
                  onChange={setTab}
                  options={[
                    { value: 'queue', label: 'Queue', badge: upNextItems.length },
                    { value: 'lyrics', label: 'Lyrics' },
                    { value: 'credits', label: 'Credits' },
                    { value: 'details', label: 'Details' },
                  ]}
                />
              </div>

              <div className="flex-1 overflow-y-auto pt-4 text-sm">
                {tab === 'queue' && (
                  <div className="space-y-4">
                    {currentItem && (
                      <div className="space-y-1.5">
                        <div className="text-[10px] uppercase font-bold tracking-wider text-[var(--text-muted)]">
                          Now Playing
                        </div>
                        <ul className="space-y-1.5">
                          {renderQueueRow(currentItem, { active: true })}
                        </ul>
                      </div>
                    )}

                    <div className="space-y-1.5">
                      <div className="text-[10px] uppercase font-bold tracking-wider text-[var(--text-secondary)]">
                        Up Next ({upNextItems.length})
                      </div>
                      {upNextItems.length === 0 ? (
                        <p className="text-xs text-[var(--text-secondary)] py-3">
                          No upcoming tracks queued.
                        </p>
                      ) : (
                        <ul className="space-y-1.5">
                          {upNextItems.map((entry) => renderQueueRow(entry))}
                        </ul>
                      )}
                    </div>

                    {earlierItems.length > 0 && (
                      <div className="pt-2 border-t border-[var(--border-subtle)] space-y-1.5">
                        <button
                          type="button"
                          onClick={() => setShowEarlier((v) => !v)}
                          aria-expanded={showEarlier}
                          className="w-full flex items-center justify-between text-[10px] uppercase font-bold tracking-wider text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
                        >
                          <span>Played Earlier ({earlierItems.length})</span>
                          {showEarlier ? (
                            <ChevronDown className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronRight className="w-3.5 h-3.5" />
                          )}
                        </button>
                        {showEarlier && (
                          <ul className="space-y-1.5">
                            {earlierItems.map((entry) =>
                              renderQueueRow(entry, { dimmed: true })
                            )}
                          </ul>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {tab === 'lyrics' && (
                  currentTrack.lyrics ? (
                    <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-[var(--text-primary)]">
                      {currentTrack.lyrics}
                    </pre>
                  ) : (
                    <p className="text-xs text-[var(--text-secondary)]">No local lyrics found.</p>
                  )
                )}

                {tab === 'credits' && (
                  currentTrack.credits ? (
                    <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-[var(--text-primary)]">
                      {currentTrack.credits}
                    </pre>
                  ) : (
                    <p className="text-xs text-[var(--text-secondary)]">
                      No local credits metadata present in this file.
                    </p>
                  )
                )}

                {tab === 'details' && (
                  <div className="space-y-4">
                    <AudioQualityBadge audio={currentTrack.audio} />
                    <dl className="text-xs space-y-2">
                      <div className="flex justify-between">
                        <dt className="text-[var(--text-secondary)]">Container</dt>
                        <dd className="font-mono-tech">{currentTrack.audio.container ?? 'Unknown'}</dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="text-[var(--text-secondary)]">Codec</dt>
                        <dd className="font-mono-tech">{currentTrack.audio.codec ?? 'Unknown'}</dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="text-[var(--text-secondary)]">Output Engine</dt>
                        <dd className="font-mono-tech">
                          {status.outputSampleRateHz
                            ? `${status.outputSampleRateHz} Hz • ${status.outputChannels ?? 2} ch`
                            : 'Initializing'}
                        </dd>
                      </div>
                      <div className="space-y-1 pt-1">
                        <dt className="text-[var(--text-secondary)]">Path</dt>
                        <dd className="font-mono-tech text-[11px] break-all">{currentTrack.path}</dd>
                      </div>
                    </dl>
                  </div>
                )}
              </div>
            </div>
          </div>
                </div>
              </ContextMenuTrigger>

              <ContextMenuContent className="w-60">
              <ContextMenuLabel>Full Player</ContextMenuLabel>
              <ContextMenuItem onSelect={() => void togglePlayPause()}>
                {isPlaying ? (
                  <Pause className="w-3.5 h-3.5 text-[var(--accent)]" />
                ) : (
                  <Play className="w-3.5 h-3.5 text-[var(--accent)]" />
                )}
                <span>{isPlaying ? 'Pause' : 'Play'}</span>
                <ContextMenuShortcut>Space</ContextMenuShortcut>
              </ContextMenuItem>
              <ContextMenuItem onSelect={() => void previous()}>
                <SkipBack className="w-3.5 h-3.5" />
                <span>Previous Track</span>
              </ContextMenuItem>
              <ContextMenuItem onSelect={() => void next()}>
                <SkipForward className="w-3.5 h-3.5" />
                <span>Next Track</span>
              </ContextMenuItem>
              <ContextMenuItem onSelect={() => void toggleShuffle()}>
                <Shuffle className="w-3.5 h-3.5" />
                <span>{status.shuffle ? 'Disable Shuffle' : 'Enable Shuffle'}</span>
              </ContextMenuItem>
              <ContextMenuItem onSelect={cycleRepeat}>
                <Repeat className="w-3.5 h-3.5" />
                <span>Repeat: {status.repeatMode.toUpperCase()}</span>
              </ContextMenuItem>

              <ContextMenuSeparator />

              {activeTrackForMenu && (
                <>
                  <ContextMenuItem onSelect={() => void toggleFavorite(activeTrackForMenu.id)}>
                    <Heart
                      className={`w-3.5 h-3.5 ${
                        activeTrackForMenu.isFavorite ? 'text-[var(--accent)] fill-current' : ''
                      }`}
                    />
                    <span>
                      {activeTrackForMenu.isFavorite ? 'Remove Favorite' : 'Add to Favorites'}
                    </span>
                  </ContextMenuItem>
                  <ContextMenuItem
                    onSelect={() => openAddToPlayCardModal([activeTrackForMenu.id])}
                  >
                    <Disc3 className="w-3.5 h-3.5 text-[var(--accent)]" />
                    <span>Add to PlayCard</span>
                  </ContextMenuItem>
                  <ContextMenuItem onSelect={() => setTab('details')}>
                    <Info className="w-3.5 h-3.5" />
                    <span>Inspect Audio Details</span>
                  </ContextMenuItem>
                  <ContextMenuItem
                    onSelect={() => void revealTrackInFolder(activeTrackForMenu.id)}
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                    <span>Reveal in File Manager</span>
                  </ContextMenuItem>
                </>
              )}

              <ContextMenuSeparator />

              <ContextMenuItem onSelect={() => openSearch()}>
                <Search className="w-3.5 h-3.5 text-[var(--accent)]" />
                <span>Quick Search</span>
                <ContextMenuShortcut>Ctrl+K</ContextMenuShortcut>
              </ContextMenuItem>
              <ContextMenuItem onSelect={() => void toggleTheme()}>
                <Palette className="w-3.5 h-3.5 text-[var(--accent)]" />
                <span>Switch to {settings.theme === 'music' ? 'Spot Studio' : 'Spot Music'}</span>
              </ContextMenuItem>
              <ContextMenuItem onSelect={() => setFullPlayerOpen(false)}>
                <ChevronDown className="w-3.5 h-3.5" />
                <span>Close Full Player</span>
                <ContextMenuShortcut>Esc</ContextMenuShortcut>
              </ContextMenuItem>
            </ContextMenuContent>
            </ContextMenu>
          </motion.div>
        )}
      </AnimatePresence>

      <TrackContextMenu
        menu={queueMenu}
        onClose={() => setQueueMenu(null)}
        onPlay={(_track: TrackRow) => {
          if (queueMenu) void playQueueIndex(queueMenu.queueIndex);
        }}
        onPlayNext={(t) => void addToQueue(t, true)}
        onAddToQueue={(t) => void addToQueue(t, false)}
        onAddToPlayCard={(t) => openAddToPlayCardModal([t.id])}
        onToggleFavorite={(t) => void toggleFavorite(t.id)}
        onInspect={(t) => {
          setFullPlayerOpen(false);
          openTrackDetails(t.id);
        }}
        onReveal={(t) => void revealTrackInFolder(t.id)}
        onRemoveFromQueue={() => {
          if (queueMenu) void removeFromQueue(queueMenu.queueIndex);
        }}
      />
    </>
  );
};
