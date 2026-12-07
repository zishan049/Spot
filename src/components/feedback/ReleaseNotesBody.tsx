import React, { useMemo } from 'react';
import { normalizeReleaseNotesMarkdown } from '../../utils/releaseNotesFormat.mjs';

interface ReleaseNotesBodyProps {
  markdown: string | null | undefined;
  emptyText?: string;
  className?: string;
}

function hasControlChars(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) return true;
  }
  return false;
}

function getSafeHttpUrl(rawHref: string): string | null {
  let candidate = rawHref.trim();
  if (candidate.startsWith('<') && candidate.endsWith('>')) {
    candidate = candidate.slice(1, -1).trim();
  }
  if (!candidate || hasControlChars(candidate) || !/^https?:\/\//i.test(candidate)) {
    return null;
  }
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return candidate;
  } catch {
    return null;
  }
}

function parseMarkdownLink(
  text: string,
  start: number
): { label: string; href: string; end: number } | null {
  if (text[start] !== '[') return null;

  const closeBracket = text.indexOf(']', start + 1);
  if (closeBracket === -1 || closeBracket === start + 1) return null;

  const nextOpenBracket = text.indexOf('[', start + 1);
  if (nextOpenBracket !== -1 && nextOpenBracket < closeBracket) {
    return null;
  }

  if (text[closeBracket + 1] !== '(') return null;

  const urlStart = closeBracket + 2;
  let depth = 1;
  let i = urlStart;

  // Track balanced parentheses so URLs like javascript:alert(1) or Wikipedia links match in full.
  while (i < text.length && depth > 0) {
    if (text[i] === '(') {
      depth += 1;
    } else if (text[i] === ')') {
      depth -= 1;
      if (depth === 0) break;
    }
    i += 1;
  }

  if (depth !== 0) return null;

  const href = text.slice(urlStart, i);
  if (!href.trim()) return null;

  return {
    label: text.slice(start + 1, closeBracket),
    href,
    end: i + 1,
  };
}

function renderInline(text: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  let plainBuffer = '';
  let idx = 0;
  let i = 0;

  const flushPlain = () => {
    if (plainBuffer) {
      nodes.push(plainBuffer);
      plainBuffer = '';
    }
  };

  while (i < text.length) {
    if (text.startsWith('**', i)) {
      const close = text.indexOf('**', i + 2);
      if (close > i + 2 && !text.slice(i + 2, close).includes('*')) {
        flushPlain();
        nodes.push(
          <strong key={`${keyPrefix}-${idx++}`} className="font-semibold text-[var(--text-primary)]">
            {text.slice(i + 2, close)}
          </strong>
        );
        i = close + 2;
        continue;
      }
    } else if (text[i] === '*') {
      const close = text.indexOf('*', i + 1);
      if (close > i + 1 && text[close + 1] !== '*') {
        flushPlain();
        nodes.push(
          <em key={`${keyPrefix}-${idx++}`} className="italic text-[var(--text-primary)]/90">
            {text.slice(i + 1, close)}
          </em>
        );
        i = close + 1;
        continue;
      }
    } else if (text[i] === '`') {
      const close = text.indexOf('`', i + 1);
      if (close > i + 1) {
        flushPlain();
        nodes.push(
          <code
            key={`${keyPrefix}-${idx++}`}
            className="font-mono-tech text-[10px] bg-[var(--bg-surface)] px-1.5 py-0.5 rounded border border-[var(--border-subtle)] text-[var(--text-primary)]"
          >
            {text.slice(i + 1, close)}
          </code>
        );
        i = close + 1;
        continue;
      }
    } else if (text[i] === '[') {
      const link = parseMarkdownLink(text, i);
      if (link) {
        const safeHref = getSafeHttpUrl(link.href);
        if (safeHref) {
          flushPlain();
          nodes.push(
            <a
              key={`${keyPrefix}-${idx++}`}
              href={safeHref}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[var(--accent)] underline underline-offset-2 hover:text-[var(--accent-hover)]"
            >
              {link.label}
            </a>
          );
        } else {
          plainBuffer += link.label;
        }
        i = link.end;
        continue;
      }
    }

    plainBuffer += text[i];
    i += 1;
  }

  flushPlain();
  return nodes;
}

