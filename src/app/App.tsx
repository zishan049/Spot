import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { AppShell, RoutePane } from '../components/layout/AppShell';
import { FullPlayer } from '../components/player/FullPlayer';
import { ReleaseNotesModal } from '../components/feedback/ReleaseNotesModal';
import { UpdateNotice } from '../components/feedback/UpdateNotice';
import {
  AppLoadingScreen,
  BOOT_SETTLE_DELAY_MS,
  BOOT_SPLASH_DURATION_MS,
} from '../components/feedback/AppLoadingScreen';
import { useAppStore } from '../stores/useAppStore';
import { useLibraryStore } from '../stores/useLibraryStore';
import { useLyricsStore } from '../stores/useLyricsStore';
import { usePlayCardsStore } from '../stores/usePlayCardsStore';
import { usePlaybackStore } from '../stores/usePlaybackStore';
import { useSettingsStore } from '../stores/useSettingsStore';
import { useUpdaterStore } from '../stores/useUpdaterStore';
import { useReleaseNotesStore } from '../stores/useReleaseNotesStore';
import { normalizeVersionInput } from '../data/bundledReleaseNotes';
import { hydrateStoresFromSettings } from '../stores/hydratePreferences';
import { handleSpotKeyDown } from '../utils/shortcuts';
import {
  EVENTS,
  isTauriRuntime,
  listenTyped,
  type BatchTranscribeProgressPayload,
  type PlaybackPositionPayload,
  type ScanProgressPayload,
  type ScanResultSummary,
  type TranscriberProgressPayload,
} from '../services/ipc';
import type { PlaybackStatus, SpotError, TrackRow } from '../types';
import { HomeView } from '../features/home/HomeView';
import { LibraryView } from '../features/library/LibraryView';
import { SongSpaceView } from '../features/song-space/SongSpaceView';
import { PlayCardsView } from '../features/playcards/PlayCardsView';
import { AddToPlayCardModal } from '../features/playcards/AddToPlayCardModal';
import { SmartSortView } from '../features/smart-sort/SmartSortView';
import { SettingsView } from '../features/settings/SettingsView';
import { FirstLaunchWizard } from '../features/onboarding/FirstLaunchWizard';
import { TrackDetailsView } from '../features/track-details/TrackDetailsView';

