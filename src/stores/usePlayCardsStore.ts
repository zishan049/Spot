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
  cardTracksById: Record<string, TrackRow[]>;
  isLoading: boolean;
  error: SpotError | null;
  addModalTrackIds: string[] | null;

  loadPlayCards: () => Promise<void>;
  selectPlayCard: (id: string | null) => Promise<void>;
  ensurePlayCardTracks: (id: string) => Promise<TrackRow[]>;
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

const playcardTracksInflight = new Map<string, Promise<TrackRow[]>>();

export const usePlayCardsStore = create<PlayCardsState>((set, get) => ({
  playcards: [],
  selectedId: null,
  selectedTracks: [],
  cardTracksById: {},
  isLoading: false,
  error: null,
  addModalTrackIds: null,

  loadPlayCards: async () => {
    if (!isTauriRuntime()) return;
    set({ isLoading: true });
    try {
      const playcards = await playcardCommands.list();
      const validIds = new Set(playcards.map((p) => p.id));
      const activeId = get().selectedId ?? playcards[0]?.id ?? null;
      set((s) => {
        const nextCache: Record<string, TrackRow[]> = {};
        for (const [id, list] of Object.entries(s.cardTracksById)) {
          if (validIds.has(id)) nextCache[id] = list;
        }
        return {
          playcards,
          selectedId: activeId,
          cardTracksById: nextCache,
          isLoading: false,
          error: null,
        };
      });
      if (activeId) {
        const tracks = await playcardCommands.getTracks(activeId);
        set((s) => ({
          selectedTracks: tracks,
          cardTracksById: { ...s.cardTracksById, [activeId]: tracks },
        }));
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
    const cached = get().cardTracksById[id];
    if (cached) {
      set({ selectedTracks: cached });
    }
    if (!isTauriRuntime()) return;
    try {
      const tracks = await playcardCommands.getTracks(id);
      set((s) => ({
        selectedTracks: tracks,
        cardTracksById: { ...s.cardTracksById, [id]: tracks },
        error: null,
      }));
    } catch (err) {
      set({ error: toSpotError(err) });
    }
  },

  ensurePlayCardTracks: async (id) => {
    const state = get();
    const cached = state.cardTracksById[id];
    if (cached) return cached;
    if (state.selectedId === id && state.selectedTracks.length > 0) {
      set((s) => ({
        cardTracksById: { ...s.cardTracksById, [id]: state.selectedTracks },
      }));
      return state.selectedTracks;
    }
    if (!isTauriRuntime()) return [];
    const inflight = playcardTracksInflight.get(id);
    if (inflight) return inflight;

    const req = playcardCommands
      .getTracks(id)
      .then((tracks) => {
        set((s) => ({
          cardTracksById: { ...s.cardTracksById, [id]: tracks },
        }));
        return tracks;
      })
      .catch(() => [] as TrackRow[])
      .finally(() => {
        playcardTracksInflight.delete(id);
      });
    playcardTracksInflight.set(id, req);
    return req;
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
      set((s) => {
        const nextCache = { ...s.cardTracksById };
        delete nextCache[id];
        return {
          playcards: s.playcards.filter((p) => p.id !== id),
          selectedId: s.selectedId === id ? null : s.selectedId,
          cardTracksById: nextCache,
        };
      });
      return;
    }
    try {
      await playcardCommands.delete(id);
      set((s) => {
        const nextCache = { ...s.cardTracksById };
        delete nextCache[id];
        return {
          ...(s.selectedId === id ? { selectedId: null, selectedTracks: [] } : {}),
          cardTracksById: nextCache,
        };
      });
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
      const tracks = await playcardCommands.getTracks(playcardId);
      set((s) => ({
        ...(s.selectedId === playcardId ? { selectedTracks: tracks } : {}),
        cardTracksById: { ...s.cardTracksById, [playcardId]: tracks },
      }));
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
      set((s) => ({
        ...(s.selectedId === playcardId ? { selectedTracks: tracks } : {}),
        cardTracksById: { ...s.cardTracksById, [playcardId]: tracks },
      }));
    } catch (err) {
      set({ error: toSpotError(err) });
    }
  },

  reorderTrack: async (playcardId, fromPos, toPos) => {
    if (!isTauriRuntime()) return;
    try {
      await playcardCommands.reorderTrack(playcardId, fromPos, toPos);
      const tracks = await playcardCommands.getTracks(playcardId);
      set((s) => ({
        ...(s.selectedId === playcardId ? { selectedTracks: tracks } : {}),
        cardTracksById: { ...s.cardTracksById, [playcardId]: tracks },
      }));
    } catch (err) {
      set({ error: toSpotError(err) });
    }
  },

  openAddToPlayCardModal: (trackIds) => set({ addModalTrackIds: trackIds }),
  closeAddToPlayCardModal: () => set({ addModalTrackIds: null }),
  syncTrackFavorite: (trackId, isFavorite) =>
    set((s) => {
      const nextCache: Record<string, TrackRow[]> = {};
      for (const [cardId, list] of Object.entries(s.cardTracksById)) {
        nextCache[cardId] = list.map((t) => (t.id === trackId ? { ...t, isFavorite } : t));
      }
      return {
        selectedTracks: s.selectedTracks.map((t) =>
          t.id === trackId ? { ...t, isFavorite } : t
        ),
        cardTracksById: nextCache,
      };
    }),
  clearError: () => set({ error: null }),
  resetStore: () => {
    playcardTracksInflight.clear();
    set({
      playcards: [],
      selectedId: null,
      selectedTracks: [],
      cardTracksById: {},
      isLoading: false,
      error: null,
      addModalTrackIds: null,
    });
  },
}));
