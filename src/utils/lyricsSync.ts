import type { LyricLine, LyricTrack } from '../types';

export interface ActiveLyricState {
  lineIndex: number;
  wordIndex: number;
  line: LyricLine | null;
  nextLine: LyricLine | null;
}

/**
 * O(log N) binary-search lookup for the active lyric line and word at `positionMs`.
 * Positive `userOffsetMs` shifts lyrics earlier (adds to playback position).
 */
export function findActiveLyricState(
  track: LyricTrack | null | undefined,
  positionMs: number,
  userOffsetMs = 0
): ActiveLyricState {
  if (!track || track.syncType === 'unsynced' || track.lines.length === 0) {
    return { lineIndex: -1, wordIndex: -1, line: null, nextLine: null };
  }

  const effectiveMs = Math.max(0, positionMs + userOffsetMs);
  const lines = track.lines;

  let lo = 0;
  let hi = lines.length - 1;
  let best = -1;

  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const start = lines[mid].startMs ?? Number.MAX_SAFE_INTEGER;
    if (start <= effectiveMs) {
      best = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }

  if (best < 0) {
    return {
      lineIndex: -1,
      wordIndex: -1,
      line: null,
      nextLine: lines[0] ?? null,
    };
  }

  const activeLine = lines[best];
  if (activeLine.endMs !== null && effectiveMs > activeLine.endMs) {
    const nextLine = lines[best + 1] ?? null;
    return { lineIndex: -1, wordIndex: -1, line: null, nextLine };
  }

  let wordIndex = -1;
  if (activeLine.words.length > 0) {
    let wLo = 0;
    let wHi = activeLine.words.length - 1;
    while (wLo <= wHi) {
      const wMid = (wLo + wHi) >> 1;
      if (activeLine.words[wMid].startMs <= effectiveMs) {
        wordIndex = wMid;
        wLo = wMid + 1;
      } else {
        wHi = wMid - 1;
      }
    }
  }

  return {
    lineIndex: best,
    wordIndex,
    line: activeLine,
    nextLine: lines[best + 1] ?? null,
  };
}
