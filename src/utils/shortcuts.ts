import type { RepeatMode } from '../types';
import type {
  AppRoute,
  FullPlayerTab,
  LibraryTab,
  RightPanelMode,
  SettingsBranchId,
} from '../stores/useAppStore';

export interface ShortcutItem {
  keys: string;
  description: string;
}

export interface ShortcutGroup {
  title: string;
  items: ShortcutItem[];
}

export const SHORTCUT_GROUPS: ShortcutGroup[] = [
  {
    title: 'Playback & Seek',
    items: [
      { keys: 'Space / K', description: 'Play / Pause' },
      { keys: 'N / Shift+→', description: 'Next track' },
      { keys: 'P / Shift+←', description: 'Previous track' },
      { keys: '← / →', description: 'Seek backward / forward 5s' },
      { keys: 'S', description: 'Toggle Shuffle' },
      { keys: 'R', description: 'Cycle Repeat (Off / All / One)' },
      { keys: 'L', description: 'Favorite / Unfavorite track' },
      { keys: 'Media Keys', description: 'Play/Pause, Next, Previous' },
    ],
  },
  {
    title: 'Volume & Full Player',
    items: [
      { keys: 'M', description: 'Mute / Unmute' },
      { keys: '+ / -', description: 'Volume up / down 5%' },
      { keys: 'F', description: 'Open / Close Full Player' },
      { keys: 'Y', description: 'Open Lyrics in Full Player' },
      { keys: '↑ / ↓', description: 'Volume in Full Player, or Show / Hide MiniPlayer' },
    ],
  },
  {
    title: 'Navigation',
    items: [
      { keys: 'Ctrl+K', description: 'Quick Search' },
      { keys: 'Alt+1', description: 'Home' },
      { keys: 'Alt+2', description: 'Library' },
      { keys: 'Alt+3', description: 'PlayCards' },
      { keys: 'Alt+4', description: 'Song Space' },
      { keys: 'Alt+5', description: 'Smart Sort' },
      { keys: 'Alt+6', description: 'Settings' },
      { keys: 'Alt+Q', description: 'Queue View' },
    ],
  },
  {
    title: 'Drawers & Workspace',
    items: [
      { keys: 'Q', description: 'Toggle Queue drawer / tab' },
      { keys: 'I', description: 'Toggle Details drawer / tab' },
      { keys: 'H', description: 'Toggle History drawer' },
      { keys: 'T', description: 'Switch Theme (Spot Music / Spot Studio)' },
      { keys: 'B', description: 'Collapse / Expand Sidebar' },
      { keys: '?', description: 'Open Keyboard Shortcuts' },
      { keys: 'Esc', description: 'Close Full Player, Search, or Drawer' },
    ],
  },
];

export interface ShortcutContext {
  isSearchOpen: boolean;
  isFullPlayerOpen: boolean;
  rightPanel: RightPanelMode;
  hasCurrentTrack: boolean;
  currentTrackId: string | null;
  positionMs: number;
  durationMs: number;
  volume: number;
  repeatMode: RepeatMode;
  navLayout: 'sidebar' | 'topbar';
  onboardingCompleted: boolean;
  isAnyBlockingModalOpen: boolean;
  navigate: (route: AppRoute) => void;
  openLibraryBranch: (tab: LibraryTab) => void;
  openSettingsBranch: (branch: SettingsBranchId) => void;
  toggleSearch: () => void;
  setFullPlayerOpen: (open: boolean) => void;
  setFullPlayerTab: (tab: FullPlayerTab) => void;
  setRightPanel: (mode: RightPanelMode) => void;
  toggleRightPanel: (mode: Exclude<RightPanelMode, 'closed'>) => void;
  toggleSidebarCollapsed: () => void;
  showMiniPlayer: () => void;
  hideMiniPlayer: () => void;
  togglePlayPause: () => void;
  next: () => void;
  previous: () => void;
  seek: (ms: number) => void;
  setVolume: (vol: number) => void;
  toggleMute: () => void;
  toggleShuffle: () => void;
  setRepeatMode: (mode: RepeatMode) => void;
  toggleFavorite: (trackId: string) => void;
  toggleTheme: () => void;
}

