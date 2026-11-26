import React, { useMemo } from 'react';
import { Disc3, MoreHorizontal, Pause, Play, X } from 'lucide-react';
import { motion } from 'motion/react';
import { BranchedMenu, type BranchedMenuItem } from '../../components/ui/BranchedMenu';
import { TrackArtwork } from '../../components/library/TrackArtwork';
import type { AlbumSummary, TrackRow } from '../../types';

interface AlbumBranchedPanelProps {
  album: AlbumSummary;
  tracks: TrackRow[];
  currentTrackId: string | null;
  isPlaying: boolean;
  onPlayAlbum: (tracks: TrackRow[]) => void;
  onPlayOrToggleTrack: (track: TrackRow) => void;
  onOpenAlbumRadialMenu: (e: React.MouseEvent, album: AlbumSummary, tracks: TrackRow[]) => void;
  onOpenTrackRadialMenu: (e: React.MouseEvent, track: TrackRow, tracks: TrackRow[]) => void;
  onHoldTrackStart: (e: React.PointerEvent, track: TrackRow, tracks: TrackRow[]) => void;
  onHoldCancel: (e?: React.PointerEvent) => void;
  onClose: () => void;
}

function formatTotalDuration(ms?: number | null): string {
  if (!ms || ms <= 0) return '0:00';
  const totalSec = Math.floor(ms / 1000);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

/**
 * Expandable album branch card displaying the album's sorted tracks in Spot's
 * BranchedMenu tree with single-track playback, Play Album, and Circular Context Menu triggers.
 */
export const AlbumBranchedPanel: React.FC<AlbumBranchedPanelProps> = ({
  album,
  tracks,
  currentTrackId,
  isPlaying,
  onPlayAlbum,
  onPlayOrToggleTrack,
  onOpenAlbumRadialMenu,
  onOpenTrackRadialMenu,
  onHoldTrackStart,
  onHoldCancel,
  onClose,
}) => {
  const trackMap = useMemo(() => new Map(tracks.map((t) => [t.id, t])), [tracks]);

  const branchItems = useMemo<BranchedMenuItem[]>(
    () => [
      {
        value: `album:${album.album}`,
        label: `${album.album} — Tracks (${tracks.length})`,
        icon: <Disc3 className="w-4 h-4 text-[var(--accent)]" />,
        children: tracks.map((t, index) => {
          const trackIsCurrent = currentTrackId === t.id;
          const trackIsPlaying = trackIsCurrent && isPlaying;
          const num = t.trackNumber ?? index + 1;
          const ext = t.audio.codec?.toUpperCase() || t.audio.fileExtension?.toUpperCase() || '';
          return {
            value: t.id,
            label: `${num}. ${t.title}`,
            icon: trackIsPlaying ? (
              <Pause className="w-3.5 h-3.5 text-[var(--accent)]" />
            ) : (
              <Play className="w-3.5 h-3.5" />
            ),
            badge: ext ? `${ext} · ${formatTotalDuration(t.audio.durationMs)}` : formatTotalDuration(t.audio.durationMs),
          };
        }),
      },
    ],
    [album.album, tracks, currentTrackId, isPlaying]
  );

  return (
    <motion.section
      aria-label={`Tracks in ${album.album}`}
      data-testid="album-branched-panel"
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      className="glass-card p-4 sm:p-5 space-y-4 border-[var(--accent)]/35"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3.5 min-w-0">
          <TrackArtwork
            trackId={album.representativeTrackId}
            alt={album.album}
            sizeClass="w-14 h-14"
          />
          <div className="min-w-0">
            <h3 className="font-display text-lg font-bold truncate">{album.album}</h3>
            <p className="text-xs text-[var(--text-secondary)] truncate">
              {album.artist} • {tracks.length} {tracks.length === 1 ? 'track' : 'tracks'} •{' '}
              {formatTotalDuration(album.totalDurationMs)}
              {album.year ? ` • ${album.year}` : ''}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={tracks.length === 0}
            onClick={() => onPlayAlbum(tracks)}
            aria-label={`Play album ${album.album}`}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-[var(--radius-pill)] bg-[var(--accent)] text-[var(--accent-foreground)] text-xs font-semibold hover:bg-[var(--accent-hover)] disabled:opacity-40 cursor-pointer transition-colors"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>Play Album</span>
          </button>

          <button
            type="button"
            onClick={(e) => onOpenAlbumRadialMenu(e, album, tracks)}
            aria-label={`Circular actions menu for album ${album.album}`}
            title="Open Circular Menu"
            className="glass-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--radius-pill)] text-xs font-medium text-[var(--text-primary)] cursor-pointer"
          >
            <MoreHorizontal className="w-3.5 h-3.5" />
            <span>Menu</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${album.album} tracks`}
            className="p-1.5 rounded-full text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {tracks.length === 0 ? (
        <p className="text-xs text-[var(--text-secondary)] px-1">
          No indexed tracks matched this album.
        </p>
      ) : (
        <BranchedMenu
          items={branchItems}
          defaultOpen={[0]}
          value={currentTrackId ?? undefined}
          width={960}
          rowHeight={36}
          className="!max-w-full"
          onSelect={(val) => {
            const track = trackMap.get(val);
            if (track) onPlayOrToggleTrack(track);
          }}
          onItemContextMenu={(kid, e) => {
            const track = trackMap.get(kid.value);
            if (!track) return;
            e.preventDefault();
            e.stopPropagation();
            onOpenTrackRadialMenu(e, track, tracks);
          }}
          onItemPointerDown={(kid, e) => {
            const track = trackMap.get(kid.value);
            if (track) onHoldTrackStart(e, track, tracks);
          }}
          onItemPointerMove={(_, e) => onHoldCancel(e)}
          onItemPointerUp={() => onHoldCancel()}
          onItemPointerCancel={() => onHoldCancel()}
          renderItemAccessory={(kid) => {
            const track = trackMap.get(kid.value);
            if (!track) return null;
            return (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenTrackRadialMenu(e, track, tracks);
                }}
                aria-label={`Circular actions menu for ${track.title}`}
                title="Track actions (Circular Menu)"
                className="p-1.5 rounded-full text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer transition-colors"
              >
                <MoreHorizontal className="w-3.5 h-3.5" />
              </button>
            );
          }}
        />
      )}
    </motion.section>
  );
};
