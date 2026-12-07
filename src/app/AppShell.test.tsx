import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { App } from './App';
import { useSettingsStore } from '../stores/useSettingsStore';
import { useAppStore } from '../stores/useAppStore';
import { useLibraryStore } from '../stores/useLibraryStore';
import { usePlaybackStore } from '../stores/usePlaybackStore';
import { useUpdaterStore } from '../stores/useUpdaterStore';
import { useLyricsStore } from '../stores/useLyricsStore';
import { hydrateStoresFromSettings } from '../stores/hydratePreferences';

describe('AppShell theme switching, flat nav, search modal, miniplayer auto-hide, and global playback', () => {
  beforeEach(() => {
    useSettingsStore.setState((s) => ({
      ...s,
      loaded: true,
      settings: {
        ...s.settings,
        theme: 'music',
        navLayout: 'sidebar',
        libraryLayout: 'list',
        libraryFormatFilter: '',
        autoCheckUpdates: false,
        autoTranscribeLyrics: false,
        onboardingCompleted: true,
      },
    }));
    useUpdaterStore.setState({
      status: 'idle',
      currentVersion: '0.1.4',
      newVersion: null,
      releaseDate: null,
      releaseNotes: null,
      downloadProgress: 0,
      downloadedBytes: 0,
      totalBytes: 0,
      errorMessage: null,
      bannerDismissed: false,
      lastCheckedAt: null,
      isReleaseNotesOpen: false,
    });
    useAppStore.setState({
      route: 'home',
      libraryTab: 'tracks',
      settingsBranch: 'appearance',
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
      status: {
        ...s.status,
        state: 'idle',
        currentTrackId: null,
        queueIndex: null,
        explicitQueueIndices: [],
        positionMs: 0,
      },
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
    expect(screen.getByRole('dialog', { name: /Spot First Launch Setup/i })).toBeInTheDocument();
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
    fireEvent.click(screen.getByRole('button', { name: /Browse Library/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Play Midnight Signal' }));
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

    fireEvent.click(screen.getByRole('button', { name: /Browse Library/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Play Midnight Signal' }));

    // Open Queue tab inside LibraryView (count matches Up Next across UI = 0 when 1 track playing)
    fireEvent.click(screen.getByRole('tab', { name: /Queue \(0\)/i }));
    expect(useAppStore.getState().route).toBe('library');
    expect(useAppStore.getState().libraryTab).toBe('queue');
    expect(screen.getByText('Playback Queue')).toBeInTheDocument();

    // Open Right Panel Queue drawer with RubberSegment tabs and Up Next excluding active track
    fireEvent.click(screen.getByLabelText('Open queue panel'));
    const rightPanel = screen.getByLabelText('Playback Queue Panel');
    expect(within(rightPanel).getByLabelText('Drawer sections')).toBeInTheDocument();
    expect(within(rightPanel).getByText('Now Playing')).toBeInTheDocument();
    expect(within(rightPanel).getByText('Up Next (0) →')).toBeInTheDocument();
    expect(within(rightPanel).getByText('No upcoming tracks queued')).toBeInTheDocument();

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
    fireEvent.click(screen.getByRole('button', { name: /Browse Library/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Favorite Midnight Signal' }));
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

  it('navigates to Smart Sort and Settings views cleanly and switches Sidebar / Floating Navbar layouts without BranchedMenu', async () => {
    render(<App />);

    expect(screen.getByLabelText('Primary navigation').tagName).toBe('ASIDE');

    fireEvent.click(screen.getByTestId('nav-layout-toggle'));
    expect(useSettingsStore.getState().settings.navLayout).toBe('topbar');
    expect(screen.getByLabelText('Primary navigation').tagName).toBe('NAV');

    // No BranchedMenu popover or top-level Queue item in FloatingNavPill
    expect(screen.queryByRole('button', { name: 'Queue' })).not.toBeInTheDocument();
    expect(screen.queryByText('Library Branches')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Smart Sort' }));
    expect(screen.getByText(/Organizes songs into/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    expect(await screen.findByText('Appearance & Layout')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'Sidebar' }));
    expect(useSettingsStore.getState().settings.navLayout).toBe('sidebar');
    expect(screen.getByLabelText('Primary navigation').tagName).toBe('ASIDE');

    fireEvent.click(screen.getByRole('button', { name: 'Shortcuts' }));
    expect(await screen.findByText('Keyboard Shortcuts')).toBeInTheDocument();
    expect(screen.getByText('Playback & Seek')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Backup & Cache' }));
    expect(await screen.findByRole('button', { name: 'Save Backup' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Clear Artwork Cache' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Clear Waveform Cache' })).toBeInTheDocument();
  });

  it('keeps TitleBar controls accessible while Full Player is open and clears removed tracks everywhere', async () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /Browse Library/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Play Midnight Signal' }));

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

  it('plays only the clicked single track without auto-queueing library tracks while preserving explicit Queue items', async () => {
    const base = useLibraryStore.getState().tracks[0];
    const secondTrack = {
      ...base,
      id: 't2',
      path: 'C:/Music/Orbit.flac',
      title: 'Orbit Echo',
    };
    const thirdTrack = {
      ...base,
      id: 't3',
      path: 'C:/Music/Nova.flac',
      title: 'Nova Pulse',
    };
    useLibraryStore.setState({
      tracks: [base, secondTrack, thirdTrack],
    });

    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /Browse Library/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Play Midnight Signal' }));

    // Playing t1 from Library plays only t1 without auto-queueing t2/t3
    expect(usePlaybackStore.getState().queue.map((t) => t.id)).toEqual(['t1']);
    expect(screen.getByRole('tab', { name: /Queue \(0\)/i })).toBeInTheDocument();

    // Explicit Add to Queue adds Orbit Echo and syncs counts
    fireEvent.click(screen.getByLabelText('Queue Orbit Echo'));
    expect(usePlaybackStore.getState().queue.map((t) => t.id)).toEqual(['t1', 't2']);
    expect(usePlaybackStore.getState().status.explicitQueueIndices).toEqual([1]);
    expect(screen.getByRole('tab', { name: /Queue \(1\)/i })).toBeInTheDocument();

    // Playing a single track when Queue has manual items keeps manual items in Up Next without adding library tracks
    fireEvent.click(screen.getByRole('button', { name: 'Play Nova Pulse' }));
    expect(usePlaybackStore.getState().queue.map((t) => t.id)).toEqual(['t3', 't2']);
    expect(usePlaybackStore.getState().status.explicitQueueIndices).toEqual([1]);
    expect(screen.getByRole('tab', { name: /Queue \(1\)/i })).toBeInTheDocument();

    // Clicking Queue drawer shows matching Up Next (1) ->
    fireEvent.click(screen.getByLabelText('Open queue panel'));
    expect(screen.getByText('Up Next (1) →')).toBeInTheDocument();

    // Advancing via next() moves Nova Pulse into collapsible Played Earlier (1) & leaves Up Next (0)
    await usePlaybackStore.getState().next();
    expect(usePlaybackStore.getState().currentTrack?.id).toBe('t2');
    expect(usePlaybackStore.getState().status.queueIndex).toBe(1);
    expect(screen.getByText('Up Next (0) →')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Queue \(0\)/i })).toBeInTheDocument();
    const earlierToggle = screen.getByRole('button', { name: /Played Earlier \(1\)/i });
    expect(earlierToggle).toBeInTheDocument();
    fireEvent.click(earlierToggle);
    expect(screen.getAllByText('Nova Pulse').length).toBeGreaterThanOrEqual(1);

    // Clear Queue preserves Now Playing t2 and drops Played Earlier
    await usePlaybackStore.getState().clearQueue();
    expect(usePlaybackStore.getState().currentTrack?.id).toBe('t2');
    expect(usePlaybackStore.getState().queue.map((t) => t.id)).toEqual(['t2']);
    expect(usePlaybackStore.getState().status.queueIndex).toBe(0);
    expect(screen.getByRole('tab', { name: /Queue \(0\)/i })).toBeInTheDocument();
    expect(screen.getByText('Up Next (0) →')).toBeInTheDocument();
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
    fireEvent.click(screen.getByRole('button', { name: /Browse Library/i }));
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

  it('toggles custom SpotCheckbox state cleanly for multi-track selection in Library', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /Browse Library/i }));

    const checkbox = screen.getByRole('checkbox', { name: 'Select Midnight Signal' });
    expect(checkbox).not.toBeChecked();
    expect(checkbox.closest('label')?.querySelector('.spot-checkbox')).not.toHaveClass('is-checked');

    fireEvent.click(checkbox);
    expect(checkbox).toBeChecked();
    expect(checkbox.closest('label')?.querySelector('.spot-checkbox')).toHaveClass('is-checked');
    expect(screen.getByText('1 selected')).toBeInTheDocument();
  });

  it('opens Artist BranchedMenu on artist click, uses Circular Context Menu, renders theme-colored seeker dot, and remembers user preferences', () => {
    const firstTrack = {
      ...useLibraryStore.getState().tracks[0],
      trackNumber: 1,
    };
    const secondTrack = {
      ...firstTrack,
      id: 't2',
      path: 'C:/Music/Orbit.flac',
      title: 'Orbit Echo',
      album: 'Solar Horizon',
      trackNumber: 2,
    };
    useLibraryStore.setState({
      tracks: [firstTrack, secondTrack],
      artists: [
        {
          artist: 'Northbound',
          trackCount: 2,
          albumCount: 2,
          representativeTrackId: 't1',
        },
      ],
    });

    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /Browse Library/i }));
    fireEvent.click(screen.getByRole('tab', { name: /Artists \(1\)/i }));

    // Left-click Artist -> expands BranchedMenu showing tracks across artist releases
    const artistCard = screen.getByRole('button', { name: 'Artist Northbound' });
    fireEvent.click(artistCard);

    expect(screen.getByTestId('artist-branched-panel')).toBeInTheDocument();
    expect(screen.getByText('1. Midnight Signal')).toBeInTheDocument();
    expect(screen.getByText('2. Orbit Echo')).toBeInTheDocument();

    // Right-click branched track -> opens Circular Context Menu and plays single track
    const branchedTrackBtn = screen.getByRole('button', { name: /2\. Orbit Echo/i });
    fireEvent.contextMenu(branchedTrackBtn, { clientX: 340, clientY: 260 });
    expect(screen.getByRole('menu', { name: 'Radial Quick Actions' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Play Track' }));
    expect(usePlaybackStore.getState().currentTrack?.id).toBe('t2');
    expect(usePlaybackStore.getState().queue.map((t) => t.id)).toEqual(['t2']);

    // Right-click Artist -> Circular Context Menu Play Artist queues all artist tracks
    fireEvent.contextMenu(artistCard, { clientX: 280, clientY: 220 });
    expect(screen.getByRole('menu', { name: 'Radial Quick Actions' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Play Artist' }));
    expect(usePlaybackStore.getState().currentTrack?.id).toBe('t1');
    expect(usePlaybackStore.getState().queue.map((t) => t.id)).toEqual(['t1', 't2']);

    // Verify Seeker's dot uses var(--accent) (Music Green / Studio Black)
    const slider = screen.getByRole('slider', { name: 'Seek playback position' });
    const thumbDot = slider.querySelector('[aria-hidden="true"].rounded-full.w-3\\.5.h-3\\.5');
    expect(thumbDot).toBeInTheDocument();
    expect(thumbDot).toHaveClass('bg-[var(--accent)]');

    // Verify user preferences save into settings & hydrate back across launches cleanly
    fireEvent.click(screen.getByRole('tab', { name: /All Tracks/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Grid view' }));
    expect(useSettingsStore.getState().settings.libraryLayout).toBe('grid');
    expect(useSettingsStore.getState().settings.defaultLibraryView).toBe('tracks');

    hydrateStoresFromSettings({
      ...useSettingsStore.getState().settings,
      activeRoute: 'library',
      defaultLibraryView: 'artists',
      sidebarWidth: 290,
      sidebarCollapsed: true,
      rightPanel: 'queue',
      smartSortTargetRoot: 'D:/SortedMusic',
    });
    expect(useAppStore.getState().route).toBe('library');
    expect(useAppStore.getState().libraryTab).toBe('artists');
    expect(useAppStore.getState().sidebarWidth).toBe(290);
    expect(useAppStore.getState().sidebarCollapsed).toBe(true);
    expect(useAppStore.getState().rightPanel).toBe('queue');
  });

  it('opens custom TrackContextMenu when right-clicking Queue tracks and Full Player context menu inside Full Player', () => {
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
    fireEvent.click(screen.getByRole('button', { name: /Browse Library/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Play Midnight Signal' }));
    fireEvent.click(screen.getByLabelText('Queue Orbit Echo'));

    fireEvent.click(screen.getByLabelText('Open full player'));
    const fullPlayerDialog = screen.getByRole('dialog', { name: 'Full Player' });
    expect(fullPlayerDialog).toBeInTheDocument();

    // Right-click queued track row inside Full Player -> opens Spot TrackContextMenu with Remove from Queue
    const queuedBtn = within(fullPlayerDialog).getAllByRole('button', { name: /Orbit Echo/i })[0];
    fireEvent.contextMenu(queuedBtn, { clientX: 600, clientY: 320 });

    const queueItemMenu = screen.getByRole('menu', { name: 'Actions for Orbit Echo' });
    expect(queueItemMenu).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Remove from Queue' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('menuitem', { name: 'Add to Favorites' }));
    expect(useLibraryStore.getState().tracks.find((t) => t.id === 't2')?.isFavorite).toBe(true);

    // Right-click empty Full Player workspace -> opens Full Player ContextMenu instead of browser menu
    fireEvent.contextMenu(fullPlayerDialog, { clientX: 200, clientY: 200 });
    expect(screen.getByRole('menuitem', { name: /Close Full Player/i })).toBeInTheDocument();
  });

  it('renders Application & Updates Settings card, keeps auto-check off by default, and displays UpdateNotice banner & progress', async () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    fireEvent.click(screen.getByRole('button', { name: 'Updates' }));

    const updatesSection = await screen.findByRole('region', { name: 'App Updates' });
    expect(within(updatesSection).getByText('Current Version')).toBeInTheDocument();
    expect(within(updatesSection).getByRole('button', { name: /Check for Updates/i })).toBeInTheDocument();

    const autoCheckToggle = within(updatesSection).getByRole('checkbox', {
      name: 'Check for updates on launch',
    });
    expect(autoCheckToggle).not.toBeChecked();
    fireEvent.click(autoCheckToggle);
    expect(autoCheckToggle).toBeChecked();
    expect(useSettingsStore.getState().settings.autoCheckUpdates).toBe(true);

    // Simulate an available update from GitHub Releases
    useUpdaterStore.setState({
      status: 'available',
      newVersion: '0.2.0',
      releaseDate: '2026-11-27T00:00:00Z',
      releaseNotes: '- Signed Windows NSIS installer icon\n- Linux DEB & AppImage updates',
      bannerDismissed: false,
    });

    const noticeBanner = await screen.findByRole('status', {
      name: 'Application Update Notification',
    });
    expect(within(noticeBanner).getByText('Spot v0.2.0 Available')).toBeInTheDocument();

    fireEvent.click(within(noticeBanner).getByRole('button', { name: /Release Notes/i }));
    const notesDialog = await screen.findByRole('dialog', {
      name: 'Release notes for Spot v0.2.0',
    });
    expect(within(notesDialog).getByText(/Signed Windows NSIS installer icon/i)).toBeInTheDocument();
    fireEvent.click(within(notesDialog).getByRole('button', { name: 'Close' }));

    // Transition to downloading progress -> ready state ("Restart to Update")
    useUpdaterStore.setState({
      status: 'downloading',
      downloadProgress: 64,
      downloadedBytes: 12 * 1024 * 1024,
      totalBytes: 18 * 1024 * 1024,
    });
    await waitFor(() => {
      expect(screen.getAllByText('64%').length).toBeGreaterThanOrEqual(1);
    });

    useUpdaterStore.setState({
      status: 'ready',
      downloadProgress: 100,
    });
    await waitFor(() => {
      expect(
        within(screen.getByRole('status', { name: 'Application Update Notification' })).getByRole(
          'button',
          { name: /Restart to Update/i }
        )
      ).toBeInTheDocument();
    });
  });

  it('shows seekable audio waveform in Full Player when track has no lyrics and auto lyrics is off', async () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /Browse Library/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Play Midnight Signal' }));
    fireEvent.click(screen.getByLabelText('Open full player'));

    const fullPlayerDialog = screen.getByRole('dialog', { name: 'Full Player' });
    useLyricsStore.setState({ waveformTrackId: 't1', waveformPeaks: [0.25, 0.8, 0.45] });

    await waitFor(() => {
      expect(within(fullPlayerDialog).getByText('Waveform')).toBeInTheDocument();
    });

    fireEvent.click(within(fullPlayerDialog).getByRole('tab', { name: 'Lyrics' }));
    expect(within(fullPlayerDialog).getByText('Click waveform to jump')).toBeInTheDocument();
    const waveformSliders = within(fullPlayerDialog).getAllByRole('slider', {
      name: 'Track playback waveform',
    });
    expect(waveformSliders).toHaveLength(2);
    expect(within(fullPlayerDialog).getAllByText('Waveform')).toHaveLength(2);

    // Seeking via the playback waveform updates playback position
    fireEvent.keyDown(waveformSliders[1], { key: 'ArrowRight' });
    await waitFor(() => {
      expect(usePlaybackStore.getState().status.positionMs).toBeGreaterThanOrEqual(5000);
    });

    // Turning Auto Lyrics on switches out of the auto-off waveform fallback
    useSettingsStore.setState((s) => ({
      ...s,
      settings: { ...s.settings, autoTranscribeLyrics: true },
    }));

    await waitFor(() => {
      expect(within(fullPlayerDialog).getByText('No lyrics found for this song yet.')).toBeInTheDocument();
    });
  });
});
