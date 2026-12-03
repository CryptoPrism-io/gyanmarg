import { useMemo } from 'react';

interface RichMarkdownProps {
  content: string;
  className?: string;
  showReadingProgress?: boolean;
}

interface ParsedBlock {
  type: 'paragraph' | 'header' | 'code' | 'list' | 'quote' | 'callout' | 'keypoint' | 'divider' | 'table';
  content: string;
  level?: number; // for headers
  calloutType?: 'tip' | 'warning' | 'info' | 'success' | 'brain' | 'action';
  listItems?: string[];
  start?: number; // first number of an ordered list
  language?: string;
  tableHeaders?: string[];
  tableRows?: string[][];
}

const calloutLabel: Record<NonNullable<ParsedBlock['calloutType']>, string> = {
  tip: 'A tip',
  warning: 'Mind this',
  info: 'Did you know',
  success: 'Key insight',
  brain: 'Think about it',
  action: 'Try this',
};

// Parse inline markdown (bold, italic, code, links)
export function parseInline(text: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  let remaining = text;
  let keyIndex = 0;

  while (remaining.length > 0) {
    // Bold: **text**
    const boldMatch = remaining.match(/^\*\*(.+?)\*\*/);
    if (boldMatch) {
      nodes.push(
        <strong key={keyIndex++} className="font-medium text-ink">
          {boldMatch[1]}
        </strong>
      );
      remaining = remaining.slice(boldMatch[0].length);
      continue;
    }

    // Italic: *text* or _text_
    const italicMatch = remaining.match(/^[*_]([^*_]+)[*_]/);
    if (italicMatch) {
      nodes.push(<em key={keyIndex++} className="italic">{italicMatch[1]}</em>);
      remaining = remaining.slice(italicMatch[0].length);
      continue;
    }

    // Inline code: `code`
    const codeMatch = remaining.match(/^`([^`]+)`/);
    if (codeMatch) {
      nodes.push(
        <code key={keyIndex++} className="rounded-sm bg-surface-2 px-1 py-0.5 font-sans text-[0.85em] text-ink">
          {codeMatch[1]}
        </code>
      );
      remaining = remaining.slice(codeMatch[0].length);
      continue;
    }

    // Highlighted text: ==text==
    const highlightMatch = remaining.match(/^==(.+?)==/);
    if (highlightMatch) {
      nodes.push(
        <mark key={keyIndex++} className="bg-accent/20 px-0.5 text-ink">
          {highlightMatch[1]}
        </mark>
      );
      remaining = remaining.slice(highlightMatch[0].length);
      continue;
    }

    // Regular text until next special character
    const nextSpecial = remaining.search(/[*_`=\[]/);
    if (nextSpecial === -1) {
      nodes.push(remaining);
      break;
    } else if (nextSpecial === 0) {
      // Special char but didn't match pattern, treat as regular
      nodes.push(remaining[0]);
      remaining = remaining.slice(1);
    } else {
      nodes.push(remaining.slice(0, nextSpecial));
      remaining = remaining.slice(nextSpecial);
    }
  }

  return nodes;
}

