import { describe, expect, it, vi } from 'vitest';
import { handleSpotKeyDown, type ShortcutContext } from './shortcuts';

function createContext(overrides?: Partial<ShortcutContext>): ShortcutContext {
  return {
    isSearchOpen: false,
    isFullPlayerOpen: false,
    rightPanel: 'closed',
    hasCurrentTrack: true,
    currentTrackId: 'track-1',
    positionMs: 25_000,
    durationMs: 180_000,
    volume: 0.5,
    repeatMode: 'off',
    navLayout: 'sidebar',
    onboardingCompleted: true,
    isAnyBlockingModalOpen: false,
    navigate: vi.fn(),
    openLibraryBranch: vi.fn(),
    openSettingsBranch: vi.fn(),
    toggleSearch: vi.fn(),
    setFullPlayerOpen: vi.fn(),
    setFullPlayerTab: vi.fn(),
    setRightPanel: vi.fn(),
    toggleRightPanel: vi.fn(),
    toggleSidebarCollapsed: vi.fn(),
    showMiniPlayer: vi.fn(),
    hideMiniPlayer: vi.fn(),
    togglePlayPause: vi.fn(),
    next: vi.fn(),
    previous: vi.fn(),
    seek: vi.fn(),
    setVolume: vi.fn(),
    toggleMute: vi.fn(),
    toggleShuffle: vi.fn(),
    setRepeatMode: vi.fn(),
    toggleFavorite: vi.fn(),
    toggleTheme: vi.fn(),
    ...overrides,
  };
}

function fireKey(
  init: KeyboardEventInit,
  ctx: ShortcutContext,
  target?: HTMLElement
): KeyboardEvent {
  const evt = new KeyboardEvent('keydown', { cancelable: true, ...init });
  if (target) {
    Object.defineProperty(evt, 'target', { value: target });
  }
  handleSpotKeyDown(evt, ctx);
  return evt;
}

