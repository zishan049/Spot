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
});
