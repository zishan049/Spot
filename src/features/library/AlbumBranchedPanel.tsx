import React, { useMemo } from 'react';
import { AlertTriangle, Disc3, MoreHorizontal, Pause, Play, User, X } from 'lucide-react';
import { motion } from 'motion/react';
import { BranchedMenu, type BranchedMenuItem } from '../../components/ui/BranchedMenu';
import { FavoriteHeartButton } from '../../components/ui/FavoriteHeartButton';
import { TrackArtwork } from '../../components/library/TrackArtwork';
import { formatTrackAvailabilityLabel, isTrackPlayable } from '../../utils/queue';
import type { TrackRow } from '../../types';

export type CollectionKind = 'album' | 'artist';

interface CollectionBranchedPanelProps {
  kind: CollectionKind;
  title: string;
  subtitle: string;
  representativeTrackId: string;
  tracks: TrackRow[];
  currentTrackId: string | null;
  isPlaying: boolean;
  onPlayCollection: (tracks: TrackRow[]) => void;
  onPlayOrToggleTrack: (track: TrackRow) => void;
  onToggleFavorite?: (trackId: string) => void;
  onOpenCollectionRadialMenu: (e: React.MouseEvent) => void;
  onOpenTrackRadialMenu: (e: React.MouseEvent, track: TrackRow) => void;
  onHoldTrackStart: (e: React.PointerEvent, track: TrackRow) => void;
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
 * Shared expandable collection branch card (used by both Album Sort and Artist Sort)
 * displaying tracks inside Spot's BranchedMenu tree with single-track playback,
 * full-collection playback, and Circular Context Menu triggers.
 */
export const CollectionBranchedPanel: React.FC<CollectionBranchedPanelProps> = ({
  kind,
  title,
  subtitle,
  representativeTrackId,
  tracks,
  currentTrackId,
  isPlaying,
  onPlayCollection,
  onPlayOrToggleTrack,
  onToggleFavorite,
  onOpenCollectionRadialMenu,
  onOpenTrackRadialMenu,
  onHoldTrackStart,
  onHoldCancel,
  onClose,
}) => {
  const trackMap = useMemo(() => new Map(tracks.map((t) => [t.id, t])), [tracks]);
  const hasPlayableTracks = useMemo(() => tracks.some(isTrackPlayable), [tracks]);
  const isAlbum = kind === 'album';
  const playActionLabel = isAlbum ? 'Play Album' : 'Play Artist';
  const playAriaLabel = isAlbum ? `Play album ${title}` : `Play artist ${title}`;
  const menuAriaLabel = isAlbum
    ? `Circular actions menu for album ${title}`
    : `Circular actions menu for artist ${title}`;

  const branchItems = useMemo<BranchedMenuItem[]>(
    () => [
      {
        value: `${kind}:${title}`,
        label: `${title} — Tracks (${tracks.length})`,
        icon: isAlbum ? (
          <Disc3 className="w-4 h-4 text-[var(--accent)]" />
        ) : (
          <User className="w-4 h-4 text-[var(--accent)]" />
        ),
        children: tracks.map((t, index) => {
          const trackPlayable = isTrackPlayable(t);
          const trackIsCurrent = currentTrackId === t.id;
          const trackIsPlaying = trackIsCurrent && isPlaying;
          const num = isAlbum ? (t.trackNumber ?? index + 1) : index + 1;
          const metaBadge = !trackPlayable
            ? formatTrackAvailabilityLabel(t.availability)
            : isAlbum
              ? t.audio.codec?.toUpperCase() || t.audio.fileExtension?.toUpperCase() || ''
              : t.album;
          return {
            value: t.id,
            label: `${num}. ${t.title}`,
            disabled: !trackPlayable,
            icon: !trackPlayable ? (
              <AlertTriangle className="w-3.5 h-3.5 text-[var(--warning)]" />
            ) : trackIsPlaying ? (
              <Pause className="w-3.5 h-3.5 text-[var(--accent)]" />
            ) : (
              <Play className="w-3.5 h-3.5" />
            ),
            badge: metaBadge
              ? `${metaBadge} · ${formatTotalDuration(t.audio.durationMs)}`
              : formatTotalDuration(t.audio.durationMs),
          };
        }),
      },
    ],
    [kind, isAlbum, title, tracks, currentTrackId, isPlaying]
  );

  return (
    <motion.section
      aria-label={`Tracks in ${title}`}
      data-testid={isAlbum ? 'album-branched-panel' : 'artist-branched-panel'}
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      className="glass-card p-4 sm:p-5 space-y-4 border-[var(--accent)]/35"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3.5 min-w-0">
          <TrackArtwork
            trackId={representativeTrackId}
            hasArtwork={tracks.some((t) => t.hasArtwork)}
            alt={title}
            sizeClass="w-14 h-14"
          />
          <div className="min-w-0">
            <h3 className="font-display text-lg font-bold truncate">{title}</h3>
            <p className="text-xs text-[var(--text-secondary)] truncate">{subtitle}</p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={!hasPlayableTracks}
            onClick={() => onPlayCollection(tracks)}
            aria-label={playAriaLabel}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-[var(--radius-pill)] bg-[var(--accent)] text-[var(--accent-foreground)] text-xs font-semibold hover:bg-[var(--accent-hover)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>{playActionLabel}</span>
          </button>

          <button
            type="button"
            onClick={onOpenCollectionRadialMenu}
            aria-label={menuAriaLabel}
            title="Open Circular Menu"
            className="glass-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--radius-pill)] text-xs font-medium text-[var(--text-primary)] cursor-pointer"
          >
            <MoreHorizontal className="w-3.5 h-3.5" />
            <span>Menu</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${title} tracks`}
            className="p-1.5 rounded-full text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {tracks.length === 0 ? (
        <p className="text-xs text-[var(--text-secondary)] px-1">
          No indexed tracks matched this {kind}.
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
            if (track && isTrackPlayable(track)) onPlayOrToggleTrack(track);
          }}
          onItemContextMenu={(kid, e) => {
            const track = trackMap.get(kid.value);
            if (!track) return;
            e.preventDefault();
            e.stopPropagation();
            onOpenTrackRadialMenu(e, track);
          }}
          onItemPointerDown={(kid, e) => {
            const track = trackMap.get(kid.value);
            if (track) onHoldTrackStart(e, track);
          }}
          onItemPointerMove={(_, e) => onHoldCancel(e)}
          onItemPointerUp={() => onHoldCancel()}
          onItemPointerCancel={() => onHoldCancel()}
          renderItemAccessory={(kid) => {
            const track = trackMap.get(kid.value);
            if (!track) return null;
            return (
              <div className="flex items-center gap-0.5 shrink-0">
                <FavoriteHeartButton
                  trackId={track.id}
                  title={track.title}
                  isFavorite={track.isFavorite}
                  onToggle={onToggleFavorite}
                  size="sm"
                />
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenTrackRadialMenu(e, track);
                  }}
                  aria-label={`Circular actions menu for ${track.title}`}
                  title="Track actions (Circular Menu)"
                  className="p-1.5 rounded-full text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer transition-colors"
                >
                  <MoreHorizontal className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          }}
        />
      )}
    </motion.section>
  );
};
