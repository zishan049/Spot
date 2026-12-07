import { createRef } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { buildContextQueueFromTrack } from '../../utils/queue';
import { LibraryTrackGrid } from './LibraryGrid';
import { LibraryView } from './LibraryView';
import { CollectionBranchedPanel } from './AlbumBranchedPanel';
import { HomeView } from '../home/HomeView';
import { PlayCardsView } from '../playcards/PlayCardsView';
import { GlobalSearchModal } from '../../components/layout/GlobalSearchModal';
import { QueueView } from '../queue/QueueView';
import { useAppStore } from '../../stores/useAppStore';
import { useLibraryStore } from '../../stores/useLibraryStore';
import { usePlayCardsStore } from '../../stores/usePlayCardsStore';
import { usePlaybackStore } from '../../stores/usePlaybackStore';
import { useSettingsStore } from '../../stores/useSettingsStore';
import type { PlayCard, TrackRow } from '../../types';

function makeTrack(overrides: Partial<TrackRow> = {}): TrackRow {
  return {
    id: 't-avail',
    sourceId: 'src-1',
    path: 'C:/Music/Avail.flac',
    title: 'Available Song',
    artist: 'Artist A',
    album: 'Album A',
    albumArtist: 'Artist A',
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
      sampleRateHz: 44100,
      bitDepth: 16,
      channels: 2,
      durationMs: 180000,
      isLossless: true,
    },
    fileSizeBytes: 20000000,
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

function resetStores(tracks: TrackRow[] = []) {
  delete (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__;
  useSettingsStore.setState((s) => ({
    ...s,
    loaded: true,
    settings: {
      ...s.settings,
      theme: 'music',
      libraryLayout: 'list',
      onboardingCompleted: true,
      lastSeenVersion: '0.1.4',
    },
  }));
  useAppStore.setState({
    route: 'library',
    libraryTab: 'tracks',
    isSearchOpen: false,
    isFullPlayerOpen: false,
  });
  useLibraryStore.setState({
    tracks,
    albums: [],
    artists: [],
    recentlyAdded: tracks,
    isLoading: false,
    isScanning: false,
    error: null,
  });
  usePlayCardsStore.setState({
    playcards: [],
    selectedId: null,
    selectedTracks: [],
    cardTracksById: {},
    error: null,
  });
  usePlaybackStore.setState((s) => ({
    ...s,
    currentTrack: null,
    queue: [],
    history: [],
    error: null,
    status: {
      ...s.status,
      state: 'idle',
      currentTrackId: null,
      queueIndex: null,
      explicitQueueIndices: [],
      positionMs: 0,
      durationMs: 0,
      errorMessage: null,
    },
  }));
}

describe('Unavailable & Moved/Deleted Track Detection and Playback Guards', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    resetStores();
  });

  it('refuses playing or queueing unavailable tracks and auto-skips them in Queue', async () => {
    const t1 = makeTrack({ id: 't1', title: 'Track One' });
    const t2Missing = makeTrack({
      id: 't2',
      title: 'Deleted Track',
      path: 'C:/Music/Deleted.flac',
      availability: 'missing',
      lastError: 'Track file was deleted or moved from its indexed location.',
    });
    const t3 = makeTrack({ id: 't3', title: 'Track Three' });

    const queue = buildContextQueueFromTrack([t1, t2Missing, t3], t1);
    expect(queue.map((t) => t.id)).toEqual(['t1', 't3']);
    expect(buildContextQueueFromTrack([t1, t2Missing, t3], t2Missing)).toEqual([]);

    await usePlaybackStore.getState().playTrack(t1, [t1, t3]);
    expect(usePlaybackStore.getState().currentTrack?.id).toBe('t1');

    // Direct play attempt on missing track does not disrupt active playback
    await usePlaybackStore.getState().playTrack(t2Missing);
    expect(usePlaybackStore.getState().currentTrack?.id).toBe('t1');
    expect(usePlaybackStore.getState().error?.code).toBe('PATH_NOT_FOUND');

    // Queue addition refused
    await usePlaybackStore.getState().addToQueue(t2Missing, false);
    expect(usePlaybackStore.getState().queue.some((t) => t.id === 't2')).toBe(false);

    // Queue auto-skip if an already queued item became unavailable later
    usePlaybackStore.setState((s) => ({
      ...s,
      queue: [t1, t2Missing, t3],
      currentTrack: t1,
      status: { ...s.status, state: 'playing', currentTrackId: 't1', queueIndex: 0 },
    }));
    await usePlaybackStore.getState().next();
    expect(usePlaybackStore.getState().currentTrack?.id).toBe('t3');
    expect(usePlaybackStore.getState().status.queueIndex).toBe(2);
  });

  it('omits Play hit button and hover badge on unavailable LibraryGrid tiles while preserving Details', () => {
    const onPlayOrToggle = vi.fn();
    const onInspect = vi.fn();
    const missing = makeTrack({
      id: 'm1',
      title: 'Moved Audio',
      availability: 'missing',
    });

    const { container } = render(
      <LibraryTrackGrid
        displayedTracks={[missing]}
        scrollContainerRef={createRef<HTMLDivElement>()}
        layoutKey="tracks-unavail"
        currentTrackId={null}
        isPlaying={false}
        onPlayOrToggle={onPlayOrToggle}
        onInspect={onInspect}
        onContextMenu={vi.fn()}
        onHoldStart={vi.fn()}
        onHoldCancel={vi.fn()}
      />
    );

    const tile = container.querySelector('[data-grid-track-id="m1"]');
    expect(tile).toHaveAttribute('data-unavailable', 'true');
    expect(screen.queryByLabelText('Play Moved Audio')).toBeNull();
    expect(container.querySelector('.spot-grid-playbadge')).toBeNull();
    expect(screen.getByRole('status')).toHaveTextContent('Unavailable');

    fireEvent.click(screen.getByLabelText('Details for Moved Audio'));
    expect(onInspect).toHaveBeenCalledWith('m1');
    expect(onPlayOrToggle).not.toHaveBeenCalled();
  });

  it('disables Play/Queue and exposes Locate, Remove, and Re-check in LibraryView and Context Menu', () => {
    const missing = makeTrack({
      id: 'm2',
      title: 'Missing Library Track',
      availability: 'missing',
    });
    const avail = makeTrack({ id: 'a2', title: 'Healthy Track' });
    resetStores([missing, avail]);
    useAppStore.setState({ libraryTab: 'unavailable' });

    render(<LibraryView />);

    expect(screen.getByRole('button', { name: 'Re-check Folders' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Play Missing Library Track' })).toBeNull();

    const queueDisabledBtn = screen.getByRole('button', {
      name: 'Cannot queue unavailable track Missing Library Track',
    });
    expect(queueDisabledBtn).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Locate Missing Library Track' })).toBeEnabled();

    fireEvent.contextMenu(screen.getByText('Missing Library Track'));
    const playMenu = screen.getByRole('menuitem', { name: 'Play Now (Unavailable)' });
    expect(playMenu).toBeDisabled();
    expect(screen.getByRole('menuitem', { name: 'Locate Moved File' })).toBeEnabled();
  });

  it('prevents playing or queueing unavailable tracks across Home, PlayCards, Search, and Queue', async () => {
    const missing = makeTrack({
      id: 'm3',
      title: 'Gone Song',
      availability: 'missing',
    });
    const pc: PlayCard = {
      id: 'pc-1',
      name: 'Missing Mix',
      description: null,
      artworkMode: 'collage',
      customArtworkPath: null,
      trackCount: 1,
      totalDurationMs: 180000,
      createdAt: '2026-12-01T00:00:00Z',
      updatedAt: '2026-12-01T00:00:00Z',
    };

    resetStores([missing]);
    usePlayCardsStore.setState({
      playcards: [pc],
      selectedId: 'pc-1',
      selectedTracks: [missing],
      cardTracksById: { 'pc-1': [missing] },
    });
    usePlaybackStore.setState((s) => ({
      ...s,
      queue: [missing],
    }));

    const { unmount } = render(<HomeView />);
    expect(screen.queryByRole('button', { name: /Play Gone Song/i })).toBeNull();
    expect(screen.getByRole('button', { name: /Shuffle Play/i })).toBeDisabled();
    unmount();

    const playcardsRender = render(<PlayCardsView />);
    expect(screen.getByRole('button', { name: /^Play$/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /^Shuffle$/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Locate Gone Song' })).toBeEnabled();
    playcardsRender.unmount();

    useAppStore.setState({ isSearchOpen: true });
    const searchRender = render(<GlobalSearchModal />);
    fireEvent.change(screen.getByLabelText('Search local library'), {
      target: { value: 'Gone Song' },
    });
    expect(
      await screen.findByRole('button', { name: 'Unavailable track Gone Song' })
    ).toBeDisabled();
    expect(
      screen.getByRole('button', { name: 'Cannot queue unavailable track Gone Song' })
    ).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Locate Gone Song' })).toBeEnabled();
    searchRender.unmount();

    render(<QueueView />);
    expect(screen.getByText('Gone Song').closest('button')).toBeNull();
    expect(screen.getByText('Unavailable')).toBeInTheDocument();
  });

  it('disables Play Album and marks unavailable rows aria-disabled inside CollectionBranchedPanel', () => {
    const missingAlbumTrack = makeTrack({
      id: 'm4',
      title: 'Missing Album Track',
      album: 'Lost Tape',
      availability: 'missing',
    });
    const onPlayCollection = vi.fn();
    const onPlayOrToggleTrack = vi.fn();
    const onOpenTrackRadialMenu = vi.fn();

    render(
      <CollectionBranchedPanel
        kind="album"
        title="Lost Tape"
        subtitle="Artist A · 1 track"
        representativeTrackId="m4"
        tracks={[missingAlbumTrack]}
        currentTrackId={null}
        isPlaying={false}
        onPlayCollection={onPlayCollection}
        onPlayOrToggleTrack={onPlayOrToggleTrack}
        onOpenCollectionRadialMenu={vi.fn()}
        onOpenTrackRadialMenu={onOpenTrackRadialMenu}
        onHoldTrackStart={vi.fn()}
        onHoldCancel={vi.fn()}
        onClose={vi.fn()}
      />
    );

    const playAlbumBtn = screen.getByRole('button', { name: 'Play album Lost Tape' });
    expect(playAlbumBtn).toBeDisabled();
    fireEvent.click(playAlbumBtn);
    expect(onPlayCollection).not.toHaveBeenCalled();

    const rowBtn = screen.getByRole('button', { name: /1\. Missing Album Track/i });
    expect(rowBtn).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(rowBtn);
    expect(onPlayOrToggleTrack).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Circular actions menu for Missing Album Track' }));
    expect(onOpenTrackRadialMenu).toHaveBeenCalled();
  });
});
