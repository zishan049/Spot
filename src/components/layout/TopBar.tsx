import React from 'react';
import { Info, LayoutGrid, ListMusic, Moon, Search, Sun } from 'lucide-react';
import { clsx } from 'clsx';
import { useAppStore } from '../../stores/useAppStore';
import { useSettingsStore } from '../../stores/useSettingsStore';

const ROUTE_TITLES: Record<string, { title: string; subtitle: string }> = {
  home: { title: 'Home', subtitle: 'Quick access to your local listening' },
  search: { title: 'Search', subtitle: 'Instant search across your local index' },
  library: { title: 'Library', subtitle: 'Tracks, albums, artists, and technical details' },
  playcards: { title: 'PlayCards', subtitle: 'Ordered local collections' },
  'song-space': { title: 'Song Space', subtitle: 'Local music folders and safe scanning' },
  'smart-sort': { title: 'Smart Sort', subtitle: 'Previewable, verified folder organization' },
  queue: { title: 'Queue', subtitle: 'Current and upcoming playback order' },
  settings: { title: 'Settings', subtitle: 'Appearance, library, playback, and data' },
  'track-details': { title: 'Track Details', subtitle: 'Metadata and audio properties' },
};

export const TopBar: React.FC = () => {
  const { route, openSearch, rightPanel, toggleRightPanel } = useAppStore();
  const { settings, toggleTheme, toggleNavLayout } = useSettingsStore();

  const meta = ROUTE_TITLES[route] ?? ROUTE_TITLES.home;
  const isMusic = settings.theme === 'music';

  return (
    <header className="h-14 shrink-0 px-5 border-b border-[var(--border-subtle)] bg-[var(--bg-base)]/80 backdrop-blur-md flex items-center justify-between gap-4 z-10">
      <div className="min-w-0">
        <h1 className="font-display text-lg font-bold tracking-tight text-[var(--text-primary)] leading-tight truncate">
          {meta.title}
        </h1>
        <p className="text-xs text-[var(--text-secondary)] truncate">
          {meta.subtitle}
        </p>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() => openSearch()}
          className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-full glass-pill text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer transition-all"
        >
          <Search className="w-3.5 h-3.5" />
          <span>Search local library</span>
          <kbd className="font-mono-tech text-[10px] px-1.5 py-0.5 rounded bg-[var(--bg-elevated)] text-[var(--text-muted)]">
            Ctrl+K
          </kbd>
        </button>

        {/* Quick Nav Layout Toggle (Sidebar <-> Floating Navbar) */}
        <button
          type="button"
          data-testid="nav-layout-toggle"
          onClick={() => void toggleNavLayout()}
          title="Switch to Floating Navbar layout"
          aria-label="Switch to Floating Navbar layout"
          className="p-2 rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer transition-colors"
        >
          <LayoutGrid className="w-3.5 h-3.5" />
        </button>

        {/* Theme Switcher: Spot Music <-> Spot Studio */}
        <button
          type="button"
          data-testid="theme-toggle"
          onClick={() => void toggleTheme()}
          title={`Switch to ${isMusic ? 'Spot Studio' : 'Spot Music'} theme`}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full glass-pill text-xs font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)] cursor-pointer transition-all"
        >
          {isMusic ? (
            <>
              <Moon className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span>Spot Music</span>
            </>
          ) : (
            <>
              <Sun className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span>Spot Studio</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => toggleRightPanel('queue')}
          aria-pressed={rightPanel === 'queue'}
          title="Toggle Queue panel"
          className={clsx(
            'p-2 rounded-full border text-xs cursor-pointer transition-colors',
            rightPanel === 'queue'
              ? 'border-[var(--accent)] bg-[var(--bg-active)] text-[var(--text-primary)]'
              : 'border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          )}
        >
          <ListMusic className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => toggleRightPanel('track-details')}
          aria-pressed={rightPanel === 'track-details'}
          title="Toggle Track Details panel"
          className={clsx(
            'p-2 rounded-full border text-xs cursor-pointer transition-colors',
            rightPanel === 'track-details'
              ? 'border-[var(--accent)] bg-[var(--bg-active)] text-[var(--text-primary)]'
              : 'border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          )}
        >
          <Info className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
};
