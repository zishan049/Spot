/**
 * Restructures release notes pasted into single-line inputs (such as GitHub Actions
 * `workflow_dispatch` inputs) back into clean, structured Markdown blocks without
 * breaking inline code spans, link URLs, or normal multi-line documents.
 */

/**
 * Finds the matching closing backtick on the same line, or -1 if unclosed.
 * @param {string} text
 * @param {number} start
 * @returns {number}
 */
function findClosingBacktick(text, start) {
  return text.indexOf('`', start + 1);
}

/**
 * Finds the end index (exclusive) of a Markdown link `[label](url)` starting at `start`,
 * or -1 if not a complete link.
 * @param {string} text
 * @param {number} start
 * @returns {number}
 */
function findMarkdownLinkEnd(text, start) {
  const closeBracket = text.indexOf(']', start + 1);
  if (closeBracket === -1 || text[closeBracket + 1] !== '(') return -1;
  let depth = 1;
  let i = closeBracket + 2;
  while (i < text.length && depth > 0) {
    if (text[i] === '(') depth += 1;
    else if (text[i] === ')') depth -= 1;
    i += 1;
  }
  return depth === 0 ? i : -1;
}

/**
 * Splits a flattened Markdown table chunk into individual table lines using the
 * separator row (`|---|---|`) column count when present, or closing-to-opening `| |` boundaries.
 * @param {string} segment
 * @returns {string[]}
 */
function splitFlattenedTableRows(segment) {
  const sepMatch = /\|(?:\s*:?-{2,}:?\s*\|)+/.exec(segment);
  if (sepMatch) {
    const colPipes = (sepMatch[0].match(/\|/g) ?? []).length;
    if (colPipes >= 2) {
      const rows = [];
      let rowStart = segment.indexOf('|');
      let pipesInRow = 0;
      for (let i = rowStart; i < segment.length; i += 1) {
        if (segment[i] === '|') {
          pipesInRow += 1;
          if (pipesInRow === colPipes) {
            rows.push(segment.slice(rowStart, i + 1).trim());
            pipesInRow = 0;
            const nextPipe = segment.indexOf('|', i + 1);
            if (nextPipe === -1) {
              const trailing = segment.slice(i + 1).trim();
              if (trailing) rows.push(trailing);
              break;
            }
            const between = segment.slice(i + 1, nextPipe).trim();
            if (between) rows.push(between);
            rowStart = nextPipe;
            i = nextPipe - 1;
          }
        }
      }
      if (rows.length > 0) return rows;
    }
  }
  return [segment];
}

/**
 * Splits a single flattened line into structured Markdown lines while respecting
 * inline code spans and link URLs.
 * @param {string} line
 * @returns {string}
 */