const VOLUME_STEP = 0.05;
const SEEK_STEP_MS = 5_000;
const REPEAT_ORDER: readonly RepeatMode[] = ['off', 'all', 'one'];

function adjustVolume(volume: number, delta: number): number {
  const next = Math.round((volume + delta) * 100) / 100;
  return Math.max(0, Math.min(1, next));
}

function isEditableElement(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el) return false;
  return (
    el.tagName === 'INPUT' ||
    el.tagName === 'TEXTAREA' ||
    el.tagName === 'SELECT' ||
    el.isContentEditable
  );
}

function isInsideInteractiveControl(target: EventTarget | null): boolean {
  const el = target as { closest?: (sel: string) => Element | null } | null;
  if (!el || typeof el.closest !== 'function') return false;
  return Boolean(
    el.closest(
      '[role="slider"], [role="menu"], [role="menuitem"], [role="listbox"], [role="option"], [role="tab"], [role="switch"], [role="checkbox"]'
    )
  );
}

function handleModifierShortcut(e: KeyboardEvent, ctx: ShortcutContext): boolean {
  const keyLower = e.key.toLowerCase();

  if ((e.ctrlKey || e.metaKey) && !e.altKey && keyLower === 'k') {
    if (!ctx.onboardingCompleted) return false;
    e.preventDefault();
    ctx.toggleSearch();
    return true;
  }

  if (!e.altKey || e.ctrlKey || e.metaKey || !ctx.onboardingCompleted || ctx.isAnyBlockingModalOpen) {
    return false;
  }

  const navMap: Record<string, AppRoute> = {
    '1': 'home',
    '3': 'playcards',
    '4': 'song-space',
    '5': 'smart-sort',
    '6': 'settings',
  };

  if (keyLower === '2') {
    e.preventDefault();
    ctx.openLibraryBranch('tracks');
    return true;
  }
  if (keyLower === 'q') {
    e.preventDefault();
    ctx.openLibraryBranch('queue');
    return true;
  }
  const route = navMap[keyLower];
  if (route) {
    e.preventDefault();
    ctx.navigate(route);
    return true;
  }
  return false;
}

