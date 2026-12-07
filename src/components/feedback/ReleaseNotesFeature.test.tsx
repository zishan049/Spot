import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { BUNDLED_RELEASE_NOTES, mergeReleaseLists } from '../../data/bundledReleaseNotes';
import { App } from '../../app/App';
import { SettingsView } from '../../features/settings/SettingsView';
import { GlobalSearchModal } from '../layout/GlobalSearchModal';
import { ReleaseNotesModal } from './ReleaseNotesModal';
import { useAppStore } from '../../stores/useAppStore';
import { useLibraryStore } from '../../stores/useLibraryStore';
import { usePlaybackStore } from '../../stores/usePlaybackStore';
import { useReleaseNotesStore } from '../../stores/useReleaseNotesStore';
import { useSettingsStore } from '../../stores/useSettingsStore';
import { useUpdaterStore } from '../../stores/useUpdaterStore';

function installDialogPolyfill() {
  const showModalSpy = vi.fn(function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  });
  const closeSpy = vi.fn(function (this: HTMLDialogElement, returnValue = '') {
    this.returnValue = returnValue;
    this.removeAttribute('open');
    this.dispatchEvent(new Event('close'));
  });

  HTMLDialogElement.prototype.showModal = showModalSpy;
  HTMLDialogElement.prototype.close = closeSpy;
  return { showModalSpy, closeSpy };
}

