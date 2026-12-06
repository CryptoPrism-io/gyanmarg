import type { PathwayLesson, QuizQuestion } from '@polymind/core';

export type ReelCardType =
  | 'overview'
  | 'content'
  | 'takeaway'
  | 'action'
  | 'quiz'
  | 'end';

export interface ReelCard {
  id: string;
  type: ReelCardType;
  title: string;
  body: string;
  kicker?: string;
  quiz?: QuizQuestion;
}

const MAX_CHARS_PER_CARD = 480;

/**
 * Splits markdown content by headings and paragraphs into bite-sized vertical cards.
 */
function splitMarkdownSections(markdown: string): { header?: string; body: string }[] {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const rawSections: { header?: string; lines: string[] }[] = [];
  let current: { header?: string; lines: string[] } = { lines: [] };

  for (const line of lines) {
    const headingMatch = /^#{1,3}\s+(.+)$/.exec(line.trim());
    if (headingMatch) {
      if (current.lines.some((l) => l.trim().length > 0)) {
        rawSections.push(current);
      }
      current = { header: headingMatch[1].trim(), lines: [] };
    } else {
      current.lines.push(line);
    }
  }
  if (current.lines.some((l) => l.trim().length > 0)) {
    rawSections.push(current);
  }

  const cards: { header?: string; body: string }[] = [];
  for (const section of rawSections) {
    const paragraphs = section.lines
      .join('\n')
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean);

    let buffer = '';
    let isFirst = true;

    for (const para of paragraphs) {
      if (buffer && buffer.length + para.length + 2 > MAX_CHARS_PER_CARD) {
        cards.push({ header: isFirst ? section.header : undefined, body: buffer });
        buffer = para;
        isFirst = false;
      } else {
        buffer = buffer ? `${buffer}\n\n${para}` : para;
      }
    }
    if (buffer) {
      cards.push({ header: isFirst ? section.header : undefined, body: buffer });
    }
  }

  return cards;
}

/**
 * Converts a PathwayLesson into an ordered stack of vertical reel cards ending with EndCard.
 */
export function buildLessonReelCards(lesson: PathwayLesson): ReelCard[] {
  const cards: ReelCard[] = [];
  let n = 0;

  cards.push({
    id: `${lesson.id}-overview-${n++}`,
    type: 'overview',
    title: lesson.title,
    body: lesson.content.overview,
  });

  for (const sec of splitMarkdownSections(lesson.content.mainContent)) {
    cards.push({
      id: `${lesson.id}-content-${n++}`,
      type: 'content',
      title: sec.header ?? '',
      body: sec.body,
    });
  }

  if (lesson.content.keyTakeaway) {
    cards.push({
      id: `${lesson.id}-takeaway-${n++}`,
      type: 'takeaway',
      title: 'Key takeaway',
      body: lesson.content.keyTakeaway,
    });
  }

  if (lesson.content.actionItem) {
    cards.push({
      id: `${lesson.id}-action-${n++}`,
      type: 'action',
      title: 'Try this',
      body: lesson.content.actionItem,
    });
  }

  if (lesson.content.quiz) {
    cards.push({
      id: `${lesson.id}-quiz-${n++}`,
      type: 'quiz',
      title: 'Quick check',
      body: lesson.content.quiz.question,
      quiz: lesson.content.quiz,
    });
  }

  cards.push({
    id: `${lesson.id}-end-${n++}`,
    type: 'end',
    title: lesson.title,
    body: lesson.content.keyTakeaway ?? '',
  });

  return cards;
}