export const ReleaseNotesBody: React.FC<ReleaseNotesBodyProps> = ({
  markdown,
  emptyText = 'No release notes provided.',
  className = '',
}) => {
  const normalized = useMemo(() => normalizeReleaseNotesMarkdown(markdown), [markdown]);

  if (!normalized) {
    return <p className={`text-xs text-[var(--text-muted)] italic ${className}`}>{emptyText}</p>;
  }

  const lines = normalized.split('\n');
  const blocks: React.ReactNode[] = [];
  let listItems: { ordered: boolean; items: React.ReactNode[] } | null = null;
  let i = 0;

  const parsePipeCells = (rowLine: string): string[] =>
    rowLine
      .slice(1, -1)
      .split('|')
      .map((cell) => cell.trim());

  const flushList = () => {
    if (!listItems) return;
    const key = `list-${blocks.length}`;
    if (listItems.ordered) {
      blocks.push(
        <ol
          key={key}
          className="list-decimal pl-4 space-y-1.5 text-xs text-[var(--text-secondary)]"
        >
          {listItems.items.map((item, idx) => (
            <li key={`${key}-${idx}`} className="leading-relaxed">
              {item}
            </li>
          ))}
        </ol>
      );
    } else {
      blocks.push(
        <ul
          key={key}
          className="list-disc pl-4 space-y-1.5 text-xs text-[var(--text-secondary)] marker:text-[var(--accent)]"
        >
          {listItems.items.map((item, idx) => (
            <li key={`${key}-${idx}`} className="leading-relaxed">
              {item}
            </li>
          ))}
        </ul>
      );
    }
    listItems = null;
  };

  while (i < lines.length) {
    const line = lines[i];
    const lineTrimmed = line.trim();

    if (!lineTrimmed) {
      flushList();
      i += 1;
      continue;
    }

    // Fenced code blocks (` ```lang ... ``` `)
    if (lineTrimmed.startsWith('```')) {
      flushList();
      const lang = lineTrimmed.slice(3).trim();
      const codeLines: string[] = [];
      let j = i + 1;
      while (j < lines.length && !lines[j].trim().startsWith('```')) {
        codeLines.push(lines[j]);
        j += 1;
      }
      blocks.push(
        <pre
          key={`code-${i}`}
          role="region"
          aria-label={lang ? `${lang} code block` : 'Code block'}
          tabIndex={0}
          className="rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-[11px] font-mono-tech text-[var(--text-primary)] overflow-x-auto"
        >
          <code>{codeLines.join('\n')}</code>
        </pre>
      );
      i = j < lines.length ? j + 1 : j;
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(lineTrimmed)) {
      flushList();
      blocks.push(<hr key={`hr-${i}`} className="border-[var(--border-subtle)] my-2.5" />);
      i += 1;
      continue;
    }

    // Headings (#, ##, ###)
    const headingMatch = /^(#{1,3})\s+(.+)$/.exec(lineTrimmed);
    if (headingMatch) {
      flushList();
      const level = headingMatch[1].length;
      const content = renderInline(headingMatch[2], `h-${i}`);
      if (level === 1) {
        blocks.push(
          <h3
            key={`h-${i}`}
            className="font-display text-sm font-bold text-[var(--text-primary)] tracking-tight pt-1"
          >
            {content}
          </h3>
        );
      } else if (level === 2) {
        blocks.push(
          <h4
            key={`h-${i}`}
            className="text-[11px] font-bold uppercase tracking-wider text-[var(--accent)] pt-2 pb-1 border-b border-[var(--border-subtle)]/70"
          >
            {content}
          </h4>
        );
      } else {
        blocks.push(
          <h5 key={`h-${i}`} className="text-xs font-semibold text-[var(--text-primary)] pt-1.5">
            {content}
          </h5>
        );
      }
      i += 1;
      continue;
    }

    // Blockquote
    if (lineTrimmed.startsWith('> ')) {
      flushList();
      blocks.push(
        <blockquote
          key={`bq-${i}`}
          className="border-l-2 border-[var(--accent)]/60 pl-2.5 text-xs text-[var(--text-secondary)] italic"
        >
          {renderInline(lineTrimmed.slice(2), `bq-${i}`)}
        </blockquote>
      );
      i += 1;
      continue;
    }

    // Unordered list
    const ulMatch = /^[-*•]\s+(.+)$/.exec(lineTrimmed);
    if (ulMatch) {
      if (listItems && listItems.ordered) {
        flushList();
      }
      if (!listItems) {
        listItems = { ordered: false, items: [] };
      }
      listItems.items.push(renderInline(ulMatch[1], `ul-${i}`));
      i += 1;
      continue;
    }

    // Ordered list
    const olMatch = /^\d+\.\s+(.+)$/.exec(lineTrimmed);
    if (olMatch) {
      if (listItems && !listItems.ordered) {
        flushList();
      }
      if (!listItems) {
        listItems = { ordered: true, items: [] };
      }
      listItems.items.push(renderInline(olMatch[1], `ol-${i}`));
      i += 1;
      continue;
    }

    // Semantic Responsive Table (consumes header + separator + body rows)
    if (lineTrimmed.startsWith('|') && lineTrimmed.endsWith('|')) {
      flushList();
      const rawTableLines: string[] = [];
      let j = i;
      while (j < lines.length) {
        const candidate = lines[j].trim();
        if (candidate.startsWith('|') && candidate.endsWith('|')) {
          rawTableLines.push(candidate);
          j += 1;
        } else {
          break;
        }
      }

      const dataRows = rawTableLines.filter((r) => !/^\|[\s|:-]+\|$/.test(r));
      if (dataRows.length > 0) {
        const [headerRow, ...bodyRows] = dataRows;
        const headers = parsePipeCells(headerRow);
        const tableKey = `tbl-${i}`;

        blocks.push(
          <div
            key={tableKey}
            tabIndex={0}
            role="region"
            aria-label="Release notes details table"
            className="spot-release-table-wrapper"
          >
            <table>
              <thead>
                <tr>
                  {headers.map((header, ci) => (
                    <th key={ci} scope="col">
                      {renderInline(header, `${tableKey}-th-${ci}`)}
                    </th>
                  ))}
                </tr>
              </thead>
              {bodyRows.length > 0 && (
                <tbody>
                  {bodyRows.map((rowLine, ri) => {
                    const cells = parsePipeCells(rowLine);
                    return (
                      <tr key={ri}>
                        {cells.map((cell, ci) =>
                          ci === 0 ? (
                            <th key={ci} scope="row">
                              {renderInline(cell, `${tableKey}-r${ri}-c${ci}`)}
                            </th>
                          ) : (
                            <td key={ci} data-col-label={headers[ci] ?? ''}>
                              {renderInline(cell, `${tableKey}-r${ri}-c${ci}`)}
                            </td>
                          )
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              )}
            </table>
          </div>
        );
      }
      i = j;
      continue;
    }

    // Paragraph
    flushList();
    blocks.push(
      <p key={`p-${i}`} className="text-xs leading-relaxed text-[var(--text-secondary)]">
        {renderInline(lineTrimmed, `p-${i}`)}
      </p>
    );
    i += 1;
  }

  flushList();

  return (
    <article aria-label="Release notes" className={`space-y-2.5 ${className}`}>
      {blocks}
    </article>
  );
};
