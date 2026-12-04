import React, { memo } from 'react';
import { clsx } from 'clsx';
import { resolveFormatLabel, type AudioProperties } from '../../types';

export interface AudioFormatBadgeProps {
  audio?: AudioProperties | null;
  size?: 'xs' | 'sm' | 'md';
  variant?: 'inline' | 'overlay' | 'detail';
  className?: string;
}

type SpecTier = 'lossy' | 'lossless' | 'hires';

const LOSSLESS_CODECS = new Set(['FLAC', 'ALAC', 'WAV', 'AIFF', 'WV', 'APE', 'DSD']);

function classifyAudioTier(
  label: string,
  bitDepth: number | null,
  sampleRateHz: number | null
): SpecTier {
  if (!LOSSLESS_CODECS.has(label)) {
    return 'lossy';
  }
  const isHiRes =
    (bitDepth !== null && bitDepth >= 24) ||
    (sampleRateHz !== null && sampleRateHz >= 88200);
  return isHiRes ? 'hires' : 'lossless';
}

function formatSpecLabel(
  tier: SpecTier,
  bitDepth: number | null,
  sampleRateHz: number | null,
  bitrateKbps: number | null
): string | null {
  if (tier === 'hires') {
    if (bitDepth !== null && sampleRateHz !== null) {
      return `${bitDepth}/${Math.round(sampleRateHz / 1000)}`;
    }
    if (bitDepth !== null) return `${bitDepth}B`;
    if (sampleRateHz !== null) return `${Math.round(sampleRateHz / 1000)}K`;
    return null;
  }

  if (tier === 'lossless') {
    if (bitDepth !== null) return `${bitDepth}B`;
    if (sampleRateHz !== null) return `${Math.round(sampleRateHz / 1000)}K`;
    return null;
  }

  return bitrateKbps !== null ? `${Math.round(bitrateKbps)}` : null;
}

/**
 * Shared Split Spec-Plate AudioFormatBadge.
 * Uses crisp monospace typography, a vertical tier indicator bar, and a recessed
 * right bay for numeric audio specs while preserving backward-compatible props.
 */
export const AudioFormatBadge: React.FC<AudioFormatBadgeProps> = memo(({
  audio,
  size = 'sm',
  variant = 'inline',
  className,
}) => {
  const label = resolveFormatLabel(audio);
  if (!label) return null;

  const bitDepth =
    typeof audio?.bitDepth === 'number' && audio.bitDepth > 0 ? audio.bitDepth : null;
  const sampleRateHz =
    typeof audio?.sampleRateHz === 'number' && audio.sampleRateHz > 0
      ? audio.sampleRateHz
      : null;
  const bitrateKbps =
    typeof audio?.bitrateBps === 'number' && audio.bitrateBps > 0
      ? audio.bitrateBps / 1000
      : null;

  const tier = classifyAudioTier(label, bitDepth, sampleRateHz);
  const specLabel = formatSpecLabel(tier, bitDepth, sampleRateHz, bitrateKbps);
  const resolvedSize = size === 'xs' ? 'xs' : 'sm';
  const resolvedVariant = variant === 'overlay' ? 'overlay' : 'inline';
  const showSpecBay = resolvedSize === 'sm' && specLabel !== null;

  const containerHint =
    audio?.container && audio.codec && audio.container.toUpperCase() !== audio.codec.toUpperCase()
      ? `Container: ${audio.container} • Codec: ${audio.codec}`
      : `Format: ${label}${specLabel ? ` (${specLabel})` : ''}`;

  return (
    <span
      data-testid="audio-format-badge"
      data-tier={tier}
      data-variant={resolvedVariant}
      title={containerHint}
      className={clsx(
        'spot-spec-badge',
        resolvedSize === 'xs' ? 'h-[18px] rounded-[5px]' : 'h-[22px] rounded-[6px]',
        className
      )}
    >
      <span
        className={clsx(
          'spot-spec-codec',
          resolvedSize === 'xs'
            ? 'text-[9.5px] font-bold tracking-[0.04em]'
            : 'text-[10.5px] font-bold tracking-[0.05em]'
        )}
      >
        <span
          aria-hidden="true"
          className={clsx(
            'spot-spec-bar',
            resolvedSize === 'xs' ? 'w-[2px] h-[8px]' : 'w-[2.5px] h-[10px]'
          )}
        />
        <span>{label}</span>
      </span>

      {showSpecBay && (
        <span className="spot-spec-meta text-[10px] font-semibold tracking-[0.03em]">
          {specLabel}
        </span>
      )}
    </span>
  );
});

AudioFormatBadge.displayName = 'AudioFormatBadge';
