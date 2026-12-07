import type { AppReleaseNote } from '../types';

/** Built-in release history kept synchronized with `src-tauri/src/domain/releases_fallback.json`. */
export const BUNDLED_RELEASE_NOTES: AppReleaseNote[] = [
  {
    version: '0.1.5',
    tag: 'v0.1.5',
    title: 'Spot v0.1.5',
    publishedAt: '2026-12-07T00:00:00Z',
    body: "### What's New\n- **Live Missing & Moved Track Detection**: Recursive folder watching, startup & focus checks, and playback-time verification immediately detect deleted or moved audio files and mark missing tracks as `Unavailable` (reconciling paths automatically when moved inside watched Song Space folders).\n- **Playback & Queue Guards**: Unavailable tracks cannot be played or added to the Queue across Home, Library, Album/Artist panels, PlayCards, Global Search, Queue, Right Panel, or Track Details, and active Queues automatically skip unavailable tracks.\n- **Track Recovery Actions**: Use **Locate** / **Locate Moved File**, **Remove**, or **Re-check Folders** to relink moved audio files or clean up missing entries.\n\n### Fixes & Improvements\n- Removed hover Play buttons from unavailable/offline grid tiles and Home cards.\n- Improved Settings, Global Search, and Release Notes modal responsiveness with narrower store subscriptions.",
    source: 'bundled',
    htmlUrl: 'https://github.com/zishan049/Spot/releases/tag/v0.1.5',
    isPrerelease: false,
  },
  {
    version: '0.1.4',
    tag: 'v0.1.4',
    title: 'Spot v0.1.4',
    publishedAt: '2026-04-12T00:00:00Z',
    body: "### What's New\n- **Version-Specific Release Notes**: Browse release notes for the running build or any published version directly in **Settings -> Updates**, **Settings -> App Info**, **Global Search** (`Ctrl+K`), or the post-update **What's New** dialog.\n- **Home Listening Shelf**: Redesigned Home hero actions, keyboard-accessible horizontal carousels, and quick library continuation cards.\n- **Offline & Synced Changelogs**: Fetches GitHub Releases on demand with local disk caching and built-in offline archive fallback.\n\n### Improvements\n- Structured release-note Markdown tables, code blocks, and safe external link previews.",
    source: 'bundled',
    htmlUrl: 'https://github.com/zishan049/Spot/releases/tag/v0.1.4',
    isPrerelease: false,
  },
  {
    version: '0.1.3',
    tag: 'v0.1.3',
    title: 'Spot v0.1.3',
    publishedAt: '2026-03-20T00:00:00Z',
    body: '### Highlights\n- **Signed Desktop Updater**: Added Tauri v2 update verification with manual checks, optional boot checks, and inline update release-note previews.\n- **Portable `.spot-backup.json` Snapshots**: Export and restore indexed library metadata, PlayCards, favorites, playback history, and preferences cleanly.\n- **Automated Release Pipeline**: Standardized release notes formatting and cross-platform desktop bundling.',
    source: 'bundled',
    htmlUrl: 'https://github.com/zishan049/Spot/releases/tag/v0.1.3',
    isPrerelease: false,
  },
  {
    version: '0.1.2',
    tag: 'v0.1.2',
    title: 'Spot v0.1.2',
    publishedAt: '2026-02-18T00:00:00Z',
    body: '### Highlights\n- **Local Whisper AI Lyrics**: Added on-device lyric transcription with selectable Whisper models, language override or auto-detection, and a GPU-only protection guard.\n- **Waveform Seekbar & Full Player**: Real-time extracted audio waveforms paired with synchronized lyrics and timing offset adjustments.',
    source: 'bundled',
    htmlUrl: 'https://github.com/zishan049/Spot/releases/tag/v0.1.2',
    isPrerelease: false,
  },
  {
    version: '0.1.1',
    tag: 'v0.1.1',
    title: 'Spot v0.1.1',
    publishedAt: '2026-01-28T00:00:00Z',
    body: '### Highlights\n- **PlayCards & Smart Sort**: Create manual or rule-based PlayCards and preview non-destructive folder organization plans before moving a single file.\n- **Song Space Health**: Real-time source availability tracking and watched folder re-indexing.',
    source: 'bundled',
    htmlUrl: 'https://github.com/zishan049/Spot/releases/tag/v0.1.1',
    isPrerelease: false,
  },
  {
    version: '0.1.0',
    tag: 'v0.1.0',
    title: 'Spot v0.1.0',
    publishedAt: '2026-01-05T00:00:00Z',
    body: '### Initial Desktop Release\n- **Local Audio Playback**: Gapless local audio decoding backed by Symphonia with per-track audio inspection.\n- **SQLite Library Engine**: Fast local track, album, and artist indexing plus instant Global Command Search (`Ctrl+K`).\n- **Dual Visual Themes**: Switch seamlessly between **Spot Music** and **Spot Studio** typography and surfaces.',
    source: 'bundled',
    htmlUrl: 'https://github.com/zishan049/Spot/releases/tag/v0.1.0',
    isPrerelease: false,
  },
];

