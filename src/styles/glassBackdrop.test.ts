// @vitest-environment node
import tailwindcss from '@tailwindcss/vite';
import { build } from 'vite';
import { describe, expect, it } from 'vitest';

const GLASS_SELECTORS = [
  '.glass-card',
  '.spot-splash-glass',
  '.glass-panel',
  '.glass-player',
  '.glass-pill',
  '.glass-btn',
  '.fuse-button',
] as const;

function extractRuleBody(css: string, selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = css.match(new RegExp(`${escaped}\\s*\\{([^}]*)\\}`));
  return match?.[1] ?? '';
}

describe('production CSS glass backdrop-filter preservation', () => {
  it('retains unprefixed backdrop-filter and -webkit-backdrop-filter in production build', async () => {
    const result = await build({
      configFile: false,
      plugins: [tailwindcss()],
      logLevel: 'silent',
      build: {
        write: false,
        emptyOutDir: false,
        rollupOptions: {
          input: [
            'src/index.css',
            'src/components/ui/FuseButton.css',
            'src/components/ui/RubberSegment.css',
          ],
        },
      },
    });

    const outputs = Array.isArray(result) ? result : 'output' in result ? [result] : [];
    const bundledCss = outputs
      .flatMap((bundle) => bundle.output)
      .filter(
        (asset): asset is Extract<typeof asset, { type: 'asset' }> =>
          asset.type === 'asset' && asset.fileName.endsWith('.css')
      )
      .map((asset) => String(asset.source))
      .join('\n');

    expect(bundledCss.length).toBeGreaterThan(0);

    for (const selector of GLASS_SELECTORS) {
      const ruleBody = extractRuleBody(bundledCss, selector);
      expect(ruleBody, `${selector} rule missing from built CSS`).not.toBe('');
      expect(ruleBody, `${selector} missing unprefixed backdrop-filter`).toMatch(
        /(?:^|;)\s*backdrop-filter\s*:/
      );
      expect(ruleBody, `${selector} missing -webkit-backdrop-filter`).toMatch(
        /-webkit-backdrop-filter\s*:/
      );
    }

    const drawerTabsRule = extractRuleBody(bundledCss, '.spot-rubber-segment.right-drawer-tabs');
    expect(drawerTabsRule).toMatch(/flex-wrap\s*:\s*nowrap/);
  }, 30000);
});
