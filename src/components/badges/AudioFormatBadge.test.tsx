import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { AudioFormatBadge } from './AudioFormatBadge';

describe('AudioFormatBadge', () => {
  it('renders hires split spec-plate when bitDepth >= 24 or sampleRateHz >= 88200', () => {
    render(
      <AudioFormatBadge
        size="sm"
        variant="overlay"
        audio={{
          fileExtension: '.wav',
          codec: 'PCM',
          bitDepth: 24,
          sampleRateHz: 96000,
          isLossless: true,
        }}
      />
    );

    const badge = screen.getByTestId('audio-format-badge');
    expect(badge).toHaveAttribute('data-tier', 'hires');
    expect(badge).toHaveAttribute('data-variant', 'overlay');
    expect(badge).toHaveTextContent('WAV');
    expect(badge).toHaveTextContent('24/96');
  });

  it('renders lossless split spec-plate for 16-bit FLAC', () => {
    render(
      <AudioFormatBadge
        size="sm"
        audio={{
          fileExtension: '.flac',
          codec: 'FLAC',
          bitDepth: 16,
          sampleRateHz: 44100,
          isLossless: true,
        }}
      />
    );

    const badge = screen.getByTestId('audio-format-badge');
    expect(badge).toHaveAttribute('data-tier', 'lossless');
    expect(badge).toHaveAttribute('data-variant', 'inline');
    expect(badge).toHaveTextContent('FLAC');
    expect(badge).toHaveTextContent('16B');
  });

  it('renders lossy plate with bitrate kbps converted from bitrateBps', () => {
    render(
      <AudioFormatBadge
        size="sm"
        audio={{
          fileExtension: '.mp3',
          codec: 'MP3',
          bitrateBps: 320000,
          isLossless: false,
        }}
      />
    );

    const badge = screen.getByTestId('audio-format-badge');
    expect(badge).toHaveAttribute('data-tier', 'lossy');
    expect(badge).toHaveTextContent('MP3');
    expect(badge).toHaveTextContent('320');
  });

  it('hides spec bay on xs compact size and omits divider when numeric specs are absent', () => {
    const { rerender } = render(
      <AudioFormatBadge
        size="xs"
        audio={{
          codec: 'FLAC',
          bitDepth: 24,
          sampleRateHz: 96000,
          isLossless: true,
        }}
      />
    );

    let badge = screen.getByTestId('audio-format-badge');
    expect(badge).toHaveAttribute('data-tier', 'hires');
    expect(badge).toHaveTextContent('FLAC');
    expect(badge).not.toHaveTextContent('24/96');

    rerender(<AudioFormatBadge size="sm" audio={{ codec: 'MP3', isLossless: false }} />);
    badge = screen.getByTestId('audio-format-badge');
    expect(badge).toHaveTextContent('MP3');
    expect(badge.querySelector('.spot-spec-meta')).toBeNull();
  });
});
