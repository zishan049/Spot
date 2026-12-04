import { create } from 'zustand';
import type { DownloadEvent, Update } from '@tauri-apps/plugin-updater';
import { appCommands, isTauriRuntime } from '../services/ipc';
import { usePlaybackStore } from './usePlaybackStore';

export type UpdateStatus =
  | 'idle'
  | 'checking'
  | 'available'
  | 'upToDate'
  | 'downloading'
  | 'ready'
  | 'installing'
  | 'error';

export interface UpdaterStoreState {
  status: UpdateStatus;
  currentVersion: string;
  newVersion: string | null;
  releaseDate: string | null;
  releaseNotes: string | null;
  downloadProgress: number;
  downloadedBytes: number;
  totalBytes: number;
  errorMessage: string | null;
  bannerDismissed: boolean;
  lastCheckedAt: number | null;
  isReleaseNotesOpen: boolean;
  isBootAutoUpdateActive: boolean;
  bootUpdateDismissed: boolean;

  initVersion: () => Promise<void>;
  checkForUpdates: (silent?: boolean) => Promise<boolean>;
  downloadUpdate: () => Promise<void>;
  installAndRestart: () => Promise<void>;
  runBootAutoUpdate: (canHoldSplash?: () => boolean) => Promise<void>;
  retryBootAutoUpdate: () => Promise<void>;
  skipBootAutoUpdate: () => void;
  dismissBanner: () => void;
  setReleaseNotesOpen: (open: boolean) => void;
  resetStatus: () => void;
}

let pendingUpdate: Update | null = null;

function disposePendingUpdate() {
  if (!pendingUpdate) return;
  const stale = pendingUpdate;
  pendingUpdate = null;
  void stale.close().catch(() => {});
}

function toUpdaterErrorMessage(err: unknown, fallback: string): string {
  if (typeof err === 'string' && err.trim()) return err;
  if (err instanceof Error && err.message.trim()) return err.message;
  if (err && typeof err === 'object' && 'message' in err && typeof err.message === 'string') {
    return err.message;
  }
  return fallback;
}

