import type { TrackRow } from '../types';

export interface QueueEntryItem {
  track: TrackRow;
  origIdx: number;
  isExplicit: boolean;
}

export interface PartitionedQueue {
  currentIndex: number;
  currentItem: QueueEntryItem | null;
  earlierItems: QueueEntryItem[];
  upNextItems: QueueEntryItem[];
}

/**
 * Resolves the authoritative index of the active track inside `queue`, preferring
 * Rust's `status.queueIndex` so duplicate track IDs highlight only the playing slot.
 */
export function resolveQueueIndex(
  queue: TrackRow[],
  currentTrackId: string | null,
  statusQueueIndex?: number | null
): number {
  if (queue.length === 0) return -1;
  if (
    statusQueueIndex !== null &&
    statusQueueIndex !== undefined &&
    statusQueueIndex >= 0 &&
    statusQueueIndex < queue.length &&
    (!currentTrackId || queue[statusQueueIndex].id === currentTrackId)
  ) {
    return statusQueueIndex;
  }
  return currentTrackId ? queue.findIndex((t) => t.id === currentTrackId) : -1;
}

/**
 * Partitions the playback queue into Earlier (0..cur-1), Now Playing (cur), and Up Next (cur+1..).
 */
export function partitionQueue(
  queue: TrackRow[],
  currentTrackId: string | null,
  statusQueueIndex?: number | null,
  explicitQueueIndices?: number[]
): PartitionedQueue {
  const currentIndex = resolveQueueIndex(queue, currentTrackId, statusQueueIndex);
  const explicitSet = new Set(explicitQueueIndices ?? []);

  const mapped: QueueEntryItem[] = queue.map((track, origIdx) => ({
    track,
    origIdx,
    isExplicit: explicitSet.has(origIdx),
  }));

  if (currentIndex < 0) {
    return {
      currentIndex: -1,
      currentItem: null,
      earlierItems: [],
      upNextItems: mapped,
    };
  }

  return {
    currentIndex,
    currentItem: mapped[currentIndex] ?? null,
    earlierItems: mapped.slice(0, currentIndex),
    upNextItems: mapped.slice(currentIndex + 1),
  };
}

/** Returns true only when an indexed track is backed by a playable file on disk. */
export function isTrackPlayable(track: Pick<TrackRow, 'availability'>): boolean {
  return track.availability === 'available';
}

export function formatTrackAvailabilityLabel(availability: TrackRow['availability']): string {
  switch (availability) {
    case 'missing':
      return 'Unavailable';
    case 'permission_denied':
      return 'No Permission';
    case 'unsupported_codec':
      return 'Unsupported Codec';
    default:
      return 'Available';
  }
}

/**
 * Slices playable tracks from `clickedTrack` onward in the active view order (Spotify-style
 * context continuation without dumping prior unplayed rows into Played Earlier).
 */
export function buildContextQueueFromTrack(list: TrackRow[], clickedTrack: TrackRow): TrackRow[] {
  if (!isTrackPlayable(clickedTrack)) return [];
  const playable = list.filter(isTrackPlayable);
  const startIdx = playable.findIndex((t) => t.id === clickedTrack.id);
  if (startIdx < 0) return [clickedTrack];
  return playable.slice(startIdx);
}