// Parse full content into blocks
function parseContent(content: string): ParsedBlock[] {
  const blocks: ParsedBlock[] = [];
  const lines = content.split('\n');
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    // Empty line - skip
    if (!trimmed) {
      i++;
      continue;
    }

    // Horizontal rule: --- or ***
    if (/^[-*]{3,}$/.test(trimmed)) {
      blocks.push({ type: 'divider', content: '' });
      i++;
      continue;
    }

    // Headers: # ## ### or **Header**
    const headerMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (headerMatch) {
      blocks.push({
        type: 'header',
        content: headerMatch[2],
        level: headerMatch[1].length
      });
      i++;
      continue;
    }

    // Bold-only line as header (existing pattern)
    if (trimmed.startsWith('**') && trimmed.endsWith('**') && !trimmed.slice(2, -2).includes('**')) {
      blocks.push({
        type: 'header',
        content: trimmed.slice(2, -2),
        level: 3
      });
      i++;
      continue;
    }

    // Code block: ```
    if (trimmed.startsWith('```')) {
      const language = trimmed.slice(3).trim() || 'text';
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      blocks.push({
        type: 'code',
        content: codeLines.join('\n'),
        language
      });
      i++; // skip closing ```
      continue;
    }

    // Callout: > [!tip] or > **Tip:** or variations
    if (trimmed.startsWith('>')) {
      const calloutContent: string[] = [];
      let calloutType: ParsedBlock['calloutType'] = 'info';

      // Check for callout type markers
      const typeMatch = trimmed.match(/^>\s*\[!(tip|warning|info|success|brain|action)\]/i);
      if (typeMatch) {
        calloutType = typeMatch[1].toLowerCase() as ParsedBlock['calloutType'];
        calloutContent.push(trimmed.replace(/^>\s*\[!\w+\]\s*/, ''));
      } else if (trimmed.match(/^>\s*\*\*(tip|pro tip|hint):/i)) {
        calloutType = 'tip';
        calloutContent.push(trimmed.replace(/^>\s*\*\*(tip|pro tip|hint):\*\*\s*/i, ''));
      } else if (trimmed.match(/^>\s*\*\*(warning|caution|important):/i)) {
        calloutType = 'warning';
        calloutContent.push(trimmed.replace(/^>\s*\*\*(warning|caution|important):\*\*\s*/i, ''));
      } else if (trimmed.match(/^>\s*\*\*(note|info|did you know):/i)) {
        calloutType = 'info';
        calloutContent.push(trimmed.replace(/^>\s*\*\*(note|info|did you know):\*\*\s*/i, ''));
      } else if (trimmed.match(/^>\s*\*\*(key|insight|success):/i)) {
        calloutType = 'success';
        calloutContent.push(trimmed.replace(/^>\s*\*\*(key|insight|success):\*\*\s*/i, ''));
      } else if (trimmed.match(/^>\s*\*\*(think|brain|reflect):/i)) {
        calloutType = 'brain';
        calloutContent.push(trimmed.replace(/^>\s*\*\*(think|brain|reflect):\*\*\s*/i, ''));
      } else if (trimmed.match(/^>\s*\*\*(action|try|do):/i)) {
        calloutType = 'action';
        calloutContent.push(trimmed.replace(/^>\s*\*\*(action|try|do):\*\*\s*/i, ''));
      } else {
        calloutContent.push(trimmed.slice(1).trim());
      }

      i++;
      // Continue collecting quote lines
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        calloutContent.push(lines[i].trim().slice(1).trim());
        i++;
      }

      blocks.push({
        type: 'callout',
        content: calloutContent.join('\n'),
        calloutType
      });
      continue;
    }

    // Unordered list: - or *
    if (/^[-*]\s+/.test(trimmed)) {
      const listItems: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        listItems.push(lines[i].trim().replace(/^[-*]\s+/, ''));
        i++;
      }
      blocks.push({ type: 'list', content: '', listItems });
      continue;
    }

    // Numbered list: 1. 2. etc
    if (/^\d+[.)]\s+/.test(trimmed)) {
      const listItems: string[] = [];
      const start = parseInt(trimmed, 10);
      while (i < lines.length && /^\d+[.)]\s+/.test(lines[i].trim())) {
        listItems.push(lines[i].trim().replace(/^\d+[.)]\s+/, ''));
        i++;
      }
      blocks.push({ type: 'list', content: 'ordered', listItems, start });
      continue;
    }

    // Table: | col1 | col2 | col3 |
    if (/^\|.+\|$/.test(trimmed)) {
      const tableLines: string[] = [];
      while (i < lines.length && /^\|.+\|$/.test(lines[i].trim())) {
        tableLines.push(lines[i].trim());
        i++;
      }

      if (tableLines.length >= 2) {
        // Parse header row
        const headerLine = tableLines[0];
        const headers = headerLine
          .split('|')
          .slice(1, -1) // Remove empty strings from start/end
          .map(cell => cell.trim());

        // Skip separator row (|---|---|---|)
        const dataStartIndex = tableLines[1].includes('-') ? 2 : 1;

        // Parse data rows
        const rows: string[][] = [];
        for (let j = dataStartIndex; j < tableLines.length; j++) {
          const row = tableLines[j]
            .split('|')
            .slice(1, -1)
            .map(cell => cell.trim());
          rows.push(row);
        }

        blocks.push({
          type: 'table',
          content: '',
          tableHeaders: headers,
          tableRows: rows
        });
      }
      continue;
    }

    // Key point marker: 🔑 or ⭐ at start
    if (/^[🔑⭐💡✨🎯]\s*/.test(trimmed)) {
      blocks.push({
        type: 'keypoint',
        content: trimmed.replace(/^[🔑⭐💡✨🎯]\s*/, '')
      });
      i++;
      continue;
    }

    // Regular paragraph - collect until empty line or special
    const paragraphLines: string[] = [trimmed];
    i++;
    while (i < lines.length) {
      const nextLine = lines[i].trim();
      if (!nextLine ||
          nextLine.startsWith('#') ||
          nextLine.startsWith('```') ||
          nextLine.startsWith('>') ||
          nextLine.startsWith('-') ||
          nextLine.startsWith('*') ||
          /^\d+\.\s+/.test(nextLine) ||
          /^[-*]{3,}$/.test(nextLine) ||
          /^\|.+\|$/.test(nextLine) ||
          (nextLine.startsWith('**') && nextLine.endsWith('**'))) {
        break;
      }
      paragraphLines.push(nextLine);
      i++;
    }

    blocks.push({ type: 'paragraph', content: paragraphLines.join(' ') });
  }

  return blocks;
}

