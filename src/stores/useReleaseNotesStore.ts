import { create } from 'zustand';
import {
  BUNDLED_RELEASE_NOTES,
  isValidVersionTag,
  mergeReleaseLists,
  normalizeVersionInput,
} from '../data/bundledReleaseNotes';
import { isTauriRuntime, releaseNotesCommands } from '../services/ipc';
import type { AppReleaseNote, ReleaseNotesModalMode } from '../types';
import { useSettingsStore } from './useSettingsStore';
import { useUpdaterStore } from './useUpdaterStore';

interface ReleaseNotesState {
  currentVersion: string;
  releases: AppReleaseNote[];
  selectedVersion: string;
  fetchedAt: string | null;
  hasSyncedCatalog: boolean;
  isLoading: boolean;
  isRefreshing: boolean;
  isLookingUpVersion: boolean;
  isOfflineFallback: boolean;
  syncWarning: string | null;
  lookupError: string | null;
  isModalOpen: boolean;
  modalMode: ReleaseNotesModalMode;
  whatsNewVersion: string | null;
  whatsNewDismissedInSession: boolean;

  setCurrentVersion: (version: string) => void;
  loadReleases: (forceRefresh?: boolean) => Promise<void>;
  selectVersion: (version: string) => void;
  lookupVersion: (version: string, forceRefresh?: boolean) => Promise<AppReleaseNote | null>;
  openForVersion: (version?: string, mode?: ReleaseNotesModalMode) => void;
  openWhatsNew: (version: string) => void;
  closeModal: () => void;
}

function extractReleaseError(error: unknown, fallback: string): string {
  if (error && typeof error === 'object') {
    const spotErr = error as { what?: unknown; message?: unknown };
    if (typeof spotErr.what === 'string' && spotErr.what.trim()) {
      return spotErr.what.trim();
    }
    if (typeof spotErr.message === 'string' && spotErr.message.trim()) {
      return spotErr.message.trim();
    }
  }
  if (typeof error === 'string' && error.trim()) {
    return error.trim();
  }
  return fallback;
}

function updaterPendingOverlay(): AppReleaseNote[] {
  const updater = useUpdaterStore.getState();
  if (!updater.newVersion) return [];
  const norm = normalizeVersionInput(updater.newVersion);
  if (!norm) return [];
  return [
    {
      version: norm,
      tag: `v${norm}`,
      title: `Spot v${norm}`,
      publishedAt: updater.releaseDate,
      body:
        updater.releaseNotes?.trim() ||
        `Spot v${norm} is ready to install via the in-app updater.`,
      source: 'updater',
      htmlUrl: `https://github.com/zishan049/Spot/releases/tag/v${norm}`,
      isPrerelease: norm.includes('-'),
    },
  ];
}

export function findReleaseByVersion(
  releases: AppReleaseNote[],
  version: string
): AppReleaseNote | null {
  const target = normalizeVersionInput(version).toLowerCase();
  if (!target) return null;
  return (
    releases.find((item) => normalizeVersionInput(item.version).toLowerCase() === target) ?? null
  );
}

const initialVersion = useUpdaterStore.getState().currentVersion || '0.1.5';

