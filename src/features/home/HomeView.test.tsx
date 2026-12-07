import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { App } from '../../app/App';
import { HomeView } from './HomeView';
import { useAppStore } from '../../stores/useAppStore';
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

describe('HomeView editorial listening command center & deep-linking', () => {
  beforeEach(() => {
    delete (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__;
    useSettingsStore.setState((s) => ({
      ...s,
      loaded: true,
      settings: {
        ...s.settings,
        theme: 'music',
        navLayout: 'topbar',
        reducedMotion: true,
        onboardingCompleted: true,
        profileName: null,
      },
    }));
    useAppStore.setState({
      route: 'home',
      libraryTab: 'tracks',
      rightPanel: 'closed',
      isSearchOpen: false,
      isFullPlayerOpen: false,
      miniPlayerOverride: 'auto',
      pendingLibraryFocus: null,
      stats: {
        trackCount: 0,
        availableTrackCount: 0,
        missingTrackCount: 0,
        albumCount: 0,
        artistCount: 0,
        sourceCount: 0,
        playcardCount: 0,
        favoriteCount: 0,
      },
    });
    useLibraryStore.setState({
      tracks: [],
      recentlyAdded: [],
      albums: [],
      artists: [],
      sources: [],
      isScanning: false,
      scanProgress: null,
    });
    usePlayCardsStore.setState({
      playcards: [],
      selectedId: null,
      selectedTracks: [],
      cardTracksById: {},
    });
    usePlaybackStore.setState((s) => ({
      ...s,
      currentTrack: null,
      queue: [],
      history: [],
      status: {
        ...s.status,
        state: 'idle',
        currentTrackId: null,
        queueIndex: null,
        explicitQueueIndices: [],
        positionMs: 0,
      },
    }));
  });

  it('shows empty-library setup banner with primary Song Space CTA when zero tracks are indexed', () => {
    render(<HomeView />);

    const heading = screen.getByRole('heading', { level: 1 });
    expect(heading).toHaveTextContent('Welcome to Spot');
    expect(screen.getByRole('button', { name: 'Open Song Space' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Browse Library (0)' })).toBeInTheDocument();
  });

  it('renders adaptive listening command strip, active playing toggle, context queueing, and keyboard radial menu', () => {
    const t1 = makeTrack({ id: 'tr-1', title: 'Coral Reef' });
    const t2 = makeTrack({
      id: 'tr-2',
      title: 'Abandon Ship',
      path: 'C:/Music/AbandonShip.mp3',
      trackNumber: 2,
    });
    const t3 = makeTrack({
      id: 'tr-3',
      title: 'Alien Expanse',
      path: 'C:/Music/AlienExpanse.mp3',
      trackNumber: 3,
    });

    useLibraryStore.setState({
      tracks: [t1, t2, t3],
      recentlyAdded: [t1, t2, t3],
    });
    usePlaybackStore.setState((s) => ({
      ...s,
      currentTrack: t1,
      queue: [t1, t2],
      history: [
        {
          id: 'h-1',
          track: t1,
          playedAt: '2026-12-07T10:00:00Z',
          durationPlayedMs: 30000,
          completed: false,
        },
        {
          id: 'h-2',
          track: t2,
          playedAt: '2026-12-07T09:50:00Z',
          durationPlayedMs: 50000,
          completed: true,
        },
      ],
      status: {
        ...s.status,
        state: 'playing',
        currentTrackId: t1.id,
        queueIndex: 0,
      },
    }));

    render(<HomeView />);

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Your Listening Space');
    expect(screen.getByText('Now Playing')).toBeInTheDocument();
    expect(screen.queryByText('Welcome to Spot')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Browse Library (3)' })).toBeInTheDocument();

    // Clicking active track toggles Play/Pause instead of restarting
    const pauseBtns = screen.getAllByRole('button', { name: /Pause.*Coral Reef/i });
    fireEvent.click(pauseBtns[0]);
    expect(usePlaybackStore.getState().status.state).toBe('paused');

    // Clicking a track in Recently Added builds a context queue for Next playback
    const recentAddedList = screen.getByRole('list', { name: 'Recently Added' });
    fireEvent.click(within(recentAddedList).getByRole('button', { name: 'Play Abandon Ship' }));
    expect(usePlaybackStore.getState().currentTrack?.id).toBe('tr-2');
    expect(usePlaybackStore.getState().queue.map((t) => t.id)).toEqual(['tr-2', 'tr-3']);

    // Keyboard-accessible More actions button opens RadialCommandRing
    const moreBtn = within(recentAddedList).getByRole('button', {
      name: 'More actions for Alien Expanse',
    });
    fireEvent.click(moreBtn);
    const radialMenu = screen.getByRole('menu', { name: 'Radial Quick Actions' });
    expect(radialMenu).toBeInTheDocument();
    expect(within(radialMenu).getByRole('menuitem', { name: 'Add Queue' })).toBeInTheDocument();

    fireEvent.click(within(radialMenu).getByRole('menuitem', { name: 'Play Next' }));
    expect(usePlaybackStore.getState().queue.map((t) => t.id)).toContain('tr-3');
  });

  it('shows Rediscover Mix when library has >= 3 tracks without favorites, and switches to Saved Favorites once favorited', () => {
    const t1 = makeTrack({ id: 'tr-1', title: 'Coral Reef' });
    const t2 = makeTrack({ id: 'tr-2', title: 'Abandon Ship' });
    const t3 = makeTrack({ id: 'tr-3', title: 'Alien Expanse' });
    useLibraryStore.setState({
      tracks: [t1, t2, t3],
      recentlyAdded: [t1],
    });

    render(<HomeView />);
    expect(screen.getByRole('heading', { level: 2, name: 'Rediscover Mix' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 2, name: 'Saved Favorites' })).not.toBeInTheDocument();

    const favBtn = screen.getAllByRole('button', { name: 'Favorite Coral Reef' })[0];
    fireEvent.click(favBtn);

    expect(screen.getByRole('heading', { level: 2, name: 'Saved Favorites' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 2, name: 'Rediscover Mix' })).not.toBeInTheDocument();
  });

  it('plays PlayCards directly from Home and deep-links Albums & Artists into Library branched panels', () => {
    const t1 = makeTrack({ id: 'tr-1', title: 'Coral Reef', artist: 'Simon Chylinski', album: 'Subnautica' });
    const t2 = makeTrack({
      id: 'tr-2',
      title: 'Abandon Ship',
      artist: 'Simon Chylinski',
      album: 'Subnautica',
      trackNumber: 2,
    });
    useLibraryStore.setState({
      tracks: [t1, t2],
      recentlyAdded: [t1, t2],
      albums: [
        {
          album: 'Subnautica',
          artist: 'Simon Chylinski',
          trackCount: 2,
          totalDurationMs: 136000,
          artworkHash: null,
          representativeTrackId: 'tr-1',
          hasArtwork: false,
          year: 2018,
        },
      ],
      artists: [
        {
          artist: 'Simon Chylinski',
          trackCount: 2,
          albumCount: 1,
          representativeTrackId: 'tr-1',
          hasArtwork: false,
        },
      ],
    });
    usePlayCardsStore.setState({
      playcards: [
        {
          id: 'pc-1',
          name: 'Deep Sea Focus',
          description: 'Ambient tracks',
          artworkMode: 'collage',
          customArtworkPath: null,
          trackCount: 2,
          totalDurationMs: 136000,
          createdAt: '2026-12-01T00:00:00Z',
          updatedAt: '2026-12-01T00:00:00Z',
        },
      ],
      cardTracksById: {
        'pc-1': [t1, t2],
      },
    });

    render(<App />);

    // Play PlayCard directly from Home
    fireEvent.click(screen.getByRole('button', { name: 'Play PlayCard Deep Sea Focus' }));
    expect(usePlaybackStore.getState().currentTrack?.id).toBe('tr-1');
    expect(usePlaybackStore.getState().queue.map((t) => t.id)).toEqual(['tr-1', 'tr-2']);

    // Deep-link Album from Home -> opens Library Albums tab with album-branched-panel expanded
    fireEvent.click(screen.getByRole('button', { name: 'Open album Subnautica by Simon Chylinski' }));
    expect(useAppStore.getState().route).toBe('library');
    expect(useAppStore.getState().libraryTab).toBe('albums');
    expect(screen.getByTestId('album-branched-panel')).toBeInTheDocument();
    expect(screen.getByText('1. Coral Reef')).toBeInTheDocument();

    // Navigate back Home and deep-link Artist -> opens Library Artists tab with artist-branched-panel expanded
    fireEvent.click(screen.getAllByRole('button', { name: 'Home' })[0]);
    fireEvent.click(screen.getByRole('button', { name: 'Open artist Simon Chylinski' }));
    expect(useAppStore.getState().route).toBe('library');
    expect(useAppStore.getState().libraryTab).toBe('artists');
    expect(screen.getByTestId('artist-branched-panel')).toBeInTheDocument();
  });
});
