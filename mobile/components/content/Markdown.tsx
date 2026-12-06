import { Fragment, useMemo, type ReactNode } from 'react';
import { StyleSheet, Text, View, type StyleProp, type TextStyle } from 'react-native';

import { usePolymindColors } from '@/components/ui/PolymindUI';
import { PolymindTheme, PolymindTypography, type FolioPalette } from '@/constants/Theme';

interface MarkdownProps {
  content: string;
}

type Block =
  | { type: 'heading'; level: number; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'code'; language: string; text: string }
  | { type: 'quote'; text: string }
  | { type: 'list'; ordered: boolean; items: string[] }
  | { type: 'table'; header: string[]; rows: string[][] }
  | { type: 'hr' };

const BODY_COLOR = '#D1D5DB';
const CODE_COLOR = '#E5E7EB';

function splitRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => cell.trim());
}

function isTableSeparator(line: string): boolean {
  const trimmed = line.trim();
  return trimmed.includes('-') && /^\|?[\s:|-]+\|?$/.test(trimmed);
}

function isBlockStart(lines: string[], index: number): boolean {
  const text = lines[index].trim();
  if (!text) return true;
  if (text.startsWith('#') || text.startsWith('>') || text.startsWith('```')) return true;
  if (/^[-*+]\s+/.test(text) || /^\d+[.)]\s+/.test(text)) return true;
  if (/^([-*_])\1{2,}$/.test(text)) return true;
  if (
    text.startsWith('|') &&
    index + 1 < lines.length &&
    isTableSeparator(lines[index + 1])
  ) {
    return true;
  }
  return false;
}

function parseMarkdown(content: string): Block[] {
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const blocks: Block[] = [];
  let index = 0;

  while (index < lines.length) {
    const line = lines[index];
    const text = line.trim();

    if (!text) {
      index += 1;
      continue;
    }

    // Fenced code block
    if (text.startsWith('```')) {
      const language = text.slice(3).trim();
      const codeLines: string[] = [];
      index += 1;
      while (index < lines.length && !lines[index].trim().startsWith('```')) {
        codeLines.push(lines[index]);
        index += 1;
      }
      if (index < lines.length) index += 1;
      blocks.push({ type: 'code', language, text: codeLines.join('\n') });
      continue;
    }

    // Table
    if (
      text.startsWith('|') &&
      index + 1 < lines.length &&
      isTableSeparator(lines[index + 1])
    ) {
      const tableLines: string[] = [];
      while (index < lines.length && lines[index].trim().startsWith('|')) {
        tableLines.push(lines[index]);
        index += 1;
      }
      const header = splitRow(tableLines[0] ?? '');
      const rows = tableLines
        .slice(1)
        .filter((row) => !isTableSeparator(row))
        .map(splitRow);
      blocks.push({ type: 'table', header, rows });
      continue;
    }

    // Heading
    const heading = /^(#{1,6})\s+(.*)$/.exec(text);
    if (heading) {
      blocks.push({
        type: 'heading',
        level: heading[1].length,
        text: heading[2],
      });
      index += 1;
      continue;
    }

    // Horizontal rule
    if (/^([-*_])\1{2,}$/.test(text)) {
      blocks.push({ type: 'hr' });
      index += 1;
      continue;
    }

    // Blockquote
    if (text.startsWith('>')) {
      const quoteLines: string[] = [];
      while (index < lines.length && lines[index].trim().startsWith('>')) {
        quoteLines.push(lines[index].replace(/^\s*>\s?/, ''));
        index += 1;
      }
      blocks.push({ type: 'quote', text: quoteLines.join(' ') });
      continue;
    }

    // List
    const unordered = /^[-*+]\s+(.*)$/.exec(text);
    const ordered = /^\d+[.)]\s+(.*)$/.exec(text);
    if (unordered || ordered) {
      const isOrdered = Boolean(ordered);
      const items: string[] = [];
      while (index < lines.length) {
        const current = lines[index].trim();
        const match = isOrdered
          ? /^\d+[.)]\s+(.*)$/.exec(current)
          : /^[-*+]\s+(.*)$/.exec(current);
        if (!match) break;
        items.push(match[1]);
        index += 1;
      }
      blocks.push({ type: 'list', ordered: isOrdered, items });
      continue;
    }

    // Paragraph
    const paragraph: string[] = [];
    while (index < lines.length && !isBlockStart(lines, index)) {
      paragraph.push(lines[index].trim());
      index += 1;
    }
    if (paragraph.length > 0) {
      blocks.push({ type: 'paragraph', text: paragraph.join(' ') });
    } else {
      // Safety valve: never loop on an unhandled line.
      index += 1;
    }
  }

  return blocks;
}

