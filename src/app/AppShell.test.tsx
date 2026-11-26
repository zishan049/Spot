import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { App } from './App';
import { useSettingsStore } from '../stores/useSettingsStore';
import { useAppStore } from '../stores/useAppStore';
import { useLibraryStore } from '../stores/useLibraryStore';
import { usePlaybackStore } from '../stores/usePlaybackStore';

describe('AppShell theme switching, flat nav, search modal, miniplayer auto-hide, and global playback', () => {
  beforeEach(() => {
    useSettingsStore.setState((s) => ({
      ...s,
      loaded: true,
      settings: {
        ...s.settings,
        theme: 'music',
        navLayout: 'sidebar',
        onboardingCompleted: true,
      },
    }));
    useAppStore.setState({
      route: 'home',
      libraryTab: 'tracks',
      rightPanel: 'closed',
      sidebarWidth: 236,
      sidebarCollapsed: false,
      isSearchOpen: false,
      isFullPlayerOpen: false,
      miniPlayerOverride: 'auto',
    });
    usePlaybackStore.setState((s) => ({
      ...s,
      currentTrack: null,
      queue: [],
      status: { ...s.status, state: 'idle', currentTrackId: null, positionMs: 0 },
    }));
    useLibraryStore.setState({
      tracks: [
        {
          id: 't1',
          sourceId: 's1',
          path: 'C:/Music/Midnight.flac',
          title: 'Midnight Signal',
          artist: 'Northbound',
          album: 'Night Drive',
          audio: {
            fileExtension: 'flac',
            container: 'FLAC',
            codec: 'FLAC',
            sampleRateHz: 44100,
            bitDepth: 16,
            durationMs: 210000,
            isLossless: true,
          },
          fileSizeBytes: 24000000,
          hasArtwork: false,
          isFavorite: false,
          availability: 'available',
          dateAdded: '2026-11-25T10:00:00Z',
          dateModified: '2026-11-25T10:00:00Z',
        },
      ],
      albums: [],
      artists: [],
      recentlyAdded: [],
    });
  });

  it('switches between Spot Music and Spot Studio including two-theme app logo without altering library data', () => {
    const { container } = render(<App />);

    expect(screen.getByLabelText('Primary navigation')).toBeInTheDocument();
    expect(document.documentElement.getAttribute('data-theme')).toBe('music');
    expect(container.querySelector('[data-logo-theme="music"]')).not.toBeNull();

    const toggleBtn = screen.getByTestId('theme-toggle');
    fireEvent.click(toggleBtn);
    expect(document.documentElement.getAttribute('data-theme')).toBe('studio');
    expect(container.querySelector('[data-logo-theme="studio"]')).not.toBeNull();
    expect(useLibraryStore.getState().tracks).toHaveLength(1);
  });

  it('shows FirstLaunchWizard when onboarding is incomplete and allows skipping', () => {
    useSettingsStore.setState((s) => ({
      ...s,
      loaded: true,
      settings: { ...s.settings, onboardingCompleted: false },
    }));
    render(<App />);
    expect(screen.getByRole('dialog', { name: /Spot Desktop First Launch Setup/i })).toBeInTheDocument();
    fireEvent.click(screen.getByText('Skip setup'));
    expect(useSettingsStore.getState().settings.onboardingCompleted).toBe(true);
  });

  it('auto-hides MiniPlayer when idle/stopped and lets ArrowUp / ArrowDown call and hide it', async () => {
    render(<App />);

    // Auto-hidden at idle startup
    const playerBar = document.querySelector('footer[aria-label="Persistent player bar"]');
    expect(playerBar).toHaveAttribute('data-hidden', 'true');

    // User presses ArrowUp to call MiniPlayer
    fireEvent.keyDown(window, { key: 'ArrowUp' });
    expect(playerBar).toHaveAttribute('data-hidden', 'false');

    // User presses ArrowDown to hide MiniPlayer
    fireEvent.keyDown(window, { key: 'ArrowDown' });
    expect(playerBar).toHaveAttribute('data-hidden', 'true');

    // Playing a track reveals MiniPlayer automatically; clicking Stop hides it
    fireEvent.click(screen.getByText('Browse Library (0)'));
    fireEvent.click(screen.getByLabelText('Play Midnight Signal'));
    expect(playerBar).toHaveAttribute('data-hidden', 'false');
    expect(playerBar).toHaveTextContent('Midnight Signal');

    fireEvent.click(screen.getByLabelText('Stop playback'));
    await waitFor(() => {
      expect(playerBar).toHaveAttribute('data-hidden', 'true');
    });
  });

  it('keeps Queue accessible under Library tabs with no BranchedMenu in Sidebar or Navbar and preserves playback', () => {
    render(<App />);
    expect(screen.queryByText('Local index')).not.toBeInTheDocument();

    fireEvent.click(screen.getByText('Browse Library (0)'));
    fireEvent.click(screen.getByLabelText('Play Midnight Signal'));

    // Open Queue tab inside LibraryView (no BranchedMenu tree in Sidebar)
    fireEvent.click(screen.getByRole('tab', { name: /Queue \(1\)/i }));
    expect(useAppStore.getState().route).toBe('library');
    expect(useAppStore.getState().libraryTab).toBe('queue');
    expect(screen.getByText('Playback Queue')).toBeInTheDocument();

    // Open Right Panel Queue drawer with RubberSegment tabs and Up Next excluding active track
    fireEvent.click(screen.getByLabelText('Open queue panel'));
    expect(screen.getByLabelText('Drawer sections')).toBeInTheDocument();
    expect(screen.getByText('Now Playing')).toBeInTheDocument();
    expect(screen.getByText('Up Next (0) →')).toBeInTheDocument();
    expect(screen.getByText('No upcoming tracks queued')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('theme-toggle'));
    expect(document.documentElement.getAttribute('data-theme')).toBe('studio');
  });

  it('opens Search dropdown modal smoothly from the header pill instead of navigating to a separate page', () => {
    render(<App />);
    fireEvent.click(screen.getByTestId('search-pill-trigger'));
    expect(screen.getByRole('dialog', { name: 'Global Search' })).toBeInTheDocument();

    const input = screen.getByPlaceholderText(/Search indexed tracks, albums, artists, or PlayCards/i);
    fireEvent.change(input, { target: { value: 'Midnight' } });
  });

  it('toggles favorites and opens PlayCards creation flow cleanly', async () => {
    render(<App />);
    fireEvent.click(screen.getByText('Browse Library (0)'));
    fireEvent.click(screen.getByLabelText('Favorite Midnight Signal'));
    expect(useLibraryStore.getState().tracks[0].isFavorite).toBe(true);

    fireEvent.click(screen.getByText('PlayCards'));
    fireEvent.click(screen.getByText('New PlayCard'));
    fireEvent.change(screen.getByPlaceholderText('e.g. Late Night Lossless'), {
      target: { value: 'Studio Mix' },
    });
    fireEvent.click(screen.getByText('Create'));
    await waitFor(() => {
      expect(screen.getAllByText('Studio Mix').length).toBeGreaterThanOrEqual(1);
    });
  });

  it('navigates to Smart Sort and Settings views cleanly and switches Sidebar / Floating Navbar layouts without BranchedMenu', () => {
    render(<App />);

    expect(screen.getByLabelText('Primary navigation').tagName).toBe('ASIDE');

    fireEvent.click(screen.getByTestId('nav-layout-toggle'));
    expect(useSettingsStore.getState().settings.navLayout).toBe('topbar');
    expect(screen.getByLabelText('Primary navigation').tagName).toBe('NAV');

    // No BranchedMenu popover or top-level Queue item in FloatingNavPill
    expect(screen.queryByRole('button', { name: 'Queue' })).not.toBeInTheDocument();
    expect(screen.queryByText('Library Branches')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Smart Sort' }));
    expect(screen.getByText(/Organizes files into/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    expect(screen.getByText('Export Metadata Backup')).toBeInTheDocument();
    expect(screen.getByText('Keyboard Shortcuts')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'Sidebar' }));
    expect(useSettingsStore.getState().settings.navLayout).toBe('sidebar');
    expect(screen.getByLabelText('Primary navigation').tagName).toBe('ASIDE');
  });

  it('keeps TitleBar controls accessible while Full Player is open and clears removed tracks everywhere', async () => {
    render(<App />);
    fireEvent.click(screen.getByText('Browse Library (0)'));
    fireEvent.click(screen.getByLabelText('Play Midnight Signal'));

    // Open Full Player; persistent TitleBar Search pill & Theme toggle stay interactive
    fireEvent.click(screen.getByLabelText('Open full player'));
    expect(screen.getByRole('dialog', { name: 'Full Player' })).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('theme-toggle'));
    expect(document.documentElement.getAttribute('data-theme')).toBe('studio');

    fireEvent.click(screen.getByTestId('search-pill-trigger'));
    expect(screen.getByRole('dialog', { name: 'Global Search' })).toBeInTheDocument();

    // Remove active track -> disappears from MiniPlayer, Queue, and closes Full Player
    await useLibraryStore.getState().removeTrackFromIndex('t1');

    await waitFor(() => {
      expect(usePlaybackStore.getState().currentTrack).toBeNull();
      expect(usePlaybackStore.getState().queue).toHaveLength(0);
      expect(useAppStore.getState().isFullPlayerOpen).toBe(false);
    });
    const playerBar = document.querySelector('footer[aria-label="Persistent player bar"]');
    expect(playerBar).toHaveAttribute('data-hidden', 'true');
  });

  it('plays single Library track without auto-queuing all tracks and preserves Now Playing when clearing queue', async () => {
    const secondTrack = {
      ...useLibraryStore.getState().tracks[0],
      id: 't2',
      path: 'C:/Music/Orbit.flac',
      title: 'Orbit Echo',
    };
    useLibraryStore.setState((s) => ({
      tracks: [...s.tracks, secondTrack],
    }));

    render(<App />);
    fireEvent.click(screen.getByText('Browse Library (0)'));
    fireEvent.click(screen.getByLabelText('Play Midnight Signal'));

    // Playing t1 from Library must NOT auto-queue t2
    expect(usePlaybackStore.getState().queue.map((t) => t.id)).toEqual(['t1']);

    // Queue t2 explicitly, then Clear Queue -> keeps t1 playing and drops Up Next t2
    fireEvent.click(screen.getByLabelText('Queue Orbit Echo'));
    expect(usePlaybackStore.getState().queue.map((t) => t.id)).toEqual(['t1', 't2']);

    await usePlaybackStore.getState().clearQueue();
    expect(usePlaybackStore.getState().currentTrack?.id).toBe('t1');
    expect(usePlaybackStore.getState().queue.map((t) => t.id)).toEqual(['t1']);
  });

  it('resizes sidebar continuously without stale drag closure and keeps expand trigger visible when collapsed', () => {
    render(<App />);
    const sidebar = screen.getByLabelText('Primary navigation');
    const resizeHandle = screen.getByRole('separator', { name: 'Resize sidebar' });

    expect(sidebar).toHaveStyle({ width: '236px' });

    fireEvent.mouseDown(resizeHandle, { button: 0, clientX: 236 });
    fireEvent.mouseMove(window, { clientX: 266 });
    fireEvent.mouseMove(window, { clientX: 296 });
    fireEvent.mouseUp(window);

    expect(useAppStore.getState().sidebarWidth).toBe(296);
    expect(sidebar).toHaveStyle({ width: '296px' });

    fireEvent.click(screen.getByLabelText('Collapse sidebar'));
    expect(useAppStore.getState().sidebarCollapsed).toBe(true);
    expect(sidebar).toHaveStyle({ width: '68px' });
    const expandBtn = screen.getByLabelText('Expand sidebar');
    expect(expandBtn).toBeVisible();
    fireEvent.click(expandBtn);
    expect(useAppStore.getState().sidebarCollapsed).toBe(false);
  });

  it('opens Album BranchedMenu on album click and uses Circular Context Menu to play album or single track', () => {
    const firstTrack = {
      ...useLibraryStore.getState().tracks[0],
      trackNumber: 1,
    };
    const secondTrack = {
      ...firstTrack,
      id: 't2',
      path: 'C:/Music/Orbit.flac',
      title: 'Orbit Echo',
      trackNumber: 2,
    };
    useLibraryStore.setState({
      tracks: [firstTrack, secondTrack],
      albums: [
        {
          album: 'Night Drive',
          artist: 'Northbound',
          trackCount: 2,
          totalDurationMs: 420000,
          artworkHash: null,
          representativeTrackId: 't1',
          year: 2025,
        },
      ],
    });

    render(<App />);
    fireEvent.click(screen.getByText('Browse Library (0)'));
    fireEvent.click(screen.getByRole('tab', { name: /Albums \(1\)/i }));

    // Left-click Album -> expands BranchedMenu showing tracks in the album
    const albumCard = screen.getByRole('button', { name: 'Album Night Drive by Northbound' });
    fireEvent.click(albumCard);

    const branchedPanel = screen.getByTestId('album-branched-panel');
    expect(branchedPanel).toBeInTheDocument();
    expect(screen.getByText('1. Midnight Signal')).toBeInTheDocument();
    expect(screen.getByText('2. Orbit Echo')).toBeInTheDocument();

    // Right-click branched track -> opens Circular Context Menu (RadialCommandRing) and play single track
    const branchedTrackBtn = screen.getByRole('button', { name: /2\. Orbit Echo/i });
    fireEvent.contextMenu(branchedTrackBtn, { clientX: 320, clientY: 260 });

    const radialMenu = screen.getByRole('menu', { name: 'Radial Quick Actions' });
    expect(radialMenu).toBeInTheDocument();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Play Track' }));

    expect(usePlaybackStore.getState().currentTrack?.id).toBe('t2');
    expect(usePlaybackStore.getState().queue.map((t) => t.id)).toEqual(['t2']);

    // Right-click Album -> opens Circular Context Menu and Play Album queues all album tracks
    fireEvent.contextMenu(albumCard, { clientX: 280, clientY: 220 });
    expect(screen.getByRole('menu', { name: 'Radial Quick Actions' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Play Album' }));

    expect(usePlaybackStore.getState().currentTrack?.id).toBe('t1');
    expect(usePlaybackStore.getState().queue.map((t) => t.id)).toEqual(['t1', 't2']);
  });
});