export function Markdown({ content, className = '' }: RichMarkdownProps) {
  const blocks = useMemo(() => parseContent(content), [content]);

  const renderHeader = (content: React.ReactNode, level: number, className: string) => {
    switch (level) {
      case 1: return <h1 className={className}>{content}</h1>;
      case 2: return <h2 className={className}>{content}</h2>;
      case 3: return <h3 className={className}>{content}</h3>;
      case 4: return <h4 className={className}>{content}</h4>;
      case 5: return <h5 className={className}>{content}</h5>;
      default: return <h6 className={className}>{content}</h6>;
    }
  };

  const renderBlock = (block: ParsedBlock, index: number) => {
    switch (block.type) {
      case 'header':
        const headerClasses = {
          1: 'text-[1.5em] font-medium leading-tight text-ink mt-8 mb-3',
          2: 'text-[1.3em] font-medium leading-tight text-ink mt-7 mb-2',
          3: 'text-[1.12em] font-medium leading-snug text-ink mt-6 mb-2',
          4: 'text-[1em] font-medium italic text-ink mt-5 mb-1',
        };
        const level = Math.min(block.level || 3, 6);
        const headerClass = headerClasses[level as keyof typeof headerClasses] || headerClasses[3];
        return (
          <div
            key={index}
          >
            {renderHeader(parseInline(block.content), level, headerClass)}
          </div>
        );

      case 'paragraph':
        return (
          <p
            key={index}
            className="mb-4"
          >
            {parseInline(block.content)}
          </p>
        );

      case 'code':
        return (
          <div
            key={index}
            className="my-4 overflow-hidden border border-rule"
          >
            <div className="flex items-center justify-between px-4 py-2 bg-surface-2/50 border-b border-rule">
              <span className="font-sans text-xs text-ink-2">{block.language}</span>
            </div>
            <pre className="p-4 bg-bg/50 overflow-x-auto">
              <code className="text-sm font-sans text-ink leading-relaxed">
                {block.content}
              </code>
            </pre>
          </div>
        );

      case 'list': {
        const isOrdered = block.content === 'ordered';
        const ListTag = isOrdered ? 'ol' : 'ul';
        const first = block.start ?? 1;
        return (
          <ListTag key={index} start={isOrdered ? first : undefined} className="my-4 space-y-2 pl-0">
            {block.listItems?.map((item, idx) => (
              <li key={idx} className="flex items-start gap-3">
                {isOrdered ? (
                  <span className="min-w-[1.5rem] shrink-0 text-right italic tabular-nums text-accent">{first + idx}.</span>
                ) : (
                  <span aria-hidden className="mt-[0.7em] h-px w-3 shrink-0 bg-accent" />
                )}
                <span className="leading-relaxed">{parseInline(item)}</span>
              </li>
            ))}
          </ListTag>
        );
      }

      case 'callout':
        return (
          <aside key={index} className="my-6 border-t border-rule pt-3">
            <p className="mb-1 italic text-accent">{calloutLabel[block.calloutType || 'info']}</p>
            {block.content.split('\n').map((line, i) => (
              <p key={i} className={i > 0 ? 'mt-2' : ''}>
                {parseInline(line)}
              </p>
            ))}
          </aside>
        );

      case 'keypoint':
        return (
          <p key={index} className="my-6 text-[1.18em] italic leading-snug text-ink">
            {parseInline(block.content)}
          </p>
        );

      case 'divider':
        return (
          <svg key={index} aria-hidden className="mx-auto my-8 block text-accent" width="120" height="14" viewBox="0 0 120 14">
            <path d="M0 7h50M70 7h50" stroke="currentColor" strokeWidth="1" />
            <path d="M60 1l6 6-6 6-6-6z" fill="none" stroke="currentColor" strokeWidth="1" />
          </svg>
        );

      case 'table':
        return (
          <div
            key={index}
            className="my-5 overflow-x-auto"
          >
            <table className="w-full border-collapse text-[0.9em]">
              <thead>
                <tr className="border-b border-accent/60">
                  {block.tableHeaders?.map((header, idx) => (
                    <th
                      key={idx}
                      className="py-2 pr-4 text-left font-medium text-ink"
                    >
                      {parseInline(header)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {block.tableRows?.map((row, rowIdx) => (
                  <tr
                    key={rowIdx}
                    className="border-b border-rule"
                  >
                    {row.map((cell, cellIdx) => (
                      <td
                        key={cellIdx}
                        className="py-2 pr-4 align-top text-ink-2"
                      >
                        {parseInline(cell)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className={`rich-markdown ${className}`}>
      {blocks.map((block, index) => renderBlock(block, index))}
    </div>
  );
}


