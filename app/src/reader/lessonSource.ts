/** Lessons other than the open one, as cards: the article's run-on into the next lesson and the feed's stream. */
import { loadPathway } from '@/data/pathway-loader';
import { loadQuizzes, withQuiz } from '@/lib/quizzes';
import { getLevelImage } from '@/lib/moduleImages';
import type { PathwayLesson, PathwayLevel } from '@/types';
import { buildCards, type CardContext } from './useCardStack';
import type { Card } from './types';

export interface LoadedLesson {
  moduleId: string;
  lesson: PathwayLesson;
  cards: Card[];
}

export const cardContext = (moduleId: string, level: PathwayLevel, index: number): CardContext => ({
  moduleId,
  image: getLevelImage(level.id, moduleId),
  isLastLessonInLevel: index === level.lessons.length - 1,
});

export async function loadLesson(moduleId: string, lessonId: string, quizzes: boolean): Promise<LoadedLesson | null> {
  const [levels, quizFile] = await Promise.all([loadPathway(moduleId), quizzes ? loadQuizzes(moduleId).catch(() => ({})) : {}]);
  for (const level of levels) {
    const index = level.lessons.findIndex((l) => l.id === lessonId);
    if (index === -1) continue;
    const lesson = level.lessons[index];
    const quiz = (quizFile as Record<string, Parameters<typeof withQuiz>[1]>)[lessonId];
    return { moduleId, lesson, cards: withQuiz(buildCards(lesson, cardContext(moduleId, level, index)), quiz) };
  }
  return null;
}
