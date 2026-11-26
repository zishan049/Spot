import React from 'react';
import { ArrowDown, ArrowUp, ListMusic, Play, Trash2, X } from 'lucide-react';
import { usePlaybackStore } from '../../stores/usePlaybackStore';
import { TrackArtwork } from '../../components/library/TrackArtwork';
import { AudioFormatBadge } from '../../components/badges/AudioFormatBadge';
import { SwipeRow } from '../../components/ui/SwipeRow';
import { FuseButton } from '../../components/ui/FuseButton';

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

  const totalDurMs =
    status.durationMs > 0 ? status.durationMs : currentTrack?.audio.durationMs ?? 0;
  const clampedPosMs = totalDurMs > 0 ? Math.min(status.positionMs, totalDurMs) : 0;
  const progressPct =
    currentTrack && totalDurMs > 0
      ? Math.min(100, Math.max(0, (clampedPosMs / totalDurMs) * 100))
      : 0;
  const hasClearableUpNext = currentTrack
    ? queue.some((q) => q.id !== currentTrack.id) || queue.length > 1
    : queue.length > 0;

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
          <div className="glass-card p-2 space-y-1.5">
            {queue.map((track, idx) => {
              const isCurrent = currentTrack?.id === track.id;
              return (
                <SwipeRow
                  key={`${track.id}-${idx}`}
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
                      onSelect: () => void removeFromQueue(idx),
                    },
                  ]}
                >
                  <div className="w-full flex items-center justify-between gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => void playQueueIndex(idx)}
                      className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <span className="w-5 text-xs font-mono-tech text-[var(--text-muted)] text-center shrink-0">
                        {isCurrent ? (
                          <Play className="w-3.5 h-3.5 text-[var(--accent)] inline" />
                        ) : (
                          idx + 1
                        )}
                      </span>
                      <TrackArtwork
                        trackId={track.id}
                        hasArtwork={track.hasArtwork}
                        alt={track.album}
                        sizeClass="w-9 h-9"
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-medium truncate">{track.title}</div>
                        <div className="text-xs text-[var(--text-secondary)] truncate">
                          {track.artist} • {track.album}
                        </div>
                      </div>
                    </button>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {isCurrent && (
                        <span className="text-[11px] font-mono-tech text-[var(--accent)] hidden sm:inline">
                          {formatTime(status.positionMs)} / {formatTime(totalDurMs)} ({Math.round(progressPct)}%)
                        </span>
                      )}
                      <AudioFormatBadge audio={track.audio} size="xs" />
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => void reorderQueue(idx, idx - 1)}
                        aria-label="Move up in queue"
                        className="p-1.5 rounded-full text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-30 cursor-pointer transition-colors"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === queue.length - 1}
                        onClick={() => void reorderQueue(idx, idx + 1)}
                        aria-label="Move down in queue"
                        className="p-1.5 rounded-full text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-30 cursor-pointer transition-colors"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void removeFromQueue(idx)}
                        aria-label="Remove from queue"
                        className="p-1.5 rounded-full text-[var(--text-secondary)] hover:text-[var(--danger)] hover:bg-[var(--danger-soft)] cursor-pointer transition-colors"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </SwipeRow>
              );
            })}
          </div>
        )}
      </section>

      {history.length > 0 && (
        <section className="space-y-3">
          <h3 className="font-display text-lg font-bold">Recently Played</h3>
          <div className="glass-card divide-y divide-[var(--border-subtle)]">
            {history.slice(0, 15).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => void playTrack(item.track)}
                className="w-full px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-[var(--bg-hover)] text-left cursor-pointer transition-colors"
              >
                <div className="min-w-0">
                  <div className="text-sm font-medium truncate">{item.track.title}</div>
                  <div className="text-xs text-[var(--text-secondary)] truncate">
                    {item.track.artist}
                  </div>
                </div>
                <span className="text-[11px] font-mono-tech text-[var(--text-muted)] shrink-0">
                  {item.playedAt}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
