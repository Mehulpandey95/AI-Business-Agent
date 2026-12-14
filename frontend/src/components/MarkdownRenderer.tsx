import React from 'react';

interface MarkdownRendererProps {
  content: string;
}

function formatInline(text: string): React.ReactNode[] {
  const tokens: React.ReactNode[] = [];
  const regex = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      tokens.push(
        <strong key={`b-${keyIdx++}`} className="font-semibold text-light-on-surface">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      tokens.push(
        <code
          key={`c-${keyIdx++}`}
          className="font-mono text-body-sm bg-light-surface-container px-1.5 py-0.5 rounded-sm text-light-primary"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    tokens.push(text.slice(lastIndex));
  }

  return tokens;
}

export const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({ content }) => {
  const lines = String(content || '').split('\n');
  const elements: React.ReactNode[] = [];

  let i = 0;
  let blockKey = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    // Fenced code block
    if (trimmed.startsWith('```')) {
      const lang = trimmed.slice(3).trim() || 'text';
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++;
      elements.push(
        <div
          key={`code-${blockKey++}`}
          className="my-gutter-md rounded-md border border-light-outline-variant bg-light-surface-container-low overflow-hidden"
        >
          <div className="px-gutter-md py-gutter-xs border-b border-light-outline-variant bg-light-surface-container flex items-center justify-between">
            <span className="font-mono text-label-sm text-light-on-surface-variant">{lang}</span>
          </div>
          <pre className="p-gutter-md overflow-x-auto font-mono text-mono-md text-light-on-surface">
            <code>{codeLines.join('\n')}</code>
          </pre>
        </div>
      );
      continue;
    }

    // Markdown table
    if (/^\|.*\|$/.test(trimmed)) {
      const tableRows: string[][] = [];
      while (i < lines.length && /^\|.*\|$/.test(lines[i].trim())) {
        const cells = lines[i].trim().slice(1, -1).split('|');
        tableRows.push(cells);
        i++;
      }
      const headerRow = tableRows[0] || [];
      const bodyRows = tableRows.filter((row, idx) => {
        if (idx === 0) return false;
        if (idx === 1 && row.every((c) => /^[:\-\s]+$/.test(c))) return false;
        return true;
      });

      elements.push(
        <div
          key={`tbl-${blockKey++}`}
          className="overflow-x-auto my-gutter-md border border-light-outline-variant rounded-md"
        >
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-light-surface-container-low border-b border-light-outline-variant font-label text-label-md text-light-on-surface">
                {headerRow.map((cell, cIdx) => (
                  <th key={`th-${cIdx}`} className="px-gutter-md py-gutter-sm whitespace-nowrap">
                    {formatInline(cell.trim())}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {bodyRows.map((row, rIdx) => (
                <tr
                  key={`tr-${rIdx}`}
                  className="border-b border-light-outline-variant last:border-b-0 font-body text-body-sm text-light-on-surface tabular-nums"
                >
                  {row.map((cell, cIdx) => (
                    <td key={`td-${cIdx}`} className="px-gutter-md py-gutter-sm">
                      {formatInline(cell.trim())}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    // Headings
    if (/^####\s+/.test(line)) {
      elements.push(
        <h4
          key={`h4-${blockKey++}`}
          className="font-title text-title-sm text-light-on-surface mt-gutter-md mb-gutter-xs"
        >
          {formatInline(line.replace(/^####\s+/, ''))}
        </h4>
      );
      i++;
      continue;
    }

    if (/^###\s+/.test(line)) {
      elements.push(
        <h3
          key={`h3-${blockKey++}`}
          className="font-headline text-title-lg text-light-on-surface mt-gutter-md mb-gutter-xs first:mt-0"
        >
          {formatInline(line.replace(/^###\s+/, ''))}
        </h3>
      );
      i++;
      continue;
    }

    if (/^##\s+/.test(line)) {
      elements.push(
        <h3
          key={`h2-${blockKey++}`}
          className="font-headline text-title-lg text-light-on-surface mt-gutter-md mb-gutter-xs first:mt-0"
        >
          {formatInline(line.replace(/^##\s+/, ''))}
        </h3>
      );
      i++;
      continue;
    }

    // Unordered list
    if (/^[-*]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*]\s+/, ''));
        i++;
      }
      elements.push(
        <ul
          key={`ul-${blockKey++}`}
          className="list-disc pl-5 space-y-1.5 my-gutter-sm font-body text-body-md text-light-on-surface"
        >
          {items.map((item, idx) => (
            <li key={`uli-${idx}`}>{formatInline(item)}</li>
          ))}
        </ul>
      );
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i++;
      }
      elements.push(
        <ol
          key={`ol-${blockKey++}`}
          className="list-decimal pl-5 space-y-1.5 my-gutter-sm font-body text-body-md text-light-on-surface"
        >
          {items.map((item, idx) => (
            <li key={`oli-${idx}`}>{formatInline(item)}</li>
          ))}
        </ol>
      );
      continue;
    }

    // Blank line
    if (trimmed === '') {
      i++;
      continue;
    }

    // Paragraph
    elements.push(
      <p
        key={`p-${blockKey++}`}
        className="font-body text-body-md text-light-on-surface leading-relaxed my-gutter-xs"
      >
        {formatInline(line)}
      </p>
    );
    i++;
  }

  return <div className="space-y-1">{elements}</div>;
};
