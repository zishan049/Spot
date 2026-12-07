import { convertFileSrc, invoke } from '@tauri-apps/api/core';
import { listen, type UnlistenFn } from '@tauri-apps/api/event';
import {
  toSpotError,
  type AlbumSummary,
  type AppBootstrap,
  type AppSettings,
  type ArtistSummary,
  type AudioDeviceDescriptor,
  type AvailabilityReconcileResult,
  type BatchTranscribeProgressPayload,
  type LibrarySource,
  type LyricsDocument,
  type PlayCard,
  type PlayCardArtworkMode,
  type PlaybackHistoryItem,
  type AppReleaseNote,
  type PlaybackPositionPayload,
  type PlaybackStatus,
  type ReleaseNotesCatalog,
  type RepeatMode,
  type ScanProgressPayload,
  type ScanResultSummary,
  type SmartSortOperationSummary,
  type SmartSortPlan,
  type SpotBackupBundle,
  type SpotError,
  type TrackQueryFilter,
  type TrackRow,
  type TranscriberModelId,
  type TranscriberProgressPayload,
  type TranscriberStatus,
} from '../types';

export function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

export function toAssetUrl(localPath: string): string {
  if (!isTauriRuntime()) return localPath;
  return convertFileSrc(localPath);
}

export async function invokeTyped<T>(
  command: string,
  args?: Record<string, unknown>
): Promise<T> {
  if (!isTauriRuntime()) {
    throw {
      code: 'INTERNAL_ERROR',
      what: `Native command "${command}" requires the Spot desktop runtime.`,
      why: 'The interface is currently running in a standalone browser preview without the Rust core.',
      nextStep: 'Launch Spot using Tauri (`npm run tauri dev` or the installed desktop app).',
      recoverable: true,
    } satisfies SpotError;
  }

  try {
    return await invoke<T>(command, args);
  } catch (err) {
    throw toSpotError(err);
  }
}

export async function listenTyped<T>(
  event: string,
  handler: (payload: T) => void
): Promise<UnlistenFn> {
  if (!isTauriRuntime()) {
    return () => {};
  }
  return listen<T>(event, (evt) => handler(evt.payload));
}

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'music',
  density: 'comfortable',
  navLayout: 'sidebar',
  reducedMotion: false,
  artworkAmbience: true,
  resumePlaybackOnLaunch: true,
  watchSources: true,
  defaultLibraryView: 'tracks',
  profileName: null,
  profileAvatarPath: null,
  onboardingCompleted: false,
  activeRoute: 'home',
  libraryLayout: 'list',
  librarySortBy: 'title',
  librarySortOrder: 'asc',
  libraryFormatFilter: '',
  sidebarWidth: 236,
  sidebarCollapsed: false,
  rightPanel: 'closed',
  rightPanelWidth: 340,
  miniPlayerOverride: 'auto',
  selectedPlayCardId: null,
  fullPlayerTab: 'queue',
  smartSortTargetRoot: '',
  smartSortSourceFilterId: '',
  autoCheckUpdates: false,
  autoTranscribeLyrics: false,
  gpuOnlyTranscription: true,
  transcribeLanguage: 'auto',
  transcribeModel: null,
  lastSeenVersion: null,
};

export const appCommands = {
  getBootstrap: () => invokeTyped<AppBootstrap>('get_app_bootstrap'),
  getVersion: () => invokeTyped<string>('get_app_version'),
  getSettings: () => invokeTyped<AppSettings>('get_settings'),
  updateSettings: (settings: AppSettings) =>
    invokeTyped<AppSettings>('update_settings', { settings }),
  pickMusicFolders: () => invokeTyped<string[] | null>('pick_music_folders'),
  resetAppProfile: () => invokeTyped<AppBootstrap>('reset_app_profile'),
};

export const songSpaceCommands = {
  listSources: () => invokeTyped<LibrarySource[]>('list_library_sources'),
  addSource: (path: string) =>
    invokeTyped<LibrarySource>('add_library_source', { path }),
  removeSource: (sourceId: string) =>
    invokeTyped<void>('remove_library_source', { sourceId }),
  scanSource: (sourceId: string) =>
    invokeTyped<string>('scan_source', { sourceId }),
  rescanAll: () => invokeTyped<string>('rescan_all'),
  cancelScan: () => invokeTyped<void>('cancel_scan'),
};

