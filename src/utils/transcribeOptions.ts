import type { TranscriberModelInfo } from '../types/lyrics';

export interface TranscribeLanguageOption {
  code: string;
  label: string;
}

export const TRANSCRIBE_LANGUAGES: TranscribeLanguageOption[] = [
  { code: 'auto', label: 'Auto-detect language' },
  { code: 'en', label: 'English' },
  { code: 'es', label: 'Spanish (Español)' },
  { code: 'fr', label: 'French (Français)' },
  { code: 'de', label: 'German (Deutsch)' },
  { code: 'pt', label: 'Portuguese (Português)' },
  { code: 'it', label: 'Italian (Italiano)' },
  { code: 'nl', label: 'Dutch (Nederlands)' },
  { code: 'pl', label: 'Polish (Polski)' },
  { code: 'ru', label: 'Russian (Русский)' },
  { code: 'uk', label: 'Ukrainian (Українська)' },
  { code: 'tr', label: 'Turkish (Türkçe)' },
  { code: 'ar', label: 'Arabic (العربية)' },
  { code: 'ur', label: 'Urdu (اردو)' },
  { code: 'fa', label: 'Persian (فارسی)' },
  { code: 'he', label: 'Hebrew (עברית)' },
  { code: 'hi', label: 'Hindi (हिन्दी)' },
  { code: 'bn', label: 'Bengali (বাংলা)' },
  { code: 'pa', label: 'Punjabi (ਪੰਜਾਬੀ)' },
  { code: 'ta', label: 'Tamil (தமிழ்)' },
  { code: 'ja', label: 'Japanese (日本語)' },
  { code: 'ko', label: 'Korean (한국어)' },
  { code: 'zh', label: 'Chinese (中文)' },
  { code: 'vi', label: 'Vietnamese (Tiếng Việt)' },
  { code: 'th', label: 'Thai (ไทย)' },
  { code: 'id', label: 'Indonesian (Bahasa Indonesia)' },
  { code: 'sv', label: 'Swedish (Svenska)' },
  { code: 'el', label: 'Greek (Ελληνικά)' },
];

export const TRANSCRIBE_MODELS_FALLBACK: TranscriberModelInfo[] = [
  {
    id: 'tiny-q5_1',
    label: 'Fast Light',
    description: '99 languages • Lightest option (~31 MB). Best for older or low-memory PCs.',
    approxSizeMb: 31,
    approxRamMb: 130,
    installed: false,
    sizeBytes: null,
  },
  {
    id: 'base-q5_1',
    label: 'Balanced',
    description: '99 languages • Quick and clear lyrics (~59 MB) for everyday listening.',
    approxSizeMb: 59,
    approxRamMb: 230,
    installed: false,
    sizeBytes: null,
  },
  {
    id: 'small-q5_1',
    label: 'High Quality',
    description: '99 languages • Clear, accurate lyrics for vocals and singing (~190 MB).',
    approxSizeMb: 190,
    approxRamMb: 520,
    installed: false,
    sizeBytes: null,
  },
  {
    id: 'medium-q5_0',
    label: 'Studio',
    description: '99 languages • Rich detail for dense songs and accents (~539 MB).',
    approxSizeMb: 539,
    approxRamMb: 1200,
    installed: false,
    sizeBytes: null,
  },
  {
    id: 'large-v3-turbo-q5_0',
    label: 'Best Quality',
    description: '99 languages • Most accurate lyrics across 99 languages (~574 MB).',
    approxSizeMb: 574,
    approxRamMb: 1400,
    installed: false,
    sizeBytes: null,
  },
];

export function formatModelOptionLabel(model: TranscriberModelInfo): string {
  return `${model.label} (~${model.approxSizeMb} MB${model.installed ? ' • Ready' : ''})`;
}

export function pickActiveModelId(
  models: TranscriberModelInfo[] | undefined,
  preferredModel: string | null | undefined,
  recommendedModel: TranscriberModelInfo['id'] | undefined
): TranscriberModelInfo['id'] {
  if (preferredModel) {
    const matched = (models ?? TRANSCRIBE_MODELS_FALLBACK).find((m) => m.id === preferredModel);
    if (matched) return matched.id;
  }
  return recommendedModel ?? 'tiny-q5_1';
}
