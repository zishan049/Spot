import React, { useState } from 'react';
import { AlertTriangle, ArrowDown, ArrowUp, ChevronDown, ChevronRight, ListMusic, Play, Trash2, X } from 'lucide-react';
import { usePlaybackStore } from '../../stores/usePlaybackStore';
import {
  formatTrackAvailabilityLabel,
  isTrackPlayable,
  partitionQueue,
  type QueueEntryItem,
} from '../../utils/queue';
import { TrackArtwork } from '../../components/library/TrackArtwork';
import { AudioFormatBadge } from '../../components/badges/AudioFormatBadge';
import { SwipeRow } from '../../components/ui/SwipeRow';
import { FuseButton } from '../../components/ui/FuseButton';
import { FavoriteHeartButton } from '../../components/ui/FavoriteHeartButton';

function formatTime(ms?: number | null): string {
  if (!ms || ms <= 0) return '0:00';
  const totalSec = Math.floor(ms / 1000);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export const QueueView: React.FC = () => {
  const {
    queue,
    currentTrack,
    status,
    history,
    playQueueIndex,
    reorderQueue,
    removeFromQueue,
    clearQueue,
    playTrack,
  } = usePlaybackStore();

  const [showEarlier, setShowEarlier] = useState(false);

  const totalDurMs =
    status.durationMs > 0 ? status.durationMs : currentTrack?.audio.durationMs ?? 0;
  const clampedPosMs = totalDurMs > 0 ? Math.min(status.positionMs, totalDurMs) : 0;
  const progressPct =
    currentTrack && totalDurMs > 0
      ? Math.min(100, Math.max(0, (clampedPosMs / totalDurMs) * 100))
      : 0;

  const { currentItem, earlierItems, upNextItems } = partitionQueue(
    queue,
    currentTrack?.id ?? null,
    status.queueIndex,
    status.explicitQueueIndices
  );
  const upNextMinIdx = upNextItems[0]?.origIdx ?? 0;
  const hasClearableUpNext =
    upNextItems.length > 0 || earlierItems.length > 0 || (!currentTrack && queue.length > 0);

  const renderQueueSwipeRow = (
    entry: QueueEntryItem,
    opts?: { active?: boolean; reorderable?: boolean; dimmed?: boolean; displayNumber?: number }
  ) => {
    const isCurrent = Boolean(opts?.active);
    const { track, origIdx, isExplicit } = entry;
    const isUnavailable = !isTrackPlayable(track);
    return (
      <SwipeRow
        key={`${track.id}-${origIdx}`}
        height={56}
        radius={12}
        rowColor="var(--bg-surface)"
        progressPercent={isCurrent ? progressPct : undefined}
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
        <div
          className={`w-full flex items-center justify-between gap-3 min-w-0 ${
            opts?.dimmed || isUnavailable ? 'opacity-70' : ''
          }`}
        >
          {isUnavailable ? (
            <div
              aria-disabled="true"
              title={track.lastError ?? 'Unavailable in queue — will be skipped automatically'}
              className="flex items-center gap-3 min-w-0 flex-1 text-left"
            >
              <span className="w-5 text-xs font-mono-tech text-[var(--warning)] text-center shrink-0">
                <AlertTriangle className="w-3.5 h-3.5 inline" />
              </span>
              <div className="opacity-60 saturate-50 shrink-0">
                <TrackArtwork
                  trackId={track.id}
                  hasArtwork={track.hasArtwork}
                  alt={track.album}
                  sizeClass="w-9 h-9"
                />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-medium truncate flex items-center gap-1.5">
                  <span className="truncate opacity-65">{track.title}</span>
                  <span className="shrink-0 text-[9px] uppercase tracking-wide px-1.5 py-0.5 rounded bg-[var(--warning-soft)] text-[var(--warning)] font-mono-tech">
                    {formatTrackAvailabilityLabel(track.availability)}
                  </span>
                </div>
                <div className="text-xs text-[var(--text-secondary)] truncate">
                  {track.artist} • {track.album}
                </div>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => void playQueueIndex(origIdx)}
              className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
            >
              <span className="w-5 text-xs font-mono-tech text-[var(--text-muted)] text-center shrink-0">
                {isCurrent ? (
                  <Play className="w-3.5 h-3.5 text-[var(--accent)] inline" />
                ) : (
                  opts?.displayNumber ?? origIdx + 1
                )}
              </span>
              <TrackArtwork
                trackId={track.id}
                hasArtwork={track.hasArtwork}
                alt={track.album}
                sizeClass="w-9 h-9"
              />
              <div className="min-w-0">
                <div className="text-sm font-medium truncate flex items-center gap-1.5">
                  <span className="truncate">{track.title}</span>
                  {isExplicit && !isCurrent && (
                    <span className="shrink-0 text-[9px] uppercase tracking-wide px-1.5 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent)] font-mono-tech">
                      Queued
                    </span>
                  )}
                </div>
                <div className="text-xs text-[var(--text-secondary)] truncate">
                  {track.artist} • {track.album}
                </div>
              </div>
            </button>
          )}

          <div className="flex items-center gap-1.5 shrink-0">
            {isCurrent && (
              <span className="text-[11px] font-mono-tech text-[var(--accent)] hidden sm:inline">
                {formatTime(status.positionMs)} / {formatTime(totalDurMs)} ({Math.round(progressPct)}%)
              </span>
            )}
            <AudioFormatBadge audio={track.audio} size="xs" />
            <FavoriteHeartButton
              trackId={track.id}
              title={track.title}
              isFavorite={track.isFavorite}
              size="sm"
            />
            {opts?.reorderable && (
              <>
                <button
                  type="button"
                  disabled={origIdx <= upNextMinIdx}
                  onClick={() => void reorderQueue(origIdx, origIdx - 1)}
                  aria-label="Move up in queue"
                  className="p-1.5 rounded-full text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-30 cursor-pointer transition-colors"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={origIdx >= queue.length - 1}
                  onClick={() => void reorderQueue(origIdx, origIdx + 1)}
                  aria-label="Move down in queue"
                  className="p-1.5 rounded-full text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-30 cursor-pointer transition-colors"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => void removeFromQueue(origIdx)}
              aria-label="Remove from queue"
              className="p-1.5 rounded-full text-[var(--text-secondary)] hover:text-[var(--danger)] hover:bg-[var(--danger-soft)] cursor-pointer transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </SwipeRow>
    );
  };

  return (
    <div className="w-full space-y-8">
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold">Playback Queue</h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Queue order lives inside Library and persists across restarts. Swipe rows left to remove.
            </p>
          </div>
          {hasClearableUpNext && (
            <FuseButton
              size="sm"
              label={currentTrack ? 'Clear Up Next' : 'Clear Queue'}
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

        {queue.length === 0 ? (
          <div className="glass-card border-dashed p-10 text-center space-y-2">
            <ListMusic className="w-8 h-8 mx-auto text-[var(--text-muted)]" />
            <p className="text-sm font-semibold">Queue is empty</p>
            <p className="text-xs text-[var(--text-secondary)]">
              Play or queue any track from Home, Quick Search, or Library.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {currentItem && (
              <div className="space-y-1.5">
                <div className="px-1 text-[11px] uppercase font-bold tracking-wider text-[var(--text-muted)]">
                  Now Playing
                </div>
                <div className="glass-card p-2">
                  {renderQueueSwipeRow(currentItem, { active: true })}
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <div className="px-1 text-[11px] uppercase font-bold tracking-wider text-[var(--text-secondary)]">
                Up Next ({upNextItems.length})
              </div>
              {upNextItems.length === 0 ? (
                <div className="glass-card border-dashed p-6 text-center text-xs text-[var(--text-secondary)]">
                  No upcoming tracks queued. Add tracks from Library or Search to line them up next.
                </div>
              ) : (
                <div className="glass-card p-2 space-y-1.5">
                  {upNextItems.map((entry, idx) =>
                    renderQueueSwipeRow(entry, { reorderable: true, displayNumber: idx + 1 })
                  )}
                </div>
              )}
            </div>

            {earlierItems.length > 0 && (
              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={() => setShowEarlier((v) => !v)}
                  aria-expanded={showEarlier}
                  className="px-1 flex items-center gap-2 text-[11px] uppercase font-bold tracking-wider text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
                >
                  <span>Played Earlier ({earlierItems.length})</span>
                  {showEarlier ? (
                    <ChevronDown className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5" />
                  )}
                </button>
                {showEarlier && (
                  <div className="glass-card p-2 space-y-1.5">
                    {earlierItems.map((entry, idx) =>
                      renderQueueSwipeRow(entry, { dimmed: true, displayNumber: idx + 1 })
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </section>

      {history.length > 0 && (
        <section className="space-y-3">
          <h3 className="font-display text-lg font-bold">Recently Played</h3>
          <div className="glass-card divide-y divide-[var(--border-subtle)]">
            {history.slice(0, 15).map((item) => (
              <div
                key={item.id}
                className="w-full px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-[var(--bg-hover)] transition-colors"
              >
                <button
                  type="button"
                  onClick={() => void playTrack(item.track)}
                  className="min-w-0 flex-1 text-left cursor-pointer"
                >
                  <div className="text-sm font-medium truncate">{item.track.title}</div>
                  <div className="text-xs text-[var(--text-secondary)] truncate">
                    {item.track.artist}
                  </div>
                </button>
                <div className="flex items-center gap-2 shrink-0">
                  <FavoriteHeartButton
                    trackId={item.track.id}
                    title={item.track.title}
                    isFavorite={item.track.isFavorite}
                    size="xs"
                  />
                  <span className="text-[11px] font-mono-tech text-[var(--text-muted)]">
                    {item.playedAt}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