export const useReleaseNotesStore = create<ReleaseNotesState>((set, get) => ({
  currentVersion: normalizeVersionInput(initialVersion) || '0.1.5',
  releases: mergeReleaseLists(BUNDLED_RELEASE_NOTES, [], initialVersion),
  selectedVersion: normalizeVersionInput(initialVersion) || '0.1.5',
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

  setCurrentVersion: (version) => {
    const norm = normalizeVersionInput(version);
    if (!norm) return;
    set((state) => ({
      currentVersion: norm,
      releases: mergeReleaseLists(BUNDLED_RELEASE_NOTES, [
        ...state.releases,
        ...updaterPendingOverlay(),
      ], norm),
    }));
  },

  loadReleases: async (forceRefresh = false) => {
    const currentVersion =
      normalizeVersionInput(useUpdaterStore.getState().currentVersion || get().currentVersion) ||
      '0.1.5';
    const updaterNotes = updaterPendingOverlay();

    set({
      currentVersion,
      isLoading: !get().hasSyncedCatalog && !forceRefresh,
      isRefreshing: forceRefresh,
      lookupError: null,
    });

    if (!isTauriRuntime()) {
      const merged = mergeReleaseLists(BUNDLED_RELEASE_NOTES, updaterNotes, currentVersion);
      set((state) => ({
        releases: merged,
        hasSyncedCatalog: true,
        isLoading: false,
        isRefreshing: false,
        isOfflineFallback: false,
        syncWarning: null,
        selectedVersion: findReleaseByVersion(merged, state.selectedVersion)
          ? state.selectedVersion
          : (merged[0]?.version ?? currentVersion),
      }));
      return;
    }

    try {
      const catalog = await releaseNotesCommands.list(forceRefresh);
      const resolvedCurrent = normalizeVersionInput(catalog.currentVersion) || currentVersion;
      const merged = mergeReleaseLists(
        BUNDLED_RELEASE_NOTES,
        [...catalog.releases, ...updaterNotes],
        resolvedCurrent
      );

      set((state) => ({
        currentVersion: resolvedCurrent,
        releases: merged,
        fetchedAt: catalog.fetchedAt,
        hasSyncedCatalog: true,
        isLoading: false,
        isRefreshing: false,
        isOfflineFallback: catalog.isOfflineFallback,
        syncWarning: catalog.syncWarning,
        selectedVersion: findReleaseByVersion(merged, state.selectedVersion)
          ? state.selectedVersion
          : resolvedCurrent,
      }));
    } catch (error) {
      const fallback = mergeReleaseLists(
        BUNDLED_RELEASE_NOTES,
        [...get().releases, ...updaterNotes],
        currentVersion
      );
      set({
        releases: fallback,
        hasSyncedCatalog: true,
        isLoading: false,
        isRefreshing: false,
        isOfflineFallback: true,
        syncWarning: extractReleaseError(
          error,
          'Could not refresh GitHub release notes. Showing local offline notes.'
        ),
      });
    }
  },

  selectVersion: (version) => {
    const norm = normalizeVersionInput(version);
    if (!norm) return;
    const match = findReleaseByVersion(get().releases, norm);
    if (match) {
      set({ selectedVersion: match.version, lookupError: null });
      return;
    }
    void get().lookupVersion(norm, false);
  },

  lookupVersion: async (version, forceRefresh = false) => {
    const norm = normalizeVersionInput(version);
    if (!isValidVersionTag(norm)) {
      set({
        lookupError: 'Enter a valid version tag such as 0.1.4 or v0.1.3.',
      });
      return null;
    }

    const currentVersion =
      normalizeVersionInput(useUpdaterStore.getState().currentVersion || get().currentVersion) ||
      '0.1.5';
    const localPool = mergeReleaseLists(
      BUNDLED_RELEASE_NOTES,
      [...get().releases, ...updaterPendingOverlay()],
      currentVersion
    );

    if (!forceRefresh) {
      const existing = findReleaseByVersion(localPool, norm);
      if (existing && (existing.source !== 'bundled' || !isTauriRuntime())) {
        set({
          releases: localPool,
          selectedVersion: existing.version,
          lookupError: null,
        });
        return existing;
      }
    }

    if (!isTauriRuntime()) {
      const existing = findReleaseByVersion(localPool, norm);
      if (existing) {
        set({
          releases: localPool,
          selectedVersion: existing.version,
          lookupError: null,
        });
        return existing;
      }
      set({
        lookupError: `No offline release note found for Spot v${norm}.`,
      });
      return null;
    }

    set({ isLookingUpVersion: true, lookupError: null });
    try {
      const note = await releaseNotesCommands.getForVersion(norm, forceRefresh);
      const merged = mergeReleaseLists(
        BUNDLED_RELEASE_NOTES,
        [...get().releases, ...updaterPendingOverlay(), note],
        currentVersion
      );
      set({
        releases: merged,
        selectedVersion: note.version,
        isLookingUpVersion: false,
        lookupError: null,
      });
      return note;
    } catch (error) {
      const existing = findReleaseByVersion(localPool, norm);
      if (existing) {
        set({
          releases: localPool,
          selectedVersion: existing.version,
          isLookingUpVersion: false,
          lookupError: null,
        });
        return existing;
      }
      set({
        isLookingUpVersion: false,
        lookupError: extractReleaseError(
          error,
          `No release note found for Spot v${norm}.`
        ),
      });
      return null;
    }
  },

  openForVersion: (version, mode = 'browse') => {
    const fallbackCurrent =
      normalizeVersionInput(useUpdaterStore.getState().currentVersion || get().currentVersion) ||
      '0.1.5';
    const target = normalizeVersionInput(version ?? get().selectedVersion ?? fallbackCurrent);
    const currentReleases = mergeReleaseLists(
      BUNDLED_RELEASE_NOTES,
      [...get().releases, ...updaterPendingOverlay()],
      fallbackCurrent
    );
    const existing = findReleaseByVersion(currentReleases, target);

    set({
      currentVersion: fallbackCurrent,
      releases: currentReleases,
      isModalOpen: true,
      modalMode: mode,
      whatsNewVersion: mode === 'whats-new' ? target : get().whatsNewVersion,
      selectedVersion: existing?.version ?? (isValidVersionTag(target) ? target : fallbackCurrent),
      lookupError: null,
    });

    if (!existing && isValidVersionTag(target)) {
      void get().lookupVersion(target, false);
    }
    if (!get().hasSyncedCatalog) {
      void get().loadReleases(false);
    }
  },

  openWhatsNew: (version) => {
    const norm = normalizeVersionInput(version) || get().currentVersion;
    get().openForVersion(norm, 'whats-new');
  },

  closeModal: () => {
    const { modalMode, whatsNewVersion, currentVersion } = get();
    set({
      isModalOpen: false,
      lookupError: null,
      whatsNewDismissedInSession:
        modalMode === 'whats-new' ? true : get().whatsNewDismissedInSession,
    });

    if (modalMode === 'whats-new') {
      const seenVersion = normalizeVersionInput(whatsNewVersion || currentVersion) || currentVersion;
      const settingsState = useSettingsStore.getState();
      if (settingsState.settings.lastSeenVersion !== seenVersion) {
        void settingsState.updateSettings({ lastSeenVersion: seenVersion });
      }
    }
  },
}));
