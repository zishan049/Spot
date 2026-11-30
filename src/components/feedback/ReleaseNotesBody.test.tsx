import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ReleaseNotesBody } from './ReleaseNotesBody';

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
});
