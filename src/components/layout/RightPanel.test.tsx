import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { RightPanel } from './RightPanel';
import { useAppStore } from '../../stores/useAppStore';
import { useLibraryStore } from '../../stores/useLibraryStore';
import { usePlaybackStore } from '../../stores/usePlaybackStore';
import type { TrackRow } from '../../types';

function makeTrack(id: string, title: string, artist: string): TrackRow {
  return {
    id,
    sourceId: 'src-1',
    path: `C:/Music/${id}.mp3`,
    title,
    artist,
    album: 'Test Album',
    albumArtist: artist,
    trackNumber: 1,
    discNumber: 1,
    year: 2025,
    genre: 'Electronic',
    hasArtwork: false,
    artworkHash: null,
    isFavorite: false,
    availability: 'available',
    dateAdded: '2026-01-01T00:00:00Z',
    dateModified: '2026-01-01T00:00:00Z',
    fileSizeBytes: 5_242_880,
    audio: {
      durationMs: 210_000,
      bitrateBps: 320_000,
      sampleRateHz: 44_100,
      channels: 2,
      bitDepth: null,
      codec: 'MP3',
      container: 'MP3',
      fileExtension: 'mp3',
      isLossless: false,
    },
  };
}

describe('RightPanel layout, single-row header tabs, and pinned Now Playing', () => {
  beforeEach(() => {
    const t1 = makeTrack('t1', 'Now Playing Track', 'Artist A');
    const t2 = makeTrack('t2', 'Queued First', 'Artist B');
    const t3 = makeTrack('t3', 'Queued Second', 'Artist C');

    useAppStore.setState({
      rightPanel: 'queue',
      rightPanelWidth: 340,
      selectedTrackId: null,
    });
    useLibraryStore.setState({ tracks: [t1, t2, t3] });
    usePlaybackStore.setState((s) => ({
      ...s,
      currentTrack: t1,
      queue: [t1, t2, t3],
      status: {
        ...s.status,
        state: 'paused',
        currentTrackId: t1.id,
        queueIndex: 0,
        explicitQueueIndices: [],
        positionMs: 12_000,
        durationMs: 210_000,
      },
      history: [],
    }));
  });

  it('clamps drawer width to >= 308px and keeps compact single-row drawer tab styling', () => {
    useAppStore.getState().setRightPanelWidth(200);
    expect(useAppStore.getState().rightPanelWidth).toBe(308);

    useAppStore.getState().resizeRightPanelBy(-80);
    expect(useAppStore.getState().rightPanelWidth).toBe(308);

    render(<RightPanel />);

    const tablist = screen.getByRole('tablist', { name: 'Drawer sections' });
    expect(tablist).toHaveClass('right-drawer-tabs');
    expect(tablist.parentElement).toHaveClass('h-12', 'overflow-hidden');
  });

  it('pins Now Playing and Up Next header outside the scrolling queue list container', () => {
    render(<RightPanel />);

    const pinned = screen.getByTestId('right-drawer-now-playing-pinned');
    const scrollArea = screen.getByTestId('right-drawer-queue-scroll');

    expect(pinned).toHaveClass('shrink-0');
    expect(scrollArea).toHaveClass('overflow-y-auto', 'flex-1', 'min-h-0');

    expect(within(pinned).getByText('Now Playing')).toBeInTheDocument();
    expect(within(pinned).getByText('Now Playing Track')).toBeInTheDocument();
    expect(within(pinned).getByText('Up Next (2) →')).toBeInTheDocument();

    expect(within(scrollArea).queryByText('Now Playing')).not.toBeInTheDocument();
    expect(within(scrollArea).getByText('Queued First')).toBeInTheDocument();
    expect(within(scrollArea).getByText('Queued Second')).toBeInTheDocument();
  });
});
