import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { RadialMenu, type RadialMenuItem } from './radial-menu';

export interface RadialCommandItem {
  id: string;
  label: string;
  icon: ReactNode;
  shortcut?: string;
  disabled?: boolean;
}

export type RadialCommandOpenOn = 'hold' | 'contextmenu' | 'both';
export type RadialTone = 'dark' | 'light';

export interface RadialCommandRingProps {
  items: RadialCommandItem[];
  onSelect: (id: string) => void;
  children?: ReactNode;
  openOn?: RadialCommandOpenOn;
  holdMs?: number;
  radius?: number;
  innerRadius?: number;
  deadZone?: number;
  startAngle?: number;
  showLabels?: boolean;
  haptics?: boolean;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  anchor?: { x: number; y: number };
  highlightedId?: string | null;
  tone?: RadialTone;
  className?: string;
}

/**
 * Adapter preserving RadialCommandRing call sites while delegating rendering and
 * Base UI ContextMenu semantics directly to RadialMenu.
 */
export function RadialCommandRing({
  items,
  onSelect,
  children,
  openOn = 'contextmenu',
  holdMs = 240,
  radius = 120,
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  anchor: anchorProp,
  className,
}: RadialCommandRingProps) {
  const isControlled = openProp !== undefined;
  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  const [holdAnchor, setHoldAnchor] = useState<{ x: number; y: number } | null>(null);
  const holdTimerRef = useRef<number | null>(null);
  const holdStartRef = useRef<{ x: number; y: number } | null>(null);

  const clearHold = useCallback(() => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    holdStartRef.current = null;
  }, []);

  useEffect(() => clearHold, [clearHold]);

  const effectiveOpen = isControlled ? !!openProp : internalOpen;
  const effectiveAnchor = anchorProp ?? holdAnchor;

  const handleOpenChange = (nextOpen: boolean) => {
    if (!isControlled) {
      setInternalOpen(nextOpen);
      if (!nextOpen) setHoldAnchor(null);
    }
    onOpenChange?.(nextOpen);
  };

  const menuItems: RadialMenuItem[] = items.map((item) => ({
    id: item.id,
    label: item.label,
    icon: item.icon,
    disabled: item.disabled,
  }));

  const supportsHold = !isControlled && (openOn === 'hold' || openOn === 'both');

  return (
    <div
      className={className}
      onContextMenu={
        !isControlled && (openOn === 'contextmenu' || openOn === 'both')
          ? (e) => e.stopPropagation()
          : undefined
      }
      onPointerDown={
        supportsHold
          ? (e) => {
              if (e.button !== 0) return;
              const target = e.target as HTMLElement | null;
              if (target?.closest('button, a, input')) return;
              clearHold();
              const pt = { x: e.clientX, y: e.clientY };
              holdStartRef.current = pt;
              holdTimerRef.current = window.setTimeout(() => {
                holdTimerRef.current = null;
                setHoldAnchor(pt);
                setInternalOpen(true);
                onOpenChange?.(true);
              }, holdMs);
            }
          : undefined
      }
      onPointerMove={
        supportsHold
          ? (e) => {
              if (!holdStartRef.current) return;
              if (Math.hypot(e.clientX - holdStartRef.current.x, e.clientY - holdStartRef.current.y) > 8) {
                clearHold();
              }
            }
          : undefined
      }
      onPointerUp={supportsHold ? clearHold : undefined}
      onPointerCancel={supportsHold ? clearHold : undefined}
    >
      <RadialMenu
        menuItems={menuItems}
        size={radius * 2}
        open={effectiveOpen}
        onOpenChange={handleOpenChange}
        anchor={effectiveAnchor}
        onSelect={(item) => onSelect(String(item.id))}
      >
        {children}
      </RadialMenu>
    </div>
  );
}

export default RadialCommandRing;
