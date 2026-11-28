import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Search } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import './GlideSelect.css';

export interface GlideSelectOption<T extends string = string> {
  value: T;
  label: string;
  hint?: string;
}

interface GlideSelectProps<T extends string = string> {
  options: GlideSelectOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel?: string;
  placeholder?: string;
  className?: string;
  menuClassName?: string;
  size?: 'xs' | 'sm' | 'md';
  disabled?: boolean;
  searchable?: boolean;
  searchPlaceholder?: string;
  align?: 'left' | 'right';
}

interface MenuPosition {
  top?: number;
  bottom?: number;
  left: number;
  minWidth: number;
  maxWidth: number;
  maxHeight: number;
  flipUp: boolean;
}

export function GlideSelect<T extends string = string>({
  options,
  value,
  onChange,
  ariaLabel,
  placeholder = 'Select…',
  className = '',
  menuClassName = '',
  size = 'sm',
  disabled = false,
  searchable = false,
  searchPlaceholder = 'Filter options…',
  align = 'left',
}: GlideSelectProps<T>) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [menuPos, setMenuPos] = useState<MenuPosition | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const computePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const margin = 10;

    const spaceBelow = vh - rect.bottom - margin;
    const spaceAbove = rect.top - margin;
    const flipUp = spaceBelow < 200 && spaceAbove > spaceBelow;
    const maxHeight = Math.max(120, Math.min(280, flipUp ? spaceAbove - 6 : spaceBelow - 6));

    const minWidth = Math.min(vw - margin * 2, Math.max(rect.width, 190));
    const maxWidth = Math.min(340, vw - margin * 2);

    let left = align === 'right' ? rect.right - minWidth : rect.left;
    if (left + minWidth > vw - margin) {
      left = Math.max(margin, vw - margin - minWidth);
    }
    if (left < margin) {
      left = margin;
    }

    setMenuPos({
      top: flipUp ? undefined : rect.bottom + 6,
      bottom: flipUp ? vh - rect.top + 6 : undefined,
      left,
      minWidth,
      maxWidth,
      maxHeight,
      flipUp,
    });
  }, [align]);

  useEffect(() => {
    if (!open) {
      setQuery('');
      return;
    }
    computePosition();

    if (searchable) {
      window.requestAnimationFrame(() => searchInputRef.current?.focus());
    }

    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        rootRef.current &&
        !rootRef.current.contains(target) &&
        (!menuRef.current || !menuRef.current.contains(target))
      ) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    const handleViewportChange = (e: Event) => {
      if (e.type === 'scroll' && menuRef.current?.contains(e.target as Node)) {
        return;
      }
      computePosition();
    };

    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    window.addEventListener('resize', handleViewportChange);
    window.addEventListener('scroll', handleViewportChange, true);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
      window.removeEventListener('resize', handleViewportChange);
      window.removeEventListener('scroll', handleViewportChange, true);
    };
  }, [open, searchable, computePosition]);

  const filteredOptions = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return options;
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(trimmed) ||
        opt.value.toLowerCase().includes(trimmed) ||
        (opt.hint && opt.hint.toLowerCase().includes(trimmed))
    );
  }, [options, query]);

  const selected = options.find((o) => o.value === value);

  const menuContent = (
    <AnimatePresence>
      {open && menuPos && (
        <motion.div
          ref={menuRef}
          initial={{ opacity: 0, y: menuPos.flipUp ? 6 : -6, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: menuPos.flipUp ? 6 : -6, scale: 0.97 }}
          transition={{ type: 'spring', stiffness: 480, damping: 32 }}
          style={{
            position: 'fixed',
            top: menuPos.top,
            bottom: menuPos.bottom,
            left: menuPos.left,
            minWidth: menuPos.minWidth,
            maxWidth: menuPos.maxWidth,
            zIndex: 90,
          }}
          className={`spot-glide-menu ${menuClassName}`.trim()}
        >
          {searchable && options.length > 6 && (
            <div className="spot-glide-search-wrap">
              <Search className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={searchPlaceholder}
                aria-label="Filter dropdown options"
                className="spot-glide-search-input"
              />
            </div>
          )}

          <ul
            role="listbox"
            aria-label={ariaLabel}
            style={{ maxHeight: menuPos.maxHeight }}
            className="spot-glide-list"
          >
            {filteredOptions.length === 0 ? (
              <li className="px-3 py-2 text-xs text-[var(--text-muted)]">No matching options</li>
            ) : (
              filteredOptions.map((opt) => {
                const isSelected = opt.value === value;
                return (
                  <li key={opt.value} role="option" aria-selected={isSelected}>
                    <button
                      type="button"
                      onClick={() => {
                        onChange(opt.value);
                        setOpen(false);
                      }}
                      className={`spot-glide-option ${isSelected ? 'is-selected' : ''}`}
                    >
                      <span className="truncate">{opt.label}</span>
                      <span className="inline-flex items-center gap-1.5 shrink-0">
                        {opt.hint && (
                          <span className="text-[10px] font-mono-tech text-[var(--text-muted)]">
                            {opt.hint}
                          </span>
                        )}
                        {isSelected && <Check className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />}
                      </span>
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </motion.div>
      )}
    </AnimatePresence>
  );

  return (
    <div ref={rootRef} className={`spot-glide-select ${className}`.trim()}>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          if (!disabled) setOpen((o) => !o);
        }}
        className={`spot-glide-trigger spot-glide-size-${size} ${
          open ? 'is-open' : ''
        } ${disabled ? 'is-disabled' : ''}`.trim()}
      >
        <span className="truncate">{selected ? selected.label : placeholder}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 shrink-0 text-[var(--text-secondary)] transition-transform duration-150 ${
            open ? 'rotate-180 text-[var(--accent)]' : ''
          }`}
        />
      </button>

      {typeof document !== 'undefined' ? createPortal(menuContent, document.body) : menuContent}
    </div>
  );
}
