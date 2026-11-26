import React from 'react';
import { clsx } from 'clsx';
import type { AudioProperties } from '../../types';

export interface AudioQualityBadgeProps {
  audio?: AudioProperties | null;
  compact?: boolean;
  className?: string;
}

/**
 * Displays strictly factual detected technical properties (sample rate, bit depth,
 * bitrate, channels, verified lossless). Unknown fields are omitted and never fabricated.
 */
export const AudioQualityBadge: React.FC<AudioQualityBadgeProps> = ({
  audio,
  compact = false,
  className,
}) => {
  if (!audio) return null;

  const chips: string[] = [];

  if (audio.isLossless === true) {
    chips.push('Lossless');
  } else if (audio.isLossless === false) {
    chips.push('Lossy');
  }

  if (typeof audio.bitDepth === 'number' && audio.bitDepth > 0) {
    chips.push(`${audio.bitDepth}-bit`);
  }

  if (typeof audio.sampleRateHz === 'number' && audio.sampleRateHz > 0) {
    const khz = audio.sampleRateHz / 1000;
    const formatted = Number.isInteger(khz) ? `${khz} kHz` : `${khz.toFixed(1)} kHz`;
    chips.push(formatted);
  }

  if (!compact && typeof audio.bitrateBps === 'number' && audio.bitrateBps > 0) {
    chips.push(`${Math.round(audio.bitrateBps / 1000)} kbps`);
  }

  if (!compact && typeof audio.channels === 'number' && audio.channels > 0) {
    if (audio.channels === 1) chips.push('Mono');
    else if (audio.channels === 2) chips.push('Stereo');
    else chips.push(`${audio.channels} ch`);
  }

  if (chips.length === 0) return null;

  return (
    <div
      data-testid="audio-quality-badges"
      className={clsx('inline-flex flex-wrap items-center gap-1.5', className)}
    >
      {chips.map((chip) => (
        <span
          key={chip}
          className="inline-flex items-center px-2 py-0.5 rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[11px] font-mono-tech text-[var(--text-secondary)]"
        >
          {chip}
        </span>
      ))}
    </div>
  );
};
