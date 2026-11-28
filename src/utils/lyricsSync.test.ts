import { describe, expect, it } from 'vitest';
import { findActiveLyricState } from './lyricsSync';
import type { LyricTrack } from '../types';

const sampleTrack: LyricTrack = {
  id: 'sidecar-0',
  format: 'elrc',
  source: 'sidecarFile',
  sourcePath: null,
  language: null,
  syncType: 'wordSynced',
  offsetMs: 0,
  metadata: {
    title: null,
    artist: null,
    album: null,
    author: null,
    by: null,
    length: null,
  },
  lines: [
    {
      startMs: 1000,
      endMs: 3000,
      text: 'Hello world',
      isInstrumental: false,
      words: [
        { startMs: 1000, endMs: 1800, text: 'Hello' },
        { startMs: 1800, endMs: 3000, text: 'world' },
      ],
    },
    {
      startMs: 4000,
      endMs: 6000,
      text: 'Second line',
      isInstrumental: false,
      words: [],
    },
  ],
};

describe('findActiveLyricState', () => {
  it('resolves active line and word with binary search', () => {
    const state = findActiveLyricState(sampleTrack, 1950, 0);
    expect(state.lineIndex).toBe(0);
    expect(state.wordIndex).toBe(1);
    expect(state.line?.text).toBe('Hello world');
    expect(state.nextLine?.text).toBe('Second line');
  });

  it('applies userOffsetMs and respects line endMs gap', () => {
    const gapState = findActiveLyricState(sampleTrack, 3500, 0);
    expect(gapState.lineIndex).toBe(-1);
    expect(gapState.nextLine?.text).toBe('Second line');

    const offsetState = findActiveLyricState(sampleTrack, 3500, 600);
    expect(offsetState.lineIndex).toBe(1);
    expect(offsetState.line?.text).toBe('Second line');
  });
});
