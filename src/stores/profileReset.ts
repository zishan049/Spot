import { appCommands, DEFAULT_SETTINGS, isTauriRuntime } from '../services/ipc';
import type { AppBootstrap } from '../types';
import { useAppStore } from './useAppStore';
import { useLibraryStore } from './useLibraryStore';
import { useLyricsStore } from './useLyricsStore';
import { usePlayCardsStore } from './usePlayCardsStore';
import { usePlaybackStore } from './usePlaybackStore';
import { useSettingsStore } from './useSettingsStore';

/**
 * Resets Spot's databases, caches, and downloaded Whisper models cleanly via the backend,
 * clears all frontend runtime stores/caches, and returns the user to Onboarding.
 */
export async function resetAppProfile(): Promise<AppBootstrap> {
  const prevHealth = useAppStore.getState().health;
  const bootstrap: AppBootstrap = isTauriRuntime()
    ? await appCommands.resetAppProfile()
    : {
        settings: { ...DEFAULT_SETTINGS },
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
        health: prevHealth ?? {
          appVersion: '0.1.5-preview',
          schemaVersion: 3,
          dataDir: 'Browser preview',
          dbDir: 'Browser preview',
          cacheDir: 'Browser preview',
          artworkDir: 'Browser preview',
          waveformsDir: 'Browser preview',
          modelsDir: 'Browser preview',
          offlineMode: true,
          os: 'preview',
        },
      };

  usePlaybackStore.getState().resetStore();
  useLyricsStore.getState().resetStore();
  usePlayCardsStore.getState().resetStore();
  useLibraryStore.getState().resetStore();
  useSettingsStore.getState().resetToDefaults(bootstrap.settings);
  useAppStore.getState().resetToOnboarding(bootstrap.stats, bootstrap.health);

  return bootstrap;
}
