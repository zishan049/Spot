import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';

export interface ElasticSliderProps {
  value: number;
  min?: number;
  max?: number;
  step?: number;
  disabled?: boolean;
  onChange: (value: number) => void;
  ariaLabel?: string;
  formatTooltip?: (value: number) => string;
  showTooltip?: boolean;
  className?: string;
  trackHeight?: number;
}

function quantizeStep(raw: number, min: number, max: number, step: number): number {
  const clamped = Math.max(min, Math.min(max, raw));
  if (step <= 0) return clamped;
  const snapped = min + Math.round((clamped - min) / step) * step;
  const decimals = (step.toString().split('.')[1] ?? '').length;
  const rounded = decimals > 0 ? Number(snapped.toFixed(decimals)) : Math.round(snapped);
  return Math.max(min, Math.min(max, rounded));
}

export const ElasticSlider: React.FC<ElasticSliderProps> = ({
  value,
  min = 0,
  max = 100,
  step = 1,
  disabled = false,
  onChange,
  ariaLabel = 'Slider',
  formatTooltip,
  showTooltip = true,
  className = '',
  trackHeight = 5,
}) => {
  const trackRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [draftValue, setDraftValue] = useState<number | null>(null);

  const isDraggingRef = useRef(false);
  const draftValueRef = useRef<number | null>(null);
  const lastEmitAtRef = useRef(0);
  const settleTimerRef = useRef<number | null>(null);

  const safeMax = max > min ? max : min + 1;
  const clampedProp = Math.max(min, Math.min(safeMax, value));

  // Clear local optimistic draft once parent value catches up after pointer release
  useEffect(() => {
    if (!isDraggingRef.current && draftValue !== null) {
      const tolerance = Math.max(step * 1.5, (safeMax - min) * 0.015);
      if (Math.abs(clampedProp - draftValue) <= tolerance) {
        if (settleTimerRef.current !== null) {
          window.clearTimeout(settleTimerRef.current);
          settleTimerRef.current = null;
        }
        draftValueRef.current = null;
        setDraftValue(null);
      }
    }
  }, [clampedProp, draftValue, min, safeMax, step]);

  useEffect(() => {
    return () => {
      if (settleTimerRef.current !== null) {
        window.clearTimeout(settleTimerRef.current);
      }
    };
  }, []);

  const displayValue = draftValue !== null ? draftValue : clampedProp;
  const percentage = Math.max(
    0,
    Math.min(100, ((displayValue - min) / (safeMax - min)) * 100)
  );

  const computeFromClientX = useCallback(
    (cx: number): number | null => {
      if (!trackRef.current || disabled) return null;
      const { left, width } = trackRef.current.getBoundingClientRect();
      if (width <= 0) return null;
      const ratio = Math.max(0, Math.min(1, (cx - left) / width));
      const raw = min + ratio * (safeMax - min);
      return quantizeStep(raw, min, safeMax, step);
    },
    [disabled, min, safeMax, step]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled || e.button > 0) return;
    e.preventDefault();
    if (settleTimerRef.current !== null) {
      window.clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }

    const next = computeFromClientX(e.clientX);
    isDraggingRef.current = true;
    setIsDragging(true);

    if (next !== null) {
      draftValueRef.current = next;
      setDraftValue(next);
      lastEmitAtRef.current = performance.now();
      onChange(next);
    }

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // jsdom does not implement pointer capture
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled || !isDraggingRef.current) return;
    const next = computeFromClientX(e.clientX);
    if (next === null) return;

    draftValueRef.current = next;
    setDraftValue(next);

    const now = performance.now();
    if (now - lastEmitAtRef.current >= 75) {
      lastEmitAtRef.current = now;
      onChange(next);
    }
  };

  const finishDrag = (e?: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    setIsDragging(false);

    if (e) {
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore in jsdom
      }
    }

    const finalVal =
      e && e.clientX !== 0 ? computeFromClientX(e.clientX) ?? draftValueRef.current : draftValueRef.current;

    if (finalVal !== null) {
      draftValueRef.current = finalVal;
      setDraftValue(finalVal);
      onChange(finalVal);
    }

    if (settleTimerRef.current !== null) {
      window.clearTimeout(settleTimerRef.current);
    }
    settleTimerRef.current = window.setTimeout(() => {
      draftValueRef.current = null;
      setDraftValue(null);
      settleTimerRef.current = null;
    }, 320);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return;
    const bigStep = Math.max(step, (safeMax - min) / 20);
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault();
      onChange(quantizeStep(displayValue + bigStep, min, safeMax, step));
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault();
      onChange(quantizeStep(displayValue - bigStep, min, safeMax, step));
    } else if (e.key === 'Home') {
      e.preventDefault();
      onChange(min);
    } else if (e.key === 'End') {
      e.preventDefault();
      onChange(safeMax);
    }
  };

  const active = isHovered || isDragging;
  const barHeight = active && !disabled ? trackHeight + 2.5 : trackHeight;
  const ariaValueNow = safeMax <= 1 ? Number(displayValue.toFixed(2)) : Math.round(displayValue);

  return (
    <div
      role="slider"
      tabIndex={disabled ? -1 : 0}
      aria-label={ariaLabel}
      aria-valuemin={min}
      aria-valuemax={safeMax}
      aria-valuenow={ariaValueNow}
      aria-disabled={disabled}
      onKeyDown={handleKeyDown}
      onMouseEnter={() => {
        if (!disabled) setIsHovered(true);
      }}
      onMouseLeave={() => setIsHovered(false)}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishDrag}
      onPointerCancel={finishDrag}
      onLostPointerCapture={() => finishDrag()}
      className={`relative flex items-center w-full select-none py-2.5 touch-none ${
        disabled ? 'opacity-45 cursor-not-allowed' : 'cursor-pointer'
      } ${className}`.trim()}
    >
      {/* Stable untransformed measurement rail */}
      <div
        ref={trackRef}
        className="relative w-full flex items-center"
        style={{ height: `${Math.max(trackHeight + 4, 12)}px` }}
      >
        {/* Smoothly expanding visual pill track */}
        <motion.div
          animate={{ height: barHeight }}
          transition={{ type: 'spring', stiffness: 480, damping: 32 }}
          className="relative w-full rounded-full bg-[var(--border-default)] overflow-hidden"
        >
          <div
            className="h-full rounded-full bg-[var(--accent)]"
            style={{
              width: `${percentage}%`,
              boxShadow: active && !disabled ? '0 0 10px var(--accent-glow)' : 'none',
            }}
          />
        </motion.div>

        {/* Independent crisp circular thumb in active theme color (Music Green / Studio Black) */}
        <motion.div
          aria-hidden="true"
          animate={{
            scale: active && !disabled ? (isDragging ? 1.15 : 1) : 0.65,
            opacity: active && !disabled ? 1 : 0,
          }}
          transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
          style={{ left: `${percentage}%` }}
          className="pointer-events-none absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full bg-[var(--accent)] border-2 border-[var(--accent)] shadow-[0_0_8px_var(--accent-glow)]"
        />
      </div>

      {/* Tooltip */}
      {showTooltip && formatTooltip && active && !disabled && (
        <div
          className="pointer-events-none absolute -top-6 -translate-x-1/2 px-2 py-0.5 rounded-[var(--radius-sm)] bg-[var(--bg-elevated)] border border-[var(--border-default)] text-[10px] font-mono-tech font-medium text-[var(--text-primary)] shadow-md whitespace-nowrap tabular-nums z-20"
          style={{ left: `${Math.max(8, Math.min(92, percentage))}%` }}
        >
          {formatTooltip(displayValue)}
        </div>
      )}
    </div>
  );
};
