import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { AudioWaveformLoader } from './AudioWaveformLoader';

describe('AudioWaveformLoader', () => {
  it('renders loading percentage and stage label by default', () => {
    render(
      <AudioWaveformLoader
        peaks={[0.2, 0.8, 0.5]}
        progress={42}
        stageLabel="Fast scanning for vocals..."
        reducedMotion
      />
    );

    const bar = screen.getByRole('progressbar', { name: /audio transcription waveform/i });
    expect(bar).toHaveAttribute('aria-valuenow', '42');
    expect(screen.getByText('Fast scanning for vocals...')).toBeInTheDocument();
    expect(screen.getByText('42%')).toBeInTheDocument();
  });

  it('renders live play duration and seeks when clicked in playback mode', () => {
    const onSeek = vi.fn();
    render(
      <AudioWaveformLoader
        mode="playback"
        peaks={[0.2, 0.6, 0.9, 0.4]}
        progress={50}
        positionMs={77_000}
        durationMs={164_000}
        isPlaying
        onSeek={onSeek}
        statusLabel="No vocals • Waveform"
        reducedMotion
      />
    );

    const slider = screen.getByRole('slider', { name: /track playback waveform/i });
    expect(slider).toHaveAttribute('aria-valuenow', '77000');
    expect(slider).toHaveAttribute('aria-valuemax', '164000');

    const durationEl = screen.getByTestId('waveform-play-duration');
    expect(durationEl.textContent?.replace(/\s+/g, ' ').trim()).toBe('1:17 / 2:44');
    expect(screen.getByText('No vocals • Waveform')).toBeInTheDocument();

    Object.defineProperty(slider, 'getBoundingClientRect', {
      value: () => ({ left: 0, width: 200, top: 0, right: 200, bottom: 88, height: 88 }),
    });

    // Missing clientX must never propagate NaN into onSeek
    fireEvent.pointerDown(slider, { button: 0 });
    expect(onSeek).not.toHaveBeenCalled();

    fireEvent(
      slider,
      new MouseEvent('pointerdown', {
        bubbles: true,
        cancelable: true,
        button: 0,
        clientX: 100,
      })
    );
    expect(onSeek).toHaveBeenCalledWith(82_000);

    fireEvent.keyDown(slider, { key: 'ArrowRight' });
    expect(onSeek).toHaveBeenLastCalledWith(82_000);
  });
});
