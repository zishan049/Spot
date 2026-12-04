import { flushSync } from 'react-dom';
import type { AppRoute } from '../stores/useAppStore';

export type RouteDirection = 'forward' | 'backward' | 'depth-in' | 'depth-out' | 'crossfade';

const ROUTE_ORDER: Record<AppRoute, number> = {
  home: 0,
  library: 1,
  playcards: 2,
  'song-space': 3,
  'smart-sort': 4,
  settings: 5,
  'track-details': 6,
};

let activeMorphSourceEl: HTMLElement | null = null;
let activeMorphTargetEl: HTMLElement | null = null;
let lastDrawerTriggerEl: HTMLElement | null = null;
let activeTransitionRunId = 0;

export function getRouteDirection(from: AppRoute, to: AppRoute): RouteDirection {
  if (from === to) return 'crossfade';
  if (to === 'track-details') return 'depth-in';
  if (from === 'track-details') return 'depth-out';
  const fromOrder = ROUTE_ORDER[from] ?? 0;
  const toOrder = ROUTE_ORDER[to] ?? 0;
  return toOrder > fromOrder ? 'forward' : 'backward';
}

export function isReducedMotionPreferred(): boolean {
  if (typeof document !== 'undefined') {
    if (document.documentElement.getAttribute('data-reduced-motion') === 'true') {
      return true;
    }
  }
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }
  return false;
}

function clearMorphNames(): void {
  if (activeMorphSourceEl) {
    activeMorphSourceEl.style.viewTransitionName = '';
    activeMorphSourceEl = null;
  }
  if (activeMorphTargetEl) {
    activeMorphTargetEl.style.viewTransitionName = '';
    activeMorphTargetEl = null;
  }
}

function findVisibleMorphElement(attr: 'data-morph-source' | 'data-morph-target', trackId: string): HTMLElement | null {
  if (typeof document === 'undefined') return null;
  const escaped = typeof CSS !== 'undefined' && typeof CSS.escape === 'function'
    ? CSS.escape(trackId)
    : trackId.replace(/"/g, '\\"');
  const candidates = document.querySelectorAll<HTMLElement>(`[${attr}="${escaped}"]`);
  if (candidates.length === 0) return null;

  const activeEl = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const focusedContainer = activeEl?.closest<HTMLElement>(`[${attr}="${escaped}"], [data-grid-track-id="${escaped}"]`);

  let fallback: HTMLElement | null = null;
  for (const el of candidates) {
    if (el.closest('[inert], [data-inactive="true"]')) continue;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) continue;
    if (focusedContainer && (el === focusedContainer || focusedContainer.contains(el))) {
      return el;
    }
    const inViewport =
      rect.bottom > 0 &&
      rect.top < (window.innerHeight || 800) &&
      rect.right > 0 &&
      rect.left < (window.innerWidth || 1280);
    if (inViewport) return el;
    if (!fallback) fallback = el;
  }
  return fallback;
}

function rescueAbandonedFocus(previousActive: HTMLElement | null, activeRoute?: AppRoute): void {
  if (typeof document === 'undefined') return;
  const currentActive = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const activeWasInsideHiddenPane = Boolean(
    currentActive?.closest('[inert], [data-inactive="true"]') ||
      previousActive?.closest('[inert], [data-inactive="true"]')
  );
  const focusLostToBody =
    !currentActive ||
    currentActive === document.body ||
    currentActive === document.documentElement ||
    !currentActive.isConnected;

  if (!activeWasInsideHiddenPane && !focusLostToBody) return;

  const paneSelector = activeRoute
    ? `.spot-route-pane[data-route-pane="${activeRoute}"]:not([data-inactive="true"])`
    : '.spot-route-pane:not([data-inactive="true"])';
  const targetPane = document.querySelector<HTMLElement>(paneSelector);
  if (targetPane) {
    targetPane.focus({ preventScroll: true });
  }
}

