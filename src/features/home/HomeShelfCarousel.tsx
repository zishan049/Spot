import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface HomeShelfCarouselProps {
  title: string;
  count?: number;
  subtitle?: string;
  headerActions?: React.ReactNode;
  itemCount: number;
  reducedMotion?: boolean;
  children: React.ReactNode;
}

/**
 * Accessible horizontal scroll-snap shelf with DOM-ordered prev/next buttons,
 * focus redirection when edge buttons disable, and settled-scroll live announcements.
 */
export const HomeShelfCarousel: React.FC<HomeShelfCarouselProps> = ({
  title,
  count,
  subtitle,
  headerActions,
  itemCount,
  reducedMotion = false,
  children,
}) => {
  const headingId = useId();
  const trackRef = useRef<HTMLUListElement>(null);
  const prevBtnRef = useRef<HTMLButtonElement>(null);
  const nextBtnRef = useRef<HTMLButtonElement>(null);
  const userInteractedRef = useRef(false);
  const lastClickedEdgeRef = useRef<'prev' | 'next' | null>(null);
  const lastAnnouncementRef = useRef('');

  const [hasOverflow, setHasOverflow] = useState(false);
  const [canScrollPrev, setCanScrollPrev] = useState(false);
  const [canScrollNext, setCanScrollNext] = useState(false);
  const [liveAnnouncement, setLiveAnnouncement] = useState('');

  const syncScrollBounds = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    const overflowing = maxScroll > 6;
    const nextPrev = overflowing && el.scrollLeft > 4;
    const nextNext = overflowing && el.scrollLeft < maxScroll - 4;

    setHasOverflow(overflowing);
    setCanScrollPrev(nextPrev);
    setCanScrollNext(nextNext);

    if (
      lastClickedEdgeRef.current === 'prev' &&
      !nextPrev &&
      nextNext &&
      typeof document !== 'undefined' &&
      document.activeElement === prevBtnRef.current
    ) {
      lastClickedEdgeRef.current = null;
      nextBtnRef.current?.focus({ preventScroll: true });
    } else if (
      lastClickedEdgeRef.current === 'next' &&
      !nextNext &&
      nextPrev &&
      typeof document !== 'undefined' &&
      document.activeElement === nextBtnRef.current
    ) {
      lastClickedEdgeRef.current = null;
      prevBtnRef.current?.focus({ preventScroll: true });
    }
  }, []);

  const announceVisibleRange = useCallback(() => {
    if (!userInteractedRef.current) return;
    const el = trackRef.current;
    if (!el || itemCount === 0) return;

    const items = Array.from(el.children) as HTMLElement[];
    if (items.length === 0) return;

    const viewStart = el.scrollLeft;
    const viewEnd = viewStart + el.clientWidth;
    let firstVisible = 1;
    let lastVisible = items.length;
    let foundFirst = false;

    for (let i = 0; i < items.length; i++) {
      const itemStart = items[i].offsetLeft;
      const itemEnd = itemStart + items[i].offsetWidth;
      if (itemEnd > viewStart + 8 && itemStart < viewEnd - 8) {
        if (!foundFirst) {
          firstVisible = i + 1;
          foundFirst = true;
        }
        lastVisible = i + 1;
      }
    }

    const msg =
      firstVisible === lastVisible
        ? `Showing item ${firstVisible} of ${itemCount} in ${title}`
        : `Showing items ${firstVisible} to ${lastVisible} of ${itemCount} in ${title}`;
    if (msg !== lastAnnouncementRef.current) {
      lastAnnouncementRef.current = msg;
      setLiveAnnouncement(msg);
    }
  }, [itemCount, title]);

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;

    syncScrollBounds();

    let rafId = 0;
    let settleTimer: number | undefined;
    const hasScrollEnd = 'onscrollend' in el;

    const handleScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(() => {
          rafId = 0;
          syncScrollBounds();
        });
      }
      if (!hasScrollEnd) {
        if (settleTimer !== undefined) window.clearTimeout(settleTimer);
        settleTimer = window.setTimeout(() => {
          syncScrollBounds();
          announceVisibleRange();
        }, 150);
      }
    };

    const handleScrollEnd = () => {
      syncScrollBounds();
      announceVisibleRange();
    };

    const markUserScroll = () => {
      userInteractedRef.current = true;
    };

    el.addEventListener('scroll', handleScroll, { passive: true });
    el.addEventListener('pointerdown', markUserScroll, { passive: true });
    el.addEventListener('wheel', markUserScroll, { passive: true });
    if (hasScrollEnd) {
      el.addEventListener('scrollend', handleScrollEnd);
    }

    let ro: ResizeObserver | undefined;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => {
        syncScrollBounds();
      });
      ro.observe(el);
    }

    return () => {
      el.removeEventListener('scroll', handleScroll);
      el.removeEventListener('pointerdown', markUserScroll);
      el.removeEventListener('wheel', markUserScroll);
      if (hasScrollEnd) {
        el.removeEventListener('scrollend', handleScrollEnd);
      }
      if (rafId) window.cancelAnimationFrame(rafId);
      if (settleTimer !== undefined) window.clearTimeout(settleTimer);
      ro?.disconnect();
    };
  }, [itemCount, syncScrollBounds, announceVisibleRange]);

  const scrollByDirection = (dir: -1 | 1) => {
    const el = trackRef.current;
    if (!el) return;
    userInteractedRef.current = true;
    lastClickedEdgeRef.current = dir < 0 ? 'prev' : 'next';

    const step = Math.max(220, Math.round(el.clientWidth * 0.78)) * dir;
    if (typeof el.scrollBy === 'function') {
      el.scrollBy({
        left: step,
        behavior: reducedMotion ? 'auto' : 'smooth',
      });
    } else {
      el.scrollLeft += step;
    }

    window.setTimeout(syncScrollBounds, reducedMotion ? 16 : 220);
  };

  return (
    <section
      aria-roledescription="carousel"
      aria-labelledby={headingId}
      className="space-y-2.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-baseline gap-2.5 min-w-0">
          <h2 id={headingId} className="font-display text-lg sm:text-xl font-bold tracking-tight">
            {title}
          </h2>
          {typeof count === 'number' && (
            <span className="text-xs font-mono-tech text-[var(--text-muted)] tabular-nums">
              {count}
            </span>
          )}
          {subtitle && (
            <span className="hidden sm:inline text-xs text-[var(--text-secondary)] truncate">
              {subtitle}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {headerActions}
          {hasOverflow && (
            <div className="flex items-center gap-1">
              <button
                ref={prevBtnRef}
                type="button"
                disabled={!canScrollPrev}
                onClick={() => scrollByDirection(-1)}
                aria-label={`Previous ${title}`}
                className="spot-home-nav-btn"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                ref={nextBtnRef}
                type="button"
                disabled={!canScrollNext}
                onClick={() => scrollByDirection(1)}
                aria-label={`Next ${title}`}
                className="spot-home-nav-btn"
              >
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      </div>

      <p className="visually-hidden" role="status" aria-live="polite">
        {liveAnnouncement}
      </p>

      <ul
        ref={trackRef}
        data-count={itemCount}
        aria-label={title}
        className="spot-home-shelf-track"
      >
        {children}
      </ul>
    </section>
  );
};
