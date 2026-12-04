import React, { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useCrossfadeMedia } from '../../utils/useCrossfadeMedia';

interface BlurredArtworkBackdropProps {
  artworkUrl: string | null | undefined;
  hasArtwork?: boolean;
  enabled: boolean;
  targetOpacity: number;
  blurClass?: string;
  reducedMotion?: boolean;
  durationMs?: number;
  testId?: string;
  fallback?: React.ReactNode;
}

/**
 * Dual-layer GPU-composited blurred artwork backdrop shared across AppShell
 * and FullPlayer so track transitions crossfade smoothly without black flashes.
 */
export const BlurredArtworkBackdrop: React.FC<BlurredArtworkBackdropProps> = ({
  artworkUrl,
  hasArtwork = true,
  enabled,
  targetOpacity,
  blurClass = 'scale-115 blur-3xl saturate-150',
  reducedMotion = false,
  durationMs = 760,
  testId,
  fallback,
}) => {
  const effectiveTarget = enabled ? artworkUrl : null;
  const holdWhileLoading = enabled && hasArtwork;
  const { backUrl, frontUrl, frontReady, isShowingImage, handleFrontLoaded } =
    useCrossfadeMedia(effectiveTarget, holdWhileLoading, durationMs, reducedMotion);

  const frontImgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    const img = frontImgRef.current;
    if (frontUrl && img && img.complete && img.naturalWidth > 0) {
      const raf = window.requestAnimationFrame(() => handleFrontLoaded(frontUrl));
      return () => window.cancelAnimationFrame(raf);
    }
    return undefined;
  }, [frontUrl, handleFrontLoaded]);

  const fadeSec = reducedMotion ? 0 : durationMs / 1000;
  const fadeMs = reducedMotion ? 0 : durationMs;

  return (
    <div
      aria-hidden="true"
      style={{ contain: 'strict', transform: 'translateZ(0)' }}
      className="pointer-events-none absolute inset-0 overflow-hidden z-0"
    >
      {fallback && (
        <div
          style={{
            opacity: enabled && isShowingImage ? 0 : 1,
            transition: `opacity ${fadeMs}ms cubic-bezier(0.22, 1, 0.36, 1)`,
          }}
          className="absolute inset-0"
        >
          {fallback}
        </div>
      )}

      <AnimatePresence>
        {isShowingImage && (
          <motion.div
            key="blurred-artwork-stage"
            data-testid={testId}
            initial={reducedMotion ? false : { opacity: 0 }}
            animate={{ opacity: targetOpacity }}
            exit={{ opacity: 0 }}
            transition={{ duration: fadeSec, ease: [0.22, 1, 0.36, 1] }}
            style={{ transform: 'translateZ(0)' }}
            className="absolute inset-0 will-change-opacity"
          >
            {backUrl && (
              <img
                key={`bg-back-${backUrl}`}
                src={backUrl}
                alt=""
                decoding="async"
                style={{ transform: 'translateZ(0)' }}
                className={`absolute inset-0 w-full h-full object-cover ${blurClass}`.trim()}
              />
            )}
            {frontUrl && (
              <img
                key={`bg-front-${frontUrl}`}
                ref={frontImgRef}
                src={frontUrl}
                alt=""
                decoding="async"
                onLoad={() => handleFrontLoaded(frontUrl)}
                onError={() => handleFrontLoaded(frontUrl)}
                style={{
                  opacity: frontReady ? 1 : 0,
                  transform: 'translateZ(0)',
                  transition: `opacity ${fadeMs}ms cubic-bezier(0.22, 1, 0.36, 1)`,
                }}
                className={`absolute inset-0 w-full h-full object-cover will-change-opacity ${blurClass}`.trim()}
              />
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
