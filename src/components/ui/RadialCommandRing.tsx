import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useSpring,
} from 'motion/react';
import { cn } from '@/lib/utils';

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

type Mode = 'hold' | 'sticky' | 'keyboard';

interface RingState {
  open: boolean;
  x: number | null;
  y: number | null;
  highlight: number | null;
  mode: Mode;
  coarse: boolean;
  flash: boolean;
}

const CLOSED_RING: RingState = {
  open: false,
  x: null,
  y: null,
  highlight: null,
  mode: 'sticky',
  coarse: false,
  flash: false,
};

interface Snapshot {
  items: RadialCommandItem[];
  n: number;
  startAngle: number;
  deadZone: number;
  holdMs: number;
  openOn: RadialCommandOpenOn;
  haptics: boolean;
  controlled: boolean;
  openProp: boolean | undefined;
  onSelect: (id: string) => void;
  onOpenChange: ((open: boolean) => void) | undefined;
  radiusProp: number | undefined;
  geom: {
    open: boolean;
    mode: Mode;
    x: number;
    y: number;
    radius: number;
    c: number;
  };
}

const PALETTE = {
  dark: {
    surface: '#161616',
    border: 'rgba(255, 255, 255, 0.16)',
    borderStrong: 'rgba(255, 255, 255, 0.24)',
    hair: 'rgba(255, 255, 255, 0.08)',
    accent: '#1ED760',
    text: '#FFFFFF',
    textMuted: '#A7A7A7',
    textFaint: '#767676',
  },
  light: {
    surface: '#ECECE8',
    border: '#D4D4CE',
    borderStrong: '#B8B8B1',
    hair: 'rgba(17, 17, 17, 0.08)',
    accent: '#161616',
    text: '#181817',
    textMuted: '#5B5B56',
    textFaint: '#7C7C76',
  },
} as const;

const MAX_ITEMS = 8;
const PAD = 110;
const HOLD_CANCEL_PX = 8;
const FLASH_MS = 90;
const EDGE_GAP = 16;
const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1];
const OPEN_SPRING = { type: 'spring', stiffness: 440, damping: 32, mass: 0.7 } as const;
const ROTATE_SPRING = { stiffness: 520, damping: 38, mass: 0.6 };
const CLOSE_TRANSITION = { duration: 0.12, ease: EASE_OUT } as const;
const OPEN_FADE = { duration: 0.2, ease: EASE_OUT } as const;

function useSpotTone(override?: RadialTone): RadialTone {
  const [tone, setTone] = useState<RadialTone>(() => {
    if (override) return override;
    if (typeof document !== 'undefined') {
      return document.documentElement.getAttribute('data-theme') === 'studio' ? 'light' : 'dark';
    }
    return 'dark';
  });

  useEffect(() => {
    if (override) {
      setTone(override);
      return undefined;
    }
    const read = () =>
      setTone(document.documentElement.getAttribute('data-theme') === 'studio' ? 'light' : 'dark');
    read();
    const obs = new MutationObserver(read);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => obs.disconnect();
  }, [override]);

  return tone;
}

const isCoarsePointer = () =>
  typeof window !== 'undefined' && (window.matchMedia?.('(pointer: coarse)')?.matches ?? false);

