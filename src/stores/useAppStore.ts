import { create } from 'zustand';
import { appCommands, isTauriRuntime } from '../services/ipc';
import { useSettingsStore } from './useSettingsStore';
import { getRouteDirection, runViewTransition } from '../utils/viewTransitions';
import {
  toSpotError,
  type AppSettings,
  type LibraryStats,
  type SpotError,
  type SystemHealth,
} from '../types';

export type AppRoute =
  | 'home'
  | 'library'
  | 'playcards'
  | 'song-space'
  | 'smart-sort'
  | 'settings'
  | 'track-details';

export type LibraryTab =
  | 'tracks'
  | 'favorites'
  | 'albums'
  | 'artists'
  | 'queue'
  | 'unavailable';

export type RightPanelMode = 'closed' | 'queue' | 'track-details' | 'history';
export type MiniPlayerOverride = 'auto' | 'shown' | 'hidden';
export type SplashRevealStage = 'holding' | 'settled';
export type FullPlayerTab = 'queue' | 'lyrics' | 'credits' | 'details';
export interface PendingLibraryFocus {
  tab: 'albums' | 'artists';
  key: string;
}
export type SettingsBranchId =
  | 'appearance'
  | 'shortcuts'
  | 'library'
  | 'transcriber'
  | 'backup'
  | 'updates'
  | 'diagnostics';

const VALID_ROUTES = new Set<AppRoute>([
  'home',
  'library',
  'playcards',
  'song-space',
  'smart-sort',
  'settings',
  'track-details',
]);

const VALID_LIBRARY_TABS = new Set<LibraryTab>([
  'tracks',
  'favorites',
  'albums',
  'artists',
  'queue',
  'unavailable',
]);

const VALID_RIGHT_PANELS = new Set<RightPanelMode>([
  'closed',
  'queue',
  'track-details',
  'history',
]);

const VALID_MINI_OVERRIDES = new Set<MiniPlayerOverride>(['auto', 'shown', 'hidden']);
const VALID_FULL_TABS = new Set<FullPlayerTab>(['queue', 'lyrics', 'credits', 'details']);

const RIGHT_PANEL_DEFAULT_WIDTH = 340;
const RIGHT_PANEL_MIN_WIDTH = 308;
const RIGHT_PANEL_MAX_WIDTH = 480;

function clampRightPanelWidth(width: number): number {
  return Math.max(RIGHT_PANEL_MIN_WIDTH, Math.min(RIGHT_PANEL_MAX_WIDTH, Math.round(width)));
}

function persistUiPref(patch: Partial<AppSettings>, delayMs = 80) {
  const settingsState = useSettingsStore.getState();
  if (!settingsState.loaded) return;
  settingsState.scheduleUpdateSettings(patch, delayMs);
}

interface AppState {
  route: AppRoute;
  libraryTab: LibraryTab;
  settingsBranch: SettingsBranchId;
  rightPanel: RightPanelMode;
  sidebarWidth: number;
  sidebarCollapsed: boolean;
  rightPanelWidth: number;
  selectedTrackId: string | null;
  selectedPlayCardId: string | null;
  isFullPlayerOpen: boolean;
  fullPlayerTab: FullPlayerTab;
  isSearchOpen: boolean;
  isInspectMorphing: boolean;
  miniPlayerOverride: MiniPlayerOverride;
  splashRevealStage: SplashRevealStage;
  isInitializing: boolean;
  stats: LibraryStats;
  health: SystemHealth | null;
  bootstrapError: SpotError | null;
  pendingLibraryFocus: PendingLibraryFocus | null;
  navigate: (route: AppRoute) => void;
  setLibraryTab: (tab: LibraryTab) => void;
  openLibraryBranch: (tab: LibraryTab, focusKey?: string) => void;
  clearPendingLibraryFocus: () => void;
  setSettingsBranch: (branch: SettingsBranchId) => void;
  openSettingsBranch: (branch: SettingsBranchId) => void;
  openSearch: () => void;
  closeSearch: () => void;
  toggleSearch: () => void;
  showMiniPlayer: () => void;
  hideMiniPlayer: () => void;
  resetMiniPlayerOverride: () => void;
  setSplashRevealStage: (stage: SplashRevealStage) => void;
  openTrackDetails: (trackId: string) => void;
  setRightPanel: (mode: RightPanelMode) => void;
  toggleRightPanel: (mode: Exclude<RightPanelMode, 'closed'>) => void;
  setSidebarWidth: (width: number) => void;
  resizeSidebarBy: (deltaX: number) => void;
  toggleSidebarCollapsed: () => void;
  setRightPanelWidth: (width: number) => void;
  resizeRightPanelBy: (deltaX: number) => void;
  setFullPlayerOpen: (open: boolean) => void;
  setFullPlayerTab: (tab: FullPlayerTab) => void;
  hydrateFromSettings: (settings: AppSettings) => void;
  bootstrap: () => Promise<void>;
  resetToOnboarding: (stats: LibraryStats, health: SystemHealth | null) => void;
}

