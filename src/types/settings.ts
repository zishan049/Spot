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
  activeRoute: string;
  libraryLayout: 'list' | 'grid';
  librarySortBy: string;
  librarySortOrder: 'asc' | 'desc';
  libraryFormatFilter: string;
  sidebarWidth: number;
  sidebarCollapsed: boolean;
  rightPanel: string;
  rightPanelWidth: number;
  miniPlayerOverride: string;
  selectedPlayCardId: string | null;
  fullPlayerTab: string;
  smartSortTargetRoot: string;
  smartSortSourceFilterId: string;
  autoCheckUpdates: boolean;
  autoTranscribeLyrics: boolean;
  gpuOnlyTranscription: boolean;
  transcribeLanguage: string;
  transcribeModel: string | null;
  lastSeenVersion: string | null;
}

export interface SystemHealth {
  appVersion: string;
  schemaVersion: number;
  dataDir: string;
  dbDir: string;
  cacheDir: string;
  artworkDir: string;
  waveformsDir?: string;
  modelsDir: string;
  offlineMode: boolean;
  os: string;
}

export interface AppBootstrap {
  settings: AppSettings;
  stats: LibraryStats;
  health: SystemHealth;
}