function renderInline(
  text: string,
  style: StyleProp<TextStyle>,
  styles: ReturnType<typeof createStyles>,
): ReactNode {
  const tokenPattern =
    /(\*\*[^*]+\*\*|__[^_]+__|\*[^*\n]+\*|_[^_\n]+_|`[^`]+`|\[[^\]]+\]\([^)]+\))/g;
  const nodes: ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null = tokenPattern.exec(text);

  while (match) {
    if (match.index > lastIndex) {
      nodes.push(
        <Text key={`t-${lastIndex}`} style={style}>
          {text.slice(lastIndex, match.index)}
        </Text>,
      );
    }

    const token = match[0];
    const key = `t-${match.index}`;

    if (token.startsWith('**') || token.startsWith('__')) {
      nodes.push(
        <Text key={key} style={[style, styles.inlineStrong]}>
          {token.slice(2, -2)}
        </Text>,
      );
    } else if (token.startsWith('`')) {
      nodes.push(
        <Text key={key} style={[style, styles.inlineCode]}>
          {token.slice(1, -1)}
        </Text>,
      );
    } else if (token.startsWith('[')) {
      const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(token);
      nodes.push(
        <Text key={key} style={[style, styles.inlineLink]}>
          {link?.[1] ?? token}
        </Text>,
      );
    } else {
      nodes.push(
        <Text key={key} style={[style, styles.inlineEmphasis]}>
          {token.slice(1, -1)}
        </Text>,
      );
    }

    lastIndex = tokenPattern.lastIndex;
    match = tokenPattern.exec(text);
  }

  if (lastIndex < text.length) {
    nodes.push(
      <Text key={`t-${lastIndex}`} style={style}>
        {text.slice(lastIndex)}
      </Text>,
    );
  }

  return nodes.length > 0 ? nodes : <Text style={style}>{text}</Text>;
}

function InlineText({
  text,
  style,
  styles,
}: {
  text: string;
  style?: StyleProp<TextStyle>;
  styles: ReturnType<typeof createStyles>;
}) {
  return <Text style={style}>{renderInline(text, style, styles)}</Text>;
}

const HEADING_STYLES: TextStyle[] = [
  { fontSize: 28, lineHeight: 34 },
  { fontSize: 24, lineHeight: 30 },
  { fontSize: 20, lineHeight: 26 },
  { fontSize: 18, lineHeight: 24 },
  { fontSize: 16, lineHeight: 22 },
  { fontSize: 15, lineHeight: 21 },
];