export const libraryCommands = {
  getTracks: (filter?: TrackQueryFilter) =>
    invokeTyped<TrackRow[]>('get_tracks', { filter: filter ?? null }),
  getTrack: (trackId: string) => invokeTyped<TrackRow>('get_track', { trackId }),
  search: (query: string, limit?: number) =>
    invokeTyped<TrackRow[]>('search_library', { query, limit: limit ?? 200 }),
  getAlbums: () => invokeTyped<AlbumSummary[]>('get_albums'),
  getArtists: () => invokeTyped<ArtistSummary[]>('get_artists'),
  getRecentlyAdded: (limit?: number) =>
    invokeTyped<TrackRow[]>('get_recently_added', { limit: limit ?? 24 }),
  getTrackArtworkPath: (trackId: string) =>
    invokeTyped<string | null>('get_track_artwork_path', { trackId }),
  removeTrackFromLibrary: (trackId: string) =>
    invokeTyped<void>('remove_track_from_library', { trackId }),
  verifyAvailability: () =>
    invokeTyped<AvailabilityReconcileResult>('verify_library_availability'),
  relocateTrackFile: (trackId: string) =>
    invokeTyped<TrackRow | null>('relocate_track_file', { trackId }),
  revealTrackInFolder: (trackId: string) =>
    invokeTyped<void>('reveal_track_in_folder', { trackId }),
  clearArtworkCache: () => invokeTyped<number>('clear_artwork_cache_cmd'),
  toggleFavorite: (trackId: string) =>
    invokeTyped<boolean>('toggle_favorite', { trackId }),
  updateTrackDbMetadata: (
    trackId: string,
    edit: {
      title?: string;
      artist?: string;
      album?: string;
      albumArtist?: string | null;
      genre?: string | null;
      year?: number | null;
      comment?: string | null;
    }
  ) => invokeTyped<TrackRow>('update_track_db_metadata', { trackId, edit }),
};

export const playcardCommands = {
  list: () => invokeTyped<PlayCard[]>('list_playcards'),
  create: (name: string, description?: string, artworkMode?: PlayCardArtworkMode) =>
    invokeTyped<PlayCard>('create_playcard', {
      name,
      description: description ?? null,
      artworkMode: artworkMode ?? 'collage',
    }),
  update: (
    playcardId: string,
    name: string,
    description?: string,
    artworkMode?: PlayCardArtworkMode
  ) =>
    invokeTyped<PlayCard>('update_playcard', {
      playcardId,
      name,
      description: description ?? null,
      artworkMode: artworkMode ?? 'collage',
    }),
  duplicate: (playcardId: string) =>
    invokeTyped<PlayCard>('duplicate_playcard', { playcardId }),
  delete: (playcardId: string) =>
    invokeTyped<void>('delete_playcard', { playcardId }),
  getTracks: (playcardId: string) =>
    invokeTyped<TrackRow[]>('get_playcard_tracks', { playcardId }),
  addTracks: (playcardId: string, trackIds: string[]) =>
    invokeTyped<number>('add_tracks_to_playcard', { playcardId, trackIds }),
  removeTrack: (playcardId: string, position: number) =>
    invokeTyped<void>('remove_playcard_track', { playcardId, position }),
  reorderTrack: (playcardId: string, fromPos: number, toPos: number) =>
    invokeTyped<void>('reorder_playcard_track', { playcardId, fromPos, toPos }),
};

export const playbackCommands = {
  getStatus: () => invokeTyped<PlaybackStatus>('playback_get_status'),
  playTrack: (trackId: string, queueTrackIds?: string[]) =>
    invokeTyped<PlaybackStatus>('playback_play_track', {
      trackId,
      queueTrackIds: queueTrackIds ?? null,
    }),
  pause: () => invokeTyped<PlaybackStatus>('playback_pause'),
  resume: () => invokeTyped<PlaybackStatus>('playback_resume'),
  toggle: () => invokeTyped<PlaybackStatus>('playback_toggle'),
  stop: () => invokeTyped<PlaybackStatus>('playback_stop'),
  seek: (positionMs: number) =>
    invokeTyped<PlaybackStatus>('playback_seek', { positionMs }),
  next: () => invokeTyped<PlaybackStatus>('playback_next'),
  previous: () => invokeTyped<PlaybackStatus>('playback_previous'),
  setVolume: (volume: number) =>
    invokeTyped<PlaybackStatus>('playback_set_volume', { volume }),
  toggleMute: () => invokeTyped<PlaybackStatus>('playback_toggle_mute'),
  setRepeat: (repeatMode: RepeatMode) =>
    invokeTyped<PlaybackStatus>('playback_set_repeat', { repeatMode }),
  setShuffle: (shuffle: boolish) =>
    invokeTyped<PlaybackStatus>('playback_set_shuffle', { shuffle }),
  listDevices: () => invokeTyped<AudioDeviceDescriptor[]>('playback_list_devices'),
  getHistory: (limit?: number) =>
    invokeTyped<PlaybackHistoryItem[]>('get_playback_history', { limit: limit ?? 50 }),
};

type boolish = boolean;

export const queueCommands = {
  get: () => invokeTyped<TrackRow[]>('queue_get'),
  playIndex: (index: number) =>
    invokeTyped<PlaybackStatus>('queue_play_index', { index }),
  add: (trackId: string, playNext: boolean) =>
    invokeTyped<TrackRow[]>('queue_add', { trackId, playNext }),
  remove: (index: number) => invokeTyped<TrackRow[]>('queue_remove', { index }),
  reorder: (fromIndex: number, toIndex: number) =>
    invokeTyped<TrackRow[]>('queue_reorder', { fromIndex, toIndex }),
  clear: () => invokeTyped<PlaybackStatus>('queue_clear'),
};

