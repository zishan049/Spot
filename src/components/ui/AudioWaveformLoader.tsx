import React, { useCallback, useEffect, useId, useRef, useState } from 'react';

interface AudioWaveformLoaderProps {
  peaks: number[];
  progress: number;
  mode?: 'loading' | 'playback';
  positionMs?: number;
  durationMs?: number;
  isPlaying?: boolean;
  onSeek?: (positionMs: number) => void;
  statusLabel?: string;
  stageLabel?: string;
  compact?: boolean;
  reducedMotion?: boolean;
  className?: string;
}

const DEFAULT_BAR_COUNT = 128;

function formatWaveformTime(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export const AudioWaveformLoader: React.FC<AudioWaveformLoaderProps> = ({
  peaks,
  progress,
  mode = 'loading',
  positionMs = 0,
  durationMs = 0,
  isPlaying = false,
  onSeek,
  statusLabel,
  stageLabel,
  compact = false,
  reducedMotion = false,
  className = '',
}) => {
  const gradId = useId().replace(/:/g, '');
  const svgRef = useRef<SVGSVGElement>(null);

  const isPlayback = mode === 'playback';
  const safeDurationMs = Math.max(0, durationMs);
  const clampedPosMs =
    safeDurationMs > 0 ? Math.min(Math.max(0, positionMs), safeDurationMs) : 0;
  const isSeekable = isPlayback && safeDurationMs > 0 && Boolean(onSeek);

  const [draftRatio, setDraftRatio] = useState<number | null>(null);
  const [hoverRatio, setHoverRatio] = useState<number | null>(null);
  const isDraggingRef = useRef(false);
  const draftRatioRef = useRef<number | null>(null);
  const settleTimerRef = useRef<number | null>(null);

  const rawTargetPct = isPlayback
    ? draftRatio !== null
      ? draftRatio * 100
      : safeDurationMs > 0
        ? (clampedPosMs / safeDurationMs) * 100
        : 0
    : progress;
  const targetProgress = Math.max(0, Math.min(100, rawTargetPct));

  const [displayProgress, setDisplayProgress] = useState(targetProgress);
  const [phase, setPhase] = useState(0);
  const displayRef = useRef(targetProgress);

  useEffect(() => {
    if (!isPlayback || isDraggingRef.current || draftRatio === null || safeDurationMs <= 0) {
      return;
    }
    const targetMs = draftRatio * safeDurationMs;
    const tolerance = Math.max(400, safeDurationMs * 0.02);
    if (Math.abs(clampedPosMs - targetMs) <= tolerance) {
      if (settleTimerRef.current !== null) {
        window.clearTimeout(settleTimerRef.current);
        settleTimerRef.current = null;
      }
      draftRatioRef.current = null;
      setDraftRatio(null);
    }
  }, [isPlayback, clampedPosMs, draftRatio, safeDurationMs]);

  useEffect(() => {
    return () => {
      if (settleTimerRef.current !== null) {
        window.clearTimeout(settleTimerRef.current);
      }
    };
  }, []);

  const shouldAnimateWave = !reducedMotion && (!isPlayback || isPlaying);

  useEffect(() => {
    if (reducedMotion || draftRatio !== null) {
      displayRef.current = targetProgress;
      setDisplayProgress(targetProgress);
      return;
    }

    const needsSettleOnly = isPlayback && !isPlaying;
    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const diff = targetProgress - displayRef.current;
      const settled = Math.abs(diff) < 0.05;
      const next = settled
        ? targetProgress
        : displayRef.current + diff * Math.min(1, dt * 8.5);
      displayRef.current = next;
      setDisplayProgress(next);

      if (shouldAnimateWave) {
        setPhase((now * 0.0045) % (Math.PI * 2));
      }

      if (needsSettleOnly && settled) {
        return;
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [targetProgress, reducedMotion, draftRatio, isPlayback, isPlaying, shouldAnimateWave]);

  const computeRatioFromClientX = useCallback((clientX: number): number | null => {
    if (!Number.isFinite(clientX)) return null;
    const el = svgRef.current;
    if (!el) return null;
    const { left, width } = el.getBoundingClientRect();
    if (!Number.isFinite(width) || width <= 0 || !Number.isFinite(left)) return null;
    return Math.max(0, Math.min(1, (clientX - left) / width));
  }, []);

  const commitRatio = useCallback(
    (ratio: number) => {
      if (!onSeek || safeDurationMs <= 0 || !Number.isFinite(ratio)) return;
      onSeek(Math.round(ratio * safeDurationMs));
    },
    [onSeek, safeDurationMs]
  );

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!isSeekable || e.button > 0) return;
    e.preventDefault();
    if (settleTimerRef.current !== null) {
      window.clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
    const ratio = computeRatioFromClientX(e.clientX);
    if (ratio === null) return;
    isDraggingRef.current = true;
    draftRatioRef.current = ratio;
    setDraftRatio(ratio);
    setHoverRatio(ratio);
    displayRef.current = ratio * 100;
    setDisplayProgress(ratio * 100);
    commitRatio(ratio);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // jsdom does not implement pointer capture
    }
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!isSeekable) return;
    const ratio = computeRatioFromClientX(e.clientX);
    if (ratio === null) return;
    setHoverRatio(ratio);
    if (isDraggingRef.current) {
      draftRatioRef.current = ratio;
      setDraftRatio(ratio);
      displayRef.current = ratio * 100;
      setDisplayProgress(ratio * 100);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    const ratio = computeRatioFromClientX(e.clientX) ?? draftRatioRef.current;
    if (ratio !== null) {
      draftRatioRef.current = ratio;
      setDraftRatio(ratio);
      commitRatio(ratio);
    }
    settleTimerRef.current = window.setTimeout(() => {
      draftRatioRef.current = null;
      setDraftRatio(null);
      settleTimerRef.current = null;
    }, 550);
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // jsdom does not implement pointer capture
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<SVGSVGElement>) => {
    if (!isSeekable || !onSeek) return;
    const stepMs = 5_000;
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault();
      onSeek(Math.min(safeDurationMs, clampedPosMs + stepMs));
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault();
      onSeek(Math.max(0, clampedPosMs - stepMs));
    } else if (e.key === 'Home') {
      e.preventDefault();
      onSeek(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      onSeek(safeDurationMs);
    }
  };

  const bars =
    peaks.length > 0 ? peaks : Array.from({ length: DEFAULT_BAR_COUNT }, () => 0.14);

  const height = compact ? 40 : 88;
  const viewWidth = 440;
  const gap = viewWidth / bars.length;
  const barWidth = Math.max(1.3, gap * 0.56);
  const centerY = height / 2;
  const maxHalfHeight = height * 0.44;
  const sweepPct = Math.max(0, Math.min(100, displayProgress));
  const activeBarFloat = (sweepPct / 100) * bars.length;
  const roundedPct = Math.round(sweepPct);

  const shownPosMs =
    draftRatio !== null && safeDurationMs > 0
      ? Math.round(draftRatio * safeDurationMs)
      : clampedPosMs;
  const hoverMs =
    hoverRatio !== null && safeDurationMs > 0
      ? Math.round(hoverRatio * safeDurationMs)
      : null;

  return (
    <div
      className={`w-full flex flex-col items-center justify-center gap-1.5 ${className}`.trim()}
    >
      <svg
        ref={svgRef}
        viewBox={`0 0 ${viewWidth} ${height}`}
        preserveAspectRatio="none"
        role={isPlayback ? 'slider' : 'progressbar'}
        tabIndex={isSeekable ? 0 : undefined}
        aria-label={
          isPlayback
            ? 'Track playback waveform'
            : 'Audio transcription waveform'
        }
        aria-valuemin={0}
        aria-valuemax={isPlayback ? Math.max(1, safeDurationMs) : 100}
        aria-valuenow={isPlayback ? Math.round(shownPosMs) : roundedPct}
        aria-valuetext={
          isPlayback && safeDurationMs > 0
            ? `${formatWaveformTime(shownPosMs)} of ${formatWaveformTime(safeDurationMs)}`
            : undefined
        }
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerLeave={() => {
          if (!isDraggingRef.current) setHoverRatio(null);
        }}
        onKeyDown={handleKeyDown}
        className={`w-full overflow-visible select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/60 rounded-sm ${
          compact ? 'max-w-[380px] h-10' : 'max-w-[460px] h-[88px]'
        } ${isSeekable ? 'cursor-pointer' : ''}`}
      >
        <defs>
          <linearGradient
            id={`wave-grad-${gradId}`}
            gradientUnits="userSpaceOnUse"
            x1="0"
            y1="0"
            x2={viewWidth}
            y2="0"
          >
            <stop offset="0%" stopColor="var(--accent)" stopOpacity={0.95} />
            <stop
              offset={`${Math.max(0, sweepPct - 0.8)}%`}
              stopColor="var(--accent)"
              stopOpacity={0.98}
            />
            <stop
              offset={`${Math.min(100, sweepPct + 0.4)}%`}
              stopColor="var(--text-muted)"
              stopOpacity={0.28}
            />
            <stop offset="100%" stopColor="var(--text-muted)" stopOpacity={0.24} />
          </linearGradient>
        </defs>

        <g fill={`url(#wave-grad-${gradId})`}>
          {bars.map((rawAmp, idx) => {
            const baseAmp = Math.max(0.06, Math.min(1, rawAmp));
            const distFromEdge = Math.abs(idx - activeBarFloat);
            const waveBoost =
              shouldAnimateWave && peaks.length > 0 && distFromEdge < 5
                ? 1 +
                  0.14 *
                    Math.exp(-distFromEdge * 0.45) *
                    (0.5 + 0.5 * Math.sin(phase - idx * 0.45))
                : 1;
            const halfH = Math.min(maxHalfHeight, baseAmp * waveBoost * maxHalfHeight);
            const x = idx * gap + (gap - barWidth) / 2;

            return (
              <rect
                key={idx}
                x={x}
                y={centerY - halfH}
                width={barWidth}
                height={halfH * 2}
                rx={barWidth / 2}
              />
            );
          })}
        </g>

        {isPlayback && safeDurationMs > 0 && (
          <line
            x1={(sweepPct / 100) * viewWidth}
            y1={2}
            x2={(sweepPct / 100) * viewWidth}
            y2={height - 2}
            stroke="var(--accent)"
            strokeWidth={1.6}
            strokeOpacity={0.9}
            strokeLinecap="round"
            pointerEvents="none"
          />
        )}

        {isSeekable && hoverRatio !== null && (
          <line
            x1={hoverRatio * viewWidth}
            y1={2}
            x2={hoverRatio * viewWidth}
            y2={height - 2}
            stroke="var(--text-primary)"
            strokeWidth={1.2}
            strokeOpacity={0.35}
            strokeLinecap="round"
            pointerEvents="none"
          />
        )}
      </svg>

      {isPlayback ? (
        <div
          className={`w-full flex items-center justify-between gap-2 text-[11px] font-mono-tech text-[var(--text-muted)] ${
            compact ? 'max-w-[380px]' : 'max-w-[460px]'
          }`}
        >
          <span className="font-sans text-[var(--text-secondary)] truncate">
            {hoverMs !== null && draftRatio === null
              ? `Jump to ${formatWaveformTime(hoverMs)}`
              : statusLabel ?? 'No lyrics • Waveform'}
          </span>
          <span
            data-testid="waveform-play-duration"
            className="shrink-0 tabular-nums"
          >
            <span className="text-[var(--accent)] font-semibold">
              {formatWaveformTime(shownPosMs)}
            </span>
            <span> / {formatWaveformTime(safeDurationMs)}</span>
          </span>
        </div>
      ) : (
        <div className="flex items-center justify-center gap-2 text-[11px] font-mono-tech text-[var(--text-muted)]">
          {!compact && stageLabel && (
            <span className="font-sans text-[var(--text-secondary)] truncate max-w-[260px]">
              {stageLabel}
            </span>
          )}
          <span className="text-[var(--accent)] font-semibold">{roundedPct}%</span>
        </div>
      )}
    </div>
  );
};
