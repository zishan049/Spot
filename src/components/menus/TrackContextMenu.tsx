import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Disc3,
  FolderOpen,
  FolderSearch,
  Heart,
  Info,
  ListEnd,
  ListMinus,
  ListPlus,
  Play,
  Trash2,
} from 'lucide-react';
import { motion } from 'motion/react';
import type { TrackRow } from '../../types';
import { isTrackPlayable } from '../../utils/queue';
import { AudioFormatBadge } from '../badges/AudioFormatBadge';

export interface ContextMenuState {
  x: number;
  y: number;
  track: TrackRow;
}

interface TrackContextMenuProps {
  menu: ContextMenuState | null;
  onClose: () => void;
  onPlay: (track: TrackRow) => void;
  onPlayNext: (track: TrackRow) => void;
  onAddToQueue: (track: TrackRow) => void;
  onAddToPlayCard: (track: TrackRow) => void;
  onToggleFavorite: (track: TrackRow) => void;
  onInspect: (track: TrackRow) => void;
  onReveal: (track: TrackRow) => void;
  onRelocate?: (track: TrackRow) => void;
  onRemoveFromQueue?: (track: TrackRow) => void;
  onRemoveFromIndex?: (track: TrackRow) => void;
}

export const TrackContextMenu: React.FC<TrackContextMenuProps> = ({
  menu,
  onClose,
  onPlay,
  onPlayNext,
  onAddToQueue,
  onAddToPlayCard,
  onToggleFavorite,
  onInspect,
  onReveal,
  onRelocate,
  onRemoveFromQueue,
  onRemoveFromIndex,
}) => {
  const menuRef = useRef<HTMLDivElement>(null);
  const [focusedIndex, setFocusedIndex] = useState<number>(0);
  const [coords, setCoords] = useState<{ left: number; top: number }>({ left: 16, top: 16 });

  useLayoutEffect(() => {
    if (!menu) return;
    const pad = 12;
    const estW = menuRef.current?.offsetWidth || 232;
    const estH = menuRef.current?.offsetHeight || 340;
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 800;

    const left = Math.max(pad, Math.min(menu.x, vw - estW - pad));
    // Flip upward smoothly if opening downward would clip the bottom edge or MiniPlayer
    const top =
      menu.y + estH > vh - pad
        ? Math.max(pad, menu.y - estH)
        : Math.max(pad, menu.y);

    setCoords({ left, top });
  }, [menu]);

  useEffect(() => {
    if (!menu) return;
    setFocusedIndex(0);
    const handleDismiss = () => onClose();
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('click', handleDismiss);
    window.addEventListener('keydown', handleEsc);
    return () => {
      window.removeEventListener('click', handleDismiss);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [menu, onClose]);

  if (!menu) return null;

  const isUnavailable = !isTrackPlayable(menu.track);
  const items: Array<{
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    action: () => void;
    danger?: boolean;
    disabled?: boolean;
  }> = [
    {
      label: isUnavailable ? 'Play Now (Unavailable)' : 'Play Now',
      icon: Play,
      disabled: isUnavailable,
      action: () => onPlay(menu.track),
    },
    {
      label: 'Play Next',
      icon: ListPlus,
      disabled: isUnavailable,
      action: () => onPlayNext(menu.track),
    },
    {
      label: 'Add to Queue',
      icon: ListEnd,
      disabled: isUnavailable,
      action: () => onAddToQueue(menu.track),
    },
    ...(isUnavailable && onRelocate
      ? [
          {
            label: 'Locate Moved File',
            icon: FolderSearch,
            action: () => onRelocate(menu.track),
          },
        ]
      : []),
    { label: 'Add to PlayCard', icon: Disc3, action: () => onAddToPlayCard(menu.track) },
    {
      label: menu.track.isFavorite ? 'Remove Favorite' : 'Add to Favorites',
      icon: Heart,
      action: () => onToggleFavorite(menu.track),
    },
    { label: 'Track Details', icon: Info, action: () => onInspect(menu.track) },
    { label: 'Reveal in File Manager', icon: FolderOpen, action: () => onReveal(menu.track) },
    ...(onRemoveFromQueue
      ? [
          {
            label: 'Remove from Queue',
            icon: ListMinus,
            danger: true,
            action: () => onRemoveFromQueue(menu.track),
          },
        ]
      : []),
    ...(onRemoveFromIndex
      ? [
          {
            label: 'Remove from Spot Index',
            icon: Trash2,
            danger: true,
            action: () => onRemoveFromIndex(menu.track),
          },
        ]
      : []),
  ];

  const content = (
    <motion.div
      ref={menuRef}
      role="menu"
      aria-label={`Actions for ${menu.track.title}`}
      initial={{ opacity: 0, scale: 0.94, y: -4 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 520, damping: 32 }}
      style={{ left: `${coords.left}px`, top: `${coords.top}px` }}
      onClick={(e) => e.stopPropagation()}
      onContextMenu={(e) => e.preventDefault()}
      className="fixed z-[70] w-60 glass-panel rounded-[var(--radius-lg)] shadow-[var(--shadow-elevated)] p-1.5 text-xs select-none"
    >
      <div className="px-2.5 py-2 border-b border-[var(--border-subtle)] mb-1 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="font-semibold truncate text-[var(--text-primary)]">{menu.track.title}</div>
          <div className="text-[11px] truncate text-[var(--text-secondary)]">{menu.track.artist}</div>
        </div>
        <AudioFormatBadge audio={menu.track.audio} size="xs" />
      </div>

      {items.map((item, idx) => {
        const Icon = item.icon;
        const active = focusedIndex === idx && !item.disabled;
        return (
          <button
            key={item.label}
            type="button"
            role="menuitem"
            disabled={item.disabled}
            onMouseEnter={() => {
              if (!item.disabled) setFocusedIndex(idx);
            }}
            onClick={() => {
              if (item.disabled) return;
              item.action();
              onClose();
            }}
            className={`group relative w-full px-2.5 py-1.5 rounded-[var(--radius-sm)] flex items-center gap-2.5 text-left transition-all duration-150 ${
              item.disabled
                ? 'opacity-40 text-[var(--text-muted)] cursor-not-allowed'
                : item.danger
                  ? 'text-[var(--danger)] hover:bg-[var(--danger-soft)] cursor-pointer active:scale-[0.98]'
                  : active
                    ? 'bg-[var(--bg-hover)] text-[var(--text-primary)] translate-x-0.5 cursor-pointer active:scale-[0.98]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer active:scale-[0.98]'
            }`}
          >
            {!item.danger && (
              <span
                className={`w-1 h-3 rounded-full bg-[var(--accent)] transition-all duration-150 ${
                  active ? 'opacity-100 scale-100' : 'opacity-0 scale-50'
                }`}
              />
            )}
            <Icon className={`w-3.5 h-3.5 shrink-0 ${item.danger ? '' : active ? 'text-[var(--accent)]' : ''}`} />
            <span className="truncate">{item.label}</span>
          </button>
        );
      })}
    </motion.div>
  );

  return typeof document !== 'undefined' ? createPortal(content, document.body) : content;
};
