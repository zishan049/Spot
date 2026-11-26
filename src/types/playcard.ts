export type PlayCardArtworkMode = 'collage' | 'first_track' | 'custom';

export interface PlayCard {
  id: string;
  name: string;
  description?: string | null;
  artworkMode: PlayCardArtworkMode;
  customArtworkPath?: string | null;
  trackCount: number;
  totalDurationMs: number;
  createdAt: string;
  updatedAt: string;
}
