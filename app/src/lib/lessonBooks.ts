/** Which of its module's books a lesson draws on, from data/lesson-books.generated.ts (scripts/gen-lesson-books.mts). */
import { lessonBooks } from '@/data/lesson-books.generated';
import { lessonIdsOf } from './catalog';

/** The books a module is drawn from, as modules.ts lists them. */
export const moduleBooks = (moduleId: string): string[] => lessonBooks[moduleId]?.[0] ?? [];

/** The books the lesson at this position in its module names, in the module's order. */
export function booksAt(moduleId: string, position: number): string[] {
  const row = lessonBooks[moduleId];
  const mask = row?.[1][position] ?? 0;
  return row ? row[0].filter((_, i) => mask & (1 << i)) : [];
}

export const booksOfLesson = (moduleId: string, lessonId: string): string[] => booksAt(moduleId, lessonIdsOf(moduleId).indexOf(lessonId));

/** How many lessons of the module name each of its books, in the module's order. */
export function lessonsPerBook(moduleId: string): number[] {
  const [books, masks] = lessonBooks[moduleId] ?? [[], []];
  return books.map((_, i) => masks.reduce((n, mask) => n + ((mask >> i) & 1), 0));
}

export const bookCount = (n: number): string => (n === 1 ? 'one book' : `${n} books`);
