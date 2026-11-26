import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import {
  AppLoadingScreen,
  BOOT_SETTLE_DELAY_MS,
  BOOT_SPLASH_DURATION_MS,
} from './AppLoadingScreen';
import { useSettingsStore } from '../../stores/useSettingsStore';

const CANONICAL_WAVE_RIGHT = 'M 387.6 180 A 152 152 0 0 1 387.6 332';
const CANONICAL_WAVE_LEFT = 'M 124.4 332 A 152 152 0 0 1 124.4 180';
const CANONICAL_S_TOP = 'M 309.7 143 A 62 62 0 1 0 215.4 220.9';
const CANONICAL_S_BOTTOM = 'M 296.6 291.1 A 62 62 0 1 1 202.3 369';

describe('AppLoadingScreen', () => {
  beforeEach(() => {
    useSettingsStore.setState((s) => ({
      ...s,
      settings: {
        ...s.settings,
        theme: 'music',
        reducedMotion: false,
      },
    }));
  });

  it('renders 8-act App_icon.md SVG with single-lens glass frame, blur-free vignette scrim, and view-box origins', () => {
    expect(BOOT_SPLASH_DURATION_MS).toBe(5000);
    expect(BOOT_SETTLE_DELAY_MS).toBe(4150);

    const { container, rerender } = render(<AppLoadingScreen />);

    const splash = screen.getByTestId('app-loading-screen');
    expect(splash).toHaveAttribute('data-theme-mode', 'music');
    expect(splash).toHaveAttribute('role', 'status');
    expect(splash.textContent?.trim()).toBe('');

    // Verify backdrop thaw layer, blur-free vignette scrim, single glass frame, specular sweep, and top drag bar
    expect(screen.getByTestId('splash-opaque-backdrop')).toBeInTheDocument();

    const scrim = screen.getByTestId('splash-scrim');
    expect(scrim.style.backdropFilter || '').toBe('');
    expect(scrim.getAttribute('style') ?? '').not.toContain('blur(');
    expect(scrim.style.background).toContain('radial-gradient');
    expect(scrim.style.willChange).toBe('transform, opacity');

    const glassFrame = screen.getByTestId('splash-glass-frame');
    expect(glassFrame).toHaveClass('spot-splash-glass');
    expect(glassFrame.style.willChange).toBe('transform, opacity');
    expect(screen.getByTestId('splash-specular-sweep')).toBeInTheDocument();

    const dragRegion = container.querySelector('[data-tauri-drag-region]');
    expect(dragRegion).toBeInTheDocument();

    // Verify strict App_icon.md geometry (including clipped echo wave duplicates)
    const svgs = container.querySelectorAll('svg');
    expect(svgs).toHaveLength(1);
    expect((svgs[0] as SVGSVGElement).style.willChange).toBe('transform, opacity');

    const clipCircle = container.querySelector('svg clipPath circle');
    expect(clipCircle).toHaveAttribute('cx', '256');
    expect(clipCircle).toHaveAttribute('cy', '256');
    expect(clipCircle).toHaveAttribute('r', '240');

    const allCircles = Array.from(container.querySelectorAll('svg circle')).map((el) =>
      el.getAttribute('r')
    );
    expect(allCircles).toEqual(['240', '240', '24']);

    const pathStrings = Array.from(container.querySelectorAll('svg path')).map((el) =>
      el.getAttribute('d')
    );
    const allowedPaths = new Set([
      CANONICAL_WAVE_RIGHT,
      CANONICAL_WAVE_LEFT,
      CANONICAL_S_TOP,
      CANONICAL_S_BOTTOM,
    ]);
    expect(pathStrings.length).toBe(6);
    for (const d of pathStrings) {
      expect(allowedPaths.has(d ?? '')).toBe(true);
    }

    // Verify every animated node centers scaling/rotation on 256px 256px (not Framer's 50% 50% default)
    const animatedSvgNodes = container.querySelectorAll('svg path, svg g[style], svg > circle');
    animatedSvgNodes.forEach((node) => {
      const style = (node as SVGElement).style;
      expect(style.transformOrigin).toMatch(/^256px 256px(?:\s+0)?$/);
      expect(style.transformBox).toBe('view-box');
    });

    // Studio light theme check
    rerender(<AppLoadingScreen themeOverride="studio" />);
    expect(screen.getByTestId('app-loading-screen')).toHaveAttribute('data-theme-mode', 'studio');
    expect(screen.getByTestId('splash-glass-frame')).toHaveAttribute('data-theme-mode', 'studio');
  });

  it('skips Acts 1-8 and displays static canonical SVG inside .spot-splash-glass without scrim blur when reducedMotion is true', () => {
    useSettingsStore.setState((s) => ({
      ...s,
      settings: {
        ...s.settings,
        theme: 'music',
        reducedMotion: true,
      },
    }));

    const { container } = render(<AppLoadingScreen />);

    const splash = screen.getByTestId('app-loading-screen');
    expect(splash).toHaveAttribute('data-reduced-motion', 'true');
    expect(screen.queryByTestId('splash-opaque-backdrop')).not.toBeInTheDocument();
    expect(screen.queryByTestId('splash-scrim')).not.toBeInTheDocument();
    expect(screen.queryByTestId('splash-specular-sweep')).not.toBeInTheDocument();
    expect(screen.getByTestId('splash-glass-frame')).toHaveAttribute('data-reduced-motion', 'true');

    // Only canonical 2 circles (r=240, r=24) + clipPath (r=240) and 4 canonical paths (no echo paths)
    const paths = Array.from(container.querySelectorAll('svg path')).map((el) =>
      el.getAttribute('d')
    );
    expect(paths).toEqual([
      CANONICAL_WAVE_RIGHT,
      CANONICAL_WAVE_LEFT,
      CANONICAL_S_TOP,
      CANONICAL_S_BOTTOM,
    ]);
  });
});
