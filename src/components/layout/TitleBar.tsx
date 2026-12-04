import React, { useCallback, useEffect, useState } from 'react';
import {
  Info,
  LayoutGrid,
  Minus,
  PanelLeft,
  PanelRight,
  Search,
  Square,
  X,
} from 'lucide-react';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { clsx } from 'clsx';
import { isTauriRuntime } from '../../services/ipc';
import { useAppStore } from '../../stores/useAppStore';
import { usePlaybackStore } from '../../stores/usePlaybackStore';
import { useSettingsStore } from '../../stores/useSettingsStore';
import { SpotLogo } from '../ui/SpotLogo';
import { AnimatedThemeToggle } from '../ui/AnimatedThemeToggle';

/**
 * Custom frameless desktop TitleBar with strictly centered Search trigger pill,
 * merged right-side utility glass pill (Nav Layout + Theme + Drawer toggles),
 * vector SpotLogo, and native window controls.
 */
export const TitleBar: React.FC = () => {
  const [isMaximized, setIsMaximized] = useState(false);

  const navigate = useAppStore((s) => s.navigate);
  const isSearchOpen = useAppStore((s) => s.isSearchOpen);
  const toggleSearch = useAppStore((s) => s.toggleSearch);
  const rightPanel = useAppStore((s) => s.rightPanel);
  const toggleRightPanel = useAppStore((s) => s.toggleRightPanel);
  const isFullPlayerOpen = useAppStore((s) => s.isFullPlayerOpen);
  const setFullPlayerOpen = useAppStore((s) => s.setFullPlayerOpen);
  const navLayout = useSettingsStore((s) => s.settings.navLayout);
  const theme = useSettingsStore((s) => s.settings.theme);
  const toggleTheme = useSettingsStore((s) => s.toggleTheme);
  const toggleNavLayout = useSettingsStore((s) => s.toggleNavLayout);
  const playbackState = usePlaybackStore((s) => s.status.state);

  const isPlaying = playbackState === 'playing';
  const isTopbar = navLayout === 'topbar';
  const isStudio = theme === 'studio';

  useEffect(() => {
    if (!isTauriRuntime()) return;
    getCurrentWindow()
      .isMaximized()
      .then(setIsMaximized)
      .catch(() => {});
  }, []);

  const handleMinimize = useCallback(async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isTauriRuntime()) return;
    await getCurrentWindow().minimize().catch(() => {});
  }, []);

  const handleMaximize = useCallback(async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isTauriRuntime()) return;
    const win = getCurrentWindow();
    await win.toggleMaximize().catch(() => {});
    const max = await win.isMaximized().catch(() => false);
    setIsMaximized(max);
  }, []);

  const handleClose = useCallback(async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isTauriRuntime()) return;
    await getCurrentWindow().close().catch(() => {});
  }, []);

  return (
    <header
      data-tauri-drag-region
      className="relative h-10 shrink-0 border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/95 backdrop-blur-md grid grid-cols-[1fr_auto_1fr] items-center pl-3 pr-0 select-none z-[60] transition-colors duration-200"
      style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}
    >
      {/* Left: Crisp Vector SpotLogo + App Name */}
      <div
        className="flex items-center gap-2 justify-self-start"
        style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
      >
        <button
          type="button"
          onClick={() => navigate('home')}
          title="Spot Home"
          className="flex items-center gap-2 py-1 pr-2 rounded-full cursor-pointer group transition-transform duration-150 active:scale-[0.97]"
        >
          <SpotLogo size={20} isPlaying={isPlaying} />
          <span className="font-display font-bold text-xs tracking-tight text-[var(--text-primary)]">
            Spot
          </span>
        </button>
      </div>

      {/* Center: Strictly Centered Search Trigger Pill */}
      <div
        className="flex items-center justify-center justify-self-center px-2"
        style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
      >
        <button
          type="button"
          data-testid="search-pill-trigger"
          aria-expanded={isSearchOpen}
          aria-haspopup="dialog"
          onClick={(e) => {
            e.stopPropagation();
            toggleSearch();
          }}
          className={clsx(
            'group h-7 w-56 sm:w-72 md:w-84 max-w-sm rounded-full border px-3 flex items-center justify-between text-xs transition-all duration-200 cursor-pointer active:scale-[0.985]',
            isSearchOpen
              ? 'border-[var(--accent)] bg-[var(--bg-active)] text-[var(--text-primary)] shadow-sm'
              : 'border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)]'
          )}
        >
          <span className="flex items-center gap-2 truncate">
            <Search className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
            <span className="truncate">Search local tracks, albums, artists...</span>
          </span>
          <kbd className="text-[10px] font-mono-tech bg-[var(--bg-elevated)] text-[var(--text-muted)] group-hover:text-[var(--text-primary)] px-1.5 py-0.5 rounded border border-[var(--border-subtle)] shrink-0 ml-2 transition-colors">
            Ctrl+K
          </kbd>
        </button>
      </div>

      {/* Right: Single Merged Utility Glass Pill + Window Controls */}
      <div
        className="flex items-center gap-1 justify-self-end"
        style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
      >
        {/* Merged Single Utility Pill (Nav Layout + Theme + Right Panel Toggles) */}
        <div className="h-7 px-1 rounded-full glass-pill flex items-center gap-0.5">
          <button
            type="button"
            data-testid="nav-layout-toggle"
            onClick={() => {
              if (isFullPlayerOpen) setFullPlayerOpen(false);
              void toggleNavLayout();
            }}
            title={isTopbar ? 'Switch to Sidebar layout' : 'Switch to Floating Navbar layout'}
            aria-label={isTopbar ? 'Switch to Sidebar layout' : 'Switch to Floating Navbar layout'}
            className="h-5.5 w-6 rounded-full text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] flex items-center justify-center cursor-pointer transition-colors"
          >
            {isTopbar ? (
              <PanelLeft className="w-3.5 h-3.5" />
            ) : (
              <LayoutGrid className="w-3.5 h-3.5" />
            )}
          </button>

          <span className="w-px h-3.5 bg-[var(--border-subtle)] mx-0.5" aria-hidden="true" />

          <AnimatedThemeToggle
            isStudio={isStudio}
            onToggle={() => void toggleTheme()}
            showLabel={true}
            className="h-5.5 py-0 px-2 text-[11px] border-0 shadow-none bg-transparent hover:bg-[var(--bg-hover)]"
          />

          <span className="w-px h-3.5 bg-[var(--border-subtle)] mx-0.5" aria-hidden="true" />

          <button
            type="button"
            onClick={() => {
              if (isFullPlayerOpen) setFullPlayerOpen(false);
              toggleRightPanel('queue');
            }}
            aria-pressed={rightPanel === 'queue'}
            title="Toggle Queue Drawer"
            aria-label="Toggle Queue Drawer"
            className={clsx(
              'h-5.5 w-6 rounded-full flex items-center justify-center cursor-pointer transition-colors',
              rightPanel === 'queue'
                ? 'bg-[var(--bg-active)] text-[var(--accent)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
            )}
          >
            <PanelRight className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => {
              if (isFullPlayerOpen) setFullPlayerOpen(false);
              toggleRightPanel('track-details');
            }}
            aria-pressed={rightPanel === 'track-details'}
            title="Toggle Track Details Drawer"
            aria-label="Toggle Track Details Drawer"
            className={clsx(
              'h-5.5 w-6 rounded-full flex items-center justify-center cursor-pointer transition-colors',
              rightPanel === 'track-details'
                ? 'bg-[var(--bg-active)] text-[var(--accent)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
            )}
          >
            <Info className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Native Window Controls */}
        <div className="flex items-stretch h-10 ml-1">
          <button
            type="button"
            onClick={handleMinimize}
            aria-label="Minimize"
            className="w-9.5 h-10 flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={handleMaximize}
            aria-label={isMaximized ? 'Restore' : 'Maximize'}
            className="w-9.5 h-10 flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
          >
            {isMaximized ? (
              <svg width="11" height="11" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                <rect x="3" y="1" width="8" height="8" rx="1" stroke="currentColor" strokeWidth="1.2" />
                <path d="M1 4v6a1 1 0 001 1h6" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
              </svg>
            ) : (
              <Square className="w-3 h-3" />
            )}
          </button>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Close"
            className="w-10.5 h-10 flex items-center justify-center text-[var(--text-secondary)] hover:text-white hover:bg-[var(--danger)] transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </header>
  );
};