export const smartSortCommands = {
  plan: (targetRoot: string, sourceId?: string) =>
    invokeTyped<SmartSortPlan>('plan_smart_sort', {
      targetRoot,
      sourceId: sourceId ?? null,
    }),
  execute: (plan: SmartSortPlan) =>
    invokeTyped<SmartSortOperationSummary>('execute_smart_sort', { plan }),
  history: () => invokeTyped<SmartSortOperationSummary[]>('list_smart_sort_history'),
  getInterrupted: () =>
    invokeTyped<SmartSortOperationSummary | null>('get_interrupted_smart_sort'),
  recover: (operationId: string, action: 'undo' | 'dismiss') =>
    invokeTyped<SmartSortOperationSummary>('recover_smart_sort', { operationId, action }),
  undo: (operationId: string) =>
    invokeTyped<SmartSortOperationSummary>('undo_smart_sort', { operationId }),
};

export const backupCommands = {
  exportBackup: () => invokeTyped<SpotBackupBundle | null>('export_spot_backup'),
  restoreBackup: () => invokeTyped<SpotBackupBundle | null>('restore_spot_backup'),
};

export const lyricsCommands = {
  getTrackLyrics: (trackId: string) =>
    invokeTyped<LyricsDocument>('get_track_lyrics', { trackId }),
  getTrackWaveform: (trackId: string, bins = 128) =>
    invokeTyped<number[]>('get_track_waveform', { trackId, bins }),
  clearWaveformCache: () => invokeTyped<number>('clear_waveform_cache_cmd'),
  rescanTrackLyrics: (trackId: string) =>
    invokeTyped<LyricsDocument>('rescan_track_lyrics', { trackId }),
  setLyricsOffset: (trackId: string, offsetMs: number) =>
    invokeTyped<LyricsDocument>('set_lyrics_offset', { trackId, offsetMs }),
  exportLyricsLrc: (trackId: string) =>
    invokeTyped<string>('export_lyrics_lrc', { trackId }),
  getTranscriberStatus: () =>
    invokeTyped<TranscriberStatus>('get_transcriber_status'),
  ensureAutoTranscriberReady: () =>
    invokeTyped<TranscriberStatus>('ensure_auto_transcriber_ready'),
  downloadTranscriberModel: (modelId: TranscriberModelId) =>
    invokeTyped<TranscriberStatus>('download_transcriber_model', { modelId }),
  deleteTranscriberModel: (modelId: TranscriberModelId) =>
    invokeTyped<TranscriberStatus>('delete_transcriber_model', { modelId }),
  transcribeTrackLyrics: (
    trackId: string,
    modelId?: TranscriberModelId,
    language?: string,
    forceFullScan?: boolean
  ) =>
    invokeTyped<LyricsDocument>('transcribe_track_lyrics', {
      trackId,
      modelId: modelId ?? null,
      language: language ?? null,
      forceFullScan: forceFullScan ?? false,
    }),
  cancelTrackTranscription: () => invokeTyped<void>('cancel_track_transcription'),
  startBatchTranscribeLibrary: () =>
    invokeTyped<void>('start_batch_transcribe_library'),
  cancelBatchTranscribe: () => invokeTyped<void>('cancel_batch_transcribe'),
  getBatchTranscribeStatus: () =>
    invokeTyped<BatchTranscribeProgressPayload | null>('get_batch_transcribe_status'),
};

export const releaseNotesCommands = {
  list: (forceRefresh = false) =>
    invokeTyped<ReleaseNotesCatalog>('list_release_notes', { forceRefresh }),
  getForVersion: (version: string, forceRefresh = false) =>
    invokeTyped<AppReleaseNote>('get_release_note_for_version', { version, forceRefresh }),
};

export const EVENTS = {
  SCAN_PROGRESS: 'scan://progress',
  SCAN_COMPLETED: 'scan://completed',
  SCAN_FAILED: 'scan://failed',
  PLAYBACK_STATE: 'playback://state',
  PLAYBACK_TRACK_CHANGED: 'playback://track-changed',
  PLAYBACK_POSITION: 'playback://position',
  QUEUE_CHANGED: 'playback://queue-changed',
  LIBRARY_CHANGED: 'library://changed',
  SMART_SORT_PROGRESS: 'smart-sort://progress',
  SMART_SORT_COMPLETED: 'smart-sort://completed',
  SMART_SORT_RECOVERY: 'smart-sort://recovery-required',
  TRANSCRIBER_PROGRESS: 'transcriber://progress',
  TRANSCRIBER_BATCH_PROGRESS: 'transcriber://batch-progress',
} as const;

export type {
  ScanProgressPayload,
  ScanResultSummary,
  PlaybackPositionPayload,
  TranscriberProgressPayload,
  BatchTranscribeProgressPayload,
};
