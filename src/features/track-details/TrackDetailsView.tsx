import React from 'react';
import { Disc3, FolderOpen } from 'lucide-react';
import { useAppStore } from '../../stores/useAppStore';
import { useLibraryStore } from '../../stores/useLibraryStore';
import { usePlaybackStore } from '../../stores/usePlaybackStore';
import { AudioFormatBadge } from '../../components/badges/AudioFormatBadge';
import { AudioQualityBadge } from '../../components/badges/AudioQualityBadge';
import { TrackArtwork } from '../../components/library/TrackArtwork';

export const TrackDetailsView: React.FC = () => {
  const { selectedTrackId, navigate } = useAppStore();
  const { tracks, revealTrackInFolder } = useLibraryStore();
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
          Select any track in Library or Search to inspect its metadata, container, codec, and
          technical properties.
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

  return (
    <div className="max-w-4xl space-y-6">
      <div className="glass-card p-6 flex flex-wrap gap-6 items-start">
        <TrackArtwork
          trackId={track.id}
          hasArtwork={track.hasArtwork}
          alt={track.album}
          sizeClass="w-40 h-40 rounded-[var(--radius-lg)]"
        />
        <div className="flex-1 min-w-[220px] space-y-3">
          <h2 className="font-display text-2xl font-bold">{track.title}</h2>
          <p className="text-sm text-[var(--text-secondary)]">
            {track.artist} • {track.album}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <AudioFormatBadge audio={track.audio} size="md" />
            <AudioQualityBadge audio={track.audio} />
          </div>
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
