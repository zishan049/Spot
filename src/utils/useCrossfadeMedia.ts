import { useCallback, useEffect, useRef, useState } from 'react';

export interface CrossfadeState {
  backUrl: string | null;
  frontUrl: string | null;
  frontReady: boolean;
  isShowingImage: boolean;
  handleFrontLoaded: (url: string) => void;
}

/**
 * Coordinates seamless dual-layer image transitions (`backUrl` -> `frontUrl`)
 * so rapid track changes never flash black or flicker placeholder icons while
 * the next artwork is still resolving or decoding.
 */
export function useCrossfadeMedia(
  targetUrl: string | null | undefined,
  holdWhileLoading: boolean,
  durationMs: number,
  reducedMotion: boolean
): CrossfadeState {
  const normalizedTarget = targetUrl === undefined ? undefined : targetUrl;
  const [backUrl, setBackUrl] = useState<string | null>(() => normalizedTarget ?? null);
  const [frontUrl, setFrontUrl] = useState<string | null>(null);
  const [frontReady, setFrontReady] = useState(false);

  const settleTimerRef = useRef<number | null>(null);
  const backRef = useRef(backUrl);
  const frontRef = useRef(frontUrl);
  const frontReadyRef = useRef(frontReady);
  backRef.current = backUrl;
  frontRef.current = frontUrl;
  frontReadyRef.current = frontReady;

  const clearSettleTimer = useCallback(() => {
    if (settleTimerRef.current !== null) {
      window.clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
  }, []);

  const scheduleSettle = useCallback(
    (url: string) => {
      clearSettleTimer();
      settleTimerRef.current = window.setTimeout(() => {
        settleTimerRef.current = null;
        if (frontRef.current === url) {
          setBackUrl(url);
          setFrontUrl(null);
          setFrontReady(false);
        }
      }, durationMs + 40);
    },
    [clearSettleTimer, durationMs]
  );

  useEffect(() => () => clearSettleTimer(), [clearSettleTimer]);

  useEffect(() => {
    // Still resolving artworkUrl asynchronously for a track that has artwork: keep current image visible.
    if (normalizedTarget === undefined && holdWhileLoading) {
      return;
    }

    const nextUrl = normalizedTarget ?? null;

    if (nextUrl === null) {
      clearSettleTimer();
      setBackUrl(null);
      setFrontUrl(null);
      setFrontReady(false);
      return;
    }

    if (reducedMotion) {
      clearSettleTimer();
      setBackUrl(nextUrl);
      setFrontUrl(null);
      setFrontReady(false);
      return;
    }

    // Nothing shown yet: show initial artwork immediately without a blank fade-from-nothing wait.
    if (!backRef.current && !frontRef.current) {
      setBackUrl(nextUrl);
      setFrontUrl(null);
      setFrontReady(false);
      return;
    }

    if (frontRef.current === nextUrl) {
      return;
    }

    if (backRef.current === nextUrl) {
      clearSettleTimer();
      setFrontUrl(null);
      setFrontReady(false);
      return;
    }

    // Promote an already-faded front layer before staging the next image on rapid skips.
    if (frontRef.current && frontReadyRef.current) {
      setBackUrl(frontRef.current);
    }

    clearSettleTimer();
    setFrontUrl(nextUrl);
    setFrontReady(false);
  }, [normalizedTarget, holdWhileLoading, reducedMotion, clearSettleTimer]);

  const handleFrontLoaded = useCallback(
    (loadedUrl: string) => {
      if (frontRef.current !== loadedUrl) return;
      if (!frontReadyRef.current) {
        setFrontReady(true);
      }
      scheduleSettle(loadedUrl);
    },
    [scheduleSettle]
  );

  return {
    backUrl,
    frontUrl,
    frontReady,
    isShowingImage: Boolean(backUrl || frontUrl),
    handleFrontLoaded,
  };
}
