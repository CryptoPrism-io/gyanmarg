/** Optional quiz checks: one JSON file per module, loaded only when the reader turns quiz checks on. */
import type { Card } from '@/reader/types';

export interface Quiz {
  question: string;
  options: string[];
  correct: number;
  explanation: string;
}

type QuizFile = Record<string, Quiz>;

const files = import.meta.glob<QuizFile>('../data/quizzes/*.json', { import: 'default' });
const importerOf = (moduleId: string) => files[`../data/quizzes/${moduleId}.json`];

const pending = new Map<string, Promise<QuizFile>>();
const loaded = new Map<string, QuizFile>();

export function loadQuizzes(moduleId: string): Promise<QuizFile> {
  const cached = pending.get(moduleId);
  if (cached) return cached;
  const importer = importerOf(moduleId);
  const promise = importer ? importer() : Promise.resolve({});
  pending.set(moduleId, promise);
  promise.then(
    (file) => loaded.set(moduleId, file),
    () => pending.delete(moduleId),
  );
  return promise;
}

/** The quiz for a lesson once its module file is loaded: `undefined` while loading, `null` when the lesson has none. */
export function quizIfLoaded(moduleId: string, lessonId: string): Quiz | null | undefined {
  const file = loaded.get(moduleId);
  if (!file) return importerOf(moduleId) ? undefined : null;
  return file[lessonId] ?? null;
}

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

/**
 * The source data puts the right answer in the longest option most of the time and almost never last,
 * so options are shuffled. The seed is the lesson id, so a lesson shows the same order on every visit.
 */
export function shuffleQuiz(quiz: Quiz, seed: string): Quiz {
  let state = hash(seed) || 1;
  const random = () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 4294967296;
  };
  const order = quiz.options.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return { ...quiz, options: order.map((i) => quiz.options[i]), correct: order.indexOf(quiz.correct) };
}

/** Appends the lesson's quiz as the last card, before the end card every layout draws. */
export function withQuiz(cards: Card[], quiz: Quiz | null | undefined): Card[] {
  const last = cards[cards.length - 1];
  if (!quiz || !last) return cards;
  return [...cards, { id: `${last.lessonId}-quiz`, type: 'quiz', lessonId: last.lessonId, moduleId: last.moduleId, title: 'Quick check', content: quiz.question, quiz: shuffleQuiz(quiz, last.lessonId) }];
}
