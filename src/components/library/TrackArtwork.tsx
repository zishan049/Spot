import React, { memo, useEffect, useRef } from 'react';
import { Disc3 } from 'lucide-react';
import { clsx } from 'clsx';
import { useLibraryStore } from '../../stores/useLibraryStore';
import { useSettingsStore } from '../../stores/useSettingsStore';
import { useCrossfadeMedia } from '../../utils/useCrossfadeMedia';

interface TrackArtworkProps {
  trackId: string;
  hasArtwork?: boolean;
  alt: string;
  sizeClass?: string;
  className?: string;
  smoothTransition?: boolean;
  dataMorphSource?: string;
  dataMorphTarget?: string;
}

const ARTWORK_CROSSFADE_MS = 460;

const StaticTrackArtwork: React.FC<Omit<TrackArtworkProps, 'smoothTransition'>> = memo(({
  trackId,
  hasArtwork = true,
  alt,
  sizeClass = 'w-10 h-10',
  className,
  dataMorphSource,
  dataMorphTarget,
}) => {
  const artworkUrl = useLibraryStore((s) => s.artworkThumbUrls[trackId] ?? s.artworkUrls[trackId]);
  const ensureArtwork = useLibraryStore((s) => s.ensureArtwork);

  useEffect(() => {
    if (hasArtwork && artworkUrl === undefined) {
      void ensureArtwork(trackId);
    }
  }, [trackId, hasArtwork, artworkUrl, ensureArtwork]);

  return (
    <div
      data-morph-source={dataMorphSource}
      data-morph-target={dataMorphTarget}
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
          loading="eager"
          decoding="async"
          className="w-full h-full object-cover"
        />
      ) : (
        <Disc3 className="w-1/2 h-1/2 text-[var(--text-muted)]" />
      )}
    </div>
  );
});

StaticTrackArtwork.displayName = 'StaticTrackArtwork';

const AnimatedTrackArtwork: React.FC<Omit<TrackArtworkProps, 'smoothTransition'>> = memo(({
  trackId,
  hasArtwork = true,
  alt,
  sizeClass = 'w-10 h-10',
  className,
}) => {
  const artworkUrl = useLibraryStore((s) => s.artworkUrls[trackId]);
  const ensureArtwork = useLibraryStore((s) => s.ensureArtwork);
  const reducedMotion = useSettingsStore((s) => s.settings.reducedMotion);

  useEffect(() => {
    if (hasArtwork && artworkUrl === undefined) {
      void ensureArtwork(trackId);
    }
  }, [trackId, hasArtwork, artworkUrl, ensureArtwork]);

  const { backUrl, frontUrl, frontReady, isShowingImage, handleFrontLoaded } =
    useCrossfadeMedia(artworkUrl, hasArtwork, ARTWORK_CROSSFADE_MS, reducedMotion);

  const frontImgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    const img = frontImgRef.current;
    if (frontUrl && img && img.complete && img.naturalWidth > 0) {
      const raf = window.requestAnimationFrame(() => handleFrontLoaded(frontUrl));
      return () => window.cancelAnimationFrame(raf);
    }
    return undefined;
  }, [frontUrl, handleFrontLoaded]);

  const transitionCss = reducedMotion
    ? 'none'
    : `opacity ${ARTWORK_CROSSFADE_MS}ms cubic-bezier(0.22, 1, 0.36, 1), transform ${ARTWORK_CROSSFADE_MS}ms cubic-bezier(0.22, 1, 0.36, 1)`;

  return (
    <div
      className={clsx(
        'relative rounded-[var(--radius-sm)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)] overflow-hidden flex items-center justify-center shrink-0',
        sizeClass,
        className
      )}
    >
      <Disc3
        className="w-1/2 h-1/2 text-[var(--text-muted)] transition-opacity duration-300"
        style={{ opacity: isShowingImage ? 0 : 1 }}
      />
      {backUrl && (
        <img
          key={`art-back-${backUrl}`}
          src={backUrl}
          alt={alt}
          decoding="async"
          className="absolute inset-0 w-full h-full object-cover"
        />
      )}
      {frontUrl && (
        <img
          key={`art-front-${frontUrl}`}
          ref={frontImgRef}
          src={frontUrl}
          alt={alt}
          decoding="async"
          onLoad={() => handleFrontLoaded(frontUrl)}
          onError={() => handleFrontLoaded(frontUrl)}
          style={{
            opacity: frontReady ? 1 : 0,
            transform: frontReady || reducedMotion ? 'scale(1)' : 'scale(1.035)',
            transition: transitionCss,
          }}
          className="absolute inset-0 w-full h-full object-cover will-change-transform will-change-opacity"
        />
      )}
    </div>
  );
});

AnimatedTrackArtwork.displayName = 'AnimatedTrackArtwork';

export const TrackArtwork: React.FC<TrackArtworkProps> = memo(({
  smoothTransition = false,
  ...props
}) =>
  smoothTransition ? <AnimatedTrackArtwork {...props} /> : <StaticTrackArtwork {...props} />
);

TrackArtwork.displayName = 'TrackArtwork';
