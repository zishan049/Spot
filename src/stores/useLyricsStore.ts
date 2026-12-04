import { create } from 'zustand';
import {
  isTauriRuntime,
  lyricsCommands,
  type BatchTranscribeProgressPayload,
  type TranscriberProgressPayload,
} from '../services/ipc';
import { useSettingsStore } from './useSettingsStore';
import {
  toSpotError,
  type LyricsDocument,
  type TrackRow,
  type TranscriberModelId,
  type TranscriberStatus,
} from '../types';

interface LyricsStoreState {
  activeTrackId: string | null;
  lyricsDoc: LyricsDocument | null;
  selectedLyricIndex: number;
  waveformTrackId: string | null;
  waveformPeaks: number[];
  transcriberStatus: TranscriberStatus | null;
  isPreparingModel: boolean;
  downloadingModelId: TranscriberModelId | null;
  isTranscribing: boolean;
  transcribeProgress: TranscriberProgressPayload | null;
  transcribeError: string | null;
  isBatchTranscribing: boolean;
  batchProgress: BatchTranscribeProgressPayload | null;
  batchError: string | null;
  attemptedAutoTracks: Record<string, true>;

  setSelectedLyricIndex: (idx: number) => void;
  handleProgressEvent: (payload: TranscriberProgressPayload) => void;
  handleBatchProgressEvent: (payload: BatchTranscribeProgressPayload) => void;
  loadWaveform: (trackId: string, bins?: number) => Promise<void>;
  refreshTranscriberStatus: () => Promise<TranscriberStatus | null>;
  ensureAutoModel: () => Promise<void>;
  downloadModel: (modelId: TranscriberModelId) => Promise<TranscriberStatus | null>;
  deleteModel: (modelId: TranscriberModelId) => Promise<void>;
  loadForTrack: (track: TrackRow | null, autoTranscribe: boolean) => Promise<void>;
  transcribeTrack: (
    trackId: string,
    modelId?: TranscriberModelId,
    language?: string,
    forceFullScan?: boolean
  ) => Promise<void>;
  startBatchTranscribe: () => Promise<void>;
  cancelBatchTranscribe: () => Promise<void>;
  setOffset: (trackId: string, offsetMs: number) => Promise<void>;
  rescanTrack: (trackId: string) => Promise<void>;
  resetStore: () => void;
}

