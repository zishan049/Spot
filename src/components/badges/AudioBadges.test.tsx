import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { AudioFormatBadge } from './AudioFormatBadge';
import { AudioQualityBadge } from './AudioQualityBadge';

describe('AudioFormatBadge & AudioQualityBadge', () => {
  it('distinguishes M4A container with ALAC codec from AAC without fabricating Hi-Res', () => {
    render(
      <div>
        <AudioFormatBadge
          audio={{
            fileExtension: 'm4a',
            container: 'MPEG-4',
            codec: 'ALAC',
            sampleRateHz: 44100,
            bitDepth: 16,
            isLossless: true,
          }}
        />
        <AudioQualityBadge
          audio={{
            fileExtension: 'm4a',
            container: 'MPEG-4',
            codec: 'ALAC',
            sampleRateHz: 44100,
            bitDepth: 16,
            isLossless: true,
          }}
        />
      </div>
    );

    const badge = screen.getByTestId('audio-format-badge');
    expect(badge).toHaveTextContent('ALAC');
    expect(badge).toHaveAttribute('title', 'Container: MPEG-4 • Codec: ALAC');

    const quality = screen.getByTestId('audio-quality-badges');
    expect(quality).toHaveTextContent('Lossless');
    expect(quality).toHaveTextContent('16-bit');
    expect(quality).toHaveTextContent('44.1 kHz');
    expect(quality).not.toHaveTextContent('Hi-Res');
  });

  it('renders WAV instead of PCM badge and omits glowing dot on lossless badges', () => {
    render(
      <div>
        <AudioFormatBadge
          audio={{
            fileExtension: 'wav',
            container: 'RIFF/WAVE',
            codec: 'PCM',
            sampleRateHz: 44100,
            bitDepth: 16,
            isLossless: true,
          }}
        />
        <AudioQualityBadge
          audio={{
            fileExtension: 'wav',
            container: 'RIFF/WAVE',
            codec: 'PCM',
            isLossless: null,
          }}
        />
      </div>
    );

    const badge = screen.getByTestId('audio-format-badge');
    expect(badge).toHaveTextContent('WAV');
    expect(badge).not.toHaveTextContent('PCM');
    expect(badge.querySelector('.rounded-full')).toBeNull();
    expect(screen.queryByTestId('audio-quality-badges')).toBeNull();
  });
});
