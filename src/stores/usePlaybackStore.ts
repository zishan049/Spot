import { create } from 'zustand';
import {
  isTauriRuntime,
  libraryCommands,
  playbackCommands,
  queueCommands,
} from '../services/ipc';
import { useAppStore } from './useAppStore';
import { isTrackPlayable, resolveQueueIndex } from '../utils/queue';
import {
  toSpotError,
  type AudioDeviceDescriptor,
  type PlaybackHistoryItem,
  type PlaybackPositionPayload,
  type PlaybackStatus,
  type RepeatMode,
  type SpotError,
  type TrackRow,
} from '../types';

function unavailableTrackError(track: TrackRow): SpotError {
  if (track.availability === 'unsupported_codec') {
    return {
      code: 'UNSUPPORTED_CODEC',
      what: 'Spot cannot decode this audio codec.',
      why: track.lastError ?? `${track.title} uses an unsupported codec.`,
      nextStep: 'Play another track or convert the file to FLAC, WAV, MP3, AAC, or Vorbis.',
      recoverable: true,
    };
  }
  return {
    code: 'PATH_NOT_FOUND',
    what: 'This track is unavailable because its file was moved or deleted.',
    why: track.lastError ?? `${track.title} could not be found at ${track.path}.`,
    nextStep: 'Locate the moved file, restore the folder in Song Space, or remove it from the index.',
    recoverable: true,
  };
}

interface PlaybackStoreState {
  status: PlaybackStatus;
  currentTrack: TrackRow | null;
  queue: TrackRow[];
  history: PlaybackHistoryItem[];
  devices: AudioDeviceDescriptor[];
  error: SpotError | null;

  hydrate: () => Promise<void>;
  loadHistory: () => Promise<void>;
  playTrack: (track: TrackRow, contextQueue?: TrackRow[]) => Promise<void>;
  togglePlayPause: () => Promise<void>;
  pause: () => Promise<void>;
  resume: () => Promise<void>;
  stop: () => Promise<void>;
  seek: (positionMs: number) => Promise<void>;
  next: () => Promise<void>;
  previous: () => Promise<void>;
  setVolume: (volume: number) => Promise<void>;
  toggleMute: () => Promise<void>;
  setRepeatMode: (mode: RepeatMode) => Promise<void>;
  toggleShuffle: () => Promise<void>;
  playQueueIndex: (index: number) => Promise<void>;
  addToQueue: (track: TrackRow, playNext: boolean) => Promise<void>;
  removeFromQueue: (index: number) => Promise<void>;
  reorderQueue: (fromIndex: number, toIndex: number) => Promise<void>;
  clearQueue: () => Promise<void>;

  handleStatusEvent: (status: PlaybackStatus) => void;
  handleTrackChangedEvent: (track: TrackRow | null) => void;
  handlePositionEvent: (payload: PlaybackPositionPayload) => void;
  handleQueueChangedEvent: (tracks: TrackRow[]) => void;
  reconcileWithLibraryIds: (validTrackIds: Set<string>) => void;
  syncTrackFavorite: (trackId: string, isFavorite: boolean) => void;
  clearError: () => void;
  resetStore: () => void;
}

