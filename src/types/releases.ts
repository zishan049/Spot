export type ReleaseNoteSource = 'github' | 'cache' | 'bundled' | 'updater';

export type ReleaseNotesModalMode = 'browse' | 'whats-new';

export interface AppReleaseNote {
  version: string;
  tag: string;
  title: string;
  publishedAt: string | null;
  body: string;
  source: ReleaseNoteSource | string;
  htmlUrl: string | null;
  isPrerelease: boolean;
}

export interface ReleaseNotesCatalog {
  currentVersion: string;
  releases: AppReleaseNote[];
  fetchedAt: string | null;
  fromCache: boolean;
  isOfflineFallback: boolean;
  syncWarning: string | null;
}
