import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { LyricsDocument, TrackRow, TranscriberStatus } from '../types';

const mockLyricsCommands = vi.hoisted(() => ({
  getTrackLyrics: vi.fn(),
  getTrackWaveform: vi.fn(),
  rescanTrackLyrics: vi.fn(),
  setLyricsOffset: vi.fn(),
  exportLyricsLrc: vi.fn(),
  getTranscriberStatus: vi.fn(),
  ensureAutoTranscriberReady: vi.fn(),
  downloadTranscriberModel: vi.fn(),
  deleteTranscriberModel: vi.fn(),
  transcribeTrackLyrics: vi.fn(),
  cancelTrackTranscription: vi.fn(),
  startBatchTranscribeLibrary: vi.fn(),
  cancelBatchTranscribe: vi.fn(),
  getBatchTranscribeStatus: vi.fn(),
}));

vi.mock('../services/ipc', async () => {
  const actual = await vi.importActual<typeof import('../services/ipc')>('../services/ipc');
  return {
    ...actual,
    isTauriRuntime: () => true,
    lyricsCommands: mockLyricsCommands,
  };
});

import { useLyricsStore } from './useLyricsStore';
import { useSettingsStore } from './useSettingsStore';

function makeTrack(id: string): TrackRow {
  return {
    id,
    sourceId: 'src-1',
    path: `C:/Music/${id}.mp3`,
    title: id,
    artist: 'Artist',
    album: 'Album',
    albumArtist: null,
    genre: null,
    trackNumber: 1,
    discNumber: 1,
    year: 2025,
    isFavorite: false,
    availability: 'available',
    hasArtwork: false,
    lyrics: null,
    credits: null,
    fileSizeBytes: 1_000_000,
    dateAdded: '2026-11-28T00:00:00Z',
    dateModified: '2026-11-28T00:00:00Z',
    audio: {
      fileExtension: '.mp3',
      container: 'MP3',
      codec: 'MP3',
      bitrateBps: 320_000,
      sampleRateHz: 44_100,
      bitDepth: null,
      channels: 2,
      durationMs: 180_000,
      isLossless: false,
    },
  };
}

function makeStatus(installedIds: TranscriberStatus['recommendedModel'][]): TranscriberStatus {
  return {
    engineInstalled: true,
    modelsDir: 'C:/Spot/models/whisper',
    isBusy: false,
    systemRamMb: 16_384,
    availableRamMb: 10_000,
    cpuCores: 8,
    gpuBackend: 'cuda',
    gpuName: 'RTX Test',
    gpuVramMb: 4_096,
    recommendedModel: 'small-q5_1',
    hardwareNote: 'GPU ready',
    models: (
      [
        'tiny-q5_1',
        'base-q5_1',
        'small-q5_1',
        'medium-q5_0',
        'large-v3-turbo-q5_0',
      ] as const
    ).map((id) => ({
      id,
      label: id,
      description: id,
      approxSizeMb: 50,
      approxRamMb: 200,
      installed: installedIds.includes(id),
      sizeBytes: installedIds.includes(id) ? 50_000_000 : null,
    })),
  };
}

describe('useLyricsStore fast scan and no-lyrics caching', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useLyricsStore.setState({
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
    });
    useSettingsStore.setState((s) => ({
      settings: {
        ...s.settings,
        autoTranscribeLyrics: false,
        transcribeModel: null,
        gpuOnlyTranscription: true,
      },
    }));
  });

  it('does not auto-download transcription models when autoTranscribeLyrics is off', async () => {
    await useLyricsStore.getState().ensureAutoModel();
    expect(mockLyricsCommands.getTranscriberStatus).not.toHaveBeenCalled();
    expect(mockLyricsCommands.ensureAutoTranscriberReady).not.toHaveBeenCalled();
  });

  it('skips auto-transcription and loads waveform when track has persisted noLyricsDetected', async () => {
    const noLyricsDoc: LyricsDocument = {
      trackId: 'inst-1',
      activeIndex: 0,
      userOffsetMs: 0,
      tracks: [],
      noLyricsDetected: true,
    };
    mockLyricsCommands.getTrackLyrics.mockResolvedValue(noLyricsDoc);
    mockLyricsCommands.getTrackWaveform.mockResolvedValue([0.2, 0.7, 0.4]);

    await useLyricsStore.getState().loadForTrack(makeTrack('inst-1'), true);

    expect(mockLyricsCommands.transcribeTrackLyrics).not.toHaveBeenCalled();
    expect(mockLyricsCommands.getTrackWaveform).toHaveBeenCalledWith('inst-1', 128);
    expect(useLyricsStore.getState().lyricsDoc?.noLyricsDetected).toBe(true);
    expect(useLyricsStore.getState().waveformPeaks).toEqual([0.2, 0.7, 0.4]);
  });

  it('passes forceFullScan on manual retry and preserves Fast Light readiness in ensureAutoModel', async () => {
    mockLyricsCommands.getTrackWaveform.mockResolvedValue([0.3, 0.5]);
    mockLyricsCommands.transcribeTrackLyrics.mockResolvedValue({
      trackId: 't-retry',
      activeIndex: 0,
      userOffsetMs: 0,
      tracks: [],
      noLyricsDetected: true,
    } satisfies LyricsDocument);
    mockLyricsCommands.getTranscriberStatus.mockResolvedValue(
      makeStatus(['small-q5_1', 'tiny-q5_1'])
    );

    useLyricsStore.setState({ activeTrackId: 't-retry' });
    await useLyricsStore.getState().transcribeTrack('t-retry', undefined, undefined, true);

    expect(mockLyricsCommands.transcribeTrackLyrics).toHaveBeenCalledWith(
      't-retry',
      undefined,
      undefined,
      true
    );

    useSettingsStore.setState((s) => ({
      settings: { ...s.settings, autoTranscribeLyrics: true },
    }));
    await useLyricsStore.getState().ensureAutoModel();
    expect(mockLyricsCommands.ensureAutoTranscriberReady).not.toHaveBeenCalled();

    mockLyricsCommands.getTranscriberStatus.mockResolvedValue(makeStatus(['small-q5_1']));
    mockLyricsCommands.ensureAutoTranscriberReady.mockResolvedValue(
      makeStatus(['small-q5_1', 'tiny-q5_1'])
    );
    await useLyricsStore.getState().ensureAutoModel();
    expect(mockLyricsCommands.ensureAutoTranscriberReady).toHaveBeenCalledTimes(1);
  });
});