export function handleSpotKeyDown(e: KeyboardEvent, ctx: ShortcutContext): void {
  if (e.key === 'MediaPlayPause') {
    e.preventDefault();
    ctx.togglePlayPause();
    return;
  }
  if (e.key === 'MediaTrackNext') {
    e.preventDefault();
    ctx.next();
    return;
  }
  if (e.key === 'MediaTrackPrevious') {
    e.preventDefault();
    ctx.previous();
    return;
  }

  if (handleModifierShortcut(e, ctx)) return;

  const isTyping = isEditableElement(e.target);
  if (ctx.isSearchOpen || !ctx.onboardingCompleted || ctx.isAnyBlockingModalOpen) {
    return;
  }

  if (e.key === 'Escape') {
    if (typeof document !== 'undefined' && document.querySelector('[role="menu"][data-state="open"]')) {
      return;
    }
    if (ctx.isFullPlayerOpen) {
      e.preventDefault();
      ctx.setFullPlayerOpen(false);
    } else if (ctx.rightPanel !== 'closed') {
      e.preventDefault();
      ctx.setRightPanel('closed');
    }
    return;
  }

  if (isTyping || e.ctrlKey || e.metaKey || e.altKey) return;

  const insideControl = isInsideInteractiveControl(e.target);
  const keyLower = e.key.toLowerCase();

  if (e.code === 'Space' || (!e.shiftKey && keyLower === 'k')) {
    if (insideControl) return;
    e.preventDefault();
    ctx.togglePlayPause();
    return;
  }

  if (e.key === '?') {
    e.preventDefault();
    ctx.openSettingsBranch('shortcuts');
    return;
  }

  if (e.shiftKey && e.key === 'ArrowRight') {
    e.preventDefault();
    ctx.next();
    return;
  }
  if (e.shiftKey && e.key === 'ArrowLeft') {
    e.preventDefault();
    ctx.previous();
    return;
  }

  if (!insideControl && e.key === 'ArrowRight') {
    if (ctx.durationMs > 0) {
      e.preventDefault();
      ctx.seek(Math.min(ctx.durationMs, ctx.positionMs + SEEK_STEP_MS));
    }
    return;
  }
  if (!insideControl && e.key === 'ArrowLeft') {
    if (ctx.durationMs > 0) {
      e.preventDefault();
      ctx.seek(Math.max(0, ctx.positionMs - SEEK_STEP_MS));
    }
    return;
  }

  if (!insideControl && e.key === 'ArrowUp') {
    e.preventDefault();
    if (ctx.isFullPlayerOpen || e.shiftKey) {
      ctx.setVolume(adjustVolume(ctx.volume, VOLUME_STEP));
    } else {
      ctx.showMiniPlayer();
    }
    return;
  }
  if (!insideControl && e.key === 'ArrowDown') {
    e.preventDefault();
    if (ctx.isFullPlayerOpen || e.shiftKey) {
      ctx.setVolume(adjustVolume(ctx.volume, -VOLUME_STEP));
    } else {
      ctx.hideMiniPlayer();
    }
    return;
  }

  if (e.key === '+' || e.key === '=') {
    e.preventDefault();
    ctx.setVolume(adjustVolume(ctx.volume, VOLUME_STEP));
    return;
  }
  if (e.key === '-' || e.key === '_') {
    e.preventDefault();
    ctx.setVolume(adjustVolume(ctx.volume, -VOLUME_STEP));
    return;
  }

  if (e.shiftKey) return;

  switch (keyLower) {
    case 'n':
      e.preventDefault();
      ctx.next();
      break;
    case 'p':
      e.preventDefault();
      ctx.previous();
      break;
    case 'm':
      e.preventDefault();
      ctx.toggleMute();
      break;
    case 's':
      e.preventDefault();
      ctx.toggleShuffle();
      break;
    case 'r': {
      e.preventDefault();
      const nextIdx = (REPEAT_ORDER.indexOf(ctx.repeatMode) + 1) % REPEAT_ORDER.length;
      ctx.setRepeatMode(REPEAT_ORDER[nextIdx]);
      break;
    }
    case 'l':
      if (ctx.currentTrackId) {
        e.preventDefault();
        ctx.toggleFavorite(ctx.currentTrackId);
      }
      break;
    case 'f':
      if (ctx.hasCurrentTrack) {
        e.preventDefault();
        ctx.setFullPlayerOpen(!ctx.isFullPlayerOpen);
      }
      break;
    case 'y':
      if (ctx.hasCurrentTrack) {
        e.preventDefault();
        ctx.setFullPlayerTab('lyrics');
        if (!ctx.isFullPlayerOpen) ctx.setFullPlayerOpen(true);
      }
      break;
    case 'q':
      e.preventDefault();
      if (ctx.isFullPlayerOpen) ctx.setFullPlayerTab('queue');
      else ctx.toggleRightPanel('queue');
      break;
    case 'i':
      e.preventDefault();
      if (ctx.isFullPlayerOpen) ctx.setFullPlayerTab('details');
      else ctx.toggleRightPanel('track-details');
      break;
    case 'h':
      if (!ctx.isFullPlayerOpen) {
        e.preventDefault();
        ctx.toggleRightPanel('history');
      }
      break;
    case 't':
      e.preventDefault();
      ctx.toggleTheme();
      break;
    case 'b':
      if (!ctx.isFullPlayerOpen && ctx.navLayout === 'sidebar') {
        e.preventDefault();
        ctx.toggleSidebarCollapsed();
      }
      break;
    default:
      break;
  }
}
