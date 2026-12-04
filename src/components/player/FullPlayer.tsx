import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Disc3,
  FolderOpen,
  Heart,
  Info,
  ListPlus,
  Mic,
  Palette,
  Pause,
  Play,
  Plus,
  Repeat,
  Save,
  Search,
  Shuffle,
  SkipBack,
  SkipForward,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useAppStore } from '../../stores/useAppStore';
import { useLibraryStore } from '../../stores/useLibraryStore';
import { useLyricsStore } from '../../stores/useLyricsStore';
import { usePlayCardsStore } from '../../stores/usePlayCardsStore';
import { usePlaybackStore } from '../../stores/usePlaybackStore';
import { useSettingsStore } from '../../stores/useSettingsStore';
import { isTauriRuntime, lyricsCommands } from '../../services/ipc';
import { findActiveLyricState } from '../../utils/lyricsSync';
import { partitionQueue, type QueueEntryItem } from '../../utils/queue';
import {
  TRANSCRIBE_LANGUAGES,
  TRANSCRIBE_MODELS_FALLBACK,
  pickActiveModelId,
} from '../../utils/transcribeOptions';
import { AudioFormatBadge } from '../badges/AudioFormatBadge';
import { AudioQualityBadge } from '../badges/AudioQualityBadge';
import { TrackArtwork } from '../library/TrackArtwork';
import { AudioWaveformLoader } from '../ui/AudioWaveformLoader';
import { BlurredArtworkBackdrop } from '../ui/BlurredArtworkBackdrop';
import { ElasticSlider } from '../ui/ElasticSlider';
import { GlideSelect } from '../ui/GlideSelect';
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
import {
  toSpotError,
  type LyricLine,
  type TrackRow,
  type TranscriberModelId,
} from '../../types';
import {
  AnimatedHeart,
  AnimatedPlayPause,
  AnimatedRepeat,
  AnimatedShuffle,
  AnimatedSkip,
  AnimatedVolumeIcon,
} from '../ui/animated-icons/AnimatedPlayerIcons';

type FullTab = 'queue' | 'lyrics' | 'credits' | 'details';