export function formatUpdateBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 MB';
  const mb = bytes / (1024 * 1024);
  if (mb >= 1) return `${mb.toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export const useUpdaterStore = create<UpdaterStoreState>((set, get) => ({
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
  isBootAutoUpdateActive: false,
  bootUpdateDismissed: false,

  initVersion: async () => {
    if (!isTauriRuntime()) return;
    try {
      const version = await appCommands.getVersion();
      if (version) set({ currentVersion: version });
    } catch {
      // Keep default version fallback
    }
  },

  checkForUpdates: async (silent = false) => {
    if (!isTauriRuntime()) {
      if (!silent) {
        set({
          status: 'error',
          errorMessage: 'In-app updates run only in the native Spot desktop application.',
        });
      }
      return false;
    }

    const currentStatus = get().status;
    if (
      currentStatus === 'checking' ||
      currentStatus === 'downloading' ||
      currentStatus === 'installing'
    ) {
      return false;
    }

    try {
      if (!silent) set({ status: 'checking', errorMessage: null });
      const { check } = await import('@tauri-apps/plugin-updater');
      const update = await check();

      if (update) {
        disposePendingUpdate();
        pendingUpdate = update;
        set({
          status: 'available',
          newVersion: update.version,
          releaseDate: update.date ?? null,
          releaseNotes: update.body ?? null,
          downloadProgress: 0,
          downloadedBytes: 0,
          totalBytes: 0,
          errorMessage: null,
          bannerDismissed: false,
          lastCheckedAt: Date.now(),
        });
        return true;
      }

      disposePendingUpdate();
      set({
        status: silent ? 'idle' : 'upToDate',
        newVersion: null,
        releaseDate: null,
        releaseNotes: null,
        errorMessage: null,
        lastCheckedAt: Date.now(),
      });
      return false;
    } catch (err) {
      if (silent) {
        // Silent background check keeps Spot's offline experience quiet when unreachable
        set({ status: 'idle', errorMessage: null });
        return false;
      }
      set({
        status: 'error',
        errorMessage: toUpdaterErrorMessage(
          err,
          'Unable to check for updates (offline or release feed unavailable).'
        ),
      });
      return false;
    }
  },

  downloadUpdate: async () => {
    const update = pendingUpdate;
    if (!update) {
      set({
        status: 'error',
        errorMessage: 'No pending update package is loaded. Check for updates again.',
      });
      return;
    }

    try {
      set({
        status: 'downloading',
        downloadProgress: 0,
        downloadedBytes: 0,
        totalBytes: 0,
        errorMessage: null,
        bannerDismissed: false,
      });

      let contentLength = 0;
      let downloaded = 0;

      await update.download((event: DownloadEvent) => {
        if (event.event === 'Started') {
          contentLength = event.data.contentLength ?? 0;
          set({ totalBytes: contentLength });
        } else if (event.event === 'Progress') {
          downloaded += event.data.chunkLength;
          const progress =
            contentLength > 0
              ? Math.min(100, Math.round((downloaded / contentLength) * 100))
              : 0;
          set({
            downloadedBytes: downloaded,
            downloadProgress: progress,
          });
        } else if (event.event === 'Finished') {
          set({
            status: 'ready',
            downloadProgress: 100,
          });
        }
      });

      set((s) => (s.status === 'downloading' ? { status: 'ready', downloadProgress: 100 } : s));
    } catch (err) {
      set({
        status: 'error',
        errorMessage: toUpdaterErrorMessage(
          err,
          'Failed to download or verify the update signature.'
        ),
      });
    }
  },

  installAndRestart: async () => {
    const update = pendingUpdate;
    if (!update) {
      set({
        status: 'error',
        errorMessage: 'No downloaded update is ready to install.',
      });
      return;
    }

    try {
      set({ status: 'installing', errorMessage: null });
      const playback = usePlaybackStore.getState();
      if (playback.status.state === 'playing') {
        await playback.pause().catch(() => {});
      }

      await update.install({ restartAfterInstall: true });
      pendingUpdate = null;

      try {
        const { relaunch } = await import('@tauri-apps/plugin-process');
        await relaunch();
      } catch {
        // Windows NSIS installer may terminate and relaunch the app directly
      }
    } catch (err) {
      set({
        status: 'error',
        errorMessage: toUpdaterErrorMessage(err, 'Failed to install the downloaded update.'),
      });
    }
  },

  runBootAutoUpdate: async (canHoldSplash) => {
    if (!isTauriRuntime() || get().bootUpdateDismissed) return;
    const found = await get().checkForUpdates(true);
    if (!found || get().bootUpdateDismissed) return;
    if (canHoldSplash && !canHoldSplash()) {
      // Splash already dismissed (e.g. slow network or reduced motion): surface normal in-app notice instead
      return;
    }

    set({ isBootAutoUpdateActive: true });
    await get().downloadUpdate();

    if (get().status === 'ready' && !get().bootUpdateDismissed) {
      await get().installAndRestart();
    }
  },

  retryBootAutoUpdate: async () => {
    set({
      bootUpdateDismissed: false,
      isBootAutoUpdateActive: true,
      errorMessage: null,
    });
    if (pendingUpdate && get().downloadProgress === 100) {
      await get().installAndRestart();
      return;
    }
    if (pendingUpdate) {
      await get().downloadUpdate();
      if (get().status === 'ready' && !get().bootUpdateDismissed) {
        await get().installAndRestart();
      }
      return;
    }
    const found = await get().checkForUpdates(false);
    if (found && !get().bootUpdateDismissed) {
      await get().downloadUpdate();
      if (get().status === 'ready' && !get().bootUpdateDismissed) {
        await get().installAndRestart();
      }
    }
  },

  skipBootAutoUpdate: () =>
    set({
      bootUpdateDismissed: true,
      isBootAutoUpdateActive: false,
    }),

  dismissBanner: () => set({ bannerDismissed: true, isReleaseNotesOpen: false }),

  setReleaseNotesOpen: (open) => set({ isReleaseNotesOpen: open }),

  resetStatus: () =>
    set({
      status: 'idle',
      errorMessage: null,
      downloadProgress: 0,
      downloadedBytes: 0,
      totalBytes: 0,
      isReleaseNotesOpen: false,
    }),
}));
