export type SyncType = 'unsynced' | 'lineSynced' | 'wordSynced';

export type LyricsSourceKind =
  | 'sidecarFile'
  | 'embeddedSynced'
  | 'embeddedUnsynced'
  | 'transcribed';

export type TranscriberModelId =
  | 'tiny-q5_1'
  | 'base-q5_1'
  | 'small-q5_1'
  | 'medium-q5_0'
  | 'large-v3-turbo-q5_0';

export interface TranscriberModelInfo {
  id: TranscriberModelId;
  label: string;
  description: string;
  approxSizeMb: number;
  approxRamMb: number;
  installed: boolean;
  sizeBytes: number | null;
}

export interface TranscriberStatus {
  engineInstalled: boolean;
  modelsDir: string;
  isBusy: boolean;
  systemRamMb: number;
  availableRamMb: number;
  cpuCores: number;
  gpuBackend: string;
  gpuName: string | null;
  gpuVramMb: number | null;
  recommendedModel: TranscriberModelId;
  hardwareNote: string;
  models: TranscriberModelInfo[];
}

export interface TranscriberProgressPayload {
  trackId: string | null;
  stage: string;
  progress: number;
  message: string;
}

export interface BatchTranscribeProgressPayload {
  processed: number;
  total: number;
  transcribed: number;
  skipped: number;
  failed: number;
  currentTitle: string;
  status: string;
}

export interface LyricWord {
  startMs: number;
  endMs: number | null;
  text: string;
}

export interface LyricLine {
  startMs: number | null;
  endMs: number | null;
  text: string;
  words: LyricWord[];
  isInstrumental: boolean;
}

export interface LyricsMetadata {
  title: string | null;
  artist: string | null;
  album: string | null;
  author: string | null;
  by: string | null;
  length: string | null;
}

export interface LyricTrack {
  id: string;
  format: string;
  source: LyricsSourceKind;
  sourcePath: string | null;
  language: string | null;
  syncType: SyncType;
  offsetMs: number;
  metadata: LyricsMetadata;
  lines: LyricLine[];
}

export interface LyricsDocument {
  trackId: string;
  activeIndex: number;
  userOffsetMs: number;
  tracks: LyricTrack[];
  noLyricsDetected?: boolean;
}
