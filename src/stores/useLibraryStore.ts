import { create } from 'zustand';
import {
  appCommands,
  isTauriRuntime,
  libraryCommands,
  songSpaceCommands,
  toAssetUrl,
} from '../services/ipc';
import { useAppStore } from './useAppStore';
import { usePlayCardsStore } from './usePlayCardsStore';
import { usePlaybackStore } from './usePlaybackStore';
import { useSettingsStore } from './useSettingsStore';
import {
  toSpotError,
  type AlbumSummary,
  type ArtistSummary,
  type AvailabilityReconcileResult,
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
  artworkThumbUrls: Record<string, string>;

  loadAll: () => Promise<void>;
  loadTracks: (overrideFilter?: Partial<TrackQueryFilter>) => Promise<void>;
  setFilter: (patch: Partial<TrackQueryFilter>) => Promise<void>;
  pickAndAddFolders: () => Promise<LibrarySource[]>;
  rescanAll: () => Promise<void>;
  rescanSource: (sourceId: string) => Promise<void>;
  cancelScan: () => Promise<void>;
  removeSource: (sourceId: string) => Promise<void>;
  removeTrackFromIndex: (trackId: string) => Promise<void>;
  verifyAvailability: () => Promise<AvailabilityReconcileResult | null>;
  relocateTrackFile: (trackId: string) => Promise<TrackRow | null>;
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
  resetStore: () => void;
}

const artworkInflight = new Map<string, Promise<string | null>>();
const artworkHashInflight = new Map<string, Promise<string | null>>();
const artworkHashUrls = new Map<string, string | null>();
const trackArtworkHash = new Map<string, string>();
const thumbHashUrls = new Map<string, string>();
const thumbSkippedKeys = new Set<string>();
const thumbSourceInflight = new Map<string, Promise<void>>();
const thumbSourceTrackIds = new Map<string, Set<string>>();

const MAX_ARTWORK_CONCURRENCY = 4;
const MAX_THUMB_CONCURRENCY = 2;
const THUMB_MAX_EDGE = 320;
const THUMB_MIN_SOURCE_BYTES = 512 * 1024;
const THUMB_SKIP_MAX_EDGE = 720;
let activeArtworkRequests = 0;
const artworkWaitQueue: Array<() => void> = [];
let activeThumbJobs = 0;
const thumbWaitQueue: Array<() => void> = [];

let pendingArtworkPatch: Record<string, string | null> | null = null;
let pendingThumbPatch: Record<string, string> | null = null;
let flushScheduled = false;

let loadAllInflight: Promise<void> | null = null;
let loadAllPending = false;
let storeGeneration = 0;

const INITIAL_FILTER: TrackQueryFilter = { sortBy: 'title', order: 'asc', limit: 5000 };

function revokeBlobUrls(urls: Iterable<string | null | undefined>) {
  if (typeof URL === 'undefined' || typeof URL.revokeObjectURL !== 'function') return;
  for (const url of urls) {
    if (url && url.startsWith('blob:')) {
      URL.revokeObjectURL(url);
    }
  }
}

function indexArtworkHashes(
  tracks: TrackRow[],
  albums: AlbumSummary[] = [],
  recentlyAdded: TrackRow[] = []
): string[] {
  const staleTrackIds: string[] = [];
  for (const track of tracks) {
    const nextHash = track.artworkHash ? track.artworkHash.toLowerCase() : null;
    const prevHash = trackArtworkHash.get(track.id) ?? null;
    if (nextHash) {
      trackArtworkHash.set(track.id, nextHash);
      if (prevHash !== null && prevHash !== nextHash) {
        staleTrackIds.push(track.id);
      }
    } else {
      trackArtworkHash.delete(track.id);
      if (prevHash !== null || !track.hasArtwork) {
        staleTrackIds.push(track.id);
      }
    }
  }
  for (const track of recentlyAdded) {
    if (track.artworkHash) {
      trackArtworkHash.set(track.id, track.artworkHash.toLowerCase());
    }
  }
  for (const album of albums) {
    if (album.artworkHash && album.representativeTrackId) {
      trackArtworkHash.set(album.representativeTrackId, album.artworkHash.toLowerCase());
    }
  }
  return staleTrackIds;
}

