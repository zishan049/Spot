import React, { isValidElement, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import './BranchedMenu.css';

export interface BranchedMenuChild {
  value: string;
  label: string;
  icon?: ReactNode | IconSvgElement;
  badge?: string | number;
  disabled?: boolean;
}

export interface BranchedMenuItem {
  label: string;
  value?: string;
  icon?: ReactNode | IconSvgElement;
  children?: BranchedMenuChild[];
}

export interface BranchedMenuProps {
  items: BranchedMenuItem[];
  defaultOpen?: number | number[];
  value?: string;
  defaultActive?: string;
  onSelect?: (value: string, item: BranchedMenuChild | BranchedMenuItem) => void;
  onToggle?: (index: number, open: boolean) => void;
  color?: string;
  accentColor?: string;
  lineColor?: string;
  width?: number;
  rowHeight?: number;
  indent?: number;
  trunk?: number;
  radius?: number;
  lineWidth?: number;
  fontSize?: number;
  drawDuration?: number;
  foldDuration?: number;
  className?: string;
  onItemContextMenu?: (child: BranchedMenuChild, e: React.MouseEvent<HTMLButtonElement>) => void;
  onItemPointerDown?: (child: BranchedMenuChild, e: React.PointerEvent<HTMLButtonElement>) => void;
  onItemPointerMove?: (child: BranchedMenuChild, e: React.PointerEvent<HTMLButtonElement>) => void;
  onItemPointerUp?: (child: BranchedMenuChild, e: React.PointerEvent<HTMLButtonElement>) => void;
  onItemPointerCancel?: (child: BranchedMenuChild, e: React.PointerEvent<HTMLButtonElement>) => void;
  renderItemAccessory?: (child: BranchedMenuChild) => ReactNode;
}

const PAD = 4;
const MARK = 16;

const renderIcon = (icon: ReactNode | IconSvgElement) =>
  isValidElement(icon) ? icon : <HugeiconsIcon icon={icon as IconSvgElement} size={15} strokeWidth={1.8} />;

const toSet = (open: number | number[]) => new Set(Array.isArray(open) ? open : open >= 0 ? [open] : []);

export const BranchedMenu: React.FC<BranchedMenuProps> = ({
  items,
  defaultOpen = 0,
  value: valueProp,
  defaultActive = '',
  onSelect,
  onToggle,
  color = 'var(--text-primary)',
  accentColor = 'var(--accent)',
  lineColor = 'var(--border-default)',
  width = 240,
  rowHeight = 34,
  indent = 34,
  trunk = 12,
  radius = 9,
  lineWidth = 1.5,
  fontSize = 13,
  drawDuration = 360,
  foldDuration = 260,
  className = '',
  onItemContextMenu,
  onItemPointerDown,
  onItemPointerMove,
  onItemPointerUp,
  onItemPointerCancel,
  renderItemAccessory,
}) => {
  const [open, setOpen] = useState<Set<number>>(() => toSet(defaultOpen));
  const [internalActive, setInternalActive] = useState(() => {
    if (defaultActive) return defaultActive;
    const first = items.find((it, i) => it.children && toSet(defaultOpen).has(i));
    return first?.children?.[0]?.value ?? '';
  });

  const active = valueProp !== undefined ? valueProp : internalActive;

  const navRef = useRef<HTMLElement>(null);
  const heads = useRef<(HTMLButtonElement | null)[]>([]);
  const markerRef = useRef<HTMLSpanElement>(null);
  const latest = useRef<{ onSelect?: BranchedMenuProps['onSelect']; onToggle?: BranchedMenuProps['onToggle'] }>({});
  latest.current = { onSelect, onToggle };

  const activeSection = items.findIndex((it) => it.children?.some((kid) => kid.value === active));
  const markerShown = activeSection >= 0 && open.has(activeSection);

  useLayoutEffect(() => {
    const place = (glide: boolean) => {
      const m = markerRef.current;
      const el = heads.current[activeSection];
      if (!m) return;
      const on = markerShown && el;
      if (!glide) m.style.transition = 'none';
      if (on) m.style.top = `${el.offsetTop + (el.offsetHeight - MARK) / 2}px`;
      m.toggleAttribute('data-on', Boolean(on));
      if (!glide) {
        void m.offsetHeight;
        m.style.transition = '';
      }
    };
    place(true);
    let first = true;
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(() => {
      if (first) {
        first = false;
        return;
      }
      place(false);
    });
    if (navRef.current) ro.observe(navRef.current);
    return () => ro.disconnect();
  }, [activeSection, markerShown, items, fontSize, rowHeight]);

  const select = (val: string, item: BranchedMenuChild | BranchedMenuItem) => {
    if (valueProp === undefined) setInternalActive(val);
    latest.current.onSelect?.(val, item);
  };

  const toggle = (i: number) => {
    setOpen((prev) => {
      const next = new Set(prev);
      const isOpen = !next.has(i);
      if (isOpen) next.add(i);
      else next.delete(i);
      latest.current.onToggle?.(i, isOpen);
      return next;
    });
  };

  const r = Math.min(radius, rowHeight / 2 - 2);
  const endX = indent - 8;
  const rowY = (k: number) => PAD + k * rowHeight + rowHeight / 2;
  const branch = (k: number) => `M ${trunk} ${rowY(k) - r} A ${r} ${r} 0 0 0 ${trunk + r} ${rowY(k)} H ${endX}`;
  const reach = (k: number) => `M ${trunk} 0 V ${rowY(k) - r} A ${r} ${r} 0 0 0 ${trunk + r} ${rowY(k)} H ${endX}`;
  const length = (k: number) => rowY(k) - r + (Math.PI * r) / 2 + (endX - trunk - r);

  return (
    <nav
      ref={navRef}
      aria-label="Branched sections"
      className={`branched-menu${className ? ` ${className}` : ''}`}
      style={
        {
          '--bm-w': `${width}px`,
          '--bm-ink': color,
          '--bm-accent': accentColor,
          '--bm-line': lineColor,
          '--bm-font': `${fontSize}px`,
          '--bm-row': `${rowHeight}px`,
          '--bm-indent': `${indent}px`,
          '--bm-line-w': lineWidth,
          '--bm-draw': `${drawDuration}ms`,
          '--bm-fold': `${foldDuration}ms`,
        } as CSSProperties
      }
    >
      <span ref={markerRef} className="branched-menu__marker" aria-hidden="true" />
      {items.map((item, i) => {
        const kids = item.children;
        const isOpen = kids ? open.has(i) : false;
        const leafValue = item.value ?? item.label;
        const leafActive = !kids && leafValue === active;
        const sectionHasActive = Boolean(kids?.some((k) => k.value === active));
        const bodyH = kids ? PAD * 2 + kids.length * rowHeight : 0;

        return (
          <div key={item.value ?? item.label} className="branched-menu__section" data-open={isOpen ? '' : undefined}>
            <button
              ref={(el) => {
                heads.current[i] = el;
              }}
              type="button"
              className="branched-menu__head"
              aria-expanded={kids ? isOpen : undefined}
              aria-current={leafActive || sectionHasActive ? 'page' : undefined}
              data-active={leafActive || sectionHasActive ? '' : undefined}
              onClick={() => (kids ? toggle(i) : select(leafValue, item))}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                {item.icon ? <span className="branched-menu__icon">{renderIcon(item.icon)}</span> : null}
                <span>{item.label}</span>
              </span>
              {kids && (
                <ChevronDown
                  className={`w-3.5 h-3.5 text-[var(--text-muted)] transition-transform duration-200 ${
                    isOpen ? 'rotate-180 text-[var(--text-primary)]' : ''
                  }`}
                />
              )}
            </button>
            {kids ? (
              <div className="branched-menu__body">
                <div className="branched-menu__fold">
                  <div className="branched-menu__tree" style={{ height: bodyH }}>
                    <svg className="branched-menu__lines" width={indent} height={bodyH} aria-hidden="true">
                      <path className="branched-menu__base" d={`M ${trunk} 0 V ${rowY(kids.length - 1) - r}`} />
                      {kids.map((kid, k) => (
                        <path key={kid.value} className="branched-menu__base" d={branch(k)} />
                      ))}
                      {kids.map((kid, k) => (
                        <path
                          key={kid.value}
                          className="branched-menu__reach"
                          d={reach(k)}
                          style={{
                            strokeDasharray: length(k),
                            strokeDashoffset: kid.value === active ? 0 : length(k),
                          }}
                        />
                      ))}
                    </svg>
                    {kids.map((kid) => (
                      <div key={kid.value} className="branched-menu__item-wrap">
                        <button
                          type="button"
                          className="branched-menu__item"
                          aria-current={kid.value === active ? 'page' : undefined}
                          aria-disabled={kid.disabled ? 'true' : undefined}
                          data-active={kid.value === active ? '' : undefined}
                          data-disabled={kid.disabled ? '' : undefined}
                          tabIndex={isOpen ? 0 : -1}
                          onClick={() => {
                            if (!kid.disabled) select(kid.value, kid);
                          }}
                          onContextMenu={
                            onItemContextMenu ? (e) => onItemContextMenu(kid, e) : undefined
                          }
                          onPointerDown={
                            onItemPointerDown ? (e) => onItemPointerDown(kid, e) : undefined
                          }
                          onPointerMove={
                            onItemPointerMove ? (e) => onItemPointerMove(kid, e) : undefined
                          }
                          onPointerUp={onItemPointerUp ? (e) => onItemPointerUp(kid, e) : undefined}
                          onPointerCancel={
                            onItemPointerCancel ? (e) => onItemPointerCancel(kid, e) : undefined
                          }
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            {kid.icon ? (
                              <span className="branched-menu__icon" aria-hidden="true">
                                {renderIcon(kid.icon)}
                              </span>
                            ) : null}
                            <span className="branched-menu__label">{kid.label}</span>
                          </span>
                          {kid.badge !== undefined && (
                            <span className="branched-menu__badge">{kid.badge}</span>
                          )}
                        </button>
                        {renderItemAccessory && (
                          <div className="branched-menu__accessory">
                            {renderItemAccessory(kid)}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        );
      })}
    </nav>
  );
};

export default BranchedMenu;
