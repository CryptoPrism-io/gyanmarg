/** Word-at-a-time timing Speed read and Read twice share. */
import { proseOf } from './plainText';
import type { Card } from './types';

/** A card's sentences in reading order; the heading leads unless the layout shows it on its own. */
export function sentencesOf(card: Card, withTitle: boolean): string[] {
  const { title, paragraphs } = proseOf(card);
  return [...(withTitle && title && card.type !== 'overview' ? [title] : []), ...paragraphs.flat()];
}

export const wordsIn = (sentence: string): string[] => sentence.split(/\s+/).filter(Boolean);

/** The optimal recognition point: the letter the eye should land on, a little left of centre. */
export function pivotOf(word: string): number {
  const lead = word.match(/^[^\p{L}\p{N}]*/u)?.[0].length ?? 0;
  const letters = word.length - lead;
  const at = letters <= 1 ? 0 : letters <= 5 ? 1 : letters <= 9 ? 2 : letters <= 13 ? 3 : 4;
  return Math.min(word.length - 1, lead + at);
}

/** Longer stops at the ends of sentences and clauses give the reader a breath. */
function pauseFactor(word: string): number {
  if (/[.!?]["”’)]*$/.test(word)) return 2.2;
  if (/[,;:—–]["”’)]*$/.test(word)) return 1.5;
  return word.length > 9 ? 1.2 : 1;
}

/** How long `word` stays up at `wpm`. */
export const wordMs = (word: string, wpm: number): number => (60000 / wpm) * pauseFactor(word);