function pruneStaleArtworkEntries<T extends Record<string, string | null | undefined>>(
  record: T,
  staleTrackIds: string[]
): { next: T; changed: boolean } {
  let changed = false;
  for (const id of staleTrackIds) {
    if (id in record) {
      changed = true;
      break;
    }
  }
  if (!changed) return { next: record, changed: false };
  const next = { ...record };
  for (const id of staleTrackIds) {
    delete next[id];
  }
  return { next, changed: true };
}

function extractHashFromArtworkPath(filePath: string): string | null {
  const normalized = filePath.replace(/\\/g, '/');
  const fileName = normalized.slice(normalized.lastIndexOf('/') + 1);
  const dotIndex = fileName.indexOf('.');
  const stem = dotIndex >= 0 ? fileName.slice(0, dotIndex) : fileName;
  return /^[0-9a-f]{64}$/i.test(stem) ? stem.toLowerCase() : null;
}

function withArtworkSlot<T>(task: () => Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const start = () => {
      activeArtworkRequests += 1;
      Promise.resolve()
        .then(task)
        .then(resolve, reject)
        .finally(() => {
          activeArtworkRequests -= 1;
          const next = artworkWaitQueue.shift();
          if (next) next();
        });
    };
    if (activeArtworkRequests < MAX_ARTWORK_CONCURRENCY) {
      start();
    } else {
      artworkWaitQueue.push(start);
    }
  });
}

function withThumbSlot<T>(task: () => Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const start = () => {
      activeThumbJobs += 1;
      Promise.resolve()
        .then(task)
        .then(resolve, reject)
        .finally(() => {
          activeThumbJobs -= 1;
          const next = thumbWaitQueue.shift();
          if (next) next();
        });
    };
    if (activeThumbJobs < MAX_THUMB_CONCURRENCY) {
      start();
    } else {
      thumbWaitQueue.push(start);
    }
  });
}

async function createThumbnailBlobUrl(sourceUrl: string): Promise<string | null> {
  if (
    typeof fetch !== 'function' ||
    typeof createImageBitmap !== 'function' ||
    typeof URL === 'undefined' ||
    typeof URL.createObjectURL !== 'function'
  ) {
    return null;
  }
  try {
    const response = await fetch(sourceUrl);
    if (!response.ok) return null;
    const contentLength = Number(response.headers.get('content-length') ?? '0');
    if (contentLength > 0 && contentLength <= THUMB_MIN_SOURCE_BYTES) {
      return null;
    }
    const blob = await response.blob();
    if (blob.size <= THUMB_MIN_SOURCE_BYTES) return null;

    const probeBitmap = await createImageBitmap(blob);
    try {
      const { width, height } = probeBitmap;
      if (width <= 0 || height <= 0) return null;
      if (Math.max(width, height) <= THUMB_SKIP_MAX_EDGE) {
        return null;
      }

      const scale = THUMB_MAX_EDGE / Math.max(width, height);
      const targetW = Math.max(1, Math.round(width * scale));
      const targetH = Math.max(1, Math.round(height * scale));
      let thumbBlob: Blob | null = null;

      if (typeof OffscreenCanvas !== 'undefined') {
        const canvas = new OffscreenCanvas(targetW, targetH);
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(probeBitmap, 0, 0, targetW, targetH);
          thumbBlob = await canvas.convertToBlob({ type: 'image/webp', quality: 0.84 });
        }
      } else if (typeof document !== 'undefined') {
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(probeBitmap, 0, 0, targetW, targetH);
          thumbBlob = await new Promise<Blob | null>((resolve) =>
            canvas.toBlob(resolve, 'image/webp', 0.84)
          );
        }
      }

      return thumbBlob ? URL.createObjectURL(thumbBlob) : null;
    } finally {
      probeBitmap.close();
    }
  } catch {
    return null;
  }
}

