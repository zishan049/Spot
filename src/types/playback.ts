import type { TrackRow } from './library';

export type PlaybackState =
  | 'idle'
  | 'loading'
  | 'playing'
  | 'paused'
  | 'completed'
  | 'error';

export type RepeatMode = 'off' | 'one' | 'all';

export interface PlaybackStatus {
  state: PlaybackState;
  currentTrackId: string | null;
  queueIndex?: number | null;
  explicitQueueIndices?: number[];
  positionMs: number;
  durationMs: number;
  volume: number;
  isMuted: boolean;
  repeatMode: RepeatMode;
  shuffle: boolean;
  outputSampleRateHz?: number | null;
  outputChannels?: number | null;
  errorMessage?: string | null;
}

export interface PlaybackPositionPayload {
  positionMs: number;
  durationMs: number;
}

export interface AudioDeviceDescriptor {
  id: string;
  name: string;
  isDefault: boolean;
}

export interface PlaybackHistoryItem {
  id: string;
  track: TrackRow;
  playedAt: string;
  durationPlayedMs: number;
  completed: boolean;
}