function restructureSingleLine(line) {
  let out = '';
  let i = 0;
  let atLineStart = true;
  let inHeading = false;
  let inTable = false;

  const emitBreak = (doubleBreak = false) => {
    out = out.replace(/[ \t]+$/, '');
    if (!out) return;
    if (doubleBreak) {
      if (!out.endsWith('\n\n')) {
        out += out.endsWith('\n') ? '\n' : '\n\n';
      }
    } else if (!out.endsWith('\n')) {
      out += '\n';
    }
    atLineStart = true;
    inHeading = false;
    inTable = false;
  };

  while (i < line.length) {
    const ch = line[i];

    // Preserve inline code spans verbatim
    if (ch === '`') {
      const close = findClosingBacktick(line, i);
      if (close !== -1) {
        out += line.slice(i, close + 1);
        i = close + 1;
        atLineStart = false;
        continue;
      }
    }

    // Preserve `[label](url)` link targets verbatim
    if (ch === '[') {
      const end = findMarkdownLinkEnd(line, i);
      if (end !== -1) {
        out += line.slice(i, end);
        i = end;
        atLineStart = false;
        continue;
      }
    }

    if (atLineStart && ch === '|') {
      inTable = true;
    }

    // Check leading heading `# Spot v0.1.4 Intro sentence` -> split title from intro
    if (atLineStart && ch === '#') {
      const headVerMatch = /^(#{1,3}\s+(?:Spot\s+)?v?\d+\.\d+\.\d+(?:[-+][\w.]+)?)(?=\s+\S)/.exec(
        line.slice(i)
      );
      if (headVerMatch) {
        out += headVerMatch[1];
        i += headVerMatch[1].length;
        while (i < line.length && line[i] === ' ') i += 1;
        emitBreak(true);
        continue;
      }
      const headWhatMatch = /^(#{1,3}\s+What's New in Spot(?:\s+v?[\w.-]+)?)(?=\s+\S)/.exec(
        line.slice(i)
      );
      if (headWhatMatch) {
        out += headWhatMatch[1];
        i += headWhatMatch[1].length;
        while (i < line.length && line[i] === ' ') i += 1;
        emitBreak(true);
        continue;
      }
      inHeading = true;
    }

    // Inside a heading line, split cleanly before inline bullets, rules, blockquotes, tables, or subheadings
    if (inHeading && ch === ' ') {
      const rest = line.slice(i).replace(/^[ \t]+/, '');
      if (
        /^#{1,3}\s+\S/.test(rest) ||
        /^[-*•]\s+\S/.test(rest) ||
        /^\d+\.\s+\S/.test(rest) ||
        /^>\s+\S/.test(rest) ||
        /^---(?=\s|$)/.test(rest) ||
        /^\|.*\|/.test(rest)
      ) {
        while (i < line.length && line[i] === ' ') i += 1;
        emitBreak(true);
        continue;
      }
    }

    // Mid-line breaks at whitespace boundaries outside headings
    if ((ch === ' ' || ch === '\t') && !atLineStart) {
      const nextIdx = i + 1 + (line.slice(i + 1).match(/^[ \t]*/) ?? [''])[0].length;
      const rest = line.slice(nextIdx);
      const prevTrimmed = out.replace(/[ \t]+$/, '');
      const prevChar = prevTrimmed[prevTrimmed.length - 1] ?? '';

      // 1. Mid-line Markdown headings (`## Highlights`, `### Installation`)
      if (/^#{1,3}\s+\S/.test(rest)) {
        i = nextIdx;
        emitBreak(true);
        continue;
      }

      // 2. Horizontal divider (` --- `) outside table syntax
      if (!inTable && /^---(?:\s+|$)/.test(rest)) {
        i = nextIdx + 3;
        emitBreak(true);
        out += '---';
        while (i < line.length && (line[i] === ' ' || line[i] === '\t')) i += 1;
        if (i < line.length) {
          emitBreak(true);
        }
        continue;
      }

      // 3. Flattened Markdown table starting mid-line (only when not already inside a table)
      if (
        !inTable &&
        /^\|(?:[^|\n]+\|)+\s*\|(?:\s*:?-{2,}:?\s*\|)+/.test(rest)
      ) {
        i = nextIdx;
        emitBreak(true);
        inTable = true;
        continue;
      }

      // 4. Blockquote starting after punctuation, divider, or closing table pipe
      if (
        /^>\s+\S/.test(rest) &&
        (prevChar === '.' ||
          prevChar === '!' ||
          prevChar === '?' ||
          prevChar === '|' ||
          prevTrimmed.endsWith('---'))
      ) {
        i = nextIdx;
        emitBreak(true);
        continue;
      }

      if (!inTable) {
        // 5. Bullet item with bold lead-in (` - **Label**`)
        if (/^[-*•]\s+\*\*[^*]+\*\*/.test(rest)) {
          i = nextIdx;
          emitBreak(false);
          continue;
        }

        // 6. Bullet or numbered item following sentence punctuation or colon
        if (
          (prevChar === '.' ||
            prevChar === '!' ||
            prevChar === '?' ||
            prevChar === ':') &&
          (/^[-*•]\s+(?=[A-Z0-9`[*_~"])/.test(rest) ||
            /^\d+\.\s+(?=[A-Z*`[_"])/.test(rest))
        ) {
          i = nextIdx;
          emitBreak(false);
          continue;
        }
      }
    }

    out += ch;
    if (ch === '\n') {
      atLineStart = true;
      inHeading = false;
      inTable = false;
    } else if (ch !== ' ' && ch !== '\t') {
      atLineStart = false;
    }
    i += 1;
  }

  // Split any flattened table rows cleanly onto dedicated lines
  return out
    .split('\n')
    .flatMap((seg) => {
      const trimmedSeg = seg.trim();
      if (trimmedSeg.startsWith('|') && trimmedSeg.includes('|')) {
        return splitFlattenedTableRows(trimmedSeg);
      }
      return [seg];
    })
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Normalizes multi-line or flattened single-line release notes Markdown into cleanly
 * structured line-delimited Markdown.
 * @param {string | null | undefined} raw
 * @returns {string}
 */
export function normalizeReleaseNotesMarkdown(raw) {
  if (!raw || typeof raw !== 'string') return '';
  let text = raw.replace(/\r\n?/g, '\n').trim();
  if (!text) return '';

  // Support explicit `\n` escapes when users enter escaped newlines in single-line inputs
  if (!text.includes('\n') && /\\r\\n|\\n/.test(text)) {
    text = text.replace(/\\r\\n|\\n/g, '\n');
  }

  const rawLines = text.split('\n');
  const resultLines = [];
  let inCodeFence = false;

  for (const rawLine of rawLines) {
    const trimmed = rawLine.trim();
    if (trimmed.startsWith('```')) {
      inCodeFence = !inCodeFence;
      resultLines.push(rawLine);
      continue;
    }
    if (inCodeFence) {
      resultLines.push(rawLine);
      continue;
    }
    resultLines.push(restructureSingleLine(rawLine));
  }

  return resultLines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

/**
 * Builds the complete GitHub Release body markdown for `.github/workflows/desktop-release.yml`,
 * restoring structured headings/lists from flattened workflow_dispatch `release_notes`.
 * @param {string} versionTag
 * @param {string | null | undefined} rawNotes
 * @returns {string}
 */
export function buildGitHubReleaseBody(versionTag, rawNotes) {
  const safeVersion = (versionTag || '').trim();
  let formattedNotes = normalizeReleaseNotesMarkdown(rawNotes);

  if (formattedNotes && safeVersion) {
    // Avoid duplicating a top `# Spot v0.1.4` title immediately under `## What's New in Spot v0.1.4`
    const verCore = safeVersion.replace(/^v/i, '');
    const escapedVer = verCore.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    formattedNotes = formattedNotes
      .replace(new RegExp(`^#{1,3}\\s+(?:Spot\\s+)?v?${escapedVer}\\s*\\n*`, 'i'), '')
      .trim();
  }

  const notesSection = formattedNotes || '_No release notes provided._';

  return [
    `## What's New in Spot ${safeVersion}`.trim(),
    '',
    notesSection,
    '',
    '---',
    '',
    '### Installation',
    '| Platform | File |',
    '|----------|------|',
    '| Windows  | `Spot_*_x64-setup.exe` (NSIS installer) |',
    '| Linux    | `.deb` (Debian/Ubuntu) · `.AppImage` (portable) |',
    '| macOS    | `Spot_*_universal.dmg` (Apple Silicon & Intel) |',
    '',
    '> **macOS:** Builds are ad-hoc signed (not notarized); on first launch, right-click **Spot.app** → **Open** (or run `xattr -cr /Applications/Spot.app`).',
    '',
    '> In-app updates: **Settings → Updates → Check for Updates**',
  ].join('\n');
}
