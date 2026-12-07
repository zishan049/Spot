import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  BUNDLED_RELEASE_NOTES,
  isValidVersionTag,
  mergeReleaseLists,
  normalizeVersionInput,
} from '../data/bundledReleaseNotes';
import type { AppReleaseNote, ReleaseNotesCatalog } from '../types';

const mockReleaseNotesCommands = vi.hoisted(() => ({
  list: vi.fn(),
  getForVersion: vi.fn(),
}));

const mockRuntime = vi.hoisted(() => ({
  isTauri: true,
}));

vi.mock('../services/ipc', async () => {
  const actual = await vi.importActual<typeof import('../services/ipc')>('../services/ipc');
  return {
    ...actual,
    isTauriRuntime: () => mockRuntime.isTauri,
    releaseNotesCommands: mockReleaseNotesCommands,
  };
});

import { useReleaseNotesStore } from './useReleaseNotesStore';
import { useSettingsStore } from './useSettingsStore';
import { useUpdaterStore } from './useUpdaterStore';

function resetStores() {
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
  useSettingsStore.setState((s) => ({
    ...s,
    loaded: true,
    settings: {
      ...s.settings,
      onboardingCompleted: true,
      lastSeenVersion: '0.1.4',
    },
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

describe('useReleaseNotesStore and version utilities', () => {
  beforeEach(() => {
    mockRuntime.isTauri = true;
    vi.clearAllMocks();
    resetStores();
  });

  it('normalizes version tags, validates input safety, and sorts newest first', () => {
    expect(normalizeVersionInput(' v0.1.4 ')).toBe('0.1.4');
    expect(normalizeVersionInput('VV0.2.0-beta.1')).toBe('0.2.0-beta.1');
    expect(isValidVersionTag('0.1.4')).toBe(true);
    expect(isValidVersionTag('../secret')).toBe(false);
    expect(isValidVersionTag('0.1.4?token=1')).toBe(false);

    const merged = mergeReleaseLists(
      BUNDLED_RELEASE_NOTES,
      [
        {
          version: '0.1.6-rc.1',
          tag: 'v0.1.6-rc.1',
          title: 'Spot v0.1.6-rc.1',
          publishedAt: '2026-05-01T00:00:00Z',
          body: 'RC body',
          source: 'github',
          htmlUrl: null,
          isPrerelease: true,
        },
        {
          version: '0.1.4',
          tag: 'v0.1.4',
          title: 'Spot v0.1.4',
          publishedAt: '2026-04-12T00:00:00Z',
          body: '',
          source: 'github',
          htmlUrl: null,
          isPrerelease: false,
        },
      ],
      '0.1.4'
    );

    expect(merged[0]?.version).toBe('0.1.6-rc.1');
    const v014 = merged.find((r) => r.version === '0.1.4');
    expect(v014?.source).toBe('github');
    expect(v014?.body).toContain('Version-Specific Release Notes');
  });

  it('merges live GitHub catalog and pending updater version cleanly', async () => {
    useUpdaterStore.setState({
      status: 'available',
      newVersion: '0.2.0',
      releaseDate: '2026-06-01T00:00:00Z',
      releaseNotes: '### Pending\n- Next big release',
    });

    const remoteCatalog: ReleaseNotesCatalog = {
      currentVersion: '0.1.4',
      fetchedAt: '2026-05-01T12:00:00Z',
      fromCache: false,
      isOfflineFallback: false,
      syncWarning: null,
      releases: [
        {
          version: '0.1.4',
          tag: 'v0.1.4',
          title: 'Spot v0.1.4',
          publishedAt: '2026-04-12T00:00:00Z',
          body: '### GitHub Synced\n- Live body from GitHub',
          source: 'github',
          htmlUrl: 'https://github.com/zishan049/Spot/releases/tag/v0.1.4',
          isPrerelease: false,
        },
      ],
    };
    mockReleaseNotesCommands.list.mockResolvedValueOnce(remoteCatalog);

    await useReleaseNotesStore.getState().loadReleases(true);

    const state = useReleaseNotesStore.getState();
    expect(state.hasSyncedCatalog).toBe(true);
    expect(state.isOfflineFallback).toBe(false);
    expect(state.releases.map((r) => r.version).slice(0, 3)).toEqual(['0.2.0', '0.1.5', '0.1.4']);
    expect(state.releases.find((r) => r.version === '0.1.4')?.body).toContain(
      'Live body from GitHub'
    );
  });

  it('falls back gracefully to offline archive when GitHub sync fails', async () => {
    mockReleaseNotesCommands.list.mockRejectedValueOnce(new Error('Network offline'));

    await useReleaseNotesStore.getState().loadReleases(false);

    const state = useReleaseNotesStore.getState();
    expect(state.isOfflineFallback).toBe(true);
    expect(state.syncWarning).toContain('Network offline');
    expect(state.releases.some((r) => r.version === '0.1.4')).toBe(true);
  });

  it('looks up arbitrary remote version tags and handles invalid tags safely', async () => {
    const remoteHistorical: AppReleaseNote = {
      version: '0.0.9',
      tag: 'v0.0.9',
      title: 'Spot v0.0.9 Preview',
      publishedAt: '2025-12-20T00:00:00Z',
      body: '- Early prototype preview',
      source: 'github',
      htmlUrl: 'https://github.com/zishan049/Spot/releases/tag/v0.0.9',
      isPrerelease: false,
    };
    mockReleaseNotesCommands.getForVersion.mockResolvedValueOnce(remoteHistorical);

    const found = await useReleaseNotesStore.getState().lookupVersion('v0.0.9');
    expect(found?.version).toBe('0.0.9');
    expect(useReleaseNotesStore.getState().selectedVersion).toBe('0.0.9');
    expect(useReleaseNotesStore.getState().lookupError).toBeNull();

    const rejected = await useReleaseNotesStore.getState().lookupVersion('../bad');
    expect(rejected).toBeNull();
    expect(useReleaseNotesStore.getState().lookupError).toContain('valid version tag');
  });

  it('persists lastSeenVersion when dismissing What\'s New modal', () => {
    useReleaseNotesStore.getState().openWhatsNew('0.1.4');
    expect(useReleaseNotesStore.getState().isModalOpen).toBe(true);
    expect(useReleaseNotesStore.getState().modalMode).toBe('whats-new');

    useSettingsStore.setState((s) => ({
      ...s,
      settings: { ...s.settings, lastSeenVersion: '0.1.3' },
    }));

    useReleaseNotesStore.getState().closeModal();
    expect(useReleaseNotesStore.getState().isModalOpen).toBe(false);
    expect(useReleaseNotesStore.getState().whatsNewDismissedInSession).toBe(true);
    expect(useSettingsStore.getState().settings.lastSeenVersion).toBe('0.1.4');
  });
});
