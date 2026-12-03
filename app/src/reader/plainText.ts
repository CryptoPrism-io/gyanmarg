/** Cards as plain prose, for modes that speak or flash words instead of laying out markdown. */
import { parseBlocks, sentencesOf } from '@/lib/lessonCards';
import type { Card } from './types';

export const stripInline = (text: string): string =>
  text
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/[*_`~#]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();

const tableRows = (headers: string[], rows: string[][]): string[] =>
  rows.map((row) => row.map((cell, i) => (headers[i] ? `${stripInline(headers[i])}: ${stripInline(cell)}` : stripInline(cell))).join(', ') + '.');

const cells = (line: string): string[] => line.replace(/^\||\|$/g, '').split('|').map((c) => c.trim());

function paragraphsOf(markdown: string): string[] {
  return parseBlocks(markdown).flatMap((b) => {
    switch (b.kind) {
      case 'heading':
      case 'paragraph': return [b.text];
      case 'list': return b.items;
      case 'quote': return [b.lines.map((l) => l.replace(/^>\s?/, '')).join(' ')];
      case 'table': return b.lines.length > 2 ? tableRows(cells(b.lines[0]), b.lines.slice(2).map(cells)) : [];
      case 'code':
      case 'rule': return [];
    }
  });
}

export interface Prose {
  title: string;
  /** Each paragraph as its sentences. */
  paragraphs: string[][];
}

/** A card's words. Interactive cards (a visualization, a quiz) have none and are shown as they are. */
export function proseOf(card: Card): Prose {
  const raw = (() => {
    switch (card.type) {
      case 'overview': return [card.content];
      case 'quote': return [card.quote ? `${card.quote.text}${card.quote.cite ? `, ${card.quote.cite}` : ''}` : card.content];
      case 'table': return card.table ? tableRows(card.table.headers, card.table.rows) : [];
      case 'takeaway':
      case 'action': return [card.content];
      case 'content': return paragraphsOf(card.content);
      case 'visualization':
      case 'quiz': return [];
    }
  })();
  const paragraphs = raw.map(stripInline).filter(Boolean).map((p) => sentencesOf(p));
  return { title: stripInline(card.title || card.kicker || ''), paragraphs };
}
