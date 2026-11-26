import { create } from 'zustand';
import {
  isTauriRuntime,
  libraryCommands,
  playbackCommands,
  queueCommands,
} from '../services/ipc';
import { useAppStore } from './useAppStore';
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
  clearError: () => void;
}

export const usePlaybackStore = create<PlaybackStoreState>((set, get) => ({
  status: {
    state: 'idle',
    currentTrackId: null,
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
    useAppStore.getState().resetMiniPlayerOverride();
    if (!isTauriRuntime()) {
      set((s) => {
        let nextQueue: TrackRow[];
        if (contextQueue && contextQueue.length > 0) {
          nextQueue = contextQueue;
        } else if (s.queue.some((q) => q.id === track.id)) {
          nextQueue = s.queue;
        } else {
          const curIdx = s.currentTrack
            ? s.queue.findIndex((q) => q.id === s.currentTrack!.id)
            : -1;
          const insertAt = curIdx >= 0 ? curIdx + 1 : s.queue.length;
          nextQueue = [
            ...s.queue.slice(0, insertAt),
            track,
            ...s.queue.slice(insertAt),
          ];
        }
        return {
          currentTrack: track,
          queue: nextQueue,
          error: null,
          status: {
            ...s.status,
            state: 'playing',
            currentTrackId: track.id,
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
      const ids = contextQueue?.map((t) => t.id);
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
    if (!isTauriRuntime()) return;
    try {
      const status = await playbackCommands.next();
      set({ status, error: null });
    } catch (err) {
      set({ error: toSpotError(err) });
    }
  },

  previous: async () => {
    if (!isTauriRuntime()) return;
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
    useAppStore.getState().resetMiniPlayerOverride();
    if (!isTauriRuntime()) return;
    try {
      const status = await queueCommands.playIndex(index);
      set({ status, error: null });
    } catch (err) {
      set({ error: toSpotError(err) });
    }
  },

  addToQueue: async (track, playNext) => {
    if (!isTauriRuntime()) {
      set((s) => ({
        queue: playNext ? [track, ...s.queue] : [...s.queue, track],
      }));
      return;
    }
    const queue = await queueCommands.add(track.id, playNext);
    set({ queue });
  },

  removeFromQueue: async (index) => {
    if (!isTauriRuntime()) return;
    const queue = await queueCommands.remove(index);
    set({ queue });
  },

  reorderQueue: async (fromIndex, toIndex) => {
    if (!isTauriRuntime()) return;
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
          };
        }
        return {
          queue: [],
          currentTrack: null,
          status: { ...s.status, state: 'idle', currentTrackId: null, positionMs: 0 },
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
    const filteredQueue = state.queue.filter((t) => validTrackIds.has(t.id));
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
            positionMs: 0,
            durationMs: 0,
            errorMessage: null,
          }
        : s.status,
    }));
  },

  clearError: () => set({ error: null }),
}));