const EMPTY_STATS: LibraryStats = {
  trackCount: 0,
  availableTrackCount: 0,
  missingTrackCount: 0,
  albumCount: 0,
  artistCount: 0,
  sourceCount: 0,
  playcardCount: 0,
  favoriteCount: 0,
};

export const useAppStore = create<AppState>((set, get) => ({
  route: 'home',
  libraryTab: 'tracks',
  settingsBranch: 'appearance',
  rightPanel: 'closed',
  sidebarWidth: 236,
  sidebarCollapsed: false,
  rightPanelWidth: RIGHT_PANEL_DEFAULT_WIDTH,
  selectedTrackId: null,
  selectedPlayCardId: null,
  isFullPlayerOpen: false,
  fullPlayerTab: 'queue',
  isSearchOpen: false,
  isInspectMorphing: false,
  miniPlayerOverride: 'auto',
  splashRevealStage: isTauriRuntime() ? 'holding' : 'settled',
  isInitializing: false,
  stats: EMPTY_STATS,
  health: null,
  bootstrapError: null,
  pendingLibraryFocus: null,

  navigate: (route) => {
    const prevRoute = get().route;
    const wasFullPlayerOpen = get().isFullPlayerOpen;
    if (prevRoute === route && !wasFullPlayerOpen) return;

    const direction = getRouteDirection(prevRoute, route);
    runViewTransition(
      ['route-switch', direction],
      () => {
        set({ route, isFullPlayerOpen: false });
      },
      {
        morphTrackId:
          route === 'track-details' ? (get().selectedTrackId ?? undefined) : undefined,
        targetRoute: route,
      }
    );

    if (route !== 'track-details') {
      persistUiPref({ activeRoute: route });
    }
  },

  setLibraryTab: (libraryTab) => {
    if (get().libraryTab === libraryTab) return;
    if (get().route === 'library') {
      runViewTransition(
        ['subtab'],
        () => {
          set({ libraryTab });
        },
        { targetRoute: 'library' }
      );
    } else {
      set({ libraryTab });
    }
    persistUiPref({ defaultLibraryView: libraryTab });
  },

  openLibraryBranch: (libraryTab, focusKey) => {
    const prevRoute = get().route;
    const prevTab = get().libraryTab;
    const wasFullPlayerOpen = get().isFullPlayerOpen;
    const nextFocus: PendingLibraryFocus | null =
      focusKey && (libraryTab === 'albums' || libraryTab === 'artists')
        ? { tab: libraryTab, key: focusKey }
        : null;

    if (prevRoute !== 'library') {
      const direction = getRouteDirection(prevRoute, 'library');
      runViewTransition(
        ['route-switch', direction],
        () => {
          set({
            route: 'library',
            libraryTab,
            isFullPlayerOpen: false,
            pendingLibraryFocus: nextFocus,
          });
        },
        { targetRoute: 'library' }
      );
    } else if (prevTab !== libraryTab) {
      runViewTransition(
        ['subtab'],
        () => {
          set({
            libraryTab,
            isFullPlayerOpen: false,
            pendingLibraryFocus: nextFocus,
          });
        },
        { targetRoute: 'library' }
      );
    } else if (wasFullPlayerOpen || nextFocus !== null || get().pendingLibraryFocus !== null) {
      set({ isFullPlayerOpen: false, pendingLibraryFocus: nextFocus });
    }

    persistUiPref({ activeRoute: 'library', defaultLibraryView: libraryTab });
  },

  clearPendingLibraryFocus: () => {
    if (get().pendingLibraryFocus !== null) {
      set({ pendingLibraryFocus: null });
    }
  },

  setSettingsBranch: (settingsBranch) => set({ settingsBranch }),

  openSettingsBranch: (settingsBranch) => {
    const prevRoute = get().route;
    if (prevRoute !== 'settings') {
      const direction = getRouteDirection(prevRoute, 'settings');
      runViewTransition(
        ['route-switch', direction],
        () => {
          set({
            route: 'settings',
            settingsBranch,
            isFullPlayerOpen: false,
          });
        },
        { targetRoute: 'settings' }
      );
    } else {
      set({
        settingsBranch,
        isFullPlayerOpen: false,
      });
    }
    persistUiPref({ activeRoute: 'settings' });
  },

  openSearch: () => set({ isSearchOpen: true }),
  closeSearch: () => set({ isSearchOpen: false }),
  toggleSearch: () => set((s) => ({ isSearchOpen: !s.isSearchOpen })),

  showMiniPlayer: () => {
    set({ miniPlayerOverride: 'shown' });
    persistUiPref({ miniPlayerOverride: 'shown' });
  },

  hideMiniPlayer: () => {
    set({ miniPlayerOverride: 'hidden' });
    persistUiPref({ miniPlayerOverride: 'hidden' });
  },

  resetMiniPlayerOverride: () => {
    if (get().miniPlayerOverride === 'auto') return;
    set({ miniPlayerOverride: 'auto' });
    persistUiPref({ miniPlayerOverride: 'auto' });
  },

  setSplashRevealStage: (splashRevealStage) => set({ splashRevealStage }),

  openTrackDetails: (trackId) => {
    const wasClosed = get().rightPanel === 'closed';
    const types = wasClosed ? ['drawer-open', 'inspect-track'] : ['inspect-track'];
    runViewTransition(
      types,
      () => {
        set({
          selectedTrackId: trackId,
          rightPanel: 'track-details',
          isInspectMorphing: true,
        });
      },
      {
        morphTrackId: trackId,
        drawerAction: wasClosed ? 'open' : undefined,
        onFinish: () => {
          if (get().isInspectMorphing) {
            set({ isInspectMorphing: false });
          }
        },
      }
    );
    persistUiPref({ rightPanel: 'track-details' });
  },

  setRightPanel: (mode) => {
    const prevMode = get().rightPanel;
    if (prevMode === mode) return;
    if (prevMode === 'closed' || mode === 'closed') {
      const isOpening = mode !== 'closed';
      runViewTransition(
        [isOpening ? 'drawer-open' : 'drawer-close'],
        () => {
          set({ rightPanel: mode });
        },
        { drawerAction: isOpening ? 'open' : 'close' }
      );
    } else {
      set({ rightPanel: mode });
    }
    persistUiPref({ rightPanel: mode });
  },

  toggleRightPanel: (mode) => {
    const nextMode = get().rightPanel === mode ? 'closed' : mode;
    get().setRightPanel(nextMode);
  },

  setSidebarWidth: (width) => {
    const clamped = Math.max(196, Math.min(340, Math.round(width)));
    set({ sidebarWidth: clamped });
    persistUiPref({ sidebarWidth: clamped }, 240);
  },

  resizeSidebarBy: (deltaX) => {
    const clamped = Math.max(196, Math.min(340, Math.round(get().sidebarWidth + deltaX)));
    set({ sidebarWidth: clamped });
    persistUiPref({ sidebarWidth: clamped }, 240);
  },

  toggleSidebarCollapsed: () => {
    const next = !get().sidebarCollapsed;
    set({ sidebarCollapsed: next });
    persistUiPref({ sidebarCollapsed: next });
  },

  setRightPanelWidth: (width) => {
    const clamped = clampRightPanelWidth(width);
    set({ rightPanelWidth: clamped });
    persistUiPref({ rightPanelWidth: clamped }, 240);
  },

  resizeRightPanelBy: (deltaX) => {
    const clamped = clampRightPanelWidth(get().rightPanelWidth + deltaX);
    set({ rightPanelWidth: clamped });
    persistUiPref({ rightPanelWidth: clamped }, 240);
  },

  setFullPlayerOpen: (open) => set({ isFullPlayerOpen: open }),

  setFullPlayerTab: (fullPlayerTab) => {
    set({ fullPlayerTab });
    persistUiPref({ fullPlayerTab });
  },

  hydrateFromSettings: (settings) => {
    const parsedRoute = VALID_ROUTES.has(settings.activeRoute as AppRoute)
      ? (settings.activeRoute as AppRoute)
      : 'home';
    const route = parsedRoute === 'track-details' ? 'library' : parsedRoute;
    const libraryTab = VALID_LIBRARY_TABS.has(settings.defaultLibraryView as LibraryTab)
      ? (settings.defaultLibraryView as LibraryTab)
      : 'tracks';
    const rightPanel = VALID_RIGHT_PANELS.has(settings.rightPanel as RightPanelMode)
      ? (settings.rightPanel as RightPanelMode)
      : 'closed';
    const miniPlayerOverride = VALID_MINI_OVERRIDES.has(
      settings.miniPlayerOverride as MiniPlayerOverride
    )
      ? (settings.miniPlayerOverride as MiniPlayerOverride)
      : 'auto';
    const fullPlayerTab = VALID_FULL_TABS.has(settings.fullPlayerTab as FullPlayerTab)
      ? (settings.fullPlayerTab as FullPlayerTab)
      : 'queue';

    set({
      route,
      libraryTab,
      rightPanel,
      sidebarWidth: Math.max(196, Math.min(340, settings.sidebarWidth || 236)),
      sidebarCollapsed: Boolean(settings.sidebarCollapsed),
      rightPanelWidth: clampRightPanelWidth(
        settings.rightPanelWidth || RIGHT_PANEL_DEFAULT_WIDTH
      ),
      miniPlayerOverride,
      fullPlayerTab,
    });
  },

  bootstrap: async () => {
    set({ isInitializing: true, bootstrapError: null });
    if (!isTauriRuntime()) {
      set({
        isInitializing: false,
        health: {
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
      });
      return;
    }

    try {
      const data = await appCommands.getBootstrap();
      set({
        stats: data.stats,
        health: data.health,
        isInitializing: false,
        bootstrapError: null,
      });
    } catch (err) {
      set({
        isInitializing: false,
        bootstrapError: toSpotError(err),
      });
    }
  },

  resetToOnboarding: (stats, health) =>
    set({
      route: 'home',
      libraryTab: 'tracks',
      settingsBranch: 'appearance',
      rightPanel: 'closed',
      sidebarWidth: 236,
      sidebarCollapsed: false,
      rightPanelWidth: RIGHT_PANEL_DEFAULT_WIDTH,
      selectedTrackId: null,
      selectedPlayCardId: null,
      isFullPlayerOpen: false,
      fullPlayerTab: 'queue',
      isSearchOpen: false,
      isInspectMorphing: false,
      miniPlayerOverride: 'auto',
      isInitializing: false,
      stats,
      health,
      bootstrapError: null,
      pendingLibraryFocus: null,
    }),
}));
