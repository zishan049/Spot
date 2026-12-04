import { createRef } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useLibraryStore } from '../../stores/useLibraryStore';
import type { TrackRow } from '../../types';
import {
  formatGridCodecSpec,
  LibraryTrackGrid,
  resolveAutoFillColumns,
  VIRTUALIZE_TRACK_THRESHOLD,
} from './LibraryGrid';

function makeTrack(overrides: Partial<TrackRow> = {}): TrackRow {
  return {
    id: 'track-1',
    sourceId: 'src-1',
    path: 'C:/Music/Midnight.flac',
    title: 'Midnight Signal',
    artist: 'Northbound',
    album: 'Night Drive',
    albumArtist: 'Northbound',
    genre: 'Electronic',
    trackNumber: 1,
    discNumber: 1,
    year: 2026,
    comment: null,
    audio: {
      fileExtension: 'flac',
      container: 'FLAC',
      codec: 'FLAC',
      bitrateBps: null,
      sampleRateHz: 96000,
      bitDepth: 24,
      channels: 2,
      durationMs: 215000,
      isLossless: true,
    },
    fileSizeBytes: 32000000,
    hasArtwork: false,
    artworkHash: null,
    isFavorite: false,
    availability: 'available',
    lastError: null,
    dateAdded: '2026-12-01T00:00:00Z',
    dateModified: '2026-12-01T00:00:00Z',
    ...overrides,
  };
}

describe('LibraryGrid', () => {
  beforeEach(() => {
    useLibraryStore.setState({
      artworkUrls: {},
      artworkThumbUrls: {},
    });
  });

  it('formats concise codec badges and responsive auto-fill column counts', () => {
    expect(
      formatGridCodecSpec({
        codec: 'FLAC',
        bitDepth: 24,
        sampleRateHz: 96000,
        isLossless: true,
      })
    ).toBe('FLAC 24/96');

    expect(
      formatGridCodecSpec({
        codec: 'PCM',
        fileExtension: 'wav',
        bitDepth: 16,
        sampleRateHz: 44100,
        isLossless: true,
      })
    ).toBe('WAV 16/44.1');

    expect(
      formatGridCodecSpec({
        codec: 'MP3',
        bitrateBps: 320000,
        isLossless: false,
      })
    ).toBe('MP3 320');

    expect(resolveAutoFillColumns(1152)).toBe(6);
    expect(resolveAutoFillColumns(960)).toBe(5);
    expect(resolveAutoFillColumns(380)).toBe(2);
  });

  it('plays directly on cover click, toggles favorite on heart click, and opens details without triggering playback', () => {
    const onPlayOrToggle = vi.fn();
    const onToggleFavorite = vi.fn();
    const onInspect = vi.fn();
    const scrollRef = createRef<HTMLDivElement>();
    const track = makeTrack({ isFavorite: true });

    const { container } = render(
      <LibraryTrackGrid
        displayedTracks={[track]}
        scrollContainerRef={scrollRef}
        layoutKey="tracks-0"
        currentTrackId={null}
        isPlaying={false}
        onPlayOrToggle={onPlayOrToggle}
        onToggleFavorite={onToggleFavorite}
        onInspect={onInspect}
        onContextMenu={vi.fn()}
        onHoldStart={vi.fn()}
        onHoldCancel={vi.fn()}
      />
    );

    const tile = document.querySelector('[data-grid-track-id="track-1"]');
    expect(tile).toHaveAttribute('data-fav', 'true');
    expect(screen.getByText('FLAC 24/96')).toBeInTheDocument();
    expect(container.querySelectorAll('.spot-grid-tile svg')).toHaveLength(0);

    const favBtn = screen.getByRole('button', { name: 'Remove Midnight Signal from Favorites' });
    expect(favBtn).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(favBtn);
    expect(onToggleFavorite).toHaveBeenCalledTimes(1);
    expect(onToggleFavorite).toHaveBeenCalledWith('track-1');
    expect(onPlayOrToggle).not.toHaveBeenCalled();

    fireEvent.click(screen.getByLabelText('Play Midnight Signal'));
    expect(onPlayOrToggle).toHaveBeenCalledTimes(1);
    expect(onPlayOrToggle).toHaveBeenCalledWith(track, false);

    fireEvent.click(screen.getByLabelText('Details for Midnight Signal'));
    expect(onInspect).toHaveBeenCalledTimes(1);
    expect(onInspect).toHaveBeenCalledWith('track-1');
    expect(onPlayOrToggle).toHaveBeenCalledTimes(1);
  });

  it('marks the active playing tile and switches to virtualized rows above threshold', () => {
    const scrollRef = createRef<HTMLDivElement>();
    const largeLibrary = Array.from({ length: VIRTUALIZE_TRACK_THRESHOLD + 5 }, (_, idx) =>
      makeTrack({
        id: `t-${idx}`,
        title: `Track ${idx}`,
        path: `C:/Music/Track_${idx}.flac`,
      })
    );

    const { container } = render(
      <LibraryTrackGrid
        displayedTracks={largeLibrary}
        scrollContainerRef={scrollRef}
        layoutKey="tracks-large"
        currentTrackId="t-0"
        isPlaying={true}
        onPlayOrToggle={vi.fn()}
        onInspect={vi.fn()}
        onContextMenu={vi.fn()}
        onHoldStart={vi.fn()}
        onHoldCancel={vi.fn()}
      />
    );

    expect(container.querySelector('.spot-track-grid')).toBeNull();
    expect(container.querySelectorAll('.spot-grid-tile').length).toBeLessThanOrEqual(40);
    const activeTile = container.querySelector('[data-grid-track-id="t-0"]');
    expect(activeTile).toHaveAttribute('data-active', 'true');
    expect(activeTile).toHaveAttribute('data-playing', 'true');
    expect(screen.getByLabelText('Pause Track 0')).toBeInTheDocument();
  });
});
