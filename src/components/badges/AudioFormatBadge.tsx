import React from 'react';
import { clsx } from 'clsx';
import { resolveFormatLabel, type AudioProperties } from '../../types';

export interface AudioFormatBadgeProps {
  audio?: AudioProperties | null;
  size?: 'xs' | 'sm' | 'md';
  variant?: 'inline' | 'overlay' | 'detail';
  className?: string;
}

const LOSSLESS_ACCENT_LABELS = new Set(['FLAC', 'ALAC', 'WAV', 'AIFF']);

/**
 * Shared AudioFormatBadge component.
 * Displays a factual format/codec label without inferring Hi-Res or conflating
 * containers with codecs (e.g., M4A containing ALAC renders ALAC, not AAC;
 * WAV PCM renders WAV rather than PCM).
 */
export const AudioFormatBadge: React.FC<AudioFormatBadgeProps> = ({
  audio,
  size = 'sm',
  variant = 'inline',
  className,
}) => {
  const label = resolveFormatLabel(audio);
  if (!label) return null;

  const isKnownLossless = audio?.isLossless === true;
  const isAccentTone = isKnownLossless && LOSSLESS_ACCENT_LABELS.has(label);

  const sizeClass = {
    xs: 'text-[10px] px-1.5 py-0.5 leading-none',
    sm: 'text-[11px] px-2 py-0.5 leading-tight',
    md: 'text-xs px-2.5 py-1 leading-tight',
  }[size];

  const variantClass =
    variant === 'overlay'
      ? 'bg-black/75 text-white border-white/20 backdrop-blur-sm'
      : isAccentTone
        ? 'bg-[var(--accent-soft)] text-[var(--text-primary)] border-[var(--border-strong)]'
        : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border-default)]';

  const containerHint =
    audio?.container && audio.codec && audio.container.toUpperCase() !== audio.codec.toUpperCase()
      ? `Container: ${audio.container} • Codec: ${audio.codec}`
      : `Format: ${label}`;

  return (
    <span
      data-testid="audio-format-badge"
      title={containerHint}
      className={clsx(
        'inline-flex items-center rounded-[var(--radius-sm)] border font-mono-tech font-semibold uppercase tracking-wider select-none shrink-0',
        sizeClass,
        variantClass,
        className
      )}
    >
      <span>{label}</span>
    </span>
  );
};