describe('handleSpotKeyDown', () => {
  it('handles playback, seek, repeat, shuffle, mute, favorite, and volume shortcuts', () => {
    const ctx = createContext();

    fireKey({ key: ' ', code: 'Space' }, ctx);
    expect(ctx.togglePlayPause).toHaveBeenCalledTimes(1);

    fireKey({ key: 'k', code: 'KeyK' }, ctx);
    expect(ctx.togglePlayPause).toHaveBeenCalledTimes(2);

    fireKey({ key: 'n' }, ctx);
    fireKey({ key: 'ArrowRight', shiftKey: true }, ctx);
    expect(ctx.next).toHaveBeenCalledTimes(2);

    fireKey({ key: 'p' }, ctx);
    fireKey({ key: 'ArrowLeft', shiftKey: true }, ctx);
    expect(ctx.previous).toHaveBeenCalledTimes(2);

    fireKey({ key: 'ArrowRight' }, ctx);
    expect(ctx.seek).toHaveBeenCalledWith(30_000);
    fireKey({ key: 'ArrowLeft' }, ctx);
    expect(ctx.seek).toHaveBeenCalledWith(20_000);

    fireKey({ key: '=' }, ctx);
    expect(ctx.setVolume).toHaveBeenCalledWith(0.55);
    fireKey({ key: '-' }, ctx);
    expect(ctx.setVolume).toHaveBeenCalledWith(0.45);

    fireKey({ key: 'm' }, ctx);
    expect(ctx.toggleMute).toHaveBeenCalledTimes(1);

    fireKey({ key: 's' }, ctx);
    expect(ctx.toggleShuffle).toHaveBeenCalledTimes(1);

    fireKey({ key: 'r' }, ctx);
    expect(ctx.setRepeatMode).toHaveBeenCalledWith('all');

    fireKey({ key: 'l' }, ctx);
    expect(ctx.toggleFavorite).toHaveBeenCalledWith('track-1');
  });

  it('handles navigation (Alt+1..6, Alt+Q), player/drawer toggles, and shortcuts sheet', () => {
    const ctx = createContext();

    fireKey({ key: '1', altKey: true }, ctx);
    expect(ctx.navigate).toHaveBeenCalledWith('home');
    fireKey({ key: '2', altKey: true }, ctx);
    expect(ctx.openLibraryBranch).toHaveBeenCalledWith('tracks');
    fireKey({ key: '3', altKey: true }, ctx);
    expect(ctx.navigate).toHaveBeenCalledWith('playcards');
    fireKey({ key: '4', altKey: true }, ctx);
    expect(ctx.navigate).toHaveBeenCalledWith('song-space');
    fireKey({ key: '5', altKey: true }, ctx);
    expect(ctx.navigate).toHaveBeenCalledWith('smart-sort');
    fireKey({ key: '6', altKey: true }, ctx);
    expect(ctx.navigate).toHaveBeenCalledWith('settings');
    fireKey({ key: 'q', altKey: true }, ctx);
    expect(ctx.openLibraryBranch).toHaveBeenCalledWith('queue');

    fireKey({ key: 'f' }, ctx);
    expect(ctx.setFullPlayerOpen).toHaveBeenCalledWith(true);
    fireKey({ key: 'y' }, ctx);
    expect(ctx.setFullPlayerTab).toHaveBeenCalledWith('lyrics');
    fireKey({ key: 'q' }, ctx);
    expect(ctx.toggleRightPanel).toHaveBeenCalledWith('queue');
    fireKey({ key: 'i' }, ctx);
    expect(ctx.toggleRightPanel).toHaveBeenCalledWith('track-details');
    fireKey({ key: 'h' }, ctx);
    expect(ctx.toggleRightPanel).toHaveBeenCalledWith('history');
    fireKey({ key: 't' }, ctx);
    expect(ctx.toggleTheme).toHaveBeenCalledTimes(1);
    fireKey({ key: 'b' }, ctx);
    expect(ctx.toggleSidebarCollapsed).toHaveBeenCalledTimes(1);
    fireKey({ key: '?' }, ctx);
    expect(ctx.openSettingsBranch).toHaveBeenCalledWith('shortcuts');
  });

  it('routes ArrowUp/Down to Volume inside FullPlayer and MiniPlayer visibility outside', () => {
    const outside = createContext({ isFullPlayerOpen: false });
    fireKey({ key: 'ArrowUp' }, outside);
    expect(outside.showMiniPlayer).toHaveBeenCalledTimes(1);
    fireKey({ key: 'ArrowDown' }, outside);
    expect(outside.hideMiniPlayer).toHaveBeenCalledTimes(1);

    const inside = createContext({ isFullPlayerOpen: true, volume: 0.4 });
    fireKey({ key: 'ArrowUp' }, inside);
    expect(inside.setVolume).toHaveBeenCalledWith(0.45);
    fireKey({ key: 'ArrowDown' }, inside);
    expect(inside.setVolume).toHaveBeenCalledWith(0.35);

    fireKey({ key: 'q' }, inside);
    expect(inside.setFullPlayerTab).toHaveBeenCalledWith('queue');
    fireKey({ key: 'Escape' }, inside);
    expect(inside.setFullPlayerOpen).toHaveBeenCalledWith(false);
  });

  it('does not hijack typing inputs or slider arrow keys', () => {
    const ctx = createContext();
    const input = document.createElement('input');
    fireKey({ key: ' ', code: 'Space' }, ctx, input);
    fireKey({ key: 'm' }, ctx, input);
    expect(ctx.togglePlayPause).not.toHaveBeenCalled();
    expect(ctx.toggleMute).not.toHaveBeenCalled();

    const slider = document.createElement('div');
    slider.setAttribute('role', 'slider');
    fireKey({ key: 'ArrowRight' }, ctx, slider);
    expect(ctx.seek).not.toHaveBeenCalled();
  });
});
