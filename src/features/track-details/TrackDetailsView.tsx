import React from 'react';
import { AlertTriangle, Disc3, FolderOpen, FolderSearch, Trash2 } from 'lucide-react';
import { useAppStore } from '../../stores/useAppStore';
import { useLibraryStore } from '../../stores/useLibraryStore';
import { usePlaybackStore } from '../../stores/usePlaybackStore';
import { formatTrackAvailabilityLabel, isTrackPlayable } from '../../utils/queue';
import { AudioFormatBadge } from '../../components/badges/AudioFormatBadge';
import { AudioQualityBadge } from '../../components/badges/AudioQualityBadge';
import { TrackArtwork } from '../../components/library/TrackArtwork';

export const TrackDetailsView: React.FC = () => {
  const { selectedTrackId, navigate } = useAppStore();
  const { tracks, revealTrackInFolder, relocateTrackFile, removeTrackFromIndex } = useLibraryStore();
  const { currentTrack } = usePlaybackStore();

  const track = selectedTrackId
    ? tracks.find((t) => t.id === selectedTrackId) ??
      (currentTrack?.id === selectedTrackId ? currentTrack : null)
    : currentTrack;

  if (!track) {
    return (
      <div className="max-w-3xl glass-card p-8 space-y-3">
        <Disc3 className="w-8 h-8 text-[var(--text-muted)]" />
        <h2 className="font-display text-xl font-bold">Track Details</h2>
        <p className="text-sm text-[var(--text-secondary)]">
          Pick any song in Library or Search to view its details, lyrics, and audio info.
        </p>
        <button
          type="button"
          onClick={() => navigate('library')}
          className="px-4 py-2 rounded-[var(--radius-pill)] bg-[var(--accent)] text-[var(--accent-foreground)] text-xs font-semibold cursor-pointer"
        >
          Open Library
        </button>
      </div>
    );
  }

  const isUnavailable = !isTrackPlayable(track);

  return (
    <div className="max-w-4xl space-y-6">
      <div className="glass-card p-6 flex flex-wrap gap-6 items-start">
        <TrackArtwork
          trackId={track.id}
          hasArtwork={track.hasArtwork}
          alt={track.album}
          sizeClass="w-40 h-40 rounded-[var(--radius-lg)]"
          dataMorphTarget={track.id}
        />
        <div className="flex-1 min-w-[220px] space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-2xl font-bold">{track.title}</h2>
            {isUnavailable && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-[var(--radius-pill)] bg-[var(--warning-soft)] text-[var(--warning)] text-xs font-semibold">
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>{formatTrackAvailabilityLabel(track.availability)}</span>
              </span>
            )}
          </div>
          <p className="text-sm text-[var(--text-secondary)]">
            {track.artist} • {track.album}
          </p>
          {isUnavailable && (
            <p className="text-xs text-[var(--text-secondary)]">
              {track.lastError ?? `File not found at ${track.path}`}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <AudioFormatBadge audio={track.audio} size="md" />
            <AudioQualityBadge audio={track.audio} />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {isUnavailable && (
              <>
                <button
                  type="button"
                  onClick={() => void relocateTrackFile(track.id)}
                  className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-[var(--radius-pill)] bg-[var(--accent)] text-[var(--accent-foreground)] spot-cta-primary text-xs font-semibold cursor-pointer"
                >
                  <FolderSearch className="w-3.5 h-3.5" />
                  <span>Locate File</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void removeTrackFromIndex(track.id);
                    navigate('library');
                  }}
                  className="glass-btn inline-flex items-center gap-2 px-3 py-1.5 rounded-[var(--radius-pill)] text-xs font-medium text-[var(--danger)] cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Remove from Index</span>
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => void revealTrackInFolder(track.id)}
              className="glass-btn inline-flex items-center gap-2 px-3 py-1.5 rounded-[var(--radius-pill)] text-xs font-medium cursor-pointer"
            >
              <FolderOpen className="w-3.5 h-3.5" />
              <span>Reveal in File Manager</span>
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <section className="glass-card p-5 space-y-2">
          <h3 className="font-display text-base font-bold">Lyrics</h3>
          {track.lyrics ? (
            <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed">
              {track.lyrics}
            </pre>
          ) : (
            <p className="text-xs text-[var(--text-secondary)]">No local lyrics found.</p>
          )}
        </section>

        <section className="glass-card p-5 space-y-2">
          <h3 className="font-display text-base font-bold">Credits</h3>
          {track.credits ? (
            <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed">
              {track.credits}
            </pre>
          ) : (
            <p className="text-xs text-[var(--text-secondary)]">
              No local credits metadata found in this file.
            </p>
          )}
        </section>
      </div>
    </div>
  );
};
