import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ReleaseNotesBody } from './ReleaseNotesBody';
import {
  buildGitHubReleaseBody,
  normalizeReleaseNotesMarkdown,
} from '../../utils/releaseNotesFormat.mjs';

describe('ReleaseNotesBody', () => {
  it('renders empty state when markdown is null or blank', () => {
    const { rerender } = render(<ReleaseNotesBody markdown={null} />);
    expect(screen.getByText('No release notes provided.')).toBeInTheDocument();

    rerender(<ReleaseNotesBody markdown="   " emptyText="Nothing yet." />);
    expect(screen.getByText('Nothing yet.')).toBeInTheDocument();
  });

  it('renders headings, lists, inline formatting, and safe external links', () => {
    const md = [
      '## Spot v0.2.0',
      '### Highlights',
      '- **Gapless playback** with `symphonia`',
      '- See [Changelog](https://github.com/zishan049/Spot/releases)',
      '> Offline-first local music player',
    ].join('\n');

    render(<ReleaseNotesBody markdown={md} />);

    expect(screen.getByText('Spot v0.2.0').tagName).toBe('H4');
    expect(screen.getByText('Highlights').tagName).toBe('H5');
    expect(screen.getByText('Gapless playback').tagName).toBe('STRONG');
    expect(screen.getByText('symphonia').tagName).toBe('CODE');

    const link = screen.getByRole('link', { name: 'Changelog' });
    expect(link).toHaveAttribute('href', 'https://github.com/zishan049/Spot/releases');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');

    expect(screen.getByText('Offline-first local music player').tagName).toBe('BLOCKQUOTE');
  });

  it('strips unsafe non-http links', () => {
    render(<ReleaseNotesBody markdown="Click [here](javascript:alert(1)) safely." />);
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.getByText(/Click here safely\./)).toBeInTheDocument();
  });

  it('strips unsafe links with nested parentheses, angle brackets, and non-http schemes', () => {
    const md =
      'Click [one](javascript:(() => alert(1))()), [two](<javascript:alert(2)>), [three](data:text/html,hi), and [four](//evil.com/path) safely.';
    render(<ReleaseNotesBody markdown={md} />);
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.getByText('Click one, two, three, and four safely.')).toBeInTheDocument();
  });

  it('preserves valid https links containing balanced parentheses', () => {
    render(
      <ReleaseNotesBody markdown="See (details in [Spot (audio)](https://en.wikipedia.org/wiki/Spot_(software)))." />
    );
    const link = screen.getByRole('link', { name: 'Spot (audio)' });
    expect(link).toHaveAttribute('href', 'https://en.wikipedia.org/wiki/Spot_(software)');
    expect(link.closest('p')?.textContent).toBe('See (details in Spot (audio)).');
  });

  it('does not let literal brackets or unclosed parentheses break subsequent links', () => {
    render(
      <ReleaseNotesBody markdown="[v1.0] See [Release](https://github.com/zishan049/Spot/releases) and [broken](https://example.com/(unclosed" />
    );
    const link = screen.getByRole('link', { name: 'Release' });
    expect(link).toHaveAttribute('href', 'https://github.com/zishan049/Spot/releases');
    expect(screen.getAllByRole('link')).toHaveLength(1);
  });

  it('structures flattened single-line pasted Markdown into headings, paragraphs, and lists', () => {
    const flattened =
      "# Spot v0.1.4 Performance, navigation polish, quick track favoriting, full app profile reset, and launch-screen auto-updates. ## Highlights - **Artwork-First Library Gridview**: Rebuilt Library Grid tiles with `@tanstack/react-virtual` row virtualization and zero `backdrop-filter` overhead during scrolling. - **Instant Navbar Highlight**: Cached visited routes cleanly. ## Fixes - Fixed `AnimatedHeart` spring animation crash. - Kept SQLite metadata/artwork caches smart-synced across rescans and profile resets.";

    const { container } = render(<ReleaseNotesBody markdown={flattened} />);

    expect(screen.getByRole('heading', { level: 3, name: 'Spot v0.1.4' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 4, name: 'Highlights' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 4, name: 'Fixes' })).toBeInTheDocument();

    expect(
      screen.getByText(
        'Performance, navigation polish, quick track favoriting, full app profile reset, and launch-screen auto-updates.'
      ).tagName
    ).toBe('P');

    const lists = container.querySelectorAll('ul');
    expect(lists).toHaveLength(2);
    expect(within(lists[0]).getAllByRole('listitem')).toHaveLength(2);
    expect(within(lists[1]).getAllByRole('listitem')).toHaveLength(2);
    expect(screen.getByText('Artwork-First Library Gridview').tagName).toBe('STRONG');
    expect(screen.getByText('@tanstack/react-virtual').tagName).toBe('CODE');
  });

  it('unescapes literal \\n sequences and renders flattened tables as semantic responsive tables', () => {
    const escapedAndTable =
      '## Highlights\\n- Fast `symphonia` playback\\n### Installation | Platform | File | |----------|------| | Windows | `Spot_x64-setup.exe` | | Linux | `.AppImage` |';

    render(<ReleaseNotesBody markdown={escapedAndTable} />);

    expect(screen.getByRole('heading', { level: 4, name: 'Highlights' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 5, name: 'Installation' })).toBeInTheDocument();

    const tableRegion = screen.getByRole('region', { name: 'Release notes details table' });
    expect(tableRegion).toHaveAttribute('tabindex', '0');
    const table = within(tableRegion).getByRole('table');
    expect(within(table).getByRole('columnheader', { name: 'Platform' })).toBeInTheDocument();
    expect(within(table).getByRole('columnheader', { name: 'File' })).toBeInTheDocument();
    expect(within(table).getByRole('rowheader', { name: 'Windows' })).toBeInTheDocument();
    const cell = within(table).getByText('Spot_x64-setup.exe').closest('td');
    expect(cell).toHaveAttribute('data-col-label', 'File');
  });

  it('builds structured GitHub Release Markdown from flattened workflow_dispatch input without duplicating title', () => {
    const flattenedInput =
      '# Spot v0.1.4 Crisp summary here. ## Highlights - **Feature One**: Fast scrolling. ## Fixes - Fixed bug one. - Fixed bug two.';
    const output = buildGitHubReleaseBody('v0.1.4', flattenedInput);

    expect(output).toContain("## What's New in Spot v0.1.4\n\nCrisp summary here.");
    expect(output).not.toContain('# Spot v0.1.4');
    expect(output).toContain('## Highlights\n\n- **Feature One**: Fast scrolling.');
    expect(output).toContain('## Fixes\n\n- Fixed bug one.\n- Fixed bug two.');
    expect(output).toContain('> In-app updates: **Settings → Updates → Check for Updates**');

    // Does not split plain compound hyphenated words like off-line or theme titles
    expect(normalizeReleaseNotesMarkdown('Theme 01 - Spot Music stays off-line.')).toBe(
      'Theme 01 - Spot Music stays off-line.'
    );
  });
});
