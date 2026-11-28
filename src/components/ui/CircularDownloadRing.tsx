import React from 'react';

interface CircularDownloadRingProps {
  /** Completion percentage between 0 and 100. */
  progress: number;
  /** Overall SVG diameter in px. */
  size?: number;
  /** Stroke thickness in px. */
  strokeWidth?: number;
  /** Show connecting spinner animation before progress reaches 2%. */
  indeterminate?: boolean;
  /** Accessible label for screen readers. */
  ariaLabel?: string;
  /** Compact variant hides inner numeric text for small nav indicators. */
  showPercent?: boolean;
  className?: string;
}

export const CircularDownloadRing: React.FC<CircularDownloadRingProps> = ({
  progress,
  size = 46,
  strokeWidth = 4,
  indeterminate = false,
  ariaLabel,
  showPercent = true,
  className = '',
}) => {
  const clamped = Math.max(0, Math.min(100, Math.round(progress)));
  const half = size / 2;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const isConnecting = indeterminate && clamped < 2;
  const effectivePct = isConnecting ? 26 : clamped;
  const dashOffset = circumference - (effectivePct / 100) * circumference;

  return (
    <div
      role="progressbar"
      aria-label={ariaLabel ?? 'Download progress'}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={clamped}
      style={{ width: size, height: size }}
      className={`relative inline-flex items-center justify-center shrink-0 select-none ${className}`.trim()}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className={isConnecting ? 'animate-spin' : ''}
      >
        <circle
          cx={half}
          cy={half}
          r={radius}
          fill="none"
          stroke="var(--border-default)"
          strokeWidth={strokeWidth}
        />
        <g transform={isConnecting ? undefined : `rotate(-90 ${half} ${half})`}>
          <circle
            cx={half}
            cy={half}
            r={radius}
            fill="none"
            stroke="var(--accent)"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            style={{
              transition: isConnecting
                ? undefined
                : 'stroke-dashoffset 180ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          />
        </g>
      </svg>
      {showPercent && (
        <span
          className="absolute inset-0 flex items-center justify-center font-mono-tech font-bold tabular-nums text-[var(--text-primary)] leading-none"
          style={{ fontSize: size <= 36 ? '9px' : '10px' }}
        >
          {isConnecting ? '…' : `${clamped}%`}
        </span>
      )}
    </div>
  );
};
