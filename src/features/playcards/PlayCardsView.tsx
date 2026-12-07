import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Copy,
  Disc3,
  Edit3,
  FolderSearch,
  ListPlus,
  Play,
  Plus,
  Shuffle,
  Trash2,
  X,
} from 'lucide-react';
import { useLibraryStore } from '../../stores/useLibraryStore';
import { usePlayCardsStore } from '../../stores/usePlayCardsStore';
import { usePlaybackStore } from '../../stores/usePlaybackStore';
import {
  buildContextQueueFromTrack,
  formatTrackAvailabilityLabel,
  isTrackPlayable,
} from '../../utils/queue';
import { TrackArtwork } from '../../components/library/TrackArtwork';
import { AudioFormatBadge } from '../../components/badges/AudioFormatBadge';
import { FavoriteHeartButton } from '../../components/ui/FavoriteHeartButton';
import { ErrorBanner } from '../../components/feedback/ErrorBanner';

function formatTotalDuration(ms: number): string {
  const totalMin = Math.floor(ms / 60000);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export const PlayCardsView: React.FC = () => {
  const {
    playcards,
    selectedId,
    selectedTracks,
    error,
    selectPlayCard,
    createPlayCard,
    updatePlayCard,
    duplicatePlayCard,
    deletePlayCard,
    removeTrackAt,
    reorderTrack,
    clearError,
  } = usePlayCardsStore();
  const { playTrack, addToQueue, setRepeatMode, status } = usePlaybackStore();

  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');

  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const selected = playcards.find((p) => p.id === selectedId) ?? null;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    await createPlayCard(newName.trim(), newDesc.trim() || undefined);
    setNewName('');
    setNewDesc('');
    setShowCreate(false);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !editName.trim()) return;
    await updatePlayCard(
      selected.id,
      editName.trim(),
      editDesc.trim() || undefined,
      selected.artworkMode
    );
    setEditing(false);
  };

  const relocateTrackFile = useLibraryStore((s) => s.relocateTrackFile);
  const playableTracks = selectedTracks.filter(isTrackPlayable);

  const playAll = async (shuffle: boolean) => {
    if (playableTracks.length === 0) return;
    if (shuffle && !status.shuffle) {
      const first = playableTracks[Math.floor(Math.random() * playableTracks.length)];
      await playTrack(first, playableTracks);
    } else {
      await playTrack(playableTracks[0], playableTracks);
    }
    if (shuffle) {
      await setRepeatMode(status.repeatMode);
    }
  };

  const queueAll = async () => {
    for (const t of playableTracks) {
      await addToQueue(t, false);
    }
  };

  return (
    <div className="h-full flex flex-col gap-5 min-h-0">
      <div className="flex flex-wrap items-center justify-between gap-4 shrink-0">
        <div>
          <h2 className="font-display text-2xl font-bold">PlayCards</h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Ordered local collections stored in Spot&apos;s database. Deleting a PlayCard never
            deletes your audio files.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreate((v) => !v)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-[var(--radius-pill)] bg-[var(--accent)] text-[var(--accent-foreground)] spot-cta-primary text-sm font-semibold hover:bg-[var(--accent-hover)] cursor-pointer transition-transform active:scale-[0.97]"
        >
          <Plus className="w-4 h-4" />
          <span>New PlayCard</span>
        </button>
      </div>

      {error && <ErrorBanner error={error} onDismiss={clearError} />}

      {showCreate && (
        <form
          onSubmit={(e) => void handleCreate(e)}
          className="glass-card p-4 flex flex-wrap items-end gap-3 shrink-0"
        >
          <div className="flex-1 min-w-[200px] space-y-1">
            <label className="text-xs font-medium text-[var(--text-secondary)]">Name</label>
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. Late Night Lossless"
              autoFocus
              className="w-full px-3 py-2 rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-base)] text-sm"
            />
          </div>
          <div className="flex-1 min-w-[220px] space-y-1">
            <label className="text-xs font-medium text-[var(--text-secondary)]">
              Description (optional)
            </label>
            <input
              type="text"
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="Notes about this collection"
              className="w-full px-3 py-2 rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-base)] text-sm"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="px-3 py-2 rounded-[var(--radius-sm)] border border-[var(--border-default)] text-xs cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!newName.trim()}
              className="px-4 py-2 rounded-[var(--radius-pill)] bg-[var(--accent)] text-[var(--accent-foreground)] text-xs font-semibold disabled:opacity-40 cursor-pointer"
            >
              Create
            </button>
          </div>
        </form>
      )}

      {playcards.length === 0 ? (
        <div className="glass-card border-dashed p-12 text-center space-y-3">
          <Disc3 className="w-10 h-10 mx-auto text-[var(--text-muted)]" />
          <h3 className="font-display text-lg font-bold">No PlayCards yet</h3>
          <p className="text-sm text-[var(--text-secondary)] max-w-md mx-auto">
            Create a PlayCard to curate ordered playlists from your local library without copying
            or moving files.
          </p>
        </div>
      ) : (
        <div className="flex-1 grid grid-cols-1 md:grid-cols-[260px_1fr] gap-5 min-h-0">
          {/* PlayCards List */}
          <div className="overflow-y-auto space-y-2 pr-1">
            {playcards.map((pc) => {
              const active = pc.id === selectedId;
              return (
                <button
                  key={pc.id}
                  type="button"
                  onClick={() => {
                    setEditing(false);
                    setConfirmDelete(false);
                    void selectPlayCard(pc.id);
                  }}
                  className={`w-full p-3 rounded-[var(--radius-md)] text-left transition-colors cursor-pointer ${
                    active
                      ? 'border border-[var(--accent)] bg-[var(--bg-active)]'
                      : 'glass-card glass-card-interactive'
                  }`}
                >
                  <div className="font-semibold text-sm truncate">{pc.name}</div>
                  <div className="text-xs text-[var(--text-secondary)] mt-0.5">
                    {pc.trackCount} tracks • {formatTotalDuration(pc.totalDurationMs)}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Selected PlayCard Detail */}
          {selected ? (
            <div className="glass-card flex flex-col overflow-hidden min-h-0">
              <div className="p-5 border-b border-[var(--border-subtle)] space-y-4 shrink-0">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex items-center gap-4 min-w-0">
                    {/* 4-cover automatic collage */}
                    <div className="w-20 h-20 rounded-[var(--radius-md)] overflow-hidden border border-[var(--border-subtle)] bg-[var(--bg-elevated)] grid grid-cols-2 grid-rows-2 shrink-0">
                      {selectedTracks.length > 0 ? (
                        [0, 1, 2, 3].map((slot) => {
                          const t = selectedTracks[slot] ?? selectedTracks[0];
                          return (
                            <TrackArtwork
                              key={`${t.id}-${slot}`}
                              trackId={t.id}
                              hasArtwork={t.hasArtwork}
                              alt={t.album}
                              sizeClass="w-full h-full rounded-none border-0"
                            />
                          );
                        })
                      ) : (
                        <div className="col-span-2 row-span-2 flex items-center justify-center">
                          <Disc3 className="w-8 h-8 text-[var(--text-muted)]" />
                        </div>
                      )}
                    </div>

                    <div className="min-w-0">
                      <h3 className="font-display text-2xl font-bold truncate">{selected.name}</h3>
                      {selected.description && (
                        <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                          {selected.description}
                        </p>
                      )}
                      <p className="text-xs text-[var(--text-muted)] mt-1">
                        {selectedTracks.length} tracks •{' '}
                        {formatTotalDuration(selected.totalDurationMs)}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={playableTracks.length === 0}
                      onClick={() => void playAll(false)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[var(--radius-pill)] bg-[var(--accent)] text-[var(--accent-foreground)] text-xs font-semibold disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>Play</span>
                    </button>
                    <button
                      type="button"
                      disabled={playableTracks.length === 0}
                      onClick={() => void playAll(true)}
                      className="glass-btn inline-flex items-center gap-1.5 px-3 py-2 rounded-[var(--radius-pill)] text-xs font-medium disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                    >
                      <Shuffle className="w-3.5 h-3.5" />
                      <span>Shuffle</span>
                    </button>
                    <button
                      type="button"
                      disabled={playableTracks.length === 0}
                      onClick={() => void queueAll()}
                      title="Add available tracks to Queue"
                      className="glass-btn p-2 rounded-[var(--radius-pill)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                    >
                      <ListPlus className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditName(selected.name);
                        setEditDesc(selected.description ?? '');
                        setEditing((v) => !v);
                      }}
                      title="Edit PlayCard"
                      className="glass-btn p-2 rounded-[var(--radius-pill)] cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void duplicatePlayCard(selected.id)}
                      title="Duplicate PlayCard"
                      className="glass-btn p-2 rounded-[var(--radius-pill)] cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete((v) => !v)}
                      title="Delete PlayCard"
                      className="glass-btn p-2 rounded-[var(--radius-pill)] text-[var(--text-secondary)] hover:text-[var(--danger)] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {editing && (
                  <form
                    onSubmit={(e) => void handleSaveEdit(e)}
                    className="rounded-[var(--radius-md)] bg-[var(--bg-elevated)] p-3 flex flex-wrap gap-2 items-center text-xs"
                  >
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="px-2.5 py-1.5 rounded border border-[var(--border-default)] bg-[var(--bg-base)] flex-1"
                    />
                    <input
                      type="text"
                      value={editDesc}
                      onChange={(e) => setEditDesc(e.target.value)}
                      placeholder="Description"
                      className="px-2.5 py-1.5 rounded border border-[var(--border-default)] bg-[var(--bg-base)] flex-1"
                    />
                    <button
                      type="submit"
                      className="px-3 py-1.5 rounded bg-[var(--accent)] text-[var(--accent-foreground)] font-semibold cursor-pointer"
                    >
                      Save
                    </button>
                  </form>
                )}

                {confirmDelete && (
                  <div className="rounded-[var(--radius-md)] border border-[var(--danger)]/40 bg-[var(--danger-soft)] p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span>
                      Delete PlayCard <strong>{selected.name}</strong>? This removes the PlayCard,
                      not the music files inside it.
                    </span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(false)}
                        className="px-2.5 py-1 rounded border border-[var(--border-default)] bg-[var(--bg-surface)] cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmDelete(false);
                          void deletePlayCard(selected.id);
                        }}
                        className="px-2.5 py-1 rounded bg-[var(--danger)] text-white font-semibold cursor-pointer"
                      >
                        Delete PlayCard
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex-1 overflow-y-auto divide-y divide-[var(--border-subtle)]">
                {selectedTracks.length === 0 ? (
                  <div className="p-10 text-center text-xs text-[var(--text-secondary)]">
                    This PlayCard has no tracks yet. Right-click any track in Library or Search to
                    add it here.
                  </div>
                ) : (
                  selectedTracks.map((track, idx) => {
                    const isUnavailable = !isTrackPlayable(track);
                    return (
                      <div
                        key={`${track.id}-${idx}`}
                        className="px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-[var(--bg-hover)]"
                      >
                        {isUnavailable ? (
                          <div
                            aria-disabled="true"
                            title={track.lastError ?? 'Track file is unavailable'}
                            className="flex items-center gap-3 min-w-0 flex-1 text-left"
                          >
                            <span className="w-5 text-xs font-mono-tech text-[var(--text-muted)] text-center">
                              {idx + 1}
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
                                <span className="opacity-60 truncate">{track.title}</span>
                                <span className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded bg-[var(--warning-soft)] text-[var(--warning)] shrink-0">
                                  <AlertTriangle className="w-3 h-3 shrink-0" />
                                  {formatTrackAvailabilityLabel(track.availability)}
                                </span>
                              </div>
                              <div className="text-xs text-[var(--text-secondary)] truncate opacity-75">
                                {track.artist} • {track.album}
                              </div>
                            </div>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              void playTrack(
                                track,
                                buildContextQueueFromTrack(selectedTracks, track)
                              )
                            }
                            className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                          >
                            <span className="w-5 text-xs font-mono-tech text-[var(--text-muted)] text-center">
                              {idx + 1}
                            </span>
                            <TrackArtwork
                              trackId={track.id}
                              hasArtwork={track.hasArtwork}
                              alt={track.album}
                              sizeClass="w-9 h-9"
                            />
                            <div className="min-w-0">
                              <div className="text-sm font-medium truncate flex items-center gap-1.5">
                                <span>{track.title}</span>
                              </div>
                              <div className="text-xs text-[var(--text-secondary)] truncate">
                                {track.artist} • {track.album}
                              </div>
                            </div>
                          </button>
                        )}

                        <div className="flex items-center gap-1.5 shrink-0">
                          {isUnavailable && (
                            <button
                              type="button"
                              onClick={() => void relocateTrackFile(track.id)}
                              title="Locate moved file"
                              aria-label={`Locate ${track.title}`}
                              className="glass-btn inline-flex items-center gap-1 px-2 py-1 rounded-[var(--radius-pill)] text-[11px] font-medium cursor-pointer"
                            >
                              <FolderSearch className="w-3 h-3 text-[var(--accent)]" />
                              <span>Locate</span>
                            </button>
                          )}
                        <AudioFormatBadge audio={track.audio} size="xs" />
                        <FavoriteHeartButton
                          trackId={track.id}
                          title={track.title}
                          isFavorite={track.isFavorite}
                          size="xs"
                        />
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => void reorderTrack(selected.id, idx, idx - 1)}
                          aria-label="Move track up"
                          className="p-1 rounded text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === selectedTracks.length - 1}
                          onClick={() => void reorderTrack(selected.id, idx, idx + 1)}
                          aria-label="Move track down"
                          className="p-1 rounded text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void removeTrackAt(selected.id, idx)}
                          aria-label="Remove track from PlayCard"
                          className="p-1 rounded text-[var(--text-secondary)] hover:text-[var(--danger)] cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    );
                  })
                )}
              </div>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
};
