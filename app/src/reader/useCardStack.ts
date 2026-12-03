import { useMemo } from 'react';
import type { PathwayLesson } from '@/types';
import { getVizForLevel } from '@/data/vizLevelMap';
import { parseBlocks, splitIntoCards } from '@/lib/lessonCards';
import type { Card } from './types';

export interface CardContext {
  moduleId: string;
  /** The opening card shows this level's picture. */
  levelId?: string;
  /** The action item only appears on the lesson that closes a level. */
  isLastLessonInLevel: boolean;
}

const cells = (line: string): string[] => line.replace(/^\||\|$/g, '').split('|').map((c) => c.trim());

function asTable(lines: string[]): Card['table'] | undefined {
  if (lines.length < 3 || !/^\|?[\s:|-]+\|?$/.test(lines[1])) return undefined;
  return { headers: cells(lines[0]), rows: lines.slice(2).map(cells) };
}

function asQuote(lines: string[]): Card['quote'] {
  const text = lines.map((l) => l.replace(/^>\s?/, '').trim()).filter(Boolean);
  const last = text[text.length - 1] ?? '';
  const cite = text.length > 1 && /^[—–-]\s*\S/.test(last) ? last.replace(/^[—–-]\s*/, '') : undefined;
  const body = (cite ? text.slice(0, -1) : text).join(' ').replace(/^["“*_]+|["”*_]+$/g, '');
  return { text: body, cite: cite?.replace(/^[*_]+|[*_]+$/g, '') };
}

/** A card that is nothing but a quotation or a table gets its own slide type; everything else is markdown. */
function classify(body: string): Pick<Card, 'type' | 'quote' | 'table'> {
  const blocks = parseBlocks(body);
  if (blocks.length && blocks.every((b) => b.kind === 'quote')) {
    return { type: 'quote', quote: asQuote(blocks.flatMap((b) => (b.kind === 'quote' ? b.lines : []))) };
  }
  if (blocks.length === 1 && blocks[0].kind === 'table') {
    const table = asTable(blocks[0].lines);
    if (table) return { type: 'table', table };
  }
  return { type: 'content' };
}

// Card ids keep the scheme older versions used, so cards a reader starred before still show as starred.
export function buildCards(lesson: PathwayLesson, ctx: CardContext): Card[] {
  const base = { lessonId: lesson.id, moduleId: ctx.moduleId };
  const cards: Card[] = [];
  let n = 0;

  cards.push({ ...base, id: `${lesson.id}-overview-${n++}`, type: 'overview', title: lesson.title, content: lesson.content.overview, levelId: ctx.levelId });

  let kicker: string | undefined;
  for (const section of splitIntoCards(lesson.content.mainContent)) {
    if (!section.body.trim()) {
      kicker = section.header ?? kicker;
      continue;
    }
    cards.push({
      ...base,
      id: `${lesson.id}-content-${n++}`,
      title: section.header ?? '',
      content: section.body,
      kicker,
      ...classify(section.body),
    });
    kicker = undefined;
  }

  cards.push({ ...base, id: `${lesson.id}-takeaway-${n++}`, type: 'takeaway', title: 'Key takeaway', content: lesson.content.keyTakeaway });

  if (lesson.content.actionItem && ctx.isLastLessonInLevel) {
    cards.push({ ...base, id: `${lesson.id}-action-${n++}`, type: 'action', title: 'Try this', content: lesson.content.actionItem });
  }

  // A lesson id like `stoic-viz-level2` closes level `stoic-level2` with its interactive visualization.
  if (lesson.id.includes('-viz-')) {
    const viz = getVizForLevel(lesson.id.replace('-viz-', '-'));
    if (viz) cards.push({ ...base, id: `${lesson.id}-viz-${n++}`, type: 'visualization', title: 'Try it yourself', content: '', vizId: viz.vizId });
  }

  return cards;
}

export function useCardStack(lesson: PathwayLesson, ctx: CardContext): Card[] {
  const { moduleId, levelId, isLastLessonInLevel } = ctx;
  return useMemo(() => buildCards(lesson, { moduleId, levelId, isLastLessonInLevel }), [lesson, moduleId, levelId, isLastLessonInLevel]);
}