export function Markdown({ content }: MarkdownProps) {
  const colors = usePolymindColors();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const blocks = parseMarkdown(content);

  return (
    <View style={styles.container}>
      {blocks.map((block, blockIndex) => {
        const key = `block-${blockIndex}`;

        switch (block.type) {
          case 'heading': {
            const headingStyle = HEADING_STYLES[block.level - 1] ?? HEADING_STYLES[5];
            return (
              <InlineText
                key={key}
                text={block.text}
                style={[styles.heading, headingStyle]}
                styles={styles}
              />
            );
          }
          case 'paragraph':
            return (
              <InlineText key={key} text={block.text} style={styles.paragraph} styles={styles} />
            );
          case 'code':
            return (
              <View key={key} style={styles.codeBlock}>
                {block.language ? (
                  <Text style={styles.codeLanguage}>{block.language}</Text>
                ) : null}
                <Text selectable style={styles.codeText}>
                  {block.text}
                </Text>
              </View>
            );
          case 'quote':
            return (
              <View key={key} style={styles.quote}>
                <InlineText text={block.text} style={styles.quoteText} styles={styles} />
              </View>
            );
          case 'list':
            return (
              <View key={key} style={styles.list}>
                {block.items.map((item, itemIndex) => (
                  <View key={`${key}-${itemIndex}`} style={styles.listItem}>
                    <Text style={styles.listBullet}>
                      {block.ordered ? `${itemIndex + 1}.` : '•'}
                    </Text>
                    <InlineText text={item} style={styles.listText} styles={styles} />
                  </View>
                ))}
              </View>
            );
          case 'table':
            return (
              <View key={key} style={styles.table}>
                <View style={[styles.tableRow, styles.tableHeaderRow]}>
                  {block.header.map((cell, cellIndex) => (
                    <View key={`h-${cellIndex}`} style={styles.tableCell}>
                      <InlineText text={cell} style={styles.tableHeaderText} styles={styles} />
                    </View>
                  ))}
                </View>
                {block.rows.map((row, rowIndex) => (
                  <View key={`r-${rowIndex}`} style={styles.tableRow}>
                    {row.map((cell, cellIndex) => (
                      <View key={`c-${rowIndex}-${cellIndex}`} style={styles.tableCell}>
                        <InlineText text={cell} style={styles.tableText} styles={styles} />
                      </View>
                    ))}
                  </View>
                ))}
              </View>
            );
          case 'hr':
            return <View key={key} style={styles.hr} />;
          default:
            return <Fragment key={key} />;
        }
      })}
    </View>
  );
}

function createStyles(colors: FolioPalette) {
  return StyleSheet.create({
    container: {
      gap: 12,
    },
    heading: {
      color: colors.heading,
      fontFamily: PolymindTypography.fontFamily.serif,
      fontWeight: '600',
      marginTop: 6,
    },
    paragraph: {
      color: colors.text,
      fontSize: 17,
      lineHeight: 28,
    },
    inlineStrong: {
      color: colors.heading,
      fontWeight: '700',
    },
    inlineEmphasis: {
      fontStyle: 'italic',
      color: colors.text,
    },
    inlineCode: {
      fontFamily: PolymindTypography.fontFamily.mono,
      fontSize: 14,
      color: colors.accent,
      backgroundColor: colors.surface2,
    },
    inlineLink: {
      color: colors.accent,
      textDecorationLine: 'underline',
    },
    codeBlock: {
      backgroundColor: colors.bg,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.rule,
      borderRadius: PolymindTheme.radius.sm,
      padding: PolymindTheme.spacing.md,
      gap: 6,
    },
    codeLanguage: {
      color: colors.text2,
      fontSize: 10,
      textTransform: 'uppercase',
      letterSpacing: 1,
    },
    codeText: {
      color: colors.text,
      fontFamily: PolymindTypography.fontFamily.mono,
      fontSize: 13,
      lineHeight: 20,
    },
    quote: {
      borderLeftWidth: 2,
      borderLeftColor: colors.accent,
      paddingLeft: PolymindTheme.spacing.md,
      paddingVertical: 2,
    },
    quoteText: {
      color: colors.text2,
      fontFamily: PolymindTypography.fontFamily.serif,
      fontSize: 17,
      lineHeight: 26,
      fontStyle: 'italic',
    },
    list: {
      gap: 8,
    },
    listItem: {
      flexDirection: 'row',
      gap: 8,
      alignItems: 'flex-start',
    },
    listBullet: {
      color: colors.accent,
      fontSize: 16,
      lineHeight: 26,
      minWidth: 16,
      fontWeight: '700',
    },
    listText: {
      flex: 1,
      color: colors.text,
      fontSize: 17,
      lineHeight: 27,
    },
    table: {
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.rule,
      borderRadius: PolymindTheme.radius.xs,
      overflow: 'hidden',
    },
    tableRow: {
      flexDirection: 'row',
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.rule,
    },
    tableHeaderRow: {
      backgroundColor: colors.surface2,
    },
    tableCell: {
      flex: 1,
      paddingHorizontal: 8,
      paddingVertical: 7,
    },
    tableHeaderText: {
      color: colors.heading,
      fontSize: 13,
      fontWeight: '700',
      lineHeight: 18,
    },
    tableText: {
      color: colors.text,
      fontSize: 13,
      lineHeight: 18,
    },
    hr: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: colors.rule,
      marginVertical: PolymindTheme.spacing.sm,
    },
  });
}
