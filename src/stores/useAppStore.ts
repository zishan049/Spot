import { create } from 'zustand';
import { appCommands, isTauriRuntime } from '../services/ipc';
import {
  toSpotError,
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

interface AppState {
  route: AppRoute;
  libraryTab: LibraryTab;
  rightPanel: RightPanelMode;
  sidebarWidth: number;
  sidebarCollapsed: boolean;
  rightPanelWidth: number;
  selectedTrackId: string | null;
  selectedPlayCardId: string | null;
  isFullPlayerOpen: boolean;
  isSearchOpen: boolean;
  miniPlayerOverride: MiniPlayerOverride;
  splashRevealStage: SplashRevealStage;
  isInitializing: boolean;
  stats: LibraryStats;
  health: SystemHealth | null;
  bootstrapError: SpotError | null;
  navigate: (route: AppRoute) => void;
  setLibraryTab: (tab: LibraryTab) => void;
  openLibraryBranch: (tab: LibraryTab) => void;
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
  bootstrap: () => Promise<void>;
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
  rightPanel: 'closed',
  sidebarWidth: 236,
  sidebarCollapsed: false,
  rightPanelWidth: 340,
  selectedTrackId: null,
  selectedPlayCardId: null,
  isFullPlayerOpen: false,
  isSearchOpen: false,
  miniPlayerOverride: 'auto',
  splashRevealStage: isTauriRuntime() ? 'holding' : 'settled',
  isInitializing: false,
  stats: EMPTY_STATS,
  health: null,
  bootstrapError: null,

  navigate: (route) => set({ route, isFullPlayerOpen: false }),

  setLibraryTab: (libraryTab) => set({ libraryTab }),

  openLibraryBranch: (libraryTab) =>
    set({
      route: 'library',
      libraryTab,
      isFullPlayerOpen: false,
    }),

  openSearch: () => set({ isSearchOpen: true }),
  closeSearch: () => set({ isSearchOpen: false }),
  toggleSearch: () => set((s) => ({ isSearchOpen: !s.isSearchOpen })),

  showMiniPlayer: () => set({ miniPlayerOverride: 'shown' }),
  hideMiniPlayer: () => set({ miniPlayerOverride: 'hidden' }),
  resetMiniPlayerOverride: () => set({ miniPlayerOverride: 'auto' }),
  setSplashRevealStage: (splashRevealStage) => set({ splashRevealStage }),

  openTrackDetails: (trackId) =>
    set({
      selectedTrackId: trackId,
      rightPanel: 'track-details',
    }),

  setRightPanel: (mode) => set({ rightPanel: mode }),

  toggleRightPanel: (mode) => {
    const current = get().rightPanel;
    set({ rightPanel: current === mode ? 'closed' : mode });
  },

  setSidebarWidth: (width) =>
    set({ sidebarWidth: Math.max(196, Math.min(340, width)) }),

  resizeSidebarBy: (deltaX) =>
    set((s) => ({
      sidebarWidth: Math.max(196, Math.min(340, s.sidebarWidth + deltaX)),
    })),

  toggleSidebarCollapsed: () =>
    set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),

  setRightPanelWidth: (width) =>
    set({ rightPanelWidth: Math.max(268, Math.min(480, width)) }),

  resizeRightPanelBy: (deltaX) =>
    set((s) => ({
      rightPanelWidth: Math.max(268, Math.min(480, s.rightPanelWidth + deltaX)),
    })),

  setFullPlayerOpen: (open) => set({ isFullPlayerOpen: open }),

  bootstrap: async () => {
    set({ isInitializing: true, bootstrapError: null });
    if (!isTauriRuntime()) {
      set({
        isInitializing: false,
        health: {
          appVersion: '0.1.0-preview',
          schemaVersion: 3,
          dataDir: 'Browser preview',
          dbDir: 'Browser preview',
          cacheDir: 'Browser preview',
          artworkDir: 'Browser preview',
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
}));