type LibrarySet = (partial: (state: LibraryState) => Partial<LibraryState>) => void;

function flushPendingMedia(set: LibrarySet) {
  if (flushScheduled) return;
  flushScheduled = true;

  const flush = () => {
    flushScheduled = false;
    const artworkPatch = pendingArtworkPatch;
    const thumbPatch = pendingThumbPatch;
    pendingArtworkPatch = null;
    pendingThumbPatch = null;
    if (!artworkPatch && !thumbPatch) return;
    set((s) => ({
      ...(artworkPatch ? { artworkUrls: { ...s.artworkUrls, ...artworkPatch } } : {}),
      ...(thumbPatch ? { artworkThumbUrls: { ...s.artworkThumbUrls, ...thumbPatch } } : {}),
    }));
  };

  if (typeof requestAnimationFrame === 'function') {
    requestAnimationFrame(flush);
  } else {
    queueMicrotask(flush);
  }
}

function scheduleArtworkUpdate(trackId: string, url: string | null, set: LibrarySet) {
  if (!pendingArtworkPatch) {
    pendingArtworkPatch = {};
  }
  pendingArtworkPatch[trackId] = url;
  flushPendingMedia(set);
}

function scheduleThumbUpdate(trackId: string, thumbUrl: string, set: LibrarySet) {
  if (!pendingThumbPatch) {
    pendingThumbPatch = {};
  }
  pendingThumbPatch[trackId] = thumbUrl;
  flushPendingMedia(set);
}

function ensureArtworkThumbnail(
  cacheKey: string,
  sourceUrl: string,
  trackId: string,
  set: LibrarySet
) {
  const cachedThumb = thumbHashUrls.get(cacheKey);
  if (cachedThumb) {
    scheduleThumbUpdate(trackId, cachedThumb, set);
    return;
  }
  if (thumbSkippedKeys.has(cacheKey)) {
    return;
  }

  let ids = thumbSourceTrackIds.get(cacheKey);
  if (!ids) {
    ids = new Set();
    thumbSourceTrackIds.set(cacheKey, ids);
  }
  ids.add(trackId);

  if (thumbSourceInflight.has(cacheKey)) return;

  const task = withThumbSlot(() => createThumbnailBlobUrl(sourceUrl))
    .then((thumbUrl) => {
      const linkedIds = thumbSourceTrackIds.get(cacheKey);
      thumbSourceTrackIds.delete(cacheKey);
      if (!thumbUrl) {
        thumbSkippedKeys.add(cacheKey);
        return;
      }
      thumbHashUrls.set(cacheKey, thumbUrl);
      if (linkedIds) {
        for (const id of linkedIds) {
          scheduleThumbUpdate(id, thumbUrl, set);
        }
      }
    })
    .finally(() => {
      thumbSourceInflight.delete(cacheKey);
    });

  thumbSourceInflight.set(cacheKey, task);
}

