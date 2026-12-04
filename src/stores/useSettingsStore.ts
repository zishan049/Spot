import { create } from 'zustand';
import { appCommands, DEFAULT_SETTINGS, isTauriRuntime } from '../services/ipc';
import {
  toSpotError,
  type AppSettings,
  type DensityMode,
  type NavLayout,
  type SpotError,
  type SpotTheme,
} from '../types';

interface SettingsState {
  settings: AppSettings;
  loaded: boolean;
  error: SpotError | null;
  loadSettings: () => Promise<AppSettings>;
  setTheme: (theme: SpotTheme) => Promise<void>;
  toggleTheme: () => Promise<void>;
  setDensity: (density: DensityMode) => Promise<void>;
  setNavLayout: (navLayout: NavLayout) => Promise<void>;
  toggleNavLayout: () => Promise<void>;
  updateSettings: (patch: Partial<AppSettings>) => Promise<void>;
  scheduleUpdateSettings: (patch: Partial<AppSettings>, delayMs?: number) => void;
  resetToDefaults: (nextSettings?: AppSettings) => void;
}

let pendingPatch: Partial<AppSettings> = {};
let persistTimer: number | null = null;

function applyThemeAttributes(settings: AppSettings) {
  if (typeof document === 'undefined') return;
  document.documentElement.setAttribute('data-theme', settings.theme);
  document.documentElement.setAttribute(
    'data-reduced-motion',
    settings.reducedMotion ? 'true' : 'false'
  );
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  settings: DEFAULT_SETTINGS,
  loaded: false,
  error: null,

  loadSettings: async () => {
    if (!isTauriRuntime()) {
      const current = get().settings;
      applyThemeAttributes(current);
      set({ loaded: true, error: null });
      return current;
    }

    try {
      const settings = await appCommands.getSettings();
      applyThemeAttributes(settings);
      set({ settings, loaded: true, error: null });
      return settings;
    } catch (err) {
      const fallback = get().settings;
      applyThemeAttributes(fallback);
      set({ loaded: true, error: toSpotError(err) });
      return fallback;
    }
  },

  setTheme: async (theme) => {
    await get().updateSettings({ theme });
  },

  toggleTheme: async () => {
    const next: SpotTheme = get().settings.theme === 'music' ? 'studio' : 'music';
    await get().updateSettings({ theme: next });
  },

  setDensity: async (density) => {
    await get().updateSettings({ density });
  },

  setNavLayout: async (navLayout) => {
    await get().updateSettings({ navLayout });
  },

  toggleNavLayout: async () => {
    const next: NavLayout = get().settings.navLayout === 'sidebar' ? 'topbar' : 'sidebar';
    await get().updateSettings({ navLayout: next });
  },

  updateSettings: async (patch) => {
    if (persistTimer !== null) {
      window.clearTimeout(persistTimer);
      persistTimer = null;
    }
    const mergedPatch = { ...pendingPatch, ...patch };
    pendingPatch = {};

    const next: AppSettings = { ...get().settings, ...mergedPatch };
    applyThemeAttributes(next);
    set({ settings: next, error: null });

    if (!isTauriRuntime()) return;

    try {
      const persisted = await appCommands.updateSettings(next);
      applyThemeAttributes(persisted);
      set({ settings: persisted });
    } catch (err) {
      set({ error: toSpotError(err) });
    }
  },

  scheduleUpdateSettings: (patch, delayMs = 240) => {
    pendingPatch = { ...pendingPatch, ...patch };
    const next: AppSettings = { ...get().settings, ...pendingPatch };
    applyThemeAttributes(next);
    set({ settings: next, error: null });

    if (!isTauriRuntime()) {
      pendingPatch = {};
      return;
    }

    if (persistTimer !== null) {
      window.clearTimeout(persistTimer);
    }
    persistTimer = window.setTimeout(() => {
      persistTimer = null;
      const latest = get().settings;
      const flushed: AppSettings = { ...latest, ...pendingPatch };
      pendingPatch = {};
      void appCommands.updateSettings(flushed).catch((err) => {
        set({ error: toSpotError(err) });
      });
    }, delayMs);
  },

  resetToDefaults: (nextSettings) => {
    if (persistTimer !== null) {
      window.clearTimeout(persistTimer);
      persistTimer = null;
    }
    pendingPatch = {};
    const resolved = nextSettings ?? { ...DEFAULT_SETTINGS };
    applyThemeAttributes(resolved);
    set({ settings: resolved, loaded: true, error: null });
  },
}));
