import type { LibraryStats } from './library';

export type SpotTheme = 'music' | 'studio';
export type DensityMode = 'comfortable' | 'compact';
export type NavLayout = 'sidebar' | 'topbar';

export interface AppSettings {
  theme: SpotTheme;
  density: DensityMode;
  navLayout: NavLayout;
  reducedMotion: boolean;
  artworkAmbience: boolean;
  resumePlaybackOnLaunch: boolean;
  watchSources: boolean;
  defaultLibraryView: string;
  profileName: string | null;
  profileAvatarPath: string | null;
  onboardingCompleted: boolean;
}

export interface SystemHealth {
  appVersion: string;
  schemaVersion: number;
  dataDir: string;
  dbDir: string;
  cacheDir: string;
  artworkDir: string;
  offlineMode: boolean;
  os: string;
}

export interface AppBootstrap {
  settings: AppSettings;
  stats: LibraryStats;
  health: SystemHealth;
}