export const App: React.FC = () => {
  const route = useAppStore((s) => s.route);
  const visitedCachedRoutesRef = useRef({
    home: route === 'home',
    library: route === 'library',
  });
  if (route === 'home') visitedCachedRoutesRef.current.home = true;
  if (route === 'library') visitedCachedRoutesRef.current.library = true;
  const bootstrap = useAppStore((s) => s.bootstrap);
  const setSplashRevealStage = useAppStore((s) => s.setSplashRevealStage);
  const loadSettings = useSettingsStore((s) => s.loadSettings);
  const updateSettings = useSettingsStore((s) => s.updateSettings);
  const settingsLoaded = useSettingsStore((s) => s.loaded);
  const health = useAppStore((s) => s.health);
  const activeTheme = useSettingsStore((s) => s.settings.theme);
  const reducedMotion = useSettingsStore((s) => s.settings.reducedMotion);
  const autoCheckUpdates = useSettingsStore((s) => s.settings.autoCheckUpdates);
  const autoTranscribeLyrics = useSettingsStore((s) => s.settings.autoTranscribeLyrics);
  const onboardingCompleted = useSettingsStore((s) => s.settings.onboardingCompleted);
  const lastSeenVersion = useSettingsStore((s) => s.settings.lastSeenVersion);
  const updaterCurrentVersion = useUpdaterStore((s) => s.currentVersion);
  const whatsNewDismissedInSession = useReleaseNotesStore((s) => s.whatsNewDismissedInSession);
  const currentTrack = usePlaybackStore((s) => s.currentTrack);
  const isPreparingModel = useLyricsStore((s) => s.isPreparingModel);
  const bootUpdateHeld = useUpdaterStore(
    (s) => s.isBootAutoUpdateActive && !s.bootUpdateDismissed
  );
  const hasAutoCheckedUpdatesRef = useRef(false);
  const hasAutoPreparedModelRef = useRef(false);
  const hasEvaluatedWhatsNewRef = useRef(false);

  const [bootHydrated, setBootHydrated] = useState(false);
  const [startupReady, setStartupReady] = useState<boolean>(() => !isTauriRuntime());
  const [minSettleElapsed, setMinSettleElapsed] = useState<boolean>(() => !isTauriRuntime());
  const [minSplashElapsed, setMinSplashElapsed] = useState<boolean>(() => !isTauriRuntime());

  const showBootSplash =
    isTauriRuntime() && (!startupReady || !minSplashElapsed || bootUpdateHeld);
  const isBootSplashShownRef = useRef(showBootSplash);
  isBootSplashShownRef.current = showBootSplash;

  useEffect(() => {
    const link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (!link) return;
    const start = activeTheme === 'studio' ? '%23262624' : '%2322E56B';
    const end = activeTheme === 'studio' ? '%23111111' : '%2314B852';
    const mark = activeTheme === 'studio' ? '%23F5F5F2' : '%23FFFFFF';
    link.href = `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 512 512'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0%25' y1='0%25' x2='100%25' y2='100%25'%3E%3Cstop offset='0%25' stop-color='${start}'/%3E%3Cstop offset='100%25' stop-color='${end}'/%3E%3C/linearGradient%3E%3C/defs%3E%3Ccircle cx='256' cy='256' r='240' fill='url(%23g)'/%3E%3Cpath d='M 387.6 180 A 152 152 0 0 1 387.6 332' fill='none' stroke='${mark}' stroke-width='22' stroke-linecap='round' opacity='0.5'/%3E%3Cpath d='M 124.4 332 A 152 152 0 0 1 124.4 180' fill='none' stroke='${mark}' stroke-width='22' stroke-linecap='round' opacity='0.5'/%3E%3Cpath d='M 309.7 143 A 62 62 0 1 0 215.4 220.9' fill='none' stroke='${mark}' stroke-width='32' stroke-linecap='round'/%3E%3Cpath d='M 296.6 291.1 A 62 62 0 1 1 202.3 369' fill='none' stroke='${mark}' stroke-width='32' stroke-linecap='round'/%3E%3Ccircle cx='256' cy='256' r='24' fill='${mark}'/%3E%3C/svg%3E`;
  }, [activeTheme]);

  useEffect(() => {
    let active = true;
    let splashTimer: number | undefined;
    let settleTimer: number | undefined;

    if (isTauriRuntime()) {
      settleTimer = window.setTimeout(() => {
        if (active) setMinSettleElapsed(true);
      }, BOOT_SETTLE_DELAY_MS);
      splashTimer = window.setTimeout(() => {
        if (active) setMinSplashElapsed(true);
      }, BOOT_SPLASH_DURATION_MS);
    }

    const hydrateApp = async () => {
      const loadedSettings = await loadSettings();
      if (isTauriRuntime() && active) {
        hydrateStoresFromSettings(loadedSettings);
      }
      const prefersReducedMotion = loadedSettings.reducedMotion;
      await Promise.all([
        bootstrap(),
        useLibraryStore.getState().loadAll(),
        usePlayCardsStore.getState().loadPlayCards(),
        usePlaybackStore.getState().hydrate(),
        useUpdaterStore.getState().initVersion(),
      ]);
      if (active) {
        setBootHydrated(true);
        setStartupReady(true);
        if (prefersReducedMotion) {
          setMinSettleElapsed(true);
          setMinSplashElapsed(true);
        }
      }
    };

    void hydrateApp();

    return () => {
      active = false;
      if (settleTimer !== undefined) window.clearTimeout(settleTimer);
      if (splashTimer !== undefined) window.clearTimeout(splashTimer);
    };
  }, [loadSettings, bootstrap]);

  useEffect(() => {
    if (!isTauriRuntime()) return;
    if (reducedMotion || (startupReady && minSettleElapsed)) {
      setSplashRevealStage('settled');
    }
  }, [startupReady, minSettleElapsed, reducedMotion, setSplashRevealStage]);

  useEffect(() => {
    if (hasAutoCheckedUpdatesRef.current) return;
    if (!isTauriRuntime() || !settingsLoaded) return;
    hasAutoCheckedUpdatesRef.current = true;
    if (autoCheckUpdates) {
      void useUpdaterStore
        .getState()
        .runBootAutoUpdate(() => isBootSplashShownRef.current);
    }
  }, [autoCheckUpdates, settingsLoaded]);

  useEffect(() => {
    if (
      hasEvaluatedWhatsNewRef.current ||
      !bootHydrated ||
      !settingsLoaded ||
      showBootSplash ||
      !onboardingCompleted
    ) {
      return;
    }
    const rawVersion = isTauriRuntime()
      ? (health?.appVersion ?? updaterCurrentVersion)
      : updaterCurrentVersion;
    const runningVersion = normalizeVersionInput(rawVersion) || '0.1.5';
    const releaseNotesStore = useReleaseNotesStore.getState();
    releaseNotesStore.setCurrentVersion(runningVersion);
    hasEvaluatedWhatsNewRef.current = true;

    if (lastSeenVersion === null) {
      void updateSettings({ lastSeenVersion: runningVersion });
      return;
    }

    const seenNormalized = normalizeVersionInput(lastSeenVersion);
    if (seenNormalized !== runningVersion && !whatsNewDismissedInSession) {
      releaseNotesStore.openWhatsNew(runningVersion);
    }
  }, [
    bootHydrated,
    settingsLoaded,
    showBootSplash,
    onboardingCompleted,
    lastSeenVersion,
    health?.appVersion,
    updaterCurrentVersion,
    whatsNewDismissedInSession,
    updateSettings,
  ]);

  useEffect(() => {
    if (!onboardingCompleted) {
      hasAutoPreparedModelRef.current = false;
      visitedCachedRoutesRef.current = {
        home: route === 'home',
        library: route === 'library',
      };
    }
  }, [onboardingCompleted, route]);

  useEffect(() => {
    if (hasAutoPreparedModelRef.current) return;
    if (!isTauriRuntime() || !settingsLoaded || !startupReady || !minSplashElapsed) return;
    if (!onboardingCompleted || !autoTranscribeLyrics) return;
    hasAutoPreparedModelRef.current = true;
    void useLyricsStore.getState().ensureAutoModel();
  }, [autoTranscribeLyrics, minSplashElapsed, onboardingCompleted, settingsLoaded, startupReady]);

  useEffect(() => {
    if (isPreparingModel) return;
    void useLyricsStore.getState().loadForTrack(currentTrack, autoTranscribeLyrics);
  }, [currentTrack, autoTranscribeLyrics, isPreparingModel]);

  useEffect(() => {
    const unsubs: Array<() => void> = [];
    let cancelled = false;

    const setupListeners = async () => {
      const listeners = await Promise.all([
        listenTyped<ScanProgressPayload>(EVENTS.SCAN_PROGRESS, (p) => {
          useLibraryStore.getState().handleScanProgress(p);
        }),
        listenTyped<ScanResultSummary>(EVENTS.SCAN_COMPLETED, (s) => {
          void useLibraryStore.getState().handleScanCompleted(s);
          void usePlayCardsStore.getState().loadPlayCards();
        }),
        listenTyped<SpotError>(EVENTS.SCAN_FAILED, (e) => {
          useLibraryStore.getState().handleScanFailed(e);
        }),
        listenTyped<{ reason: string }>(EVENTS.LIBRARY_CHANGED, () => {
          void useLibraryStore.getState().loadAll();
          void usePlayCardsStore.getState().loadPlayCards();
        }),
        listenTyped<PlaybackStatus>(EVENTS.PLAYBACK_STATE, (status) => {
          usePlaybackStore.getState().handleStatusEvent(status);
        }),
        listenTyped<TrackRow | null>(EVENTS.PLAYBACK_TRACK_CHANGED, (track) => {
          usePlaybackStore.getState().handleTrackChangedEvent(track);
        }),
        listenTyped<PlaybackPositionPayload>(EVENTS.PLAYBACK_POSITION, (pos) => {
          usePlaybackStore.getState().handlePositionEvent(pos);
        }),
        listenTyped<TrackRow[]>(EVENTS.QUEUE_CHANGED, (tracks) => {
          usePlaybackStore.getState().handleQueueChangedEvent(tracks);
        }),
        listenTyped<TranscriberProgressPayload>(EVENTS.TRANSCRIBER_PROGRESS, (p) => {
          useLyricsStore.getState().handleProgressEvent(p);
        }),
        listenTyped<BatchTranscribeProgressPayload>(EVENTS.TRANSCRIBER_BATCH_PROGRESS, (p) => {
          useLyricsStore.getState().handleBatchProgressEvent(p);
        }),
      ]);

      if (cancelled) {
        listeners.forEach((u) => u());
      } else {
        unsubs.push(...listeners);
      }
    };

    void setupListeners();

    let lastVerifyMs = 0;
    const triggerAvailabilityVerify = () => {
      if (document.visibilityState === 'hidden') return;
      const now = Date.now();
      if (now - lastVerifyMs < 2500) return;
      lastVerifyMs = now;
      void useLibraryStore.getState().verifyAvailability();
    };
    window.addEventListener('focus', triggerAvailabilityVerify);
    document.addEventListener('visibilitychange', triggerAvailabilityVerify);

    return () => {
      cancelled = true;
      for (const u of unsubs) u();
      window.removeEventListener('focus', triggerAvailabilityVerify);
      document.removeEventListener('visibilitychange', triggerAvailabilityVerify);
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const app = useAppStore.getState();
      const playback = usePlaybackStore.getState();
      const settings = useSettingsStore.getState();
      const library = useLibraryStore.getState();
      const currentTrack = playback.currentTrack;
      const totalDurationMs =
        playback.status.durationMs > 0
          ? playback.status.durationMs
          : currentTrack?.audio.durationMs ?? 0;
      const isAnyBlockingModalOpen = Boolean(
        typeof document !== 'undefined' &&
          document.querySelector(
            '[aria-label="Spot First Launch Setup"], [aria-label="Add to PlayCard"]'
          )
      );

      handleSpotKeyDown(e, {
        isSearchOpen: app.isSearchOpen,
        isFullPlayerOpen: app.isFullPlayerOpen,
        rightPanel: app.rightPanel,
        hasCurrentTrack: Boolean(currentTrack),
        currentTrackId: currentTrack?.id ?? null,
        positionMs: playback.status.positionMs,
        durationMs: totalDurationMs,
        volume: playback.status.volume,
        repeatMode: playback.status.repeatMode,
        navLayout: settings.settings.navLayout,
        onboardingCompleted: settings.settings.onboardingCompleted,
        isAnyBlockingModalOpen,
        navigate: app.navigate,
        openLibraryBranch: app.openLibraryBranch,
        openSettingsBranch: app.openSettingsBranch,
        toggleSearch: app.toggleSearch,
        setFullPlayerOpen: app.setFullPlayerOpen,
        setFullPlayerTab: app.setFullPlayerTab,
        setRightPanel: app.setRightPanel,
        toggleRightPanel: app.toggleRightPanel,
        toggleSidebarCollapsed: app.toggleSidebarCollapsed,
        showMiniPlayer: app.showMiniPlayer,
        hideMiniPlayer: app.hideMiniPlayer,
        togglePlayPause: () => void playback.togglePlayPause(),
        next: () => void playback.next(),
        previous: () => void playback.previous(),
        seek: (ms) => void playback.seek(ms),
        setVolume: (vol) => void playback.setVolume(vol),
        toggleMute: () => void playback.toggleMute(),
        toggleShuffle: () => void playback.toggleShuffle(),
        setRepeatMode: (mode) => void playback.setRepeatMode(mode),
        toggleFavorite: (id) => void library.toggleFavorite(id),
        toggleTheme: () => void settings.toggleTheme(),
      });
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <>
      <AppShell>
        {visitedCachedRoutesRef.current.home && (
          <RoutePane paneRoute="home">
            <HomeView />
          </RoutePane>
        )}
        {visitedCachedRoutesRef.current.library && (
          <RoutePane paneRoute="library" isLibrary>
            <LibraryView />
          </RoutePane>
        )}
        {route === 'playcards' && (
          <RoutePane paneRoute="playcards">
            <PlayCardsView />
          </RoutePane>
        )}
        {route === 'song-space' && (
          <RoutePane paneRoute="song-space">
            <SongSpaceView />
          </RoutePane>
        )}
        {route === 'smart-sort' && (
          <RoutePane paneRoute="smart-sort">
            <SmartSortView />
          </RoutePane>
        )}
        {route === 'settings' && (
          <RoutePane paneRoute="settings">
            <SettingsView />
          </RoutePane>
        )}
        {route === 'track-details' && (
          <RoutePane paneRoute="track-details">
            <TrackDetailsView />
          </RoutePane>
        )}
      </AppShell>
      <FullPlayer />
      <AddToPlayCardModal />
      {!showBootSplash && <UpdateNotice />}
      {!showBootSplash && <ReleaseNotesModal />}
      {settingsLoaded && !showBootSplash && !onboardingCompleted && <FirstLaunchWizard />}
      <AnimatePresence>
        {showBootSplash && <AppLoadingScreen />}
      </AnimatePresence>
    </>
  );
};

export default App;
