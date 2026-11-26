import { create } from 'zustand';
import {
  appCommands,
  isTauriRuntime,
  libraryCommands,
  songSpaceCommands,
  toAssetUrl,
} from '../services/ipc';
import { useAppStore } from './useAppStore';
import { usePlaybackStore } from './usePlaybackStore';
import { useSettingsStore } from './useSettingsStore';
import {
  toSpotError,
  type AlbumSummary,
  type ArtistSummary,
  type LibrarySource,
  type ScanProgressPayload,
  type ScanResultSummary,
  type SpotError,
  type TrackQueryFilter,
  type TrackRow,
} from '../types';

interface LibraryState {
  sources: LibrarySource[];
  tracks: TrackRow[];
  albums: AlbumSummary[];
  artists: ArtistSummary[];
  recentlyAdded: TrackRow[];
  filter: TrackQueryFilter;
  isLoading: boolean;
  isScanning: boolean;
  scanProgress: ScanProgressPayload | null;
  lastScanSummary: ScanResultSummary | null;
  error: SpotError | null;
  artworkUrls: Record<string, string | null>;

  loadAll: () => Promise<void>;
  loadTracks: (overrideFilter?: Partial<TrackQueryFilter>) => Promise<void>;
  setFilter: (patch: Partial<TrackQueryFilter>) => Promise<void>;
  pickAndAddFolders: () => Promise<LibrarySource[]>;
  rescanAll: () => Promise<void>;
  rescanSource: (sourceId: string) => Promise<void>;
  cancelScan: () => Promise<void>;
  removeSource: (sourceId: string) => Promise<void>;
  removeTrackFromIndex: (trackId: string) => Promise<void>;
  revealTrackInFolder: (trackId: string) => Promise<void>;
  toggleFavorite: (trackId: string) => Promise<void>;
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
  ) => Promise<void>;
  ensureArtwork: (trackId: string) => Promise<string | null>;
  handleScanProgress: (payload: ScanProgressPayload) => void;
  handleScanCompleted: (summary: ScanResultSummary) => Promise<void>;
  handleScanFailed: (err: SpotError) => void;
  clearError: () => void;
}

const artworkInflight = new Map<string, Promise<string | null>>();

