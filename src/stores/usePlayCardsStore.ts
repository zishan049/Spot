import { create } from 'zustand';
import { isTauriRuntime, playcardCommands } from '../services/ipc';
import { useSettingsStore } from './useSettingsStore';
import {
  toSpotError,
  type PlayCard,
  type PlayCardArtworkMode,
  type SpotError,
  type TrackRow,
} from '../types';

interface PlayCardsState {
  playcards: PlayCard[];
  selectedId: string | null;
  selectedTracks: TrackRow[];
  isLoading: boolean;
  error: SpotError | null;
  addModalTrackIds: string[] | null;

  loadPlayCards: () => Promise<void>;
  selectPlayCard: (id: string | null) => Promise<void>;
  createPlayCard: (
    name: string,
    description?: string,
    artworkMode?: PlayCardArtworkMode
  ) => Promise<PlayCard | null>;
  updatePlayCard: (
    id: string,
    name: string,
    description?: string,
    artworkMode?: PlayCardArtworkMode
  ) => Promise<void>;
  duplicatePlayCard: (id: string) => Promise<void>;
  deletePlayCard: (id: string) => Promise<void>;
  addTracksToPlayCard: (playcardId: string, trackIds: string[]) => Promise<void>;
  removeTrackAt: (playcardId: string, position: number) => Promise<void>;
  reorderTrack: (playcardId: string, fromPos: number, toPos: number) => Promise<void>;
  openAddToPlayCardModal: (trackIds: string[]) => void;
  closeAddToPlayCardModal: () => void;
  syncTrackFavorite: (trackId: string, isFavorite: boolean) => void;
  clearError: () => void;
  resetStore: () => void;
}

export const usePlayCardsStore = create<PlayCardsState>((set, get) => ({
  playcards: [],
  selectedId: null,
  selectedTracks: [],
  isLoading: false,
  error: null,
  addModalTrackIds: null,

  loadPlayCards: async () => {
    if (!isTauriRuntime()) return;
    set({ isLoading: true });
    try {
      const playcards = await playcardCommands.list();
      const activeId = get().selectedId ?? playcards[0]?.id ?? null;
      set({ playcards, selectedId: activeId, isLoading: false, error: null });
      if (activeId) {
        const tracks = await playcardCommands.getTracks(activeId);
        set({ selectedTracks: tracks });
      } else {
        set({ selectedTracks: [] });
      }
    } catch (err) {
      set({ isLoading: false, error: toSpotError(err) });
    }
  },

  selectPlayCard: async (id) => {
    set({ selectedId: id });
    if (useSettingsStore.getState().loaded) {
      useSettingsStore.getState().scheduleUpdateSettings({ selectedPlayCardId: id }, 80);
    }
    if (!id) {
      set({ selectedTracks: [] });
      return;
    }
    if (!isTauriRuntime()) return;
    try {
      const tracks = await playcardCommands.getTracks(id);
      set({ selectedTracks: tracks, error: null });
    } catch (err) {
      set({ error: toSpotError(err) });
    }
  },

  createPlayCard: async (name, description, artworkMode) => {
    if (!isTauriRuntime()) {
      const local: PlayCard = {
        id: `pc-${Date.now()}`,
        name,
        description: description ?? null,
        artworkMode: artworkMode ?? 'collage',
        customArtworkPath: null,
        trackCount: 0,
        totalDurationMs: 0,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      set((s) => ({ playcards: [local, ...s.playcards], selectedId: local.id }));
      return local;
    }

    try {
      const created = await playcardCommands.create(name, description, artworkMode);
      await get().loadPlayCards();
      await get().selectPlayCard(created.id);
      return created;
    } catch (err) {
      set({ error: toSpotError(err) });
      return null;
    }
  },

  updatePlayCard: async (id, name, description, artworkMode) => {
    if (!isTauriRuntime()) return;
    try {
      await playcardCommands.update(id, name, description, artworkMode);
      await get().loadPlayCards();
    } catch (err) {
      set({ error: toSpotError(err) });
    }
  },

  duplicatePlayCard: async (id) => {
    if (!isTauriRuntime()) return;
    try {
      const dup = await playcardCommands.duplicate(id);
      await get().loadPlayCards();
      await get().selectPlayCard(dup.id);
    } catch (err) {
      set({ error: toSpotError(err) });
    }
  },

  deletePlayCard: async (id) => {
    if (!isTauriRuntime()) {
      set((s) => ({
        playcards: s.playcards.filter((p) => p.id !== id),
        selectedId: s.selectedId === id ? null : s.selectedId,
      }));
      return;
    }
    try {
      await playcardCommands.delete(id);
      if (get().selectedId === id) {
        set({ selectedId: null, selectedTracks: [] });
      }
      await get().loadPlayCards();
    } catch (err) {
      set({ error: toSpotError(err) });
    }
  },

  addTracksToPlayCard: async (playcardId, trackIds) => {
    if (!isTauriRuntime()) return;
    try {
      await playcardCommands.addTracks(playcardId, trackIds);
      await get().loadPlayCards();
      if (get().selectedId === playcardId) {
        const tracks = await playcardCommands.getTracks(playcardId);
        set({ selectedTracks: tracks });
      }
    } catch (err) {
      set({ error: toSpotError(err) });
    }
  },

  removeTrackAt: async (playcardId, position) => {
    if (!isTauriRuntime()) return;
    try {
      await playcardCommands.removeTrack(playcardId, position);
      await get().loadPlayCards();
      const tracks = await playcardCommands.getTracks(playcardId);
      set({ selectedTracks: tracks });
    } catch (err) {
      set({ error: toSpotError(err) });
    }
  },

  reorderTrack: async (playcardId, fromPos, toPos) => {
    if (!isTauriRuntime()) return;
    try {
      await playcardCommands.reorderTrack(playcardId, fromPos, toPos);
      const tracks = await playcardCommands.getTracks(playcardId);
      set({ selectedTracks: tracks });
    } catch (err) {
      set({ error: toSpotError(err) });
    }
  },

  openAddToPlayCardModal: (trackIds) => set({ addModalTrackIds: trackIds }),
  closeAddToPlayCardModal: () => set({ addModalTrackIds: null }),
  syncTrackFavorite: (trackId, isFavorite) =>
    set((s) => ({
      selectedTracks: s.selectedTracks.map((t) =>
        t.id === trackId ? { ...t, isFavorite } : t
      ),
    })),
  clearError: () => set({ error: null }),
  resetStore: () =>
    set({
      playcards: [],
      selectedId: null,
      selectedTracks: [],
      isLoading: false,
      error: null,
      addModalTrackIds: null,
    }),
}));
