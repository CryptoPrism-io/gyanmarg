/** Where every lesson sits, from the titles index, so the analytics never load lesson content to place one. */
import { isReadable, levelsOf, moduleById, shelves } from '@/lib/catalog';
import { pathwayTitles } from '@/data/pathway-titles.generated';
import type { ModuleCategory } from '@/types';

export interface LessonFacts {
  moduleId: string;
  lessonId: string;
  title: string;
  minutes: number;
  levelIndex: number;
  levelCount: number;
  /** Order within the module, from 0. */
  position: number;
  moduleLessons: number;
}

let index: Map<string, LessonFacts> | null = null;

function build(): Map<string, LessonFacts> {
  const map = new Map<string, LessonFacts>();
  for (const moduleId of Object.keys(pathwayTitles)) {
    const levels = levelsOf(moduleId);
    const moduleLessons = levels.reduce((n, l) => n + l.lessons.length, 0);
    let position = 0;
    levels.forEach((level, levelIndex) => {
      for (const lesson of level.lessons) {
        if (!map.has(lesson.id)) {
          map.set(lesson.id, { moduleId, lessonId: lesson.id, title: lesson.title, minutes: lesson.duration, levelIndex, levelCount: levels.length, position, moduleLessons });
        }
        position++;
      }
    });
  }
  return map;
}

export const lessonFacts = (lessonId: string): LessonFacts | undefined => (index ??= build()).get(lessonId);

export const moduleTitle = (moduleId: string): string => moduleById.get(moduleId)?.title ?? moduleId;

export const categoryOf = (moduleId: string): ModuleCategory | undefined => shelves.find((s) => s.modules.some((m) => m.id === moduleId))?.category;

/** Readable modules on the same shelf, in shelf order, without the module itself. */
export const shelfmates = (moduleId: string): string[] =>
  (shelves.find((s) => s.modules.some((m) => m.id === moduleId))?.modules ?? []).map((m) => m.id).filter((id) => id !== moduleId && isReadable(id));

export const readableModules = (): string[] => [...new Set(shelves.flatMap((s) => s.modules.map((m) => m.id)))].filter(isReadable);
