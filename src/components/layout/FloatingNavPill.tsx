import React, { useEffect, useRef, useState } from 'react';
import { clsx } from 'clsx';
import { motion } from 'motion/react';
import { useAppStore } from '../../stores/useAppStore';
import { useLibraryStore } from '../../stores/useLibraryStore';
import { AnimatedNavIcon } from '../ui/animated-icons/AnimatedNavIcon';
import { CountUp } from '../ui/CountUp';
import { PRIMARY_NAV, WORKSPACE_NAV, type SpotNavItem } from './navItems';

type DensityTier = 'wide' | 'compact' | 'minimal';

/**
 * Responsive Floating Navbar Pill (`navLayout === 'topbar'`).
 * Automatically adapts to available width:
 * - wide (>= 940px): Single unified glass pill with full labels & track CountUp badge.
 * - compact (720px..939px): Primary labels + grouped compact Workspace icon pill so labels never clip.
 * - minimal (< 720px): Individual crisp circular glass icon pills with tooltips & active ring glow.
 */
export const FloatingNavPill: React.FC = () => {
  const route = useAppStore((s) => s.route);
  const navigate = useAppStore((s) => s.navigate);
  const statsTrackCount = useAppStore((s) => s.stats.trackCount);
  const tracksCount = useLibraryStore((s) => s.tracks.length);

  const containerRef = useRef<HTMLDivElement>(null);
  const [tier, setTier] = useState<DensityTier>('wide');
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const totalCount = tracksCount || statsTrackCount;

  useEffect(() => {
    const evaluate = (w: number) => {
      if (w >= 940) setTier('wide');
      else if (w >= 720) setTier('compact');
      else setTier('minimal');
    };

    const initialW =
      containerRef.current?.offsetWidth ||
      (typeof window !== 'undefined' ? window.innerWidth : 1280);
    evaluate(initialW);

    if (typeof ResizeObserver === 'undefined' || !containerRef.current) return undefined;
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width;
      if (w) evaluate(w);
    });
    ro.observe(containerRef.current);
    return () => ro.disconnect();
  }, []);

  const renderPillButton = (item: SpotNavItem, showLabel: boolean, individual = false) => {
    const active = route === item.id;
    const hovered = hoveredId === item.id;
    const isLibrary = item.id === 'library';

    return (
      <button
        key={item.id}
        type="button"
        onClick={() => navigate(item.id)}
        onMouseEnter={() => setHoveredId(item.id)}
        onMouseLeave={() => setHoveredId(null)}
        aria-current={active ? 'page' : undefined}
        aria-label={item.label}
        title={item.shortcut ? `${item.label} (${item.shortcut})` : item.label}
        className={clsx(
          'relative inline-flex items-center gap-1.5 rounded-full text-xs font-medium whitespace-nowrap cursor-pointer transition-colors duration-150 active:scale-[0.96]',
          showLabel ? 'px-3 py-1.5' : 'p-2',
          individual && 'glass-pill',
          active
            ? 'text-[var(--text-primary)] font-semibold'
            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
        )}
      >
        {active && (
          <motion.span
            layoutId="spot-topbar-nav-pill"
            transition={{ type: 'spring', stiffness: 480, damping: 32 }}
            className="absolute inset-0 rounded-full bg-[var(--bg-active)] border border-[var(--accent)]/40 pointer-events-none"
          />
        )}
        <span className="relative z-10 flex items-center">
          <AnimatedNavIcon name={item.id} active={active} hovered={hovered} className="w-3.5 h-3.5" />
        </span>
        {showLabel && <span className="relative z-10">{item.label}</span>}
        {isLibrary && showLabel && totalCount > 0 && (
          <span className="relative z-10 px-1.5 py-0.5 text-[10px] font-mono-tech rounded-full bg-[var(--bg-elevated)] text-[var(--text-secondary)] border border-[var(--border-subtle)]">
            <CountUp to={totalCount} />
          </span>
        )}
      </button>
    );
  };

  return (
    <div
      ref={containerRef}
      className="shrink-0 px-4 pt-2.5 pb-1.5 flex items-center justify-center gap-2 z-30 select-none"
    >
      <nav
        aria-label="Primary navigation"
        className="flex flex-wrap items-center justify-center gap-2 max-w-full"
      >
        {tier === 'wide' ? (
          <div className="glass-panel rounded-full px-1.5 py-1 flex items-center gap-1">
            {PRIMARY_NAV.map((item) => renderPillButton(item, true))}
            <span className="w-px h-4 bg-[var(--border-subtle)] mx-1" aria-hidden="true" />
            {WORKSPACE_NAV.map((item) => renderPillButton(item, true))}
          </div>
        ) : tier === 'compact' ? (
          <>
            <div className="glass-panel rounded-full px-1.5 py-1 flex items-center gap-0.5">
              {PRIMARY_NAV.map((item) => renderPillButton(item, true))}
            </div>
            <div className="glass-panel rounded-full px-1.5 py-1 flex items-center gap-0.5">
              {WORKSPACE_NAV.map((item) => renderPillButton(item, false))}
            </div>
          </>
        ) : (
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            {[...PRIMARY_NAV, ...WORKSPACE_NAV].map((item) =>
              renderPillButton(item, false, true)
            )}
          </div>
        )}
      </nav>
    </div>
  );
};