function hexToRgba(hex: string, alpha: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

function normDeg(d: number) {
  return ((d % 360) + 360) % 360;
}

function roundHalf(v: number) {
  return Math.round(v * 2) / 2;
}

function polar(cx: number, cy: number, r: number, deg: number): [number, number] {
  const a = (deg * Math.PI) / 180;
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
}

function indexAt(dx: number, dy: number, n: number, startAngle: number, deadZone: number) {
  if (n === 0 || Math.hypot(dx, dy) < deadZone) return null;
  const step = 360 / n;
  const theta = (Math.atan2(dy, dx) * 180) / Math.PI;
  const rel = normDeg(theta - startAngle + step / 2);
  return Math.min(n - 1, Math.floor(rel / step));
}

function wedgePath(c: number, ri: number, ro: number, step: number, gap: number, midR: number) {
  const half = ((step / 2) * Math.PI) / 180;
  const d = gap / midR;
  const a0 = -half + d;
  const a1 = half - d;
  const pt = (r: number, a: number) =>
    `${(c + r * Math.cos(a)).toFixed(2)} ${(c + r * Math.sin(a)).toFixed(2)}`;
  const large = a1 - a0 > Math.PI ? 1 : 0;
  return `M ${pt(ri, a0)} L ${pt(ro, a0)} A ${ro} ${ro} 0 ${large} 1 ${pt(ro, a1)} L ${pt(ri, a1)} A ${ri} ${ri} 0 ${large} 0 ${pt(ri, a0)} Z`;
}

function clampCentre(x: number, y: number, radius: number, w: number, h: number) {
  const m = radius + EDGE_GAP;
  const cx = w >= 2 * m ? Math.min(Math.max(x, m), w - m) : w / 2;
  const cy = h >= 2 * m ? Math.min(Math.max(y, m), h - m) : h / 2;
  return { x: cx, y: cy };
}

/**
 * Portal-rendered Radial Command Ring anchored in viewport coordinates
 * so scrollable grids/cards never clip edges.
 */
export function RadialCommandRing({
  items: rawItems,
  onSelect,
  children,
  openOn = 'hold',
  holdMs = 240,
  radius: radiusProp,
  innerRadius = 42,
  deadZone = 26,
  startAngle = -90,
  showLabels = true,
  haptics = false,
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  anchor,
  highlightedId,
  tone,
  className,
}: RadialCommandRingProps) {
  const resolvedTone = useSpotTone(tone);
  const p = PALETTE[resolvedTone];
  const dark = resolvedTone === 'dark';
  const reduce = useReducedMotion() ?? false;
  const uid = useId();
  const controlled = openProp !== undefined;

  const items = useMemo(() => rawItems.slice(0, MAX_ITEMS), [rawItems]);
  const n = items.length;
  const step = n > 0 ? 360 / n : 360;

  const rootRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const tetherRef = useRef<SVGLineElement>(null);
  const wedgeRef = useRef<SVGGElement>(null);

  const [ring, setRing] = useState<RingState>(() => ({
    ...CLOSED_RING,
    open: defaultOpen && !controlled,
  }));
  const ringRef = useRef<RingState>(ring);
  const live = useRef<Snapshot>(null as unknown as Snapshot);
  const closeRef = useRef<() => void>(() => {});
  const pointerRef = useRef<{ x: number; y: number } | null>(null);
  const holdRef = useRef<{
    id: number;
    timer: number;
    x0: number;
    y0: number;
    x: number;
    y: number;
    fired: boolean;
  } | null>(null);
  const captureRef = useRef<number | null>(null);
  const flashTimer = useRef(0);
  const unwrapped = useRef(startAngle);

  const commit = useCallback((patch: Partial<RingState>) => {
    const next = { ...ringRef.current, ...patch };
    ringRef.current = next;
    setRing(next);
  }, []);

  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
  const hi =
    highlightedId === undefined
      ? ring.highlight
      : items.findIndex((it) => it.id === highlightedId);

  const rawX = (controlled && anchor ? anchor.x : ring.x) ?? vw / 2;
  const rawY = (controlled && anchor ? anchor.y : ring.y) ?? vh / 2;
  const resolvedRadius = radiusProp ?? (ring.coarse ? 120 : 104);
  const clampedAnchor =
    controlled && anchor ? clampCentre(rawX, rawY, resolvedRadius, vw, vh) : { x: rawX, y: rawY };

  const shown = {
    open: controlled ? !!openProp : ring.open,
    x: clampedAnchor.x,
    y: clampedAnchor.y,
    highlight: hi === -1 ? null : hi,
    mode: ring.mode,
    radius: resolvedRadius,
    flash: ring.flash,
  };

  const R = shown.radius;
  const c = R + PAD;
  const S = 2 * c;
  const midR = (innerRadius + R) / 2;
  const hubR = innerRadius - 6;
  const itemId = (i: number) => `${uid}-item-${i}`;
  const shownItem = shown.highlight !== null ? items[shown.highlight] : undefined;

  useLayoutEffect(() => {
    if (controlled) ringRef.current = { ...ringRef.current, open: !!openProp };
    live.current = {
      items,
      n,
      startAngle,
      deadZone,
      holdMs,
      openOn,
      haptics,
      controlled,
      openProp,
      onSelect,
      onOpenChange,
      radiusProp,
      geom: { open: shown.open, mode: shown.mode, x: shown.x, y: shown.y, radius: R, c },
    };
  });

  const rot = useMotionValue(startAngle);
  const rotSpring = useSpring(rot, ROTATE_SPRING);
  const rotation = reduce ? rot : rotSpring;

  useMotionValueEvent(rotation, 'change', (v) => {
    const el = wedgeRef.current;
    if (el) el.setAttribute('transform', `rotate(${v} ${live.current.geom.c} ${live.current.geom.c})`);
  });

  useLayoutEffect(() => {
    const el = wedgeRef.current;
    if (el) el.setAttribute('transform', `rotate(${rotation.get()} ${c} ${c})`);
  }, [shown.open, c, rotation]);

  const aim = useCallback(
    (h: number) => {
      const cur = unwrapped.current;
      const target = startAngle + h * step;
      const delta = ((((target - cur) % 360) + 540) % 360) - 180;
      unwrapped.current = cur + delta;
      rot.set(unwrapped.current);
    },
    [rot, startAngle, step]
  );

  useEffect(() => {
    if (shown.highlight !== null) aim(shown.highlight);
  }, [shown.highlight, aim]);

  const syncTether = () => {
    const el = tetherRef.current;
    if (!el) return;
    const g = live.current.geom;
    const pt = pointerRef.current;
    const hidden = !pt || !g.open;
    const dx = hidden ? 0 : pt.x - g.x;
    const dy = hidden ? 0 : pt.y - g.y;
    const d = Math.hypot(dx, dy);
    if (hidden || d < hubR) {
      el.setAttribute('x1', String(g.c));
      el.setAttribute('y1', String(g.c));
      el.setAttribute('x2', String(g.c));
      el.setAttribute('y2', String(g.c));
      return;
    }
    const ux = dx / d;
    const uy = dy / d;
    const end = Math.min(d, g.radius);
    el.setAttribute('x1', (g.c + ux * hubR).toFixed(2));
    el.setAttribute('y1', (g.c + uy * hubR).toFixed(2));
    el.setAttribute('x2', (g.c + ux * end).toFixed(2));
    el.setAttribute('y2', (g.c + uy * end).toFixed(2));
  };

  useLayoutEffect(() => {
    syncTether();
  }, [shown.open, shown.x, shown.y, R]);

  const releaseCapture = () => {
    const id = captureRef.current;
    captureRef.current = null;
    const el = rootRef.current;
    try {
      if (id !== null && el && el.hasPointerCapture?.(id)) el.releasePointerCapture(id);
    } catch {
      // ignore
    }
  };

  const closeRing = () => {
    if (!ringRef.current.open) return;
    holdRef.current = null;
    releaseCapture();
    commit({ open: false, flash: false });
    live.current.onOpenChange?.(false);
  };

  useLayoutEffect(() => {
    closeRef.current = closeRing;
  });

  const activate = (i: number) => {
    const item = live.current.items[i];
    if (!item || item.disabled) return;
    live.current.onSelect(item.id);
    closeRing();
  };

  const setHighlight = (h: number | null) => {
    if (ringRef.current.highlight === h) return;
    if (h !== null && live.current.haptics) navigator.vibrate?.(4);
    commit({ highlight: h });
  };

  const openRing = (mode: Mode, pos: { x: number; y: number } | null, highlight: number | null) => {
    const L = live.current;
    if (L.n === 0) return;
    const curW = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const curH = typeof window !== 'undefined' ? window.innerHeight : 800;
    const coarse = isCoarsePointer();
    const radius = L.radiusProp ?? (coarse ? 120 : 104);
    const at = clampCentre(pos?.x ?? curW / 2, pos?.y ?? curH / 2, radius, curW, curH);
    pointerRef.current = pos;
    const wasOpen = ringRef.current.open;
    commit({ open: true, x: at.x, y: at.y, highlight, mode, coarse, flash: false });
    if (!wasOpen) L.onOpenChange?.(true);
  };

  const fireHold = () => {
    const h = holdRef.current;
    if (!h) return;
    h.fired = true;
    h.timer = 0;
    captureRef.current = h.id;
    try {
      rootRef.current?.setPointerCapture(h.id);
    } catch {
      captureRef.current = null;
    }
    openRing('hold', { x: h.x, y: h.y }, null);
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    const L = live.current;
    if (ringRef.current.open || e.button !== 0 || L.n === 0) return;
    if (L.openOn !== 'hold' && L.openOn !== 'both') return;
    holdRef.current = {
      id: e.pointerId,
      timer: window.setTimeout(fireHold, L.holdMs),
      x0: e.clientX,
      y0: e.clientY,
      x: e.clientX,
      y: e.clientY,
      fired: false,
    };
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const pt = { x: e.clientX, y: e.clientY };
    const h = holdRef.current;
    if (h && !h.fired) {
      h.x = pt.x;
      h.y = pt.y;
      if (Math.hypot(pt.x - h.x0, pt.y - h.y0) > HOLD_CANCEL_PX) {
        window.clearTimeout(h.timer);
        holdRef.current = null;
      }
      return;
    }
    if (!ringRef.current.open || ringRef.current.flash) return;
    pointerRef.current = pt;
    const r = ringRef.current;
    const gx = r.x ?? vw / 2;
    const gy = r.y ?? vh / 2;
    setHighlight(indexAt(pt.x - gx, pt.y - gy, live.current.n, startAngle, deadZone));
    syncTether();
  };

  const onPointerUp = () => {
    const h = holdRef.current;
    if (h && !h.fired) {
      window.clearTimeout(h.timer);
      holdRef.current = null;
      return;
    }
    const r = ringRef.current;
    if (!r.open || r.mode !== 'hold' || r.flash) return;
    holdRef.current = null;
    releaseCapture();
    const idx = r.highlight;
    const item = idx !== null ? live.current.items[idx] : undefined;
    if (idx !== null && item && !item.disabled) {
      commit({ flash: true });
      flashTimer.current = window.setTimeout(() => {
        flashTimer.current = 0;
        activate(idx);
      }, FLASH_MS);
    } else {
      closeRing();
    }
  };

  const onPointerCancel = () => {
    const h = holdRef.current;
    if (h && !h.fired) {
      window.clearTimeout(h.timer);
      holdRef.current = null;
      return;
    }
    if (ringRef.current.open && ringRef.current.mode === 'hold') closeRing();
  };

  const onContextMenu = (e: ReactMouseEvent<HTMLDivElement>) => {
    const L = live.current;
    if (L.openOn !== 'contextmenu' && L.openOn !== 'both') return;
    e.preventDefault();
    e.stopPropagation();
    const pt = { x: e.clientX, y: e.clientY };
    if (ringRef.current.open) {
      commit({ x: pt.x, y: pt.y });
      pointerRef.current = pt;
      return;
    }
    openRing('sticky', pt, null);
  };

  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (!ringRef.current.open) return;
    const h = ringRef.current.highlight;
    switch (e.key) {
      case 'Escape':
        e.preventDefault();
        closeRing();
        return;
      case 'ArrowRight':
      case 'ArrowDown':
        e.preventDefault();
        setHighlight(h === null ? 0 : (h + 1) % n);
        return;
      case 'ArrowLeft':
      case 'ArrowUp':
        e.preventDefault();
        setHighlight(h === null ? n - 1 : (h - 1 + n) % n);
        return;
      case 'Enter':
      case ' ':
        e.preventDefault();
        if (h !== null) activate(h);
        return;
      default:
        break;
    }
  };

  const outsideActive = shown.open && (shown.mode === 'sticky' || shown.mode === 'keyboard');
  useEffect(() => {
    if (!outsideActive) return;
    const onDown = (e: PointerEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) closeRef.current();
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeRef.current();
    };
    const onDocMove = (e: PointerEvent) => {
      if (!live.current.controlled) return;
      const pt = { x: e.clientX, y: e.clientY };
      pointerRef.current = pt;
      const g = live.current.geom;
      const nextHi = indexAt(pt.x - g.x, pt.y - g.y, live.current.n, live.current.startAngle, live.current.deadZone);
      if (ringRef.current.highlight !== nextHi) {
        commit({ highlight: nextHi });
      }
      syncTether();
    };
    document.addEventListener('pointerdown', onDown, true);
    document.addEventListener('pointermove', onDocMove, true);
    window.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('pointerdown', onDown, true);
      document.removeEventListener('pointermove', onDocMove, true);
      window.removeEventListener('keydown', onEsc);
    };
  }, [outsideActive, commit]);

  useEffect(() => {
    const flash = flashTimer;
    const hold = holdRef;
    return () => {
      window.clearTimeout(flash.current);
      if (hold.current) window.clearTimeout(hold.current.timer);
    };
  }, []);

  const discBg = dark ? 'rgba(255, 255, 255, 0.085)' : 'rgba(239, 239, 235, 0.92)';
  const discBorder = dark ? p.border : p.borderStrong;
  const discShadow = dark
    ? 'var(--glass-shadow)'
    : '0 20px 44px -16px rgba(17,17,17,0.18), inset 0 1px 0 rgba(255,255,255,0.6)';
  const wedgeFill = hexToRgba(p.accent, shown.flash ? 0.3 : 0.16);
  const wedgeStroke = hexToRgba(p.accent, dark ? 0.55 : 0.6);
  const wedgeD = wedgePath(c, innerRadius + 4, R - 4, step, 2, midR);
  const hairPath = Array.from({ length: n }, (_, k) => {
    const a = startAngle - step / 2 + k * step;
    const [x1, y1] = polar(c, c, innerRadius, a);
    const [x2, y2] = polar(c, c, R, a);
    return `M${x1.toFixed(2)} ${y1.toFixed(2)}L${x2.toFixed(2)} ${y2.toFixed(2)}`;
  }).join('');

  let labelAnchor: 'start' | 'middle' | 'end' = 'middle';
  let labelX = c;
  let labelY = c;
  if (showLabels && shown.highlight !== null) {
    const theta = startAngle + shown.highlight * step;
    const cosT = Math.cos((theta * Math.PI) / 180);
    labelAnchor =
      Math.abs(cosT) < Math.sin((15 * Math.PI) / 180)
        ? 'middle'
        : cosT < 0
          ? 'end'
          : 'start';
    [labelX, labelY] = polar(c, c, R + 16, theta);
  }

  const ringStyle: CSSProperties = {
    position: 'fixed',
    left: shown.x - c,
    top: shown.y - c,
    width: S,
    height: S,
    zIndex: 75,
  };

  const hubHead = shownItem
    ? shownItem.label
    : shown.mode === 'hold'
      ? 'Flick to pick'
      : 'Esc to close';

  const portalRing = (
    <AnimatePresence>
      {shown.open && (
        <motion.div
          key="ring"
          ref={menuRef}
          role="menu"
          aria-label="Radial Quick Actions"
          tabIndex={-1}
          aria-activedescendant={shown.highlight !== null ? itemId(shown.highlight) : undefined}
          className="pointer-events-none outline-none"
          style={ringStyle}
          initial={{ opacity: 0, scale: reduce ? 1 : 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{
            opacity: 0,
            scale: reduce ? 1 : 0.95,
            transition: CLOSE_TRANSITION,
          }}
          transition={reduce ? CLOSE_TRANSITION : { scale: OPEN_SPRING, opacity: OPEN_FADE }}
        >
          <div
            className="absolute rounded-full border backdrop-blur-xl"
            style={{
              left: PAD,
              top: PAD,
              width: 2 * R,
              height: 2 * R,
              background: discBg,
              borderColor: discBorder,
              boxShadow: discShadow,
            }}
          />
          <svg
            aria-hidden="true"
            width={S}
            height={S}
            viewBox={`0 0 ${S} ${S}`}
            className="absolute left-0 top-0"
            style={{ overflow: 'visible' }}
          >
            <g ref={wedgeRef} style={{ opacity: shown.highlight === null ? 0 : 1 }}>
              <path d={wedgeD} fill={wedgeFill} stroke={wedgeStroke} strokeWidth={1} />
            </g>
            <path d={hairPath} stroke={p.hair} strokeWidth={1} fill="none" />
            <line ref={tetherRef} stroke={p.textFaint} strokeWidth={1} />
            {shownItem && (
              <motion.text
                key={shown.highlight ?? -1}
                x={labelX}
                y={labelY}
                textAnchor={labelAnchor}
                dominantBaseline="middle"
                fill={p.text}
                style={{ fontSize: 11, fontWeight: 600 }}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={CLOSE_TRANSITION}
              >
                {shownItem.label}
              </motion.text>
            )}
          </svg>
          <div
            className="absolute grid place-items-center rounded-full border"
            style={{
              left: c - hubR,
              top: c - hubR,
              width: 2 * hubR,
              height: 2 * hubR,
              background: p.surface,
              borderColor: p.border,
            }}
          >
            <div className="flex w-[64px] flex-col items-center text-center">
              <span
                className="block max-h-[26px] overflow-hidden font-mono text-[10px] uppercase leading-[12px] tracking-[0.06em]"
                style={{ color: p.text }}
              >
                {hubHead}
              </span>
            </div>
          </div>
          {items.map((item, i) => {
            const [ix, iy] = polar(c, c, midR, startAngle + i * step);
            const active = shown.highlight === i;
            return (
              <button
                key={item.id}
                id={itemId(i)}
                type="button"
                role="menuitem"
                tabIndex={-1}
                aria-label={item.label}
                onMouseEnter={() => setHighlight(i)}
                onClick={() => {
                  if (ringRef.current.mode === 'hold') return;
                  activate(i);
                }}
                className="pointer-events-auto absolute grid size-10 place-items-center rounded-full outline-none cursor-pointer"
                style={{
                  left: roundHalf(ix),
                  top: roundHalf(iy),
                  transform: 'translate(-50%,-50%)',
                  color: active ? p.accent : p.textMuted,
                  background: 'transparent',
                  border: 0,
                }}
              >
                <span
                  className="grid place-items-center [&_svg]:size-4 transition-transform duration-150"
                  style={{
                    transform: active ? 'scale(1.16)' : undefined,
                    opacity: item.disabled ? 0.3 : 1,
                  }}
                >
                  {item.icon}
                </span>
              </button>
            );
          })}
        </motion.div>
      )}
    </AnimatePresence>
  );

  return (
    <div
      ref={rootRef}
      data-tone={resolvedTone}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onContextMenu={onContextMenu}
      onKeyDown={onKeyDown}
      className={cn('relative select-none', className)}
      style={{ touchAction: shown.open ? 'none' : undefined }}
    >
      {children}
      {typeof document !== 'undefined' ? createPortal(portalRing, document.body) : portalRing}
    </div>
  );
}

export default RadialCommandRing;
