export interface AudioProperties {
  fileExtension?: string | null;
  container?: string | null;
  codec?: string | null;
  bitrateBps?: number | null;
  sampleRateHz?: number | null;
  bitDepth?: number | null;
  channels?: number | null;
  durationMs?: number | null;
  isLossless?: boolean | null;
}

/**
 * Resolves the factual format label without conflating container and codec.
 * Examples:
 * - M4A container + ALAC codec -> "ALAC" (with container "MPEG-4" shown in Track Details)
 * - M4A container + AAC codec -> "AAC"
 * - OGG container + Vorbis codec -> "VORBIS"
 * - WAV container + PCM codec -> "WAV" (keeps WAV format badge instead of "PCM")
 * - FLAC -> "FLAC"
 */
export function resolveFormatLabel(audio?: AudioProperties | null): string | null {
  if (!audio) return null;
  const ext = audio.fileExtension?.trim().replace(/^\./, '').toUpperCase();
  const codec = audio.codec?.trim().toUpperCase();
  if (codec) {
    if (codec === 'PCM' || codec === 'PCM-LOG') {
      if (ext) return ext;
      return 'WAV';
    }
    return codec;
  }
  return ext || null;
}