export const usePlaybackStore = create<PlaybackStoreState>((set, get) => ({
  status: {
    state: 'idle',
    currentTrackId: null,
    queueIndex: null,
    explicitQueueIndices: [],
    positionMs: 0,
    durationMs: 0,
    volume: 0.85,
    isMuted: false,
    repeatMode: 'off',
    shuffle: false,
    outputSampleRateHz: null,
    outputChannels: null,
    errorMessage: null,
  },
  currentTrack: null,
  queue: [],
  history: [],
  devices: [],
  error: null,

  hydrate: async () => {
    if (!isTauriRuntime()) return;
    try {
      const [status, queue, devices, history] = await Promise.all([
        playbackCommands.getStatus(),
        queueCommands.get(),
        playbackCommands.listDevices(),
        playbackCommands.getHistory(30),
      ]);
      let currentTrack: TrackRow | null = null;
      if (status.currentTrackId) {
        currentTrack =
          queue.find((t) => t.id === status.currentTrackId) ??
          (await libraryCommands.getTrack(status.currentTrackId).catch(() => null));
      }
      set({ status, queue, devices, history, currentTrack });
    } catch (err) {
      set({ error: toSpotError(err) });
    }
  },

  loadHistory: async () => {
    if (!isTauriRuntime()) return;
    try {
      const history = await playbackCommands.getHistory(50);
      set({ history });
    } catch {
      // Ignore transient history query errors
    }
  },

  playTrack: async (track, contextQueue) => {
    if (!isTrackPlayable(track)) {
      set({ error: unavailableTrackError(track) });
      return;
    }
    const playableContextQueue = contextQueue?.filter(isTrackPlayable);
    useAppStore.getState().resetMiniPlayerOverride();
    if (!isTauriRuntime()) {
      set((s) => {
        const curIdx = resolveQueueIndex(
          s.queue,
          s.currentTrack?.id ?? null,
          s.status.queueIndex
        );
        const explicitSet = new Set(s.status.explicitQueueIndices ?? []);
        const scanStart = curIdx >= 0 ? curIdx + 1 : 0;
        const preservedExplicit = s.queue.filter(
          (t, idx) =>
            idx >= scanStart &&
            explicitSet.has(idx) &&
            t.id !== track.id &&
            isTrackPlayable(t)
        );

        const entries: Array<{ row: TrackRow; explicit: boolean }> = [];
        let activeIdx = 0;

        if (playableContextQueue && playableContextQueue.length > 0) {
          const pos = playableContextQueue.findIndex((t) => t.id === track.id);
          if (pos >= 0) {
            for (const item of playableContextQueue.slice(0, pos)) {
              entries.push({ row: item, explicit: false });
            }
            activeIdx = entries.length;
            entries.push({ row: track, explicit: false });
            for (const exp of preservedExplicit) {
              entries.push({ row: exp, explicit: true });
            }
            for (const item of playableContextQueue.slice(pos + 1)) {
              entries.push({ row: item, explicit: false });
            }
          } else {
            entries.push({ row: track, explicit: false });
            for (const exp of preservedExplicit) {
              entries.push({ row: exp, explicit: true });
            }
            for (const item of playableContextQueue) {
              entries.push({ row: item, explicit: false });
            }
          }
        } else {
          entries.push({ row: track, explicit: false });
          for (const exp of preservedExplicit) {
            entries.push({ row: exp, explicit: true });
          }
        }

        const nextQueue = entries.map((e) => e.row);
        const explicitQueueIndices = entries.reduce<number[]>((acc, e, idx) => {
          if (e.explicit) acc.push(idx);
          return acc;
        }, []);

        return {
          currentTrack: track,
          queue: nextQueue,
          error: null,
          status: {
            ...s.status,
            state: 'playing',
            currentTrackId: track.id,
            queueIndex: activeIdx,
            explicitQueueIndices,
            positionMs: 0,
            durationMs: track.audio.durationMs ?? 0,
            errorMessage: null,
          },
        };
      });
      return;
    }

    try {
      set((s) => ({
        error: null,
        currentTrack: track,
        status: {
          ...s.status,
          state: 'playing',
          currentTrackId: track.id,
          positionMs: 0,
          durationMs: track.audio.durationMs ?? s.status.durationMs,
          errorMessage: null,
        },
      }));
      const ids = playableContextQueue?.map((t) => t.id);
      const status = await playbackCommands.playTrack(track.id, ids);
      set({ status, currentTrack: track });
      void get().loadHistory();
    } catch (err) {
      const spotErr = toSpotError(err);
      set({ error: spotErr });
    }
  },

  togglePlayPause: async () => {
    if (!isTauriRuntime()) {
      set((s) => ({
        status: {
          ...s.status,
          state: s.status.state === 'playing' ? 'paused' : 'playing',
        },
      }));
      return;
    }
    try {
      const status = await playbackCommands.toggle();
      set({ status, error: null });
    } catch (err) {
      set({ error: toSpotError(err) });
    }
  },

  pause: async () => {
    if (!isTauriRuntime()) return;
    const status = await playbackCommands.pause();
    set({ status });
  },

  resume: async () => {
    useAppStore.getState().resetMiniPlayerOverride();
    if (!isTauriRuntime()) return;
    try {
      const status = await playbackCommands.resume();
      set({ status, error: null });
    } catch (err) {
      set({ error: toSpotError(err) });
    }
  },

  stop: async () => {
    useAppStore.getState().resetMiniPlayerOverride();
    if (!isTauriRuntime()) {
      set((s) => ({
        status: {
          ...s.status,
          state: 'idle',
          positionMs: 0,
        },
      }));
      return;
    }
    const status = await playbackCommands.stop();
    set({ status });
  },

  seek: async (positionMs) => {
    if (!isTauriRuntime()) {
      set((s) => ({ status: { ...s.status, positionMs } }));
      return;
    }
    try {
      const status = await playbackCommands.seek(Math.round(positionMs));
      set({ status });
    } catch (err) {
      set({ error: toSpotError(err) });
    }
  },

  next: async () => {
    if (!isTauriRuntime()) {
      const s = get();
      if (s.queue.length === 0) return;
      const curIdx = resolveQueueIndex(
        s.queue,
        s.currentTrack?.id ?? null,
        s.status.queueIndex
      );
      const candidates: number[] = [];
      if (curIdx < 0) {
        for (let i = 0; i < s.queue.length; i++) candidates.push(i);
      } else {
        for (let i = curIdx + 1; i < s.queue.length; i++) candidates.push(i);
        if (s.status.repeatMode === 'all') {
          for (let i = 0; i < curIdx; i++) candidates.push(i);
        }
      }
      const nextPlayable = candidates.find((idx) => {
        const item = s.queue[idx];
        return item && isTrackPlayable(item);
      });
      if (nextPlayable !== undefined) {
        await get().playQueueIndex(nextPlayable);
      } else {
        await get().stop();
      }
      return;
    }
    try {
      const status = await playbackCommands.next();
      set({ status, error: null });
    } catch (err) {
      set({ error: toSpotError(err) });
    }
  },

  previous: async () => {
    if (!isTauriRuntime()) {
      const s = get();
      if (s.queue.length === 0) return;
      const curIdx = resolveQueueIndex(
        s.queue,
        s.currentTrack?.id ?? null,
        s.status.queueIndex
      );
      const candidates: number[] = [];
      if (curIdx > 0) {
        for (let i = curIdx - 1; i >= 0; i--) candidates.push(i);
      }
      if (s.status.repeatMode === 'all') {
        for (let i = s.queue.length - 1; i > Math.max(0, curIdx); i--) {
          candidates.push(i);
        }
      }
      if (candidates.length === 0 && curIdx === 0) {
        candidates.push(0);
      }
      const prevPlayable = candidates.find((idx) => {
        const item = s.queue[idx];
        return item && isTrackPlayable(item);
      });
      if (prevPlayable !== undefined) {
        await get().playQueueIndex(prevPlayable);
      } else {
        await get().stop();
      }
      return;
    }
    try {
      const status = await playbackCommands.previous();
      set({ status, error: null });
    } catch (err) {
      set({ error: toSpotError(err) });
    }
  },

  setVolume: async (volume) => {
    const clamped = Math.max(0, Math.min(1, volume));
    set((s) => ({ status: { ...s.status, volume: clamped } }));
    if (!isTauriRuntime()) return;
    const status = await playbackCommands.setVolume(clamped);
    set({ status });
  },

  toggleMute: async () => {
    if (!isTauriRuntime()) {
      set((s) => ({ status: { ...s.status, isMuted: !s.status.isMuted } }));
      return;
    }
    const status = await playbackCommands.toggleMute();
    set({ status });
  },

  setRepeatMode: async (repeatMode) => {
    set((s) => ({ status: { ...s.status, repeatMode } }));
    if (!isTauriRuntime()) return;
    const status = await playbackCommands.setRepeat(repeatMode);
    set({ status });
  },

  toggleShuffle: async () => {
    const next = !get().status.shuffle;
    set((s) => ({ status: { ...s.status, shuffle: next } }));
    if (!isTauriRuntime()) return;
    const status = await playbackCommands.setShuffle(next);
    set({ status });
  },

  playQueueIndex: async (index) => {
    const targetTrack = get().queue[index];
    if (targetTrack && !isTrackPlayable(targetTrack)) {
      set({ error: unavailableTrackError(targetTrack) });
      return;
    }
    useAppStore.getState().resetMiniPlayerOverride();
    if (!isTauriRuntime()) {
      set((s) => {
        const target = s.queue[index];
        if (!target || !isTrackPlayable(target)) return s;
        const nextExplicit = (s.status.explicitQueueIndices ?? []).filter((i) => i !== index);
        return {
          currentTrack: target,
          error: null,
          status: {
            ...s.status,
            state: 'playing',
            currentTrackId: target.id,
            queueIndex: index,
            explicitQueueIndices: nextExplicit,
            positionMs: 0,
            durationMs: target.audio.durationMs ?? 0,
            errorMessage: null,
          },
        };
      });
      return;
    }
    try {
      const status = await queueCommands.playIndex(index);
      set({ status, error: null });
    } catch (err) {
      set({ error: toSpotError(err) });
    }
  },

  addToQueue: async (track, playNext) => {
    if (!isTrackPlayable(track)) {
      set({ error: unavailableTrackError(track) });
      return;
    }
    if (!isTauriRuntime()) {
      set((s) => {
        const curIdx = resolveQueueIndex(
          s.queue,
          s.currentTrack?.id ?? null,
          s.status.queueIndex
        );
        const explicitSet = new Set(s.status.explicitQueueIndices ?? []);
        const flags = s.queue.map((_, idx) => explicitSet.has(idx));

        let insertAt = 0;
        if (curIdx >= 0) {
          insertAt = Math.min(curIdx + 1, s.queue.length);
          if (!playNext) {
            while (insertAt < s.queue.length && flags[insertAt]) {
              insertAt += 1;
            }
          }
        } else {
          insertAt = playNext ? 0 : s.queue.length;
        }

        const nextQueue = [...s.queue];
        nextQueue.splice(insertAt, 0, track);
        const nextFlags = [...flags];
        nextFlags.splice(insertAt, 0, true);

        const nextCurIdx =
          curIdx >= 0 && insertAt <= curIdx ? curIdx + 1 : curIdx >= 0 ? curIdx : null;
        const explicitQueueIndices = nextFlags.reduce<number[]>((acc, flag, idx) => {
          if (flag) acc.push(idx);
          return acc;
        }, []);

        return {
          queue: nextQueue,
          status: {
            ...s.status,
            queueIndex: nextCurIdx,
            explicitQueueIndices,
          },
        };
      });
      return;
    }
    try {
      const queue = await queueCommands.add(track.id, playNext);
      set({ queue, error: null });
    } catch (err) {
      set({ error: toSpotError(err) });
    }
  },

  removeFromQueue: async (index) => {
    if (!isTauriRuntime()) {
      set((s) => {
        if (index < 0 || index >= s.queue.length) return s;
        const curIdx = resolveQueueIndex(
          s.queue,
          s.currentTrack?.id ?? null,
          s.status.queueIndex
        );
        const explicitSet = new Set(s.status.explicitQueueIndices ?? []);
        const nextQueue = s.queue.filter((_, idx) => idx !== index);
        const nextFlags = s.queue
          .map((_, idx) => explicitSet.has(idx))
          .filter((_, idx) => idx !== index);
        let nextCurIdx: number | null = curIdx >= 0 ? curIdx : null;
        if (curIdx >= 0) {
          if (index < curIdx) nextCurIdx = curIdx - 1;
          else if (index === curIdx) {
            nextCurIdx = nextQueue.length === 0 ? null : Math.min(curIdx, nextQueue.length - 1);
          }
        }
        const explicitQueueIndices = nextFlags.reduce<number[]>((acc, flag, idx) => {
          if (flag) acc.push(idx);
          return acc;
        }, []);
        return {
          queue: nextQueue,
          status: {
            ...s.status,
            queueIndex: nextCurIdx,
            explicitQueueIndices,
          },
        };
      });
      return;
    }
    const queue = await queueCommands.remove(index);
    set({ queue });
  },

  reorderQueue: async (fromIndex, toIndex) => {
    if (!isTauriRuntime()) {
      set((s) => {
        if (
          fromIndex < 0 ||
          toIndex < 0 ||
          fromIndex >= s.queue.length ||
          toIndex >= s.queue.length ||
          fromIndex === toIndex
        ) {
          return s;
        }
        const curIdx = resolveQueueIndex(
          s.queue,
          s.currentTrack?.id ?? null,
          s.status.queueIndex
        );
        const explicitSet = new Set(s.status.explicitQueueIndices ?? []);
        const nextQueue = [...s.queue];
        const nextFlags = s.queue.map((_, idx) => explicitSet.has(idx));
        const [movedTrack] = nextQueue.splice(fromIndex, 1);
        const [movedFlag] = nextFlags.splice(fromIndex, 1);
        nextQueue.splice(toIndex, 0, movedTrack);
        nextFlags.splice(toIndex, 0, movedFlag);

        let nextCurIdx: number | null = curIdx >= 0 ? curIdx : null;
        if (curIdx >= 0) {
          if (curIdx === fromIndex) nextCurIdx = toIndex;
          else if (fromIndex < curIdx && toIndex >= curIdx) nextCurIdx = curIdx - 1;
          else if (fromIndex > curIdx && toIndex <= curIdx) nextCurIdx = curIdx + 1;
        }
        const explicitQueueIndices = nextFlags.reduce<number[]>((acc, flag, idx) => {
          if (flag) acc.push(idx);
          return acc;
        }, []);
        return {
          queue: nextQueue,
          status: {
            ...s.status,
            queueIndex: nextCurIdx,
            explicitQueueIndices,
          },
        };
      });
      return;
    }
    const queue = await queueCommands.reorder(fromIndex, toIndex);
    set({ queue });
  },

  clearQueue: async () => {
    if (!isTauriRuntime()) {
      set((s) => {
        const hasActive =
          Boolean(s.currentTrack) &&
          s.status.state !== 'idle' &&
          s.status.state !== 'completed';
        if (hasActive && s.currentTrack) {
          return {
            queue: [s.currentTrack],
            status: {
              ...s.status,
              queueIndex: 0,
              explicitQueueIndices: [],
            },
          };
        }
        return {
          queue: [],
          currentTrack: null,
          status: {
            ...s.status,
            state: 'idle',
            currentTrackId: null,
            queueIndex: null,
            explicitQueueIndices: [],
            positionMs: 0,
          },
        };
      });
      return;
    }
    const status = await queueCommands.clear();
    const queue = await queueCommands.get();
    set((s) => ({
      status,
      queue,
      currentTrack: status.currentTrackId ? s.currentTrack : null,
    }));
  },

  handleStatusEvent: (status) => {
    if (status.state === 'playing') {
      useAppStore.getState().resetMiniPlayerOverride();
    } else if (status.state === 'idle' || status.state === 'completed') {
      useAppStore.getState().resetMiniPlayerOverride();
      if (!status.currentTrackId && status.state === 'idle') {
        useAppStore.getState().setFullPlayerOpen(false);
      }
    }
    set({ status });
  },

  handleTrackChangedEvent: (track) => {
    if (!track) {
      useAppStore.getState().setFullPlayerOpen(false);
    }
    set({ currentTrack: track });
    void get().loadHistory();
  },

  handlePositionEvent: ({ positionMs, durationMs }) => {
    set((s) => ({
      status: {
        ...s.status,
        positionMs,
        durationMs: durationMs > 0 ? durationMs : s.status.durationMs,
      },
    }));
  },

  handleQueueChangedEvent: (queue) => {
    set({ queue });
  },

  reconcileWithLibraryIds: (validTrackIds) => {
    const state = get();
    const oldCurIdx = resolveQueueIndex(
      state.queue,
      state.currentTrack?.id ?? null,
      state.status.queueIndex
    );
    const oldExplicit = new Set(state.status.explicitQueueIndices ?? []);
    const filteredQueue: TrackRow[] = [];
    const nextExplicit: number[] = [];
    let nextCurIdx: number | null = null;

    state.queue.forEach((t, idx) => {
      if (!validTrackIds.has(t.id)) return;
      if (idx === oldCurIdx) nextCurIdx = filteredQueue.length;
      if (oldExplicit.has(idx)) nextExplicit.push(filteredQueue.length);
      filteredQueue.push(t);
    });

    const filteredHistory = state.history.filter((h) => validTrackIds.has(h.track.id));
    const currentRemoved =
      (state.currentTrack !== null && !validTrackIds.has(state.currentTrack.id)) ||
      (state.status.currentTrackId !== null &&
        !validTrackIds.has(state.status.currentTrackId));

    if (currentRemoved) {
      useAppStore.getState().setFullPlayerOpen(false);
    }

    set((s) => ({
      queue: filteredQueue,
      history: filteredHistory,
      currentTrack: currentRemoved ? null : s.currentTrack,
      status: currentRemoved
        ? {
            ...s.status,
            state: 'idle',
            currentTrackId: null,
            queueIndex: null,
            explicitQueueIndices: nextExplicit,
            positionMs: 0,
            durationMs: 0,
            errorMessage: null,
          }
        : {
            ...s.status,
            queueIndex: nextCurIdx,
            explicitQueueIndices: nextExplicit,
          },
    }));
  },

  clearError: () => set({ error: null }),

  syncTrackFavorite: (trackId, isFavorite) =>
    set((s) => ({
      currentTrack:
        s.currentTrack && s.currentTrack.id === trackId
          ? { ...s.currentTrack, isFavorite }
          : s.currentTrack,
      queue: s.queue.map((t) => (t.id === trackId ? { ...t, isFavorite } : t)),
      history: s.history.map((item) =>
        item.track.id === trackId
          ? { ...item, track: { ...item.track, isFavorite } }
          : item
      ),
    })),

  resetStore: () =>
    set({
      status: {
        state: 'idle',
        currentTrackId: null,
        queueIndex: null,
        explicitQueueIndices: [],
        positionMs: 0,
        durationMs: 0,
        volume: 0.85,
        isMuted: false,
        repeatMode: 'off',
        shuffle: false,
        outputSampleRateHz: null,
        outputChannels: null,
        errorMessage: null,
      },
      currentTrack: null,
      queue: [],
      history: [],
      error: null,
    }),
}));