export const useLibraryStore = create<LibraryState>((set, get) => ({
  sources: [],
  tracks: [],
  albums: [],
  artists: [],
  recentlyAdded: [],
  filter: INITIAL_FILTER,
  isLoading: false,
  isScanning: false,
  scanProgress: null,
  lastScanSummary: null,
  error: null,
  artworkUrls: {},
  artworkThumbUrls: {},

  loadAll: async () => {
    if (!isTauriRuntime()) return;
    if (loadAllInflight) {
      loadAllPending = true;
      return loadAllInflight;
    }

    const gen = storeGeneration;
    const run = async () => {
      do {
        if (gen !== storeGeneration) break;
        loadAllPending = false;
        const state = get();
        const showInitialLoading =
          state.tracks.length === 0 && state.sources.length === 0 && state.albums.length === 0;
        if (showInitialLoading) {
          set({ isLoading: true, error: null });
        } else if (state.error !== null) {
          set({ error: null });
        }
        try {
          const [sources, tracks, albums, artists, recentlyAdded] = await Promise.all([
            songSpaceCommands.listSources(),
            libraryCommands.getTracks(get().filter),
            libraryCommands.getAlbums(),
            libraryCommands.getArtists(),
            libraryCommands.getRecentlyAdded(24),
          ]);
          if (gen !== storeGeneration) break;
          const staleIds = indexArtworkHashes(tracks, albums, recentlyAdded);
          set((s) => {
            const urls = pruneStaleArtworkEntries(s.artworkUrls, staleIds);
            const thumbs = pruneStaleArtworkEntries(s.artworkThumbUrls, staleIds);
            return {
              sources,
              tracks,
              albums,
              artists,
              recentlyAdded,
              isLoading: false,
              ...(urls.changed ? { artworkUrls: urls.next } : {}),
              ...(thumbs.changed ? { artworkThumbUrls: thumbs.next } : {}),
            };
          });
          const validIds = new Set(tracks.map((t) => t.id));
          const playback = usePlaybackStore.getState();
          playback.reconcileWithLibraryIds(validIds);
          void playback.loadHistory();
          void useAppStore.getState().bootstrap();
        } catch (err) {
          if (gen !== storeGeneration) break;
          set({ isLoading: false, error: toSpotError(err) });
          loadAllPending = false;
        }
      } while (loadAllPending && gen === storeGeneration);
    };

    loadAllInflight = run().finally(() => {
      loadAllInflight = null;
    });
    return loadAllInflight;
  },

  loadTracks: async (overrideFilter) => {
    const nextFilter = { ...get().filter, ...overrideFilter };
    set({ filter: nextFilter });
    if (!isTauriRuntime()) return;
    try {
      const tracks = await libraryCommands.getTracks(nextFilter);
      const staleIds = indexArtworkHashes(tracks);
      set((s) => {
        const urls = pruneStaleArtworkEntries(s.artworkUrls, staleIds);
        const thumbs = pruneStaleArtworkEntries(s.artworkThumbUrls, staleIds);
        return {
          tracks,
          error: null,
          ...(urls.changed ? { artworkUrls: urls.next } : {}),
          ...(thumbs.changed ? { artworkThumbUrls: thumbs.next } : {}),
        };
      });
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

  verifyAvailability: async () => {
    if (!isTauriRuntime()) return null;
    try {
      const result = await libraryCommands.verifyAvailability();
      if (result.changed) {
        await get().loadAll();
      }
      return result;
    } catch (err) {
      set({ error: toSpotError(err) });
      return null;
    }
  },

  relocateTrackFile: async (trackId) => {
    if (!isTauriRuntime()) return null;
    try {
      const updated = await libraryCommands.relocateTrackFile(trackId);
      if (updated) {
        await get().loadAll();
      }
      return updated;
    } catch (err) {
      set({ error: toSpotError(err) });
      return null;
    }
  },

  toggleFavorite: async (trackId) => {
    const state = get();
    const existing =
      state.tracks.find((t) => t.id === trackId) ??
      state.recentlyAdded.find((t) => t.id === trackId) ??
      usePlaybackStore.getState().queue.find((t) => t.id === trackId) ??
      (usePlaybackStore.getState().currentTrack?.id === trackId
        ? usePlaybackStore.getState().currentTrack
        : undefined) ??
      usePlayCardsStore.getState().selectedTracks.find((t) => t.id === trackId);
    const optimistic = existing ? !existing.isFavorite : true;

    const applyFavorite = (isFavorite: boolean) => {
      set((s) => ({
        tracks: s.tracks.map((t) => (t.id === trackId ? { ...t, isFavorite } : t)),
        recentlyAdded: s.recentlyAdded.map((t) =>
          t.id === trackId ? { ...t, isFavorite } : t
        ),
      }));
      usePlaybackStore.getState().syncTrackFavorite(trackId, isFavorite);
      usePlayCardsStore.getState().syncTrackFavorite(trackId, isFavorite);
    };

    applyFavorite(optimistic);
    if (!isTauriRuntime()) return;
    try {
      const persisted = await libraryCommands.toggleFavorite(trackId);
      applyFavorite(persisted);
    } catch (err) {
      if (existing) {
        applyFavorite(existing.isFavorite);
      }
      set({ error: toSpotError(err) });
    }
  },

  updateTrackDbMetadata: async (trackId, edit) => {
    if (!isTauriRuntime()) return;
    try {
      const updated = await libraryCommands.updateTrackDbMetadata(trackId, edit);
      if (updated.artworkHash) {
        trackArtworkHash.set(updated.id, updated.artworkHash.toLowerCase());
      }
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
    if (pendingArtworkPatch && trackId in pendingArtworkPatch) {
      return pendingArtworkPatch[trackId] ?? null;
    }
    if (!isTauriRuntime()) return null;

    const pending = artworkInflight.get(trackId);
    if (pending) return pending;

    const knownHash = trackArtworkHash.get(trackId);
    if (knownHash) {
      if (artworkHashUrls.has(knownHash)) {
        const cached = artworkHashUrls.get(knownHash) ?? null;
        scheduleArtworkUpdate(trackId, cached, set);
        if (cached) {
          ensureArtworkThumbnail(knownHash, cached, trackId, set);
        }
        return cached;
      }
      const pendingByHash = artworkHashInflight.get(knownHash);
      if (pendingByHash) {
        const sharedPromise = pendingByHash
          .then((url) => {
            scheduleArtworkUpdate(trackId, url, set);
            if (url) {
              ensureArtworkThumbnail(knownHash, url, trackId, set);
            }
            return url;
          })
          .finally(() => {
            artworkInflight.delete(trackId);
          });
        artworkInflight.set(trackId, sharedPromise);
        return sharedPromise;
      }
    }

    const ipcPromise = withArtworkSlot(() => libraryCommands.getTrackArtworkPath(trackId))
      .then((path) => {
        const url = path ? toAssetUrl(path) : null;
        const resolvedHash = knownHash ?? (path ? extractHashFromArtworkPath(path) : null);
        if (resolvedHash) {
          trackArtworkHash.set(trackId, resolvedHash);
          artworkHashUrls.set(resolvedHash, url);
        }
        return url;
      })
      .catch(() => null);

    if (knownHash) {
      artworkHashInflight.set(
        knownHash,
        ipcPromise.finally(() => {
          artworkHashInflight.delete(knownHash);
        })
      );
    }

    const gen = storeGeneration;
    const promise = ipcPromise
      .then((url) => {
        if (gen !== storeGeneration) return null;
        scheduleArtworkUpdate(trackId, url, set);
        if (url) {
          const resolvedHash = trackArtworkHash.get(trackId) ?? url;
          ensureArtworkThumbnail(resolvedHash, url, trackId, set);
        }
        return url;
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

  resetStore: () => {
    storeGeneration += 1;
    loadAllPending = false;
    loadAllInflight = null;
    artworkInflight.clear();
    artworkHashInflight.clear();
    artworkHashUrls.clear();
    trackArtworkHash.clear();
    revokeBlobUrls(thumbHashUrls.values());
    revokeBlobUrls(Object.values(get().artworkThumbUrls));
    thumbHashUrls.clear();
    thumbSkippedKeys.clear();
    thumbSourceInflight.clear();
    thumbSourceTrackIds.clear();
    artworkWaitQueue.length = 0;
    thumbWaitQueue.length = 0;
    pendingArtworkPatch = null;
    pendingThumbPatch = null;
    flushScheduled = false;

    set({
      sources: [],
      tracks: [],
      albums: [],
      artists: [],
      recentlyAdded: [],
      filter: INITIAL_FILTER,
      isLoading: false,
      isScanning: false,
      scanProgress: null,
      lastScanSummary: null,
      error: null,
      artworkUrls: {},
      artworkThumbUrls: {},
    });
  },
}));