function formatTime(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function renderGlowingWords(line: LyricLine, wordIndex: number) {
  if (line.isInstrumental) return '•••';
  if (line.words.length === 0) return line.text;
  return line.words.map((w, wi) => (
    <span
      key={`${w.startMs}-${wi}`}
      className={wi <= wordIndex ? 'spot-lyric-glow' : 'spot-lyric-word-dim'}
    >
      {w.text}
    </span>
  ));
}

export const FullPlayer: React.FC = () => {
  const isFullPlayerOpen = useAppStore((s) => s.isFullPlayerOpen);
  const hasCurrentTrack = usePlaybackStore((s) => Boolean(s.currentTrack));

  return (
    <AnimatePresence>
      {isFullPlayerOpen && hasCurrentTrack && <FullPlayerOverlay key="full-player-shell" />}
    </AnimatePresence>
  );
};

const FullPlayerOverlay: React.FC = () => {
  const isFullPlayerOpen = useAppStore((s) => s.isFullPlayerOpen);
  const setFullPlayerOpen = useAppStore((s) => s.setFullPlayerOpen);
  const tab = useAppStore((s) => s.fullPlayerTab);
  const setTab = useAppStore((s) => s.setFullPlayerTab);
  const openTrackDetails = useAppStore((s) => s.openTrackDetails);
  const openSearch = useAppStore((s) => s.openSearch);
  const {
    status,
    currentTrack,
    queue,
    togglePlayPause,
    next,
    previous,
    seek,
    setVolume,
    toggleMute,
    toggleShuffle,
    setRepeatMode,
    playQueueIndex,
    addToQueue,
    removeFromQueue,
  } = usePlaybackStore();
  const artworkUrl = useLibraryStore((s) =>
    currentTrack ? s.artworkUrls[currentTrack.id] : null
  );
  const backdropArtworkUrl = useLibraryStore((s) =>
    currentTrack
      ? s.artworkThumbUrls[currentTrack.id] ?? s.artworkUrls[currentTrack.id]
      : null
  );
  const toggleFavorite = useLibraryStore((s) => s.toggleFavorite);
  const revealTrackInFolder = useLibraryStore((s) => s.revealTrackInFolder);
  const liveTrack = useLibraryStore((s) =>
    currentTrack ? s.tracks.find((t) => t.id === currentTrack.id) ?? currentTrack : null
  );
  const openAddToPlayCardModal = usePlayCardsStore((s) => s.openAddToPlayCardModal);
  const settings = useSettingsStore((s) => s.settings);
  const toggleTheme = useSettingsStore((s) => s.toggleTheme);

  const [queueMenu, setQueueMenu] = useState<(ContextMenuState & { queueIndex: number }) | null>(
    null
  );
  const [showEarlier, setShowEarlier] = useState(false);
  const [manualModelChoice, setManualModelChoice] = useState<TranscriberModelId | null>(null);
  const [manualLangChoice, setManualLangChoice] = useState<string | null>(null);
  const [savedLrcNotice, setSavedLrcNotice] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const activeLyricLineRef = useRef<HTMLButtonElement | null>(null);

  const {
    lyricsDoc,
    selectedLyricIndex,
    setSelectedLyricIndex,
    waveformTrackId,
    waveformPeaks,
    loadWaveform,
    transcriberStatus,
    isPreparingModel,
    isTranscribing,
    transcribeProgress,
    transcribeError,
    transcribeTrack,
    setOffset,
    rescanTrack,
  } = useLyricsStore();

  const transcriberModels = transcriberStatus?.models ?? TRANSCRIBE_MODELS_FALLBACK;
  const effectiveModel: TranscriberModelId =
    manualModelChoice ??
    pickActiveModelId(
      transcriberStatus?.models,
      settings.transcribeModel,
      transcriberStatus?.recommendedModel
    );
  const effectiveLanguage: string =
    manualLangChoice ?? settings.transcribeLanguage ?? 'auto';
  const isTranscribingLoaderActive = isTranscribing || isPreparingModel;
  const activePeaks =
    currentTrack && waveformTrackId === currentTrack.id ? waveformPeaks : [];

  const isPlaying = status.state === 'playing';
  const showAmbience = settings.artworkAmbience;
  const activeLyricTrack =
    lyricsDoc && lyricsDoc.tracks.length > 0
      ? lyricsDoc.tracks[selectedLyricIndex] ?? lyricsDoc.tracks[0]
      : null;
  const userOffsetMs = lyricsDoc?.userOffsetMs ?? 0;
  const activeLyric = findActiveLyricState(activeLyricTrack, status.positionMs, userOffsetMs);
  const isSyncedLyrics = Boolean(activeLyricTrack && activeLyricTrack.syncType !== 'unsynced');
  const unsyncedPreviewLines = !isSyncedLyrics
    ? (activeLyricTrack
        ? activeLyricTrack.lines
            .map((l) => l.text.trim())
            .filter((t) => t.length > 0)
        : (currentTrack?.lyrics ?? '')
            .split(/\r?\n/)
            .map((t) => t.trim())
            .filter((t) => t.length > 0)
      ).slice(0, 2)
    : [];
  const hasDocLyrics = Boolean(activeLyricTrack && activeLyricTrack.lines.length > 0);
  const hasRawEmbeddedLyrics = Boolean(currentTrack?.lyrics?.trim());
  const hasAnyLyrics = hasDocLyrics || hasRawEmbeddedLyrics;
  const isNoLyricsTrack = Boolean(
    currentTrack &&
      !hasAnyLyrics &&
      lyricsDoc?.trackId === currentTrack.id &&
      lyricsDoc.noLyricsDetected
  );
  const showWaveformFallback = Boolean(
    currentTrack &&
      !hasAnyLyrics &&
      !isTranscribingLoaderActive &&
      (isNoLyricsTrack ||
        (!settings.autoTranscribeLyrics &&
          (!isTauriRuntime() || lyricsDoc?.trackId === currentTrack.id)))
  );
  const hasUnderArtworkLyrics = isSyncedLyrics
    ? Boolean((activeLyric.line && !activeLyric.line.isInstrumental) || activeLyric.nextLine)
    : unsyncedPreviewLines.length > 0;
  const hasUnderArtworkSlot =
    hasUnderArtworkLyrics ||
    showWaveformFallback ||
    (isTauriRuntime() && isTranscribingLoaderActive);

  useEffect(() => {
    if (!isFullPlayerOpen) setQueueMenu(null);
  }, [isFullPlayerOpen]);

  useEffect(() => {
    if (
      currentTrack &&
      isTauriRuntime() &&
      (isTranscribingLoaderActive || (isFullPlayerOpen && showWaveformFallback)) &&
      waveformTrackId !== currentTrack.id
    ) {
      void loadWaveform(currentTrack.id);
    }
  }, [
    currentTrack,
    isFullPlayerOpen,
    isTranscribingLoaderActive,
    showWaveformFallback,
    waveformTrackId,
    loadWaveform,
  ]);

  useEffect(() => {
    setSavedLrcNotice(null);
    setExportError(null);
    setManualModelChoice(null);
    setManualLangChoice(null);
  }, [currentTrack?.id]);

  const handleTranscribe = async (forceFullScan = false) => {
    if (!currentTrack || !isTauriRuntime() || isTranscribing || isPreparingModel) return;
    setSavedLrcNotice(null);
    setExportError(null);
    await transcribeTrack(
      currentTrack.id,
      manualModelChoice ?? undefined,
      manualLangChoice ?? undefined,
      forceFullScan
    );
  };

  const { currentItem, earlierItems, upNextItems } = partitionQueue(
    queue,
    currentTrack?.id ?? null,
    status.queueIndex,
    status.explicitQueueIndices
  );

  useEffect(() => {
    if (tab !== 'lyrics' || activeLyric.lineIndex < 0) return;
    activeLyricLineRef.current?.scrollIntoView({
      block: 'center',
      behavior: settings.reducedMotion ? 'auto' : 'smooth',
    });
  }, [tab, activeLyric.lineIndex, settings.reducedMotion]);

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
  if (!currentTrack) return null;

  return (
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
    {/* Subtle theme-aware artwork ambience with smooth track crossfades */}
    <BlurredArtworkBackdrop
      artworkUrl={backdropArtworkUrl ?? artworkUrl}
      hasArtwork={currentTrack.hasArtwork}
      enabled={showAmbience}
      targetOpacity={settings.theme === 'studio' ? 0.16 : 0.24}
      blurClass="scale-115 blur-3xl saturate-150"
      reducedMotion={settings.reducedMotion}
    />

          {/* Header strip cleanly below persistent TitleBar (Search + Window + Theme remain accessible in TitleBar) */}
          <header className="relative z-10 h-12 shrink-0 px-6 border-b border-[var(--border-subtle)] flex items-center justify-between gap-3">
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
          <div className="relative z-10 flex-1 min-h-0 w-full overflow-y-auto spot-scrollbar-hidden flex">
            <div className="my-auto grid grid-cols-1 lg:grid-cols-2 gap-8 px-6 sm:px-8 py-5 items-center max-w-6xl w-full mx-auto">
            {/* Left: Artwork with RadialCommandRing + Under-Artwork Lyrics or Waveform + Elastic Transport */}
            <div className={`flex flex-col items-center ${hasUnderArtworkSlot ? 'space-y-3.5' : 'space-y-5'}`}>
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
                    smoothTransition
                    sizeClass={
                      hasUnderArtworkSlot
                        ? 'w-64 h-64 sm:w-72 sm:h-72 rounded-[24px] border-0'
                        : 'w-72 h-72 sm:w-80 sm:h-80 rounded-[24px] border-0'
                    }
                  />
                </motion.div>
              </RadialCommandRing>

              {isTauriRuntime() && isTranscribingLoaderActive ? (
                <div className="w-full max-w-md px-3 py-1">
                  <AudioWaveformLoader
                    peaks={activePeaks}
                    progress={transcribeProgress?.progress ?? 0}
                    compact
                    reducedMotion={settings.reducedMotion}
                  />
                </div>
              ) : showWaveformFallback ? (
                <div className="w-full max-w-md px-3 py-1">
                  <AudioWaveformLoader
                    mode="playback"
                    peaks={activePeaks}
                    progress={progressPct}
                    positionMs={clampedPositionMs}
                    durationMs={totalDurMs}
                    isPlaying={isPlaying}
                    onSeek={(ms) => void seek(ms)}
                    statusLabel={isNoLyricsTrack ? 'No vocals • Waveform' : 'Waveform'}
                    compact
                    reducedMotion={settings.reducedMotion}
                  />
                </div>
              ) : (
                <>
                  {!hasUnderArtworkLyrics && !currentTrack.lyrics && isTauriRuntime() && (
                    <button
                      type="button"
                      onClick={() => void handleTranscribe(false)}
                      className="glass-btn inline-flex items-center gap-2 px-3.5 py-1.5 rounded-[var(--radius-pill)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      <Mic className="w-3.5 h-3.5 text-[var(--accent)]" />
                      <span>Get Lyrics</span>
                    </button>
                  )}

                  {hasUnderArtworkLyrics && (
                    <button
                      type="button"
                      onClick={() => setTab('lyrics')}
                      title="Open full lyrics"
                      className="w-full max-w-lg px-5 py-2 text-center rounded-[var(--radius-md)] hover:bg-[var(--bg-hover)]/35 transition-colors cursor-pointer"
                    >
                      {isSyncedLyrics ? (
                        <AnimatePresence mode="wait">
                          <motion.div
                            key={`${activeLyric.lineIndex}-${activeLyric.nextLine?.startMs ?? 'end'}`}
                            initial={settings.reducedMotion ? false : { opacity: 0, y: 4 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={settings.reducedMotion ? undefined : { opacity: 0, y: -4 }}
                            transition={{ duration: 0.18 }}
                            className="space-y-1"
                          >
                            {activeLyric.line && !activeLyric.line.isInstrumental ? (
                              <p
                                dir="auto"
                                className={`text-sm font-semibold leading-snug whitespace-pre-line ${
                                  activeLyric.line.words.length === 0 ? 'spot-lyric-glow' : ''
                                }`}
                              >
                                {renderGlowingWords(activeLyric.line, activeLyric.wordIndex)}
                              </p>
                            ) : (
                              <p className="text-xs italic text-[var(--text-muted)]">•••</p>
                            )}
                            {activeLyric.nextLine && !activeLyric.nextLine.isInstrumental && (
                              <p
                                dir="auto"
                                className="text-xs text-[var(--text-primary)]/45 truncate"
                              >
                                {activeLyric.nextLine.text}
                              </p>
                            )}
                          </motion.div>
                        </AnimatePresence>
                      ) : (
                        <div className="space-y-1">
                          {unsyncedPreviewLines.map((lineText, idx) => (
                            <p
                              key={idx}
                              dir="auto"
                              className={
                                idx === 0
                                  ? 'text-sm font-semibold leading-snug spot-lyric-glow'
                                  : 'text-xs text-[var(--text-primary)]/45 truncate'
                              }
                            >
                              {lineText}
                            </p>
                          ))}
                        </div>
                      )}
                    </button>
                  )}
                </>
              )}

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

              {/* Volume */}
              <div className="w-full max-w-[260px] flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => void toggleMute()}
                  aria-label={status.isMuted ? 'Unmute' : 'Mute'}
                  title={status.isMuted ? 'Unmute (M)' : 'Mute (M)'}
                  className="p-1.5 rounded-full text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer transition-colors shrink-0"
                >
                  <AnimatedVolumeIcon
                    muted={status.isMuted}
                    volume={status.volume}
                    className="w-4 h-4"
                  />
                </button>
                <ElasticSlider
                  ariaLabel="Full player volume"
                  min={0}
                  max={1}
                  step={0.01}
                  value={status.isMuted ? 0 : status.volume}
                  onChange={(val) => void setVolume(val)}
                  formatTooltip={(v) => `${Math.round(v * 100)}%`}
                  trackHeight={4}
                  className="flex-1 py-1"
                />
                <span
                  data-testid="full-player-volume-pct"
                  className="w-9 text-right text-[11px] font-mono-tech tabular-nums text-[var(--text-muted)] shrink-0"
                >
                  {status.isMuted ? '0%' : `${Math.round(status.volume * 100)}%`}
                </span>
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

              <div className="flex-1 overflow-y-auto pt-4 pb-3 px-5 -mx-5 text-sm">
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
                  isTranscribingLoaderActive ? (
                    <div className="h-full flex items-center justify-center px-4">
                      <AudioWaveformLoader
                        peaks={activePeaks}
                        progress={transcribeProgress?.progress ?? 0}
                        stageLabel={transcribeProgress?.message}
                        reducedMotion={settings.reducedMotion}
                      />
                    </div>
                  ) : activeLyricTrack && activeLyricTrack.lines.length > 0 ? (
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--border-subtle)] text-[11px]">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {lyricsDoc!.tracks.map((t, idx) => (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => setSelectedLyricIndex(idx)}
                              className={`px-2 py-0.5 rounded-full cursor-pointer transition-colors ${
                                idx === selectedLyricIndex
                                  ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                                  : 'bg-[var(--bg-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                              }`}
                            >
                              {t.language ? t.language.toUpperCase() : t.format.toUpperCase()}
                            </button>
                          ))}
                          {activeLyricTrack.source === 'transcribed' && (
                            <span className="px-2 py-0.5 rounded-full bg-[var(--bg-hover)] text-[var(--text-secondary)] text-[10px]">
                              Auto Lyrics
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2 font-mono-tech text-[var(--text-muted)]">
                          {activeLyricTrack.syncType !== 'unsynced' && (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => void setOffset(currentTrack.id, userOffsetMs - 250)}
                                className="px-1.5 py-0.5 rounded hover:bg-[var(--bg-hover)] cursor-pointer"
                              >
                                -250ms
                              </button>
                              <span>{userOffsetMs >= 0 ? `+${userOffsetMs}` : userOffsetMs}ms</span>
                              <button
                                type="button"
                                onClick={() => void setOffset(currentTrack.id, userOffsetMs + 250)}
                                className="px-1.5 py-0.5 rounded hover:bg-[var(--bg-hover)] cursor-pointer"
                              >
                                +250ms
                              </button>
                            </div>
                          )}
                          {isTauriRuntime() && activeLyricTrack.source === 'transcribed' && (
                            <button
                              type="button"
                              onClick={() =>
                                void lyricsCommands
                                  .exportLyricsLrc(currentTrack.id)
                                  .then((savedPath) => {
                                    setSavedLrcNotice(`Saved ${savedPath}`);
                                    void rescanTrack(currentTrack.id);
                                  })
                                  .catch((e) => setExportError(toSpotError(e).why))
                              }
                              title="Save lyrics file next to your song"
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded hover:bg-[var(--bg-hover)] text-[var(--accent)] cursor-pointer"
                            >
                              <Save className="w-3 h-3" />
                              <span>Save Lyrics</span>
                            </button>
                          )}
                          {isTauriRuntime() && (
                            <>
                              <GlideSelect
                                ariaLabel="Re-transcribe language"
                                size="xs"
                                align="right"
                                searchable
                                searchPlaceholder="Search language..."
                                className="w-[120px]"
                                value={effectiveLanguage}
                                onChange={setManualLangChoice}
                                options={TRANSCRIBE_LANGUAGES.map((lang) => ({
                                  value: lang.code,
                                  label: lang.code === 'auto' ? 'Auto lang' : lang.label,
                                }))}
                              />
                              <button
                                type="button"
                                onClick={() => void handleTranscribe()}
                                title="Recreate lyrics with selected language and quality"
                                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded hover:bg-[var(--bg-hover)] text-[var(--accent)] cursor-pointer"
                              >
                                <Mic className="w-3 h-3" />
                                <span>Redo Lyrics</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => void rescanTrack(currentTrack.id)}
                                className="px-1.5 py-0.5 rounded hover:bg-[var(--bg-hover)] cursor-pointer"
                              >
                                Refresh
                              </button>
                            </>
                          )}
                        </div>
                      </div>

                      {savedLrcNotice && (
                        <p className="text-[11px] text-[var(--accent)] truncate">
                          {savedLrcNotice}
                        </p>
                      )}
                      {exportError && (
                        <p className="text-[11px] text-[var(--danger)] truncate">
                          {exportError}
                        </p>
                      )}

                      <div className="space-y-2">
                        {activeLyricTrack.lines.map((line, idx) => {
                          const isCurrent = idx === activeLyric.lineIndex;
                          const canSeek = line.startMs !== null;
                          return (
                            <button
                              key={`${idx}-${line.startMs ?? 'u'}`}
                              ref={isCurrent ? activeLyricLineRef : undefined}
                              type="button"
                              dir="auto"
                              disabled={!canSeek}
                              onClick={() => {
                                if (line.startMs !== null) {
                                  void seek(Math.max(0, line.startMs - userOffsetMs));
                                }
                              }}
                              className={`block w-full text-start leading-relaxed px-1.5 py-1 transition-all duration-200 whitespace-pre-line ${
                                canSeek ? 'cursor-pointer' : 'cursor-default'
                              } ${
                                isCurrent
                                  ? `text-[15px] font-semibold ${
                                      line.words.length === 0 ? 'spot-lyric-glow' : ''
                                    }`
                                  : 'text-sm font-medium text-[var(--text-primary)]/45 hover:text-[var(--text-primary)]/85'
                              }`}
                            >
                              {isCurrent
                                ? renderGlowingWords(line, activeLyric.wordIndex)
                                : line.isInstrumental
                                  ? '•••'
                                  : line.text}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : currentTrack.lyrics ? (
                    <pre
                      dir="auto"
                      className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-[var(--text-primary)] spot-lyric-glow"
                    >
                      {currentTrack.lyrics}
                    </pre>
                  ) : showWaveformFallback ? (
                    <div className="h-full flex flex-col">
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[var(--border-subtle)] text-[11px]">
                        <span className="px-2 py-0.5 rounded-full bg-[var(--bg-hover)] text-[var(--text-secondary)] font-medium">
                          {isNoLyricsTrack ? 'No Lyrics' : 'Waveform'}
                        </span>
                        {isTauriRuntime() && (
                          <div className="flex flex-wrap items-center gap-2 font-mono-tech text-[var(--text-muted)]">
                            <GlideSelect
                              ariaLabel={
                                isNoLyricsTrack ? 'Retry scan language' : 'Transcription language'
                              }
                              size="xs"
                              align="right"
                              searchable
                              searchPlaceholder="Search language..."
                              className="w-[120px]"
                              value={effectiveLanguage}
                              onChange={setManualLangChoice}
                              options={TRANSCRIBE_LANGUAGES.map((lang) => ({
                                value: lang.code,
                                label: lang.code === 'auto' ? 'Auto lang' : lang.label,
                              }))}
                            />
                            <button
                              type="button"
                              onClick={() => void handleTranscribe(isNoLyricsTrack)}
                              title={
                                isNoLyricsTrack
                                  ? 'Run a full lyric scan ignoring the fast check'
                                  : 'Generate lyrics for this track'
                              }
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--bg-hover)] hover:text-[var(--text-primary)] text-[var(--accent)] cursor-pointer"
                            >
                              <Mic className="w-3 h-3" />
                              <span>{isNoLyricsTrack ? 'Retry Full Scan' : 'Get Lyrics'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void rescanTrack(currentTrack.id)}
                              className="px-1.5 py-0.5 rounded hover:bg-[var(--bg-hover)] cursor-pointer"
                            >
                              Refresh
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="flex-1 flex flex-col items-center justify-center gap-3 px-4">
                        <AudioWaveformLoader
                          mode="playback"
                          peaks={activePeaks}
                          progress={progressPct}
                          positionMs={clampedPositionMs}
                          durationMs={totalDurMs}
                          isPlaying={isPlaying}
                          onSeek={(ms) => void seek(ms)}
                          statusLabel={
                            isNoLyricsTrack
                              ? 'No singing found — click waveform to jump'
                              : 'Click waveform to jump'
                          }
                          reducedMotion={settings.reducedMotion}
                        />
                        {transcribeError && (
                          <p className="text-[11px] text-[var(--danger)] text-center">
                            {transcribeError}
                          </p>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <p className="text-xs text-[var(--text-secondary)]">
                        No lyrics found for this song yet.
                      </p>

                      {isTauriRuntime() && (
                        <div className="p-3.5 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)]/50 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-semibold flex items-center gap-1.5">
                              <Mic className="w-3.5 h-3.5 text-[var(--accent)]" />
                              Get Lyrics
                            </span>
                            <div className="flex flex-wrap items-center gap-2">
                              <GlideSelect
                                ariaLabel="Transcription language"
                                size="xs"
                                align="left"
                                searchable
                                searchPlaceholder="Search language..."
                                className="w-[155px]"
                                value={effectiveLanguage}
                                onChange={setManualLangChoice}
                                options={TRANSCRIBE_LANGUAGES.map((lang) => ({
                                  value: lang.code,
                                  label: lang.label,
                                }))}
                              />
                              <GlideSelect<TranscriberModelId>
                                ariaLabel="Transcriber model"
                                size="xs"
                                align="right"
                                className="w-[205px]"
                                value={effectiveModel}
                                onChange={setManualModelChoice}
                                options={transcriberModels.map((model) => ({
                                  value: model.id,
                                  label: model.label,
                                  hint: `~${model.approxSizeMb} MB${model.installed ? ' • Ready' : ''}`,
                                }))}
                              />
                            </div>
                          </div>

                          <p className="text-[11px] text-[var(--text-muted)]">
                            {transcriberStatus?.hardwareNote ??
                              "Saves synced lyrics on your computer so you don't have to get them again."}
                          </p>

                          {transcribeError && (
                            <p className="text-[11px] text-[var(--danger)]">{transcribeError}</p>
                          )}

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => void handleTranscribe(false)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--radius-pill)] bg-[var(--accent)] text-[var(--accent-foreground)] text-xs font-semibold hover:bg-[var(--accent-hover)] cursor-pointer"
                            >
                              <Mic className="w-3.5 h-3.5" />
                              <span>Get Lyrics</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void rescanTrack(currentTrack.id)}
                              className="px-2.5 py-1.5 rounded-[var(--radius-pill)] text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] cursor-pointer"
                            >
                              Refresh
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )
                )}

                {tab === 'credits' && (
                  currentTrack.credits ? (
                    <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-[var(--text-primary)]">
                      {currentTrack.credits}
                    </pre>
                  ) : (
                    <p className="text-xs text-[var(--text-secondary)]">
                      No song credits saved in this file.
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
                        <dt className="text-[var(--text-secondary)]">Audio Output</dt>
                        <dd className="font-mono-tech">
                          {status.outputSampleRateHz
                            ? `${status.outputSampleRateHz} Hz • ${status.outputChannels ?? 2} ch`
                            : 'Starting...'}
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
                <ContextMenuShortcut>P</ContextMenuShortcut>
              </ContextMenuItem>
              <ContextMenuItem onSelect={() => void next()}>
                <SkipForward className="w-3.5 h-3.5" />
                <span>Next Track</span>
                <ContextMenuShortcut>N</ContextMenuShortcut>
              </ContextMenuItem>
              <ContextMenuItem onSelect={() => void toggleMute()}>
                <AnimatedVolumeIcon muted={status.isMuted} volume={status.volume} className="w-3.5 h-3.5" />
                <span>{status.isMuted ? 'Unmute' : 'Mute'}</span>
                <ContextMenuShortcut>M</ContextMenuShortcut>
              </ContextMenuItem>
              <ContextMenuItem onSelect={() => void toggleShuffle()}>
                <Shuffle className="w-3.5 h-3.5" />
                <span>{status.shuffle ? 'Disable Shuffle' : 'Enable Shuffle'}</span>
                <ContextMenuShortcut>S</ContextMenuShortcut>
              </ContextMenuItem>
              <ContextMenuItem onSelect={cycleRepeat}>
                <Repeat className="w-3.5 h-3.5" />
                <span>Repeat: {status.repeatMode.toUpperCase()}</span>
                <ContextMenuShortcut>R</ContextMenuShortcut>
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
    </motion.div>
  );
};