export function normalizeVersionInput(raw: string): string {
  return raw.trim().replace(/^[vV]+/, '');
}

export function isValidVersionTag(normalized: string): boolean {
  if (!normalized || normalized.length > 64) return false;
  if (normalized.includes('..')) return false;
  return /^[A-Za-z0-9._-]+$/.test(normalized);
}

function semverSortKey(version: string): [number, number, number, boolean, string] {
  const withoutBuild = version.split('+')[0] ?? version;
  const dashIndex = withoutBuild.indexOf('-');
  const core = dashIndex >= 0 ? withoutBuild.slice(0, dashIndex) : withoutBuild;
  const pre = dashIndex >= 0 ? withoutBuild.slice(dashIndex + 1) : '';
  const parts = core.split('.');
  const major = Number.parseInt(parts[0] ?? '0', 10) || 0;
  const minor = Number.parseInt(parts[1] ?? '0', 10) || 0;
  const patch = Number.parseInt(parts[2] ?? '0', 10) || 0;
  return [major, minor, patch, dashIndex < 0, pre.toLowerCase()];
}

export function compareVersionsDesc(a: AppReleaseNote, b: AppReleaseNote): number {
  const ka = semverSortKey(a.version);
  const kb = semverSortKey(b.version);
  if (kb[0] !== ka[0]) return kb[0] - ka[0];
  if (kb[1] !== ka[1]) return kb[1] - ka[1];
  if (kb[2] !== ka[2]) return kb[2] - ka[2];
  if (kb[3] !== ka[3]) return kb[3] ? 1 : -1;
  if (kb[4] !== ka[4]) return kb[4].localeCompare(ka[4]);
  return (b.publishedAt ?? '').localeCompare(a.publishedAt ?? '');
}

export function mergeReleaseLists(
  baseList: AppReleaseNote[],
  overlayList: AppReleaseNote[],
  currentVersion: string
): AppReleaseNote[] {
  const map = new Map<string, AppReleaseNote>();

  for (const item of baseList) {
    const norm = normalizeVersionInput(item.version);
    if (!norm) continue;
    map.set(norm.toLowerCase(), { ...item, version: norm });
  }

  for (const item of overlayList) {
    const norm = normalizeVersionInput(item.version);
    if (!norm) continue;
    const key = norm.toLowerCase();
    const existing = map.get(key);
    const body =
      item.body.trim().length > 0 ? item.body : (existing?.body ?? item.body);
    map.set(key, {
      ...item,
      version: norm,
      body,
    });
  }

  const normCurrent = normalizeVersionInput(currentVersion);
  if (normCurrent && !map.has(normCurrent.toLowerCase())) {
    map.set(normCurrent.toLowerCase(), {
      version: normCurrent,
      tag: `v${normCurrent}`,
      title: `Spot v${normCurrent}`,
      publishedAt: null,
      body: `Running **Spot v${normCurrent}**. Release notes will sync here once published.`,
      source: 'bundled',
      htmlUrl: `https://github.com/zishan049/Spot/releases/tag/v${normCurrent}`,
      isPrerelease: normCurrent.includes('-'),
    });
  }

  return Array.from(map.values()).sort(compareVersionsDesc);
}
