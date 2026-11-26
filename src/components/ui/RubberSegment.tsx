import React, { useId } from 'react';
import { motion } from 'motion/react';
import './RubberSegment.css';

export interface RubberSegmentOption<T extends string = string> {
  value: T;
  label: string;
  icon?: React.ReactNode;
  badge?: string | number;
}

interface RubberSegmentProps<T extends string = string> {
  options: RubberSegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  size?: 'sm' | 'md';
  className?: string;
  ariaLabel?: string;
}

export function RubberSegment<T extends string = string>({
  options,
  value,
  onChange,
  size = 'md',
  className = '',
  ariaLabel = 'Segmented control',
}: RubberSegmentProps<T>) {
  const uid = useId();

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`spot-rubber-segment spot-rubber-${size} ${className}`.trim()}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.value)}
            className={`spot-rubber-btn ${active ? 'is-active' : ''}`}
          >
            {active && (
              <motion.span
                layoutId={`rubber-pill-${uid}`}
                className="spot-rubber-indicator"
                transition={{
                  type: 'spring',
                  stiffness: 480,
                  damping: 32,
                  mass: 0.75,
                }}
              />
            )}
            <span className="spot-rubber-label">
              {opt.icon}
              <span>{opt.label}</span>
              {opt.badge !== undefined && (
                <span className="spot-rubber-badge font-mono-tech">{opt.badge}</span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}
