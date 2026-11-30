import React from 'react';

interface ReleaseNotesBodyProps {
  markdown: string | null | undefined;
  emptyText?: string;
  className?: string;
}

function renderInline(text: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const tokenRegex = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    const token = match[0];
    const key = `${keyPrefix}-${idx++}`;

    if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong key={key} className="font-semibold text-[var(--text-primary)]">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push(
        <em key={key} className="italic text-[var(--text-primary)]/90">
          {token.slice(1, -1)}
        </em>
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code
          key={key}
          className="font-mono-tech text-[10px] bg-[var(--bg-surface)] px-1.5 py-0.5 rounded border border-[var(--border-subtle)] text-[var(--text-primary)]"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('[')) {
      const linkMatch = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(token);
      if (linkMatch) {
        const [, label, href] = linkMatch;
        const isSafeUrl = /^https?:\/\//i.test(href);
        if (isSafeUrl) {
          nodes.push(
            <a
              key={key}
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[var(--accent)] underline underline-offset-2 hover:text-[var(--accent-hover)]"
            >
              {label}
            </a>
          );
        } else {
          nodes.push(label);
        }
      } else {
        nodes.push(token);
      }
    }

    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

export const ReleaseNotesBody: React.FC<ReleaseNotesBodyProps> = ({
  markdown,
  emptyText = 'No release notes provided.',
  className = '',
}) => {
  const trimmed = markdown?.trim();
  if (!trimmed) {
    return <p className={`text-xs text-[var(--text-muted)] italic ${className}`}>{emptyText}</p>;
  }

  const lines = trimmed.split(/\r?\n/);
  const blocks: React.ReactNode[] = [];
  let listItems: { ordered: boolean; items: React.ReactNode[] } | null = null;
  let i = 0;

  const flushList = () => {
    if (!listItems) return;
    const key = `list-${blocks.length}`;
    if (listItems.ordered) {
      blocks.push(
        <ol key={key} className="list-decimal pl-4 space-y-1 text-xs text-[var(--text-secondary)]">
          {listItems.items.map((item, idx) => (
            <li key={`${key}-${idx}`} className="leading-relaxed">
              {item}
            </li>
          ))}
        </ol>
      );
    } else {
      blocks.push(
        <ul key={key} className="list-disc pl-4 space-y-1 text-xs text-[var(--text-secondary)]">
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

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(lineTrimmed)) {
      flushList();
      blocks.push(<hr key={`hr-${i}`} className="border-[var(--border-subtle)] my-2" />);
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
          <h3 key={`h-${i}`} className="text-sm font-bold text-[var(--text-primary)] pt-1">
            {content}
          </h3>
        );
      } else if (level === 2) {
        blocks.push(
          <h4 key={`h-${i}`} className="text-xs font-bold text-[var(--text-primary)] pt-1">
            {content}
          </h4>
        );
      } else {
        blocks.push(
          <h5 key={`h-${i}`} className="text-xs font-semibold text-[var(--text-primary)] pt-0.5">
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

    // Table rows (render cleanly as monospace lines if present in releaseBody)
    if (lineTrimmed.startsWith('|') && lineTrimmed.endsWith('|')) {
      flushList();
      const isSeparator = /^\|[\s|:-]+\|$/.test(lineTrimmed);
      if (!isSeparator) {
        blocks.push(
          <div key={`tbl-${i}`} className="font-mono-tech text-[11px] text-[var(--text-secondary)]">
            {renderInline(lineTrimmed.slice(1, -1).replace(/\s*\|\s*/g, '  ·  '), `tbl-${i}`)}
          </div>
        );
      }
      i += 1;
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

  return <div className={`space-y-2 ${className}`}>{blocks}</div>;
};