export const useLibraryStore = create<LibraryState>((set, get) => ({
  sources: [],
  tracks: [],
  albums: [],
  artists: [],
  recentlyAdded: [],
  filter: { sortBy: 'title', order: 'asc', limit: 5000 },
  isLoading: false,
  isScanning: false,
  scanProgress: null,
  lastScanSummary: null,
  error: null,
  artworkUrls: {},

  loadAll: async () => {
    if (!isTauriRuntime()) return;
    set({ isLoading: true, error: null });
    try {
      const [sources, tracks, albums, artists, recentlyAdded] = await Promise.all([
        songSpaceCommands.listSources(),
        libraryCommands.getTracks(get().filter),
        libraryCommands.getAlbums(),
        libraryCommands.getArtists(),
        libraryCommands.getRecentlyAdded(24),
      ]);
      set({
        sources,
        tracks,
        albums,
        artists,
        recentlyAdded,
        isLoading: false,
      });
      const validIds = new Set(tracks.map((t) => t.id));
      const playback = usePlaybackStore.getState();
      playback.reconcileWithLibraryIds(validIds);
      void playback.loadHistory();
      void useAppStore.getState().bootstrap();
    } catch (err) {
      set({ isLoading: false, error: toSpotError(err) });
    }
  },

  loadTracks: async (overrideFilter) => {
    const nextFilter = { ...get().filter, ...overrideFilter };
    set({ filter: nextFilter });
    if (!isTauriRuntime()) return;
    try {
      const tracks = await libraryCommands.getTracks(nextFilter);
      set({ tracks, error: null });
    } catch (err) {
      set({ error: toSpotError(err) });
    }
  },

  setFilter: async (patch) => {
    const nextSortBy = patch.sortBy ?? get().filter.sortBy ?? 'title';
    const nextOrder = patch.order ?? get().filter.order ?? 'asc';
    if (useSettingsStore.getState().loaded) {
      useSettingsStore.getState().scheduleUpdateSettings(
        {
          librarySortBy: nextSortBy,
          librarySortOrder: nextOrder,
        },
        80
      );
    }
    await get().loadTracks(patch);
  },

  pickAndAddFolders: async () => {
    if (!isTauriRuntime()) return [];
    set({ error: null });
    try {
      const picked = await appCommands.pickMusicFolders();
      if (!picked || picked.length === 0) return [];
      const added: LibrarySource[] = [];
      for (const path of picked) {
        const src = await songSpaceCommands.addSource(path);
        added.push(src);
      }
      const sources = await songSpaceCommands.listSources();
      set({ sources });
      if (added.length > 0 && !get().isScanning) {
        await get().rescanAll();
      }
      return added;
    } catch (err) {
      set({ error: toSpotError(err) });
      return [];
    }
  },

  rescanAll: async () => {
    if (!isTauriRuntime()) return;
    set({ isScanning: true, scanProgress: null, error: null });
    try {
      await songSpaceCommands.rescanAll();
    } catch (err) {
      set({ isScanning: false, error: toSpotError(err) });
    }
  },

  rescanSource: async (sourceId) => {
    if (!isTauriRuntime()) return;
    set({ isScanning: true, scanProgress: null, error: null });
    try {
      await songSpaceCommands.scanSource(sourceId);
    } catch (err) {
      set({ isScanning: false, error: toSpotError(err) });
    }
  },

  cancelScan: async () => {
    if (!isTauriRuntime()) return;
    try {
      await songSpaceCommands.cancelScan();
    } catch (err) {
      set({ error: toSpotError(err) });
    }
  },

  removeSource: async (sourceId) => {
    if (!isTauriRuntime()) {
      set((s) => {
        const remainingTracks = s.tracks.filter((t) => t.sourceId !== sourceId);
        usePlaybackStore
          .getState()
          .reconcileWithLibraryIds(new Set(remainingTracks.map((t) => t.id)));
        return {
          sources: s.sources.filter((src) => src.id !== sourceId),
          tracks: remainingTracks,
          recentlyAdded: s.recentlyAdded.filter((t) => t.sourceId !== sourceId),
        };
      });
      return;
    }
    try {
      await songSpaceCommands.removeSource(sourceId);
      await get().loadAll();
    } catch (err) {
      set({ error: toSpotError(err) });
    }
  },

  removeTrackFromIndex: async (trackId) => {
    if (!isTauriRuntime()) {
      set((s) => {
        const remainingTracks = s.tracks.filter((t) => t.id !== trackId);
        usePlaybackStore
          .getState()
          .reconcileWithLibraryIds(new Set(remainingTracks.map((t) => t.id)));
        return {
          tracks: remainingTracks,
          recentlyAdded: s.recentlyAdded.filter((t) => t.id !== trackId),
        };
      });
      return;
    }
    try {
      await libraryCommands.removeTrackFromLibrary(trackId);
      await get().loadAll();
    } catch (err) {
      set({ error: toSpotError(err) });
    }
  },

  revealTrackInFolder: async (trackId) => {
    if (!isTauriRuntime()) return;
    try {
      await libraryCommands.revealTrackInFolder(trackId);
    } catch (err) {
      set({ error: toSpotError(err) });
    }
  },

  toggleFavorite: async (trackId) => {
    set((s) => ({
      tracks: s.tracks.map((t) =>
        t.id === trackId ? { ...t, isFavorite: !t.isFavorite } : t
      ),
    }));
    if (!isTauriRuntime()) return;
    try {
      const isFavorite = await libraryCommands.toggleFavorite(trackId);
      set((s) => ({
        tracks: s.tracks.map((t) => (t.id === trackId ? { ...t, isFavorite } : t)),
      }));
    } catch (err) {
      set({ error: toSpotError(err) });
    }
  },

  updateTrackDbMetadata: async (trackId, edit) => {
    if (!isTauriRuntime()) return;
    try {
      const updated = await libraryCommands.updateTrackDbMetadata(trackId, edit);
      set((s) => ({
        tracks: s.tracks.map((t) => (t.id === trackId ? updated : t)),
      }));
    } catch (err) {
      set({ error: toSpotError(err) });
    }
  },

  ensureArtwork: async (trackId) => {
    const existing = get().artworkUrls[trackId];
    if (existing !== undefined) return existing;
    if (!isTauriRuntime()) return null;

    const pending = artworkInflight.get(trackId);
    if (pending) return pending;

    const promise = libraryCommands
      .getTrackArtworkPath(trackId)
      .then((path) => {
        const url = path ? toAssetUrl(path) : null;
        set((s) => ({
          artworkUrls: { ...s.artworkUrls, [trackId]: url },
        }));
        return url;
      })
      .catch(() => {
        set((s) => ({
          artworkUrls: { ...s.artworkUrls, [trackId]: null },
        }));
        return null;
      })
      .finally(() => {
        artworkInflight.delete(trackId);
      });

    artworkInflight.set(trackId, promise);
    return promise;
  },

  handleScanProgress: (payload) => {
    set({ isScanning: true, scanProgress: payload });
  },

  handleScanCompleted: async (summary) => {
    set({
      isScanning: false,
      scanProgress: null,
      lastScanSummary: summary,
    });
    await get().loadAll();
  },

  handleScanFailed: (err) => {
    set({
      isScanning: false,
      scanProgress: null,
      error: toSpotError(err),
    });
  },

  clearError: () => set({ error: null }),
}));