function resetFeatureStores(lastSeenVersion: string | null = '0.1.4') {
  delete (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__;

  useSettingsStore.setState((s) => ({
    ...s,
    loaded: true,
    settings: {
      ...s.settings,
      theme: 'music',
      navLayout: 'sidebar',
      onboardingCompleted: true,
      autoCheckUpdates: false,
      autoTranscribeLyrics: false,
      lastSeenVersion,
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
    route: 'settings',
    settingsBranch: 'updates',
    isSearchOpen: false,
    isFullPlayerOpen: false,
    health: {
      appVersion: '0.1.4',
      schemaVersion: 3,
      offlineMode: true,
      os: 'windows',
      dataDir: 'C:/Spot/data',
      dbDir: 'C:/Spot/db',
      cacheDir: 'C:/Spot/cache',
      artworkDir: 'C:/Spot/cache/artwork',
      waveformsDir: 'C:/Spot/cache/waveforms',
      modelsDir: 'C:/Spot/models',
    },
  });

  useLibraryStore.setState({
    tracks: [],
    albums: [],
    artists: [],
    recentlyAdded: [],
  });

  usePlaybackStore.setState((s) => ({
    ...s,
    currentTrack: null,
    queue: [],
  }));

  useReleaseNotesStore.setState({
    currentVersion: '0.1.4',
    releases: mergeReleaseLists(BUNDLED_RELEASE_NOTES, [], '0.1.4'),
    selectedVersion: '0.1.4',
    fetchedAt: null,
    hasSyncedCatalog: false,
    isLoading: false,
    isRefreshing: false,
    isLookingUpVersion: false,
    isOfflineFallback: false,
    syncWarning: null,
    lookupError: null,
    isModalOpen: false,
    modalMode: 'browse',
    whatsNewVersion: null,
    whatsNewDismissedInSession: false,
  });
}

describe('Version-specific Release Notes feature', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    resetFeatureStores('0.1.4');
  });

  it('opens native <dialog> via showModal, switches specific versions, and closes cleanly', async () => {
    const { showModalSpy, closeSpy } = installDialogPolyfill();
    render(<ReleaseNotesModal />);

    useReleaseNotesStore.getState().openForVersion('0.1.4', 'browse');

    await waitFor(() => {
      expect(showModalSpy).toHaveBeenCalledTimes(1);
    });

    const dialog = document.getElementById('spot-release-notes-dialog') as HTMLDialogElement;
    expect(dialog.getAttribute('closedby')).toBe('any');
    expect(within(dialog).getByRole('heading', { level: 1 })).toHaveTextContent(
      'Spot Release Notes'
    );
    expect(within(dialog).getByText(/Version-Specific Release Notes/i)).toBeInTheDocument();

    const versionSelect = within(dialog).getByLabelText('Select release version');
    fireEvent.change(versionSelect, { target: { value: '0.1.3' } });

    expect(within(dialog).getByText(/Signed Desktop Updater/i)).toBeInTheDocument();

    const lookupInput = within(dialog).getByLabelText('Jump to specific version tag');
    fireEvent.change(lookupInput, { target: { value: 'v0.1.2' } });
    fireEvent.submit(lookupInput.closest('form')!);

    await waitFor(() => {
      expect(within(dialog).getByText(/Local Whisper AI Lyrics/i)).toBeInTheDocument();
    });

    fireEvent.click(within(dialog).getByRole('button', { name: 'Close release notes' }));
    expect(closeSpy).toHaveBeenCalled();
    expect(useReleaseNotesStore.getState().isModalOpen).toBe(false);
  });

  it('exposes version-selectable release notes in Settings Updates and App Info', async () => {
    const { showModalSpy } = installDialogPolyfill();

    render(
      <>
        <SettingsView />
        <ReleaseNotesModal />
      </>
    );

    const pickerTrigger = screen.getByLabelText('Release notes version');
    fireEvent.click(pickerTrigger);

    const v013Option = await screen.findByRole('option', { name: /v0\.1\.3/i });
    fireEvent.click(within(v013Option).getByRole('button'));

    await waitFor(() => {
      expect(screen.getAllByText(/Signed Desktop Updater/i).length).toBeGreaterThan(0);
    });

    fireEvent.click(screen.getByRole('button', { name: 'Open Viewer' }));
    await waitFor(() => {
      expect(showModalSpy).toHaveBeenCalled();
    });
    expect(useReleaseNotesStore.getState().selectedVersion).toBe('0.1.3');

    useReleaseNotesStore.getState().closeModal();
    useAppStore.setState({ settingsBranch: 'diagnostics' });

    const appInfoBtn = await screen.findByRole(
      'button',
      { name: 'Open release notes for Spot v0.1.4' },
      { timeout: 3000 }
    );
    fireEvent.click(appInfoBtn);

    expect(useReleaseNotesStore.getState().isModalOpen).toBe(true);
    expect(useReleaseNotesStore.getState().selectedVersion).toBe('0.1.4');
  });

  it('surfaces release note matches when searching a version or changelog in Global Search', async () => {
    installDialogPolyfill();
    useAppStore.setState({ isSearchOpen: true });

    render(
      <>
        <GlobalSearchModal />
        <ReleaseNotesModal />
      </>
    );

    const searchInput = screen.getByLabelText('Search local library');
    fireEvent.change(searchInput, { target: { value: 'v0.1.2' } });

    const matchButton = await screen.findByRole('button', { name: /Spot v0\.1\.2/i });
    fireEvent.click(matchButton);

    expect(useAppStore.getState().isSearchOpen).toBe(false);
    expect(useReleaseNotesStore.getState().isModalOpen).toBe(true);
    expect(useReleaseNotesStore.getState().selectedVersion).toBe('0.1.2');
  });

  it('automatically opens What\'s New once after an app upgrade and remembers dismissal', async () => {
    const { showModalSpy } = installDialogPolyfill();
    resetFeatureStores('0.1.3');
    useAppStore.setState({ route: 'home' });

    render(<App />);

    await waitFor(() => {
      expect(showModalSpy).toHaveBeenCalledTimes(1);
    });

    const dialog = document.getElementById('spot-release-notes-dialog') as HTMLDialogElement;
    expect(within(dialog).getByRole('heading', { level: 1 })).toHaveTextContent(
      "What's New in Spot v0.1.4"
    );

    fireEvent.click(within(dialog).getByRole('button', { name: 'Got it' }));

    expect(useReleaseNotesStore.getState().isModalOpen).toBe(false);
    expect(useSettingsStore.getState().settings.lastSeenVersion).toBe('0.1.4');
  });
});