export const useLyricsStore = create<LyricsStoreState>((set, get) => ({
  activeTrackId: null,
  lyricsDoc: null,
  selectedLyricIndex: 0,
  waveformTrackId: null,
  waveformPeaks: [],
  transcriberStatus: null,
  isPreparingModel: false,
  downloadingModelId: null,
  isTranscribing: false,
  transcribeProgress: null,
  transcribeError: null,
  isBatchTranscribing: false,
  batchProgress: null,
  batchError: null,
  attemptedAutoTracks: {},

  setSelectedLyricIndex: (selectedLyricIndex) => set({ selectedLyricIndex }),

  handleProgressEvent: (payload) => {
    const activeId = get().activeTrackId;
    if (payload.trackId && activeId && payload.trackId !== activeId) {
      return;
    }
    set({ transcribeProgress: payload });
  },

  handleBatchProgressEvent: (payload) => {
    const finished =
      payload.status === 'completed' || payload.status === 'cancelled';
    set({
      isBatchTranscribing: !finished,
      batchProgress: finished ? null : payload,
    });
    if (finished && get().activeTrackId && isTauriRuntime()) {
      void lyricsCommands
        .getTrackLyrics(get().activeTrackId!)
        .then((doc) => {
          if (get().activeTrackId === doc.trackId) {
            set({ lyricsDoc: doc, selectedLyricIndex: doc.activeIndex ?? 0 });
          }
        })
        .catch(() => {});
    }
  },

  loadWaveform: async (trackId, bins = 128) => {
    if (!isTauriRuntime()) return;
    if (get().waveformTrackId === trackId && get().waveformPeaks.length > 0) return;
    try {
      const peaks = await lyricsCommands.getTrackWaveform(trackId, bins);
      if (get().activeTrackId === trackId) {
        set({ waveformTrackId: trackId, waveformPeaks: peaks });
      }
    } catch {
      // Keep flat baseline if probe fails
    }
  },

  refreshTranscriberStatus: async () => {
    if (!isTauriRuntime()) return null;
    try {
      const status = await lyricsCommands.getTranscriberStatus();
      set({ transcriberStatus: status });
      return status;
    } catch {
      return null;
    }
  },

  ensureAutoModel: async () => {
    const { settings } = useSettingsStore.getState();
    if (
      !isTauriRuntime() ||
      !settings.autoTranscribeLyrics ||
      get().isPreparingModel ||
      get().isTranscribing
    ) {
      return;
    }
    const status = await get().refreshTranscriberStatus();
    if (!status || get().isPreparingModel || get().isTranscribing) return;
    const targetModelId =
      (settings.transcribeModel as TranscriberModelId | null) ?? status.recommendedModel;
    const targetReady = status.models.some((m) => m.id === targetModelId && m.installed);
    const fastScanReady =
      targetModelId === 'tiny-q5_1' ||
      status.models.some((m) => m.id === 'tiny-q5_1' && m.installed);
    const extraUnusedCount = status.models.filter(
      (m) => m.installed && m.id !== targetModelId && m.id !== 'tiny-q5_1'
    ).length;
    const hasRuntime =
      status.engineInstalled &&
      (!settings.gpuOnlyTranscription ||
        status.gpuBackend === 'cuda' ||
        status.gpuBackend === 'vulkan');
    if (hasRuntime && targetReady && fastScanReady && extraUnusedCount === 0) return;

    set({
      isPreparingModel: true,
      downloadingModelId: targetModelId,
      transcribeError: null,
      transcribeProgress: {
        trackId: null,
        stage: 'downloading_model',
        progress: 1,
        message: 'Starting download...',
      },
    });
    try {
      const updated = await lyricsCommands.ensureAutoTranscriberReady();
      set({ transcriberStatus: updated });
    } catch (err) {
      const spotErr = toSpotError(err);
      if (spotErr.code !== 'CONFLICT_ERROR') {
        set({ transcribeError: spotErr.why || spotErr.what });
      }
    } finally {
      set({
        isPreparingModel: false,
        downloadingModelId: null,
        transcribeProgress: null,
      });
    }
  },

  downloadModel: async (modelId) => {
    if (!isTauriRuntime()) return null;
    if (get().isPreparingModel) {
      throw toSpotError({
        code: 'CONFLICT_ERROR',
        what: 'Another model download is already running.',
        why: 'Wait for the current download to finish before starting another.',
        nextStep: 'Wait a moment and try again.',
        recoverable: true,
      });
    }
    if (get().isTranscribing) {
      void lyricsCommands.cancelTrackTranscription().catch(() => {});
      set({ isTranscribing: false });
    }
    if (get().isBatchTranscribing) {
      void lyricsCommands.cancelBatchTranscribe().catch(() => {});
      set({ isBatchTranscribing: false, batchProgress: null });
    }

    set({
      isPreparingModel: true,
      downloadingModelId: modelId,
      transcribeError: null,
      transcribeProgress: {
        trackId: null,
        stage: 'downloading_model',
        progress: 1,
        message: 'Starting download...',
      },
    });
    try {
      const updated = await lyricsCommands.downloadTranscriberModel(modelId);
      set({ transcriberStatus: updated });
      return updated;
    } catch (err) {
      const e = toSpotError(err);
      set({ transcribeError: e.why || e.what });
      throw e;
    } finally {
      set({
        isPreparingModel: false,
        downloadingModelId: null,
        transcribeProgress: null,
      });
    }
  },

  deleteModel: async (modelId) => {
    if (!isTauriRuntime()) return;
    if (get().isPreparingModel) {
      throw toSpotError({
        code: 'CONFLICT_ERROR',
        what: 'Cannot remove model while downloading.',
        why: 'Wait for the active model download to finish.',
        nextStep: 'Try again once complete.',
        recoverable: true,
      });
    }
    if (get().isTranscribing) {
      void lyricsCommands.cancelTrackTranscription().catch(() => {});
      set({ isTranscribing: false, transcribeProgress: null });
    }
    if (get().isBatchTranscribing) {
      void lyricsCommands.cancelBatchTranscribe().catch(() => {});
      set({ isBatchTranscribing: false, batchProgress: null });
    }
    const updated = await lyricsCommands.deleteTranscriberModel(modelId);
    set({ transcriberStatus: updated });
  },

  loadForTrack: async (track, autoTranscribe) => {
    const prevTrackId = get().activeTrackId;
    const nextTrackId = track?.id ?? null;

    // Immediately clear & cancel any ongoing transcription when the user switches tracks
    if (prevTrackId !== nextTrackId && (get().isTranscribing || prevTrackId !== null)) {
      if (isTauriRuntime() && get().isTranscribing) {
        void lyricsCommands.cancelTrackTranscription().catch(() => {});
      }
      set({
        isTranscribing: false,
        transcribeProgress: get().isPreparingModel ? get().transcribeProgress : null,
        transcribeError: null,
      });
    }

    if (!track) {
      set({
        activeTrackId: null,
        lyricsDoc: null,
        selectedLyricIndex: 0,
        waveformTrackId: null,
        waveformPeaks: [],
        transcribeError: null,
      });
      return;
    }

    const trackId = track.id;
    set({
      activeTrackId: trackId,
      lyricsDoc: prevTrackId === trackId ? get().lyricsDoc : null,
      selectedLyricIndex: 0,
      waveformTrackId: prevTrackId === trackId ? get().waveformTrackId : null,
      waveformPeaks: prevTrackId === trackId ? get().waveformPeaks : [],
      transcribeError: null,
    });

    if (!isTauriRuntime()) {
      set({ lyricsDoc: null });
      return;
    }

    try {
      const doc = await lyricsCommands.getTrackLyrics(trackId);
      if (get().activeTrackId !== trackId) return;
      set({ lyricsDoc: doc, selectedLyricIndex: doc.activeIndex ?? 0 });

      const hasAnyLyrics = doc.tracks.length > 0 || Boolean(track.lyrics?.trim());
      const noLyricsDetected = !hasAnyLyrics && Boolean(doc.noLyricsDetected);
      if (noLyricsDetected) {
        void get().loadWaveform(trackId);
      }
      if (
        !hasAnyLyrics &&
        !noLyricsDetected &&
        autoTranscribe &&
        !get().attemptedAutoTracks[trackId]
      ) {
        set((s) => ({
          attemptedAutoTracks: { ...s.attemptedAutoTracks, [trackId]: true },
        }));
        void get().loadWaveform(trackId);
        void get().transcribeTrack(trackId);
      }
    } catch {
      if (get().activeTrackId === trackId) {
        set({ lyricsDoc: null });
      }
    }
  },

  transcribeTrack: async (trackId, modelId, language, forceFullScan = false) => {
    if (!isTauriRuntime()) return;
    if (get().activeTrackId !== trackId) return;

    void get().loadWaveform(trackId);
    set((s) => ({
      isTranscribing: true,
      transcribeError: null,
      attemptedAutoTracks: { ...s.attemptedAutoTracks, [trackId]: true },
      transcribeProgress: {
        trackId,
        stage: 'starting',
        progress: 4,
        message: forceFullScan ? 'Scanning full song...' : 'Fast scanning for vocals...',
      },
    }));

    try {
      const doc = await lyricsCommands.transcribeTrackLyrics(
        trackId,
        modelId,
        language,
        forceFullScan
      );
      if (get().activeTrackId === trackId) {
        set({
          lyricsDoc: doc,
          selectedLyricIndex: doc.activeIndex ?? 0,
          isTranscribing: false,
          transcribeProgress: null,
        });
        if (doc.noLyricsDetected) {
          void get().loadWaveform(trackId);
        }
      }
      void get().refreshTranscriberStatus();
    } catch (err) {
      const spotErr = toSpotError(err);
      if (get().activeTrackId === trackId) {
        set({
          isTranscribing: false,
          transcribeProgress: null,
          transcribeError:
            spotErr.code === 'SCAN_CANCELLED' ? null : spotErr.why || spotErr.what,
        });
      }
    }
  },

  startBatchTranscribe: async () => {
    if (!isTauriRuntime() || get().isBatchTranscribing) return;
    set({ batchError: null, isBatchTranscribing: true });
    try {
      await lyricsCommands.startBatchTranscribeLibrary();
    } catch (err) {
      set({
        isBatchTranscribing: false,
        batchError: toSpotError(err).why || toSpotError(err).what,
      });
    }
  },

  cancelBatchTranscribe: async () => {
    if (!isTauriRuntime()) return;
    await lyricsCommands.cancelBatchTranscribe();
    set({ isBatchTranscribing: false, batchProgress: null });
  },

  setOffset: async (trackId, offsetMs) => {
    if (!isTauriRuntime()) return;
    const doc = await lyricsCommands.setLyricsOffset(trackId, offsetMs);
    if (get().activeTrackId === trackId) {
      set({ lyricsDoc: doc });
    }
  },

  rescanTrack: async (trackId) => {
    if (!isTauriRuntime()) return;
    const doc = await lyricsCommands.rescanTrackLyrics(trackId);
    if (get().activeTrackId === trackId) {
      set({ lyricsDoc: doc, selectedLyricIndex: doc.activeIndex ?? 0 });
    }
  },

  resetStore: () =>
    set({
      activeTrackId: null,
      lyricsDoc: null,
      selectedLyricIndex: 0,
      waveformTrackId: null,
      waveformPeaks: [],
      transcriberStatus: null,
      isPreparingModel: false,
      downloadingModelId: null,
      isTranscribing: false,
      transcribeProgress: null,
      transcribeError: null,
      isBatchTranscribing: false,
      batchProgress: null,
      batchError: null,
      attemptedAutoTracks: {},
    }),
}));
