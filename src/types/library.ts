import type { AudioProperties } from './audio';

export type SourceStatus =
  | 'indexed'
  | 'unavailable'
  | 'permission_denied'
  | 'scanning'
  | 'pending';

export type TrackAvailability =
  | 'available'
  | 'missing'
  | 'permission_denied'
  | 'unsupported_codec';

export interface LibrarySource {
  id: string;
  path: string;
  label: string;
  status: SourceStatus;
  watchEnabled: boolean;
  dateAdded: string;
  lastScanned: string | null;
  trackCount: number;
  lastError: string | null;
}

export interface TrackRow {
  id: string;
  sourceId: string;
  path: string;
  title: string;
  artist: string;
  album: string;
  albumArtist?: string | null;
  genre?: string | null;
  year?: number | null;
  trackNumber?: number | null;
  trackTotal?: number | null;
  discNumber?: number | null;
  discTotal?: number | null;
  comment?: string | null;
  lyrics?: string | null;
  credits?: string | null;
  audio: AudioProperties;
  fileSizeBytes: number;
  hasArtwork: boolean;
  artworkHash?: string | null;
  isFavorite: boolean;
  availability: TrackAvailability;
  dateAdded: string;
  dateModified: string;
  lastError?: string | null;
}

export interface LibraryStats {
  trackCount: number;
  availableTrackCount: number;
  missingTrackCount: number;
  albumCount: number;
  artistCount: number;
  sourceCount: number;
  playcardCount: number;
  favoriteCount: number;
}

export interface AvailabilityReconcileResult {
  changed: boolean;
  markedUnavailable: number;
  restored: number;
}

export interface AlbumSummary {
  album: string;
  artist: string;
  trackCount: number;
  totalDurationMs: number;
  artworkHash?: string | null;
  representativeTrackId: string;
  hasArtwork?: boolean;
  year?: number | null;
}

export interface ArtistSummary {
  artist: string;
  trackCount: number;
  albumCount: number;
  representativeTrackId: string;
  hasArtwork?: boolean;
}

export interface TrackQueryFilter {
  sortBy?: 'title' | 'artist' | 'album' | 'date_added' | 'duration' | 'file_size';
  order?: 'asc' | 'desc';
  availability?: TrackAvailability;
  sourceId?: string;
  format?: string;
  favoritesOnly?: boolean;
  limit?: number;
  offset?: number;
}

export interface ScanProgressPayload {
  jobId: string;
  sourceId?: string | null;
  processed: number;
  total: number;
  currentFile: string;
  status: string;
  inBackground?: boolean;
}

export interface ScanResultSummary {
  jobId: string;
  cancelled: boolean;
  totalDiscovered: number;
  added: number;
  updated: number;
  skippedUnchanged: number;
  markedMissing: number;
}
