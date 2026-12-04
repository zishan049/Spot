import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { FavoriteHeartButton } from './FavoriteHeartButton';
import { HomeView } from '../../features/home/HomeView';
import { useLibraryStore } from '../../stores/useLibraryStore';
import { usePlayCardsStore } from '../../stores/usePlayCardsStore';
import { usePlaybackStore } from '../../stores/usePlaybackStore';
import { useSettingsStore } from '../../stores/useSettingsStore';
import type { TrackRow } from '../../types';

function makeTrack(overrides: Partial<TrackRow> = {}): TrackRow {
  return {
    id: 'tr-1',
    sourceId: 'src-1',
    path: 'C:/Music/CoralReef.mp3',
    title: 'Coral Reef',
    artist: 'Simon Chylinski',
    album: 'Subnautica',
    albumArtist: 'Simon Chylinski',
    genre: 'Soundtrack',
    trackNumber: 1,
    discNumber: 1,
    year: 2018,
    comment: null,
    audio: {
      fileExtension: 'mp3',
      container: 'MP3',
      codec: 'MP3',
      bitrateBps: 320000,
      sampleRateHz: 44100,
      bitDepth: null,
      channels: 2,
      durationMs: 68000,
      isLossless: false,
    },
    fileSizeBytes: 2800000,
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

describe('FavoriteHeartButton & cross-store favorite syncing', () => {
  beforeEach(() => {
    delete (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__;
    const track = makeTrack({ isFavorite: false });
    useSettingsStore.setState((s) => ({
      ...s,
      loaded: true,
      settings: {
        ...s.settings,
        reducedMotion: true,
        onboardingCompleted: true,
      },
    }));
    useLibraryStore.setState({
      tracks: [track],
      recentlyAdded: [track],
      albums: [],
      artists: [],
    });
    usePlaybackStore.setState((s) => ({
      ...s,
      currentTrack: track,
      queue: [track],
      history: [
        {
          id: 'hist-1',
          track,
          playedAt: '2026-12-04T23:00:00Z',
          durationPlayedMs: 42000,
          completed: false,
        },
      ],
    }));
    usePlayCardsStore.setState({
      selectedTracks: [track],
    });
  });

  it('stops click and pointerDown propagation from parent row/card containers', () => {
    const parentClick = vi.fn();
    const parentPointerDown = vi.fn();
    const onToggle = vi.fn();

    render(
      <div onClick={parentClick} onPointerDown={parentPointerDown}>
        <FavoriteHeartButton
          trackId="tr-1"
          title="Coral Reef"
          isFavorite={false}
          onToggle={onToggle}
        />
      </div>
    );

    const btn = screen.getByRole('button', { name: 'Favorite Coral Reef' });
    expect(btn).toHaveAttribute('aria-pressed', 'false');
    fireEvent.pointerDown(btn);
    fireEvent.click(btn);

    expect(onToggle).toHaveBeenCalledWith('tr-1');
    expect(parentPointerDown).not.toHaveBeenCalled();
    expect(parentClick).not.toHaveBeenCalled();
  });

  it('syncs favorite toggle across library, recentlyAdded, playback, playcards, and Home cards', () => {
    render(<HomeView />);

    const favButtons = screen.getAllByRole('button', { name: 'Favorite Coral Reef' });
    expect(favButtons.length).toBeGreaterThanOrEqual(1);

    fireEvent.click(favButtons[0]);

    expect(useLibraryStore.getState().tracks[0].isFavorite).toBe(true);
    expect(useLibraryStore.getState().recentlyAdded[0].isFavorite).toBe(true);
    expect(usePlaybackStore.getState().currentTrack?.isFavorite).toBe(true);
    expect(usePlaybackStore.getState().queue[0].isFavorite).toBe(true);
    expect(usePlaybackStore.getState().history[0].track.isFavorite).toBe(true);
    expect(usePlayCardsStore.getState().selectedTracks[0].isFavorite).toBe(true);

    const unfavoriteButtons = screen.getAllByRole('button', {
      name: 'Remove Coral Reef from Favorites',
    });
    expect(unfavoriteButtons[0]).toHaveAttribute('aria-pressed', 'true');
  });
});