function captureDrawerTrigger(): void {
  if (typeof document === 'undefined') return;
  const activeEl = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  if (!activeEl || activeEl === document.body || activeEl === document.documentElement) return;
  if (activeEl.closest('.spot-details-drawer')) return;
  lastDrawerTriggerEl = activeEl;
}

function restoreFocusAfterDrawerClose(previousActive: HTMLElement | null): void {
  if (typeof document === 'undefined') return;
  const currentActive = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const wasInDrawer = Boolean(
    previousActive?.closest('.spot-details-drawer') || currentActive?.closest('.spot-details-drawer')
  );
  const focusLost =
    !currentActive ||
    currentActive === document.body ||
    currentActive === document.documentElement ||
    !currentActive.isConnected;

  if (!wasInDrawer && !focusLost) {
    lastDrawerTriggerEl = null;
    return;
  }

  const saved = lastDrawerTriggerEl;
  lastDrawerTriggerEl = null;
  if (saved && saved.isConnected && !saved.closest('[inert], [data-inactive="true"]')) {
    saved.focus({ preventScroll: true });
    return;
  }

  const fallbackToggle = document.querySelector<HTMLElement>(
    '[aria-label="Toggle Queue Drawer"], [aria-label="Open queue panel"], .spot-route-pane:not([data-inactive="true"])'
  );
  fallbackToggle?.focus({ preventScroll: true });
}

interface ViewTransitionOptions {
  morphTrackId?: string;
  targetRoute?: AppRoute;
  drawerAction?: 'open' | 'close';
  onFinish?: () => void;
}

type DocumentWithViewTransition = Document & {
  startViewTransition?: (
    arg:
      | (() => void | Promise<void>)
      | { update: () => void | Promise<void>; types?: string[] }
  ) => { finished: Promise<void> };
};

/**
 * Coordinates compositor View Transitions across SPA routes, Library sub-tabs,
 * and shared track-artwork morphs with clean reduced-motion and fallback paths.
 */
export function runViewTransition(
  types: string[],
  applyState: () => void,
  options?: ViewTransitionOptions
): void {
  const previousActive =
    typeof document !== 'undefined' && document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;

  const doc = typeof document !== 'undefined' ? (document as DocumentWithViewTransition) : null;
  const reduceMotion = isReducedMotionPreferred();

  if (options?.drawerAction === 'open') {
    captureDrawerTrigger();
  }

  const syncPostFocus = () => {
    if (options?.drawerAction === 'close') {
      restoreFocusAfterDrawerClose(previousActive);
    } else {
      rescueAbandonedFocus(previousActive, options?.targetRoute);
    }
  };

  if (!doc || typeof doc.startViewTransition !== 'function' || reduceMotion) {
    clearMorphNames();
    applyState();
    syncPostFocus();
    options?.onFinish?.();
    return;
  }

  const runId = ++activeTransitionRunId;
  clearMorphNames();

  if (options?.morphTrackId) {
    const sourceEl = findVisibleMorphElement('data-morph-source', options.morphTrackId);
    if (sourceEl) {
      sourceEl.style.viewTransitionName = 'spot-active-cover';
      activeMorphSourceEl = sourceEl;
    }
  }

  const update = () => {
    if (activeMorphSourceEl) {
      activeMorphSourceEl.style.viewTransitionName = '';
      activeMorphSourceEl = null;
    }

    try {
      flushSync(applyState);
    } catch {
      applyState();
    }

    if (options?.morphTrackId) {
      const targetEl = findVisibleMorphElement('data-morph-target', options.morphTrackId);
      if (targetEl) {
        targetEl.style.viewTransitionName = 'spot-active-cover';
        activeMorphTargetEl = targetEl;
      }
    }

    syncPostFocus();
  };

  try {
    const transition = doc.startViewTransition({
      update,
      types,
    });

    const finalize = () => {
      if (runId === activeTransitionRunId) {
        clearMorphNames();
      }
      options?.onFinish?.();
    };
    void transition.finished.then(finalize, finalize);
  } catch {
    clearMorphNames();
    applyState();
    syncPostFocus();
    options?.onFinish?.();
  }
}
