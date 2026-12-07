import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  Clock,
  Edit3,
  FolderOpen,
  Heart,
  Info,
  ListMusic,
  Trash2,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useAppStore, type RightPanelMode } from '../../stores/useAppStore';
import { useLibraryStore } from '../../stores/useLibraryStore';
import { usePlaybackStore } from '../../stores/usePlaybackStore';
import { formatTrackAvailabilityLabel, isTrackPlayable, partitionQueue } from '../../utils/queue';
import { AudioFormatBadge } from '../badges/AudioFormatBadge';
import { AudioQualityBadge } from '../badges/AudioQualityBadge';
import { TrackArtwork } from '../library/TrackArtwork';
import { SwipeRow } from '../ui/SwipeRow';
import { FuseButton } from '../ui/FuseButton';
import { RubberSegment } from '../ui/RubberSegment';
import { FavoriteHeartButton } from '../ui/FavoriteHeartButton';

type DrawerTab = Exclude<RightPanelMode, 'closed'>;

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDuration(ms?: number | null): string {
  if (!ms || ms <= 0) return '0:00';
  const totalSec = Math.floor(ms / 1000);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export const RightPanel: React.FC = () => {
  const rightPanel = useAppStore((s) => s.rightPanel);
  const rightPanelWidth = useAppStore((s) => s.rightPanelWidth);
  const isInspectMorphing = useAppStore((s) => s.isInspectMorphing);
  const setRightPanel = useAppStore((s) => s.setRightPanel);
  const selectedTrackId = useAppStore((s) => s.selectedTrackId);
  const openLibraryBranch = useAppStore((s) => s.openLibraryBranch);
  const queue = usePlaybackStore((s) => s.queue);
  const currentTrack = usePlaybackStore((s) => s.currentTrack);
  const status = usePlaybackStore((s) => s.status);
  const history = usePlaybackStore((s) => s.history);
  const playQueueIndex = usePlaybackStore((s) => s.playQueueIndex);
  const removeFromQueue = usePlaybackStore((s) => s.removeFromQueue);
  const clearQueue = usePlaybackStore((s) => s.clearQueue);
  const playTrack = usePlaybackStore((s) => s.playTrack);
  const revealTrackInFolder = useLibraryStore((s) => s.revealTrackInFolder);
  const toggleFavorite = useLibraryStore((s) => s.toggleFavorite);
  const updateTrackDbMetadata = useLibraryStore((s) => s.updateTrackDbMetadata);
  const inspectedTrack = useLibraryStore((s) =>
    selectedTrackId
      ? s.tracks.find((t) => t.id === selectedTrackId) ??
        (currentTrack?.id === selectedTrackId ? currentTrack : null)
      : currentTrack
  );

  const [editingMeta, setEditingMeta] = useState(false);
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [album, setAlbum] = useState('');
  const [genre, setGenre] = useState('');

  const [showEarlier, setShowEarlier] = useState(false);

  useEffect(() => {
    setEditingMeta(false);
    if (inspectedTrack) {
      setTitle(inspectedTrack.title);
      setArtist(inspectedTrack.artist);
      setAlbum(inspectedTrack.album);
      setGenre(inspectedTrack.genre ?? '');
    }
  }, [inspectedTrack?.id]);

  const lastTabRef = React.useRef<DrawerTab>('queue');
  if (rightPanel !== 'closed') {
    lastTabRef.current = rightPanel;
  }
  const activeTab: DrawerTab = rightPanel !== 'closed' ? rightPanel : lastTabRef.current;

  const handleSaveMeta = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inspectedTrack) return;
    await updateTrackDbMetadata(inspectedTrack.id, {
      title,
      artist,
      album,
      genre: genre.trim() || null,
    });
    setEditingMeta(false);
  };

  const totalDurMs =
    status.durationMs > 0 ? status.durationMs : currentTrack?.audio.durationMs ?? 0;
  const clampedPosMs = totalDurMs > 0 ? Math.min(status.positionMs, totalDurMs) : 0;
  const progressPct =
    currentTrack && totalDurMs > 0
      ? Math.min(100, Math.max(0, (clampedPosMs / totalDurMs) * 100))
      : 0;

  // Partition queue into Played Earlier, active Now Playing, and Up Next using exact queueIndex
  const { earlierItems, upNextItems } = partitionQueue(
    queue,
    currentTrack?.id ?? null,
    status.queueIndex,
    status.explicitQueueIndices
  );

  return (
    <aside
      aria-label={
        activeTab === 'queue'
          ? 'Playback Queue Panel'
          : activeTab === 'history'
            ? 'Listening History Panel'
            : 'Track Details Panel'
      }
      style={{ width: `${rightPanelWidth}px`, contain: 'layout style' }}
      className="h-full shrink-0 bg-[var(--bg-sidebar)]/94 backdrop-blur-md border-l border-[var(--border-subtle)] flex flex-col overflow-hidden select-none z-20"
    >
      {/* Compact Drawer Header with Single-Row RubberSegment Tabs */}
      <div className="h-12 px-2.5 border-b border-[var(--border-subtle)] flex items-center justify-between gap-1.5 shrink-0 bg-[var(--bg-surface)]/45 overflow-hidden">
        <RubberSegment<DrawerTab>
          ariaLabel="Drawer sections"
          size="sm"
          className="right-drawer-tabs"
          value={activeTab}
          onChange={setRightPanel}
          options={[
            {
              value: 'queue',
              label: 'Queue',
              badge: upNextItems.length > 0 ? upNextItems.length : undefined,
              icon: <ListMusic className="w-3 h-3" />,
            },
            {
              value: 'track-details',
              label: 'Details',
              icon: <Info className="w-3 h-3" />,
            },
            {
              value: 'history',
              label: 'History',
              icon: <Clock className="w-3 h-3" />,
            },
          ]}
        />

        <button
          type="button"
          onClick={() => setRightPanel('closed')}
          aria-label="Close panel"
          className="w-7 h-7 flex items-center justify-center rounded-full text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer transition-colors shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Animated Tab Body */}
      <AnimatePresence mode="wait" initial={false}>
        {activeTab === 'queue' && (
          <motion.div
            key="drawer-queue"
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.14, ease: 'easeOut' }}
            className="flex-1 min-h-0 flex flex-col overflow-hidden"
          >
            {/* Pinned Now Playing + Up Next Controls */}
            <div
              data-testid="right-drawer-now-playing-pinned"
              className="shrink-0 px-3.5 pt-3.5 pb-3 border-b border-[var(--border-subtle)] space-y-3 bg-[var(--bg-sidebar)]/35"
            >
              {/* Now Playing Glass Card with edge-to-edge full-height background playback progress */}
              <div className="space-y-1.5">
                <div className="text-[10px] uppercase font-bold tracking-wider text-[var(--text-muted)]">
                  Now Playing
                </div>
                {currentTrack ? (
                  <div className="relative overflow-hidden rounded-[var(--radius-md)] border border-[var(--glass-border)] bg-[var(--glass-bg)] p-2.5 shadow-sm">
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-0 left-0 bg-[var(--accent)]/20 transition-[width] duration-200"
                      style={{ width: `${progressPct}%` }}
                    />
                    <div className="relative z-10 space-y-1.5">
                      <div className="flex items-center justify-between gap-2.5">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <TrackArtwork
                            trackId={currentTrack.id}
                            hasArtwork={currentTrack.hasArtwork}
                            alt={currentTrack.album}
                            sizeClass="w-10 h-10"
                          />
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
                              {currentTrack.title}
                            </p>
                            <p className="text-[11px] text-[var(--text-secondary)] truncate mt-0.5">
                              {currentTrack.artist}
                            </p>
                          </div>
                        </div>
                        <div className="flex flex-col items-end gap-1 shrink-0">
                          <AudioFormatBadge audio={currentTrack.audio} size="xs" />
                          <span className="text-[10px] font-mono-tech uppercase text-[var(--accent)]">
                            {status.state}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center justify-between text-[10px] font-mono-tech text-[var(--text-muted)]">
                        <span>{formatDuration(clampedPosMs)}</span>
                        <span>
                          {Math.round(progressPct)}% • {formatDuration(totalDurMs)}
                        </span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-[var(--text-muted)] italic">
                    Nothing currently playing
                  </p>
                )}
              </div>

              {/* Up Next Header + FuseButton Clear (only shows upcoming tracks after currentTrack) */}
              <div className="flex items-center justify-between pt-2 border-t border-[var(--border-subtle)]">
                <button
                  type="button"
                  onClick={() => openLibraryBranch('queue')}
                  className="text-[10px] uppercase font-bold tracking-wider text-[var(--text-secondary)] hover:text-[var(--accent)] cursor-pointer transition-colors"
                >
                  Up Next ({upNextItems.length}) →
                </button>

                {(upNextItems.length > 0 || earlierItems.length > 0) && (
                  <FuseButton
                    size="sm"
                    label="Clear"
                    undoLabel="Undo"
                    doneLabel="Cleared"
                    commitOn="fuseEnd"
                    pauseOnHover={false}
                    undoWindow={2800}
                    onCommit={() => {
                      void clearQueue();
                    }}
                  />
                )}
              </div>
            </div>

            {/* Independently Scrollable Up Next + Played Earlier List */}
            <div
              data-testid="right-drawer-queue-scroll"
              className="flex-1 min-h-0 overflow-y-auto px-3.5 pt-3 pb-8 space-y-4"
            >

            {upNextItems.length === 0 ? (
              <div className="text-xs text-[var(--text-secondary)] py-8 text-center space-y-1">
                <ListMusic className="w-6 h-6 mx-auto text-[var(--text-muted)] opacity-60" />
                <p className="font-medium text-[var(--text-primary)]">
                  {currentTrack ? 'No upcoming tracks queued' : 'Queue is empty'}
                </p>
                <p>
                  {currentTrack
                    ? 'Add tracks to queue from Library or Search to line them up next.'
                    : 'Play or queue any track to see upcoming playback order here.'}
                </p>
              </div>
            ) : (
              <ul className="space-y-1.5">
                {upNextItems.map(({ track: t, origIdx, isExplicit }) => (
                  <li key={`${t.id}-${origIdx}`}>
                    <SwipeRow
                      height={52}
                      radius={10}
                      rowColor="var(--bg-surface)"
                      actions={[
                        {
                          id: 'remove',
                          label: 'Remove',
                          icon: <Trash2 className="w-3.5 h-3.5" />,
                          dismiss: true,
                          onSelect: () => void removeFromQueue(origIdx),
                        },
                      ]}
                    >
                      <div className="w-full flex items-center justify-between gap-2 min-w-0">
                        {!isTrackPlayable(t) ? (
                          <div
                            aria-disabled="true"
                            title={t.lastError ?? 'Unavailable track — skipped automatically'}
                            className="min-w-0 flex-1 text-left flex items-center gap-2 opacity-65"
                          >
                            <div className="saturate-50 shrink-0">
                              <TrackArtwork
                                trackId={t.id}
                                hasArtwork={t.hasArtwork}
                                alt={t.album}
                                sizeClass="w-8 h-8"
                              />
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs font-medium truncate flex items-center gap-1.5">
                                <span className="truncate">{t.title}</span>
                                <span className="inline-flex items-center gap-0.5 shrink-0 text-[9px] uppercase tracking-wide px-1 py-0.5 rounded bg-[var(--warning-soft)] text-[var(--warning)] font-mono-tech">
                                  <AlertTriangle className="w-2.5 h-2.5" />
                                  {formatTrackAvailabilityLabel(t.availability)}
                                </span>
                              </div>
                              <div className="text-[11px] text-[var(--text-secondary)] truncate">
                                {t.artist}
                              </div>
                            </div>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void playQueueIndex(origIdx)}
                            className="min-w-0 flex-1 text-left flex items-center gap-2 cursor-pointer"
                          >
                            <TrackArtwork
                              trackId={t.id}
                              hasArtwork={t.hasArtwork}
                              alt={t.album}
                              sizeClass="w-8 h-8"
                            />
                            <div className="min-w-0">
                              <div className="text-xs font-medium truncate flex items-center gap-1.5">
                                <span className="truncate">{t.title}</span>
                                {isExplicit && (
                                  <span className="shrink-0 text-[9px] uppercase tracking-wide px-1 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent)] font-mono-tech">
                                    Queued
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-[var(--text-secondary)] truncate">
                                {t.artist}
                              </div>
                            </div>
                          </button>
                        )}

                        <div className="flex items-center gap-1 shrink-0">
                          <span className="text-[10px] font-mono-tech text-[var(--text-muted)]">
                            {formatDuration(t.audio.durationMs)}
                          </span>
                          <FavoriteHeartButton
                            trackId={t.id}
                            title={t.title}
                            isFavorite={t.isFavorite}
                            onToggle={(id) => void toggleFavorite(id)}
                            size="xs"
                          />
                          <button
                            type="button"
                            onClick={() => void removeFromQueue(origIdx)}
                            aria-label={`Remove ${t.title} from queue`}
                            className="p-1 rounded-full text-[var(--text-muted)] hover:text-[var(--danger)] hover:bg-[var(--danger-soft)] cursor-pointer transition-colors"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    </SwipeRow>
                  </li>
                ))}
              </ul>
            )}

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
                  <ul className="space-y-1">
                    {earlierItems.map(({ track: t, origIdx }) => (
                      <li key={`earlier-${t.id}-${origIdx}`}>
                        <div className="w-full px-2 py-1.5 rounded-[var(--radius-md)] opacity-70 hover:opacity-100 hover:bg-[var(--bg-hover)] flex items-center justify-between gap-2 transition-all">
                          <button
                            type="button"
                            onClick={() => void playQueueIndex(origIdx)}
                            className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
                          >
                            <TrackArtwork
                              trackId={t.id}
                              hasArtwork={t.hasArtwork}
                              alt={t.album}
                              sizeClass="w-7 h-7"
                            />
                            <div className="min-w-0">
                              <div className="text-xs font-medium truncate">{t.title}</div>
                              <div className="text-[11px] text-[var(--text-secondary)] truncate">
                                {t.artist}
                              </div>
                            </div>
                          </button>
                          <div className="flex items-center gap-1 shrink-0">
                            <FavoriteHeartButton
                              trackId={t.id}
                              title={t.title}
                              isFavorite={t.isFavorite}
                              onToggle={(id) => void toggleFavorite(id)}
                              size="xs"
                            />
                            <span className="text-[10px] font-mono-tech text-[var(--text-muted)]">
                              {formatDuration(t.audio.durationMs)}
                            </span>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
            </div>
          </motion.div>
        )}

        {activeTab === 'track-details' && (
          <motion.div
            key="drawer-details"
            initial={isInspectMorphing ? false : { opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.14, ease: 'easeOut' }}
            className="flex-1 min-h-0 overflow-y-auto p-4 pb-8 text-sm"
          >
            {inspectedTrack ? (
              <div className="space-y-4">
                <TrackArtwork
                  trackId={inspectedTrack.id}
                  hasArtwork={inspectedTrack.hasArtwork}
                  alt={inspectedTrack.album}
                  sizeClass="w-full aspect-square rounded-[var(--radius-lg)]"
                  dataMorphTarget={inspectedTrack.id}
                />
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="font-display font-bold text-lg text-[var(--text-primary)] leading-tight">
                      {inspectedTrack.title}
                    </h3>
                    <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                      {inspectedTrack.artist} • {inspectedTrack.album}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => void toggleFavorite(inspectedTrack.id)}
                      aria-label="Favorite track"
                      className={`p-1.5 rounded-full ${
                        inspectedTrack.isFavorite
                          ? 'text-[var(--accent)]'
                          : 'text-[var(--text-secondary)]'
                      } cursor-pointer transition-colors`}
                    >
                      <Heart
                        className={`w-4 h-4 ${inspectedTrack.isFavorite ? 'fill-current' : ''}`}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingMeta((v) => !v)}
                      title="Edit Spot library metadata (does not modify audio file)"
                      aria-label="Edit Spot metadata"
                      className="p-1.5 rounded-full text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {editingMeta && (
                  <form
                    onSubmit={(e) => void handleSaveMeta(e)}
                    className="rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-elevated)] p-3 space-y-2 text-xs"
                  >
                    <p className="text-[11px] text-[var(--text-secondary)]">
                      Updates Spot&apos;s local index only; your physical audio file is untouched.
                    </p>
                    <input
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="Title"
                      className="w-full px-2.5 py-1.5 rounded border border-[var(--border-default)] bg-[var(--bg-base)]"
                    />
                    <input
                      type="text"
                      value={artist}
                      onChange={(e) => setArtist(e.target.value)}
                      placeholder="Artist"
                      className="w-full px-2.5 py-1.5 rounded border border-[var(--border-default)] bg-[var(--bg-base)]"
                    />
                    <input
                      type="text"
                      value={album}
                      onChange={(e) => setAlbum(e.target.value)}
                      placeholder="Album"
                      className="w-full px-2.5 py-1.5 rounded border border-[var(--border-default)] bg-[var(--bg-base)]"
                    />
                    <input
                      type="text"
                      value={genre}
                      onChange={(e) => setGenre(e.target.value)}
                      placeholder="Genre"
                      className="w-full px-2.5 py-1.5 rounded border border-[var(--border-default)] bg-[var(--bg-base)]"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingMeta(false)}
                        className="px-2.5 py-1 rounded border border-[var(--border-default)] cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="px-3 py-1 rounded-full bg-[var(--accent)] text-[var(--accent-foreground)] font-semibold cursor-pointer"
                      >
                        Save to Index
                      </button>
                    </div>
                  </form>
                )}

                <div className="space-y-2">
                  <AudioFormatBadge audio={inspectedTrack.audio} size="md" />
                  <AudioQualityBadge audio={inspectedTrack.audio} />
                </div>

                <dl className="text-xs space-y-2 border-t border-[var(--border-subtle)] pt-3">
                  <div className="flex justify-between gap-2">
                    <dt className="text-[var(--text-secondary)]">Extension</dt>
                    <dd className="font-mono-tech uppercase">
                      {inspectedTrack.audio.fileExtension ?? 'Unknown'}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[var(--text-secondary)]">Container</dt>
                    <dd className="font-mono-tech">{inspectedTrack.audio.container ?? 'Unknown'}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[var(--text-secondary)]">Codec</dt>
                    <dd className="font-mono-tech">{inspectedTrack.audio.codec ?? 'Unknown'}</dd>
                  </div>
                  {inspectedTrack.year && (
                    <div className="flex justify-between gap-2">
                      <dt className="text-[var(--text-secondary)]">Year</dt>
                      <dd className="font-mono-tech">{inspectedTrack.year}</dd>
                    </div>
                  )}
                  {inspectedTrack.genre && (
                    <div className="flex justify-between gap-2">
                      <dt className="text-[var(--text-secondary)]">Genre</dt>
                      <dd>{inspectedTrack.genre}</dd>
                    </div>
                  )}
                  <div className="flex justify-between gap-2">
                    <dt className="text-[var(--text-secondary)]">File Size</dt>
                    <dd className="font-mono-tech">{formatBytes(inspectedTrack.fileSizeBytes)}</dd>
                  </div>
                  <div className="space-y-1 pt-1">
                    <dt className="text-[var(--text-secondary)]">File Path</dt>
                    <dd className="font-mono-tech text-[11px] break-all text-[var(--text-primary)]/90">
                      {inspectedTrack.path}
                    </dd>
                  </div>
                </dl>

                <button
                  type="button"
                  onClick={() => void revealTrackInFolder(inspectedTrack.id)}
                  className="glass-btn w-full py-2 px-3 rounded-[var(--radius-md)] text-xs font-medium flex items-center justify-center gap-2 cursor-pointer"
                >
                  <FolderOpen className="w-3.5 h-3.5" />
                  <span>Reveal in File Manager</span>
                </button>
              </div>
            ) : (
              <div className="text-xs text-[var(--text-secondary)] py-8 text-center space-y-1">
                <p className="font-medium text-[var(--text-primary)]">No track selected</p>
                <p>Select any track in Library or Search to inspect its container, codec, and tags.</p>
              </div>
            )}
          </motion.div>
        )}

        {activeTab === 'history' && (
          <motion.div
            key="drawer-history"
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.14, ease: 'easeOut' }}
            className="flex-1 min-h-0 overflow-y-auto p-3.5 pb-8 space-y-2"
          >
            {history.length === 0 ? (
              <div className="text-xs text-[var(--text-secondary)] py-8 text-center space-y-1">
                <Clock className="w-6 h-6 mx-auto text-[var(--text-muted)] opacity-60" />
                <p className="font-medium text-[var(--text-primary)]">No recent playback</p>
                <p>Tracks you play locally will appear here.</p>
              </div>
            ) : (
              history.slice(0, 25).map((item) => (
                <div
                  key={item.id}
                  className="w-full p-2 rounded-[var(--radius-md)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] border border-[var(--border-subtle)] flex items-center justify-between gap-2 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => void playTrack(item.track)}
                    className="min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <div className="text-xs font-medium truncate">{item.track.title}</div>
                    <div className="text-[11px] text-[var(--text-secondary)] truncate">
                      {item.track.artist}
                    </div>
                  </button>
                  <div className="flex items-center gap-1 shrink-0">
                    <FavoriteHeartButton
                      trackId={item.track.id}
                      title={item.track.title}
                      isFavorite={item.track.isFavorite}
                      onToggle={(id) => void toggleFavorite(id)}
                      size="xs"
                    />
                    <AudioFormatBadge audio={item.track.audio} size="xs" />
                  </div>
                </div>
              ))
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </aside>
  );
};
