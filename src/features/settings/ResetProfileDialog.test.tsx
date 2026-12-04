import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { App } from '../../app/App';
import { appCommands } from '../../services/ipc';
import { resetAppProfile } from '../../stores/profileReset';
import { useAppStore } from '../../stores/useAppStore';
import { useLibraryStore } from '../../stores/useLibraryStore';
import { useLyricsStore } from '../../stores/useLyricsStore';
import { usePlayCardsStore } from '../../stores/usePlayCardsStore';
import { usePlaybackStore } from '../../stores/usePlaybackStore';
import { useSettingsStore } from '../../stores/useSettingsStore';
import { useUpdaterStore } from '../../stores/useUpdaterStore';
import type { TrackRow } from '../../types';

const SAMPLE_TRACK: TrackRow = {
  id: 'tr_sample',
  sourceId: 'src_1',
  path: 'C:/Music/Sample.flac',
  title: 'Sample Song',
  artist: 'Sample Artist',
  album: 'Sample Album',
  albumArtist: 'Sample Artist',
  genre: 'Electronic',
  year: 2025,
  trackNumber: 1,
  discNumber: 1,
  audio: {
    fileExtension: 'flac',
    container: 'FLAC',
    codec: 'flac',
    bitrateBps: 1411000,
    sampleRateHz: 48000,
    bitDepth: 24,
    channels: 2,
    durationMs: 210000,
    isLossless: true,
  },
  hasArtwork: true,
  artworkHash: 'abcd1234',
  isFavorite: true,
  availability: 'available',
  dateAdded: '2026-01-01T00:00:00Z',
  dateModified: '2026-01-01T00:00:00Z',
  fileSizeBytes: 30000000,
  comment: null,
};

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

describe('Reset App Profile dialog and full state cleanup', () => {
  beforeEach(() => {
    delete (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__;
    useSettingsStore.setState((s) => ({
      ...s,
      loaded: true,
      error: null,
      settings: {
        ...s.settings,
        theme: 'studio',
        profileName: 'Zishan',
        onboardingCompleted: true,
        autoCheckUpdates: true,
        autoTranscribeLyrics: true,
      },
    }));
    useLibraryStore.setState({
      tracks: [SAMPLE_TRACK],
      sources: [
        {
          id: 'src_1',
          path: 'C:/Music',
          label: 'Music',
          status: 'indexed',
          watchEnabled: true,
          dateAdded: '2026-01-01T00:00:00Z',
          lastScanned: null,
          trackCount: 1,
          lastError: null,
        },
      ],
      artworkUrls: { tr_sample: 'asset://localhost/art.jpg' },
      artworkThumbUrls: { tr_sample: 'asset://localhost/thumb.webp' },
    });
    usePlayCardsStore.setState({
      playcards: [
        {
          id: 'pc_1',
          name: 'Night Drive',
          description: null,
          artworkMode: 'collage',
          trackCount: 1,
          totalDurationMs: 210000,
          createdAt: '2026-01-01T00:00:00Z',
          updatedAt: '2026-01-01T00:00:00Z',
        },
      ],
      selectedId: 'pc_1',
      selectedTracks: [SAMPLE_TRACK],
    });
    usePlaybackStore.setState((s) => ({
      ...s,
      currentTrack: SAMPLE_TRACK,
      queue: [SAMPLE_TRACK],
      status: {
        ...s.status,
        state: 'playing',
        currentTrackId: 'tr_sample',
        queueIndex: 0,
      },
    }));
    useLyricsStore.setState({
      activeTrackId: 'tr_sample',
      attemptedAutoTracks: { tr_sample: true },
    });
    useAppStore.setState({
      route: 'home',
      settingsBranch: 'appearance',
      rightPanel: 'queue',
      isFullPlayerOpen: false,
    });
    useUpdaterStore.setState({
      status: 'idle',
      isBootAutoUpdateActive: false,
      bootUpdateDismissed: false,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('opens native <dialog> via showModal, focuses safe Cancel button, and cancels cleanly', async () => {
    const { showModalSpy } = installDialogPolyfill();

    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    fireEvent.click(screen.getByRole('button', { name: 'Backup & Cache' }));

    const resetTrigger = await screen.findByRole('button', { name: 'Reset App Profile' });
    fireEvent.click(resetTrigger);

    expect(showModalSpy).toHaveBeenCalledTimes(1);
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAttribute('open');
    expect(dialog).toHaveTextContent(/music files on disk will not be deleted/i);

    const cancelBtn = within(dialog).getByRole('button', { name: 'Cancel' });
    expect(document.activeElement).toBe(cancelBtn);

    fireEvent.click(cancelBtn);
    await waitFor(() => {
      expect(dialog).not.toHaveAttribute('open');
    });
    expect(useSettingsStore.getState().settings.onboardingCompleted).toBe(true);
    expect(useLibraryStore.getState().tracks).toHaveLength(1);
  });

  it('resets DB/cache/models stores cleanly and takes user back to Onboarding', async () => {
    installDialogPolyfill();

    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    fireEvent.click(screen.getByRole('button', { name: 'Backup & Cache' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Reset App Profile' }));

    const dialog = screen.getByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Yes, Reset App Profile' }));

    await waitFor(() => {
      expect(useSettingsStore.getState().settings.onboardingCompleted).toBe(false);
    });

    expect(useLibraryStore.getState().tracks).toHaveLength(0);
    expect(useLibraryStore.getState().sources).toHaveLength(0);
    expect(useLibraryStore.getState().artworkUrls).toEqual({});
    expect(useLibraryStore.getState().artworkThumbUrls).toEqual({});
    expect(usePlayCardsStore.getState().playcards).toHaveLength(0);
    expect(usePlaybackStore.getState().currentTrack).toBeNull();
    expect(usePlaybackStore.getState().queue).toHaveLength(0);
    expect(usePlaybackStore.getState().status.state).toBe('idle');
    expect(useLyricsStore.getState().activeTrackId).toBeNull();
    expect(useAppStore.getState().rightPanel).toBe('closed');
    expect(useAppStore.getState().route).toBe('home');

    // Onboarding wizard immediately mounts on step 1
    expect(
      await screen.findByRole('dialog', { name: 'Spot First Launch Setup' })
    ).toBeInTheDocument();
  });

  it('invokes backend resetAppProfile in Tauri runtime and resets to returned bootstrap', async () => {
    (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__ = {};
    const resetSpy = vi.spyOn(appCommands, 'resetAppProfile').mockResolvedValue({
      settings: {
        ...useSettingsStore.getState().settings,
        theme: 'music',
        profileName: null,
        onboardingCompleted: false,
        autoCheckUpdates: false,
        autoTranscribeLyrics: false,
      },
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
      health: {
        appVersion: '0.1.4',
        schemaVersion: 3,
        dataDir: 'C:/AppData/Spot',
        dbDir: 'C:/AppData/Spot/db',
        cacheDir: 'C:/AppData/Spot/cache',
        artworkDir: 'C:/AppData/Spot/cache/artwork',
        waveformsDir: 'C:/AppData/Spot/cache/waveforms',
        modelsDir: 'C:/AppData/Spot/models',
        offlineMode: true,
        os: 'windows',
      },
    });

    await resetAppProfile();

    expect(resetSpy).toHaveBeenCalledTimes(1);
    expect(useSettingsStore.getState().settings.theme).toBe('music');
    expect(useSettingsStore.getState().settings.onboardingCompleted).toBe(false);
    expect(useSettingsStore.getState().settings.profileName).toBeNull();
    expect(useLibraryStore.getState().tracks).toHaveLength(0);
    delete (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__;
  });
});
