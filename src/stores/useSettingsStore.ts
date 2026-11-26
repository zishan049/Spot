import { create } from 'zustand';
import { appCommands, DEFAULT_SETTINGS, isTauriRuntime } from '../services/ipc';
import { toSpotError, type AppSettings, type DensityMode, type NavLayout, type SpotError, type SpotTheme } from '../types';

interface SettingsState {
  settings: AppSettings;
  loaded: boolean;
  error: SpotError | null;
  loadSettings: () => Promise<void>;
  setTheme: (theme: SpotTheme) => Promise<void>;
  toggleTheme: () => Promise<void>;
  setDensity: (density: DensityMode) => Promise<void>;
  setNavLayout: (navLayout: NavLayout) => Promise<void>;
  toggleNavLayout: () => Promise<void>;
  updateSettings: (patch: Partial<AppSettings>) => Promise<void>;
}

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
      applyThemeAttributes(get().settings);
      set({ loaded: true, error: null });
      return;
    }

    try {
      const settings = await appCommands.getSettings();
      applyThemeAttributes(settings);
      set({ settings, loaded: true, error: null });
    } catch (err) {
      applyThemeAttributes(get().settings);
      set({ loaded: true, error: toSpotError(err) });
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
    const next: AppSettings = { ...get().settings, ...patch };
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
}));
