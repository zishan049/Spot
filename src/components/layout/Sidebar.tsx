import React, { useState } from 'react';
import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { clsx } from 'clsx';
import { motion } from 'motion/react';
import { useAppStore } from '../../stores/useAppStore';
import { useLibraryStore } from '../../stores/useLibraryStore';
import { usePlaybackStore } from '../../stores/usePlaybackStore';
import { SpotLogo } from '../ui/SpotLogo';
import { AnimatedNavIcon } from '../ui/animated-icons/AnimatedNavIcon';
import { PRIMARY_NAV, WORKSPACE_NAV, type SpotNavItem } from './navItems';

export const Sidebar: React.FC = () => {
  const route = useAppStore((s) => s.route);
  const navigate = useAppStore((s) => s.navigate);
  const sidebarWidth = useAppStore((s) => s.sidebarWidth);
  const sidebarCollapsed = useAppStore((s) => s.sidebarCollapsed);
  const toggleSidebarCollapsed = useAppStore((s) => s.toggleSidebarCollapsed);
  const statsTrackCount = useAppStore((s) => s.stats.trackCount);
  const tracksCount = useLibraryStore((s) => s.tracks.length);
  const playbackState = usePlaybackStore((s) => s.status.state);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const effectiveWidth = sidebarCollapsed ? 68 : sidebarWidth;
  const isPlaying = playbackState === 'playing';
  const totalCount = tracksCount || statsTrackCount;

  const renderNavButton = (item: SpotNavItem) => {
    const active = route === item.id;
    const hovered = hoveredId === item.id;

    return (
      <button
        key={item.id}
        type="button"
        onClick={() => navigate(item.id)}
        onMouseEnter={() => setHoveredId(item.id)}
        onMouseLeave={() => setHoveredId(null)}
        title={
          sidebarCollapsed
            ? item.shortcut
              ? `${item.label} (${item.shortcut})`
              : item.label
            : item.shortcut
        }
        aria-label={item.label}
        aria-current={active ? 'page' : undefined}
        className={clsx(
          'relative w-full flex items-center gap-3 px-2.5 py-2 rounded-[var(--radius-md)] text-sm font-medium transition-colors duration-150 cursor-pointer group active:scale-[0.985]',
          active
            ? 'text-[var(--text-primary)]'
            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]',
          sidebarCollapsed && 'justify-center px-0'
        )}
      >
        {active && (
          <motion.span
            layoutId="spot-sidebar-active-pill"
            transition={{ type: 'spring', stiffness: 460, damping: 32 }}
            className="absolute inset-0 rounded-[var(--radius-md)] bg-[var(--bg-active)] border border-[var(--accent)]/25 pointer-events-none"
          />
        )}

        <span className="relative z-10 flex items-center justify-center shrink-0">
          <AnimatedNavIcon name={item.id} active={active} hovered={hovered} />
        </span>

        {!sidebarCollapsed && (
          <span className="relative z-10 flex-1 text-left truncate">{item.label}</span>
        )}
        {!sidebarCollapsed && item.id === 'library' && totalCount > 0 && (
          <span className="relative z-10 text-[10px] font-mono-tech px-1.5 py-0.5 rounded-full bg-[var(--bg-elevated)] text-[var(--text-secondary)] border border-[var(--border-subtle)]">
            {totalCount}
          </span>
        )}
        {!sidebarCollapsed && item.shortcut && (
          <span className="relative z-10 text-[10px] font-mono-tech text-[var(--text-muted)]">
            {item.shortcut}
          </span>
        )}
      </button>
    );
  };

  return (
    <aside
      aria-label="Primary navigation"
      style={{ width: `${effectiveWidth}px` }}
      className="h-full shrink-0 bg-[var(--glass-bg)] backdrop-blur-[11px] saturate-155 border-r border-[var(--glass-border)] flex flex-col select-none z-20"
    >
      <div className="p-3 space-y-4 overflow-y-auto flex-1">
        {/* Top Header + High-Visibility Collapse/Expand Trigger */}
        <div
          className={clsx(
            'pt-0.5 flex',
            sidebarCollapsed
              ? 'flex-col items-center gap-2.5'
              : 'items-center justify-between px-1.5 gap-2'
          )}
        >
          <button
            type="button"
            onClick={() => navigate('home')}
            className={clsx(
              'flex items-center min-w-0 cursor-pointer group',
              sidebarCollapsed ? 'justify-center' : 'gap-2.5 text-left'
            )}
          >
            <SpotLogo size={28} isPlaying={isPlaying} />
            {!sidebarCollapsed && (
              <div className="min-w-0">
                <div className="font-display font-bold text-sm leading-none tracking-tight text-[var(--text-primary)]">
                  Spot
                </div>
                <div className="text-[11px] text-[var(--text-secondary)] truncate mt-0.5">
                  Local Library
                </div>
              </div>
            )}
          </button>

          <button
            type="button"
            onClick={toggleSidebarCollapsed}
            title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className={clsx(
              'flex items-center justify-center cursor-pointer transition-colors shrink-0',
              sidebarCollapsed
                ? 'w-9 h-8 rounded-[var(--radius-md)] glass-btn text-[var(--text-primary)] hover:border-[var(--accent)] hover:text-[var(--accent)]'
                : 'p-1.5 rounded-[var(--radius-sm)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
            )}
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>
        </div>

        {/* Main Navigation */}
        <nav className="space-y-1" aria-label="Main views">
          {PRIMARY_NAV.map(renderNavButton)}
        </nav>

        {/* Workspace Section */}
        <div className="space-y-1 pt-3 border-t border-[var(--border-subtle)]">
          {!sidebarCollapsed && (
            <div className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Workspace
            </div>
          )}
          {WORKSPACE_NAV.map(renderNavButton)}
        </div>
      </div>
    </aside>
  );
};
