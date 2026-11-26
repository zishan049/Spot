import React, { memo, useEffect } from 'react';
import { Disc3 } from 'lucide-react';
import { clsx } from 'clsx';
import { useLibraryStore } from '../../stores/useLibraryStore';

interface TrackArtworkProps {
  trackId: string;
  hasArtwork?: boolean;
  alt: string;
  sizeClass?: string;
  className?: string;
}

export const TrackArtwork: React.FC<TrackArtworkProps> = memo(({
  trackId,
  hasArtwork = true,
  alt,
  sizeClass = 'w-10 h-10',
  className,
}) => {
  const artworkUrl = useLibraryStore((s) => s.artworkUrls[trackId]);
  const ensureArtwork = useLibraryStore((s) => s.ensureArtwork);

  useEffect(() => {
    if (hasArtwork && artworkUrl === undefined) {
      void ensureArtwork(trackId);
    }
  }, [trackId, hasArtwork, artworkUrl, ensureArtwork]);

  return (
    <div
      className={clsx(
        'rounded-[var(--radius-sm)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)] overflow-hidden flex items-center justify-center shrink-0',
        sizeClass,
        className
      )}
    >
      {artworkUrl ? (
        <img
          src={artworkUrl}
          alt={alt}
          loading="lazy"
          decoding="async"
          className="w-full h-full object-cover"
        />
      ) : (
        <Disc3 className="w-1/2 h-1/2 text-[var(--text-muted)]" />
      )}
    </div>
  );
});

TrackArtwork.displayName = 'TrackArtwork';
