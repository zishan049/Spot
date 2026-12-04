import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getRouteDirection, runViewTransition } from './viewTransitions';

describe('viewTransitions', () => {
  const originalStartViewTransition = (
    document as Document & { startViewTransition?: unknown }
  ).startViewTransition;
  const originalMatchMedia = window.matchMedia;

  beforeEach(() => {
    document.documentElement.removeAttribute('data-reduced-motion');
    document.body.innerHTML = '';
    window.matchMedia = vi.fn().mockImplementation(() => ({
      matches: false,
      media: '(prefers-reduced-motion: reduce)',
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
  });

  afterEach(() => {
    (document as Document & { startViewTransition?: unknown }).startViewTransition =
      originalStartViewTransition;
    window.matchMedia = originalMatchMedia;
    document.body.innerHTML = '';
  });

  it('computes directional navigation semantics across navbar order and track details depth', () => {
    expect(getRouteDirection('home', 'library')).toBe('forward');
    expect(getRouteDirection('library', 'settings')).toBe('forward');
    expect(getRouteDirection('settings', 'home')).toBe('backward');
    expect(getRouteDirection('library', 'home')).toBe('backward');
    expect(getRouteDirection('library', 'track-details')).toBe('depth-in');
    expect(getRouteDirection('track-details', 'library')).toBe('depth-out');
    expect(getRouteDirection('home', 'home')).toBe('crossfade');
  });

  it('falls back to immediate DOM update and focus rescue when reduced motion is enabled', () => {
    document.documentElement.setAttribute('data-reduced-motion', 'true');
    const mockVt = vi.fn();
    (document as Document & { startViewTransition?: unknown }).startViewTransition = mockVt;

    document.body.innerHTML = `
      <div class="spot-route-pane" data-route-pane="home" tabindex="-1"><button id="btn">Go</button></div>
      <div class="spot-route-pane" data-route-pane="library" data-inactive="true" inert tabindex="-1">Lib</div>
    `;
    const btn = document.getElementById('btn') as HTMLButtonElement;
    btn.focus();

    runViewTransition(
      ['route-switch', 'forward'],
      () => {
        const homePane = document.querySelector('[data-route-pane="home"]') as HTMLElement;
        const libPane = document.querySelector('[data-route-pane="library"]') as HTMLElement;
        homePane.setAttribute('data-inactive', 'true');
        homePane.setAttribute('inert', '');
        libPane.removeAttribute('data-inactive');
        libPane.removeAttribute('inert');
      },
      { targetRoute: 'library' }
    );

    expect(mockVt).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(document.querySelector('[data-route-pane="library"]'));
  });

  it('passes transition types, swaps shared cover view-transition-name cleanly, and cleans up after finish', async () => {
    let resolveFinished!: () => void;
    const finished = new Promise<void>((resolve) => {
      resolveFinished = resolve;
    });

    const capturedSourceNameDuringOld = { value: '' };
    const startMock = vi.fn(
      (arg: { update: () => void; types?: string[] }) => {
        capturedSourceNameDuringOld.value = (
          document.querySelector('[data-morph-source="t-1"]') as HTMLElement
        ).style.viewTransitionName;
        arg.update();
        return {
          finished,
          ready: Promise.resolve(),
          updateCallbackDone: Promise.resolve(),
          skipTransition: vi.fn(),
          types: new Set(arg.types ?? []),
        };
      }
    );
    (document as Document & { startViewTransition?: unknown }).startViewTransition = startMock;

    document.body.innerHTML = `
      <div class="spot-route-pane" data-route-pane="library" tabindex="-1">
        <div data-morph-source="t-1" style="width: 180px; height: 180px;">Source</div>
      </div>
    `;
    const source = document.querySelector('[data-morph-source="t-1"]') as HTMLElement;
    vi.spyOn(source, 'getBoundingClientRect').mockReturnValue({
      width: 180,
      height: 180,
      top: 40,
      left: 40,
      bottom: 220,
      right: 220,
      x: 40,
      y: 40,
      toJSON: () => ({}),
    });

    const onFinish = vi.fn();
    runViewTransition(
      ['inspect-track'],
      () => {
        const target = document.createElement('div');
        target.setAttribute('data-morph-target', 't-1');
        target.style.width = '300px';
        target.style.height = '300px';
        vi.spyOn(target, 'getBoundingClientRect').mockReturnValue({
          width: 300,
          height: 300,
          top: 80,
          left: 880,
          bottom: 380,
          right: 1180,
          x: 880,
          y: 80,
          toJSON: () => ({}),
        });
        document.body.appendChild(target);
      },
      { morphTrackId: 't-1', onFinish }
    );

    expect(startMock).toHaveBeenCalledTimes(1);
    expect(startMock.mock.calls[0][0].types).toEqual(['inspect-track']);
    expect(capturedSourceNameDuringOld.value).toBe('spot-active-cover');
    expect(source.style.viewTransitionName).toBe('');

    const target = document.querySelector('[data-morph-target="t-1"]') as HTMLElement;
    expect(target.style.viewTransitionName).toBe('spot-active-cover');

    resolveFinished();
    await Promise.resolve();
    await Promise.resolve();

    expect(target.style.viewTransitionName).toBe('');
    expect(onFinish).toHaveBeenCalledTimes(1);
  });

  it('captures the drawer trigger on open and restores focus back to it when closing from inside the drawer', () => {
    document.body.innerHTML = `
      <button id="drawer-toggle">Toggle Queue</button>
      <div class="spot-route-pane" data-route-pane="home" tabindex="-1">Home</div>
    `;
    const toggleBtn = document.getElementById('drawer-toggle') as HTMLButtonElement;
    toggleBtn.focus();

    runViewTransition(
      ['drawer-open'],
      () => {
        const drawer = document.createElement('div');
        drawer.className = 'spot-details-drawer';
        drawer.innerHTML = '<button id="drawer-close">Close</button>';
        document.body.appendChild(drawer);
      },
      { drawerAction: 'open' }
    );

    const closeBtn = document.getElementById('drawer-close') as HTMLButtonElement;
    closeBtn.focus();
    expect(document.activeElement).toBe(closeBtn);

    runViewTransition(
      ['drawer-close'],
      () => {
        document.querySelector('.spot-details-drawer')?.remove();
      },
      { drawerAction: 'close' }
    );

    expect(document.activeElement).toBe(toggleBtn);
  });
});
