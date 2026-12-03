/** Lookups over the content-free lesson index: where a lesson sits, what comes after it, where to resume. */
import { moduleCategories } from '@/data/categories';
import { modulesMeta, type ModuleMeta } from '@/data/modules-meta';
import { pathwayIndex } from '@/data/pathway-index.generated';
import type { ModuleCategory, PathwayLessonSummary, PathwayLevelSummary } from '@/types';
import type { NextStop } from '@/reader/types';

export const moduleById: ReadonlyMap<string, ModuleMeta> = new Map(modulesMeta.map((m) => [m.id, m]));

export interface Shelf {
  category: ModuleCategory;
  modules: ModuleMeta[];
}

export const shelves: Shelf[] = [...moduleCategories]
  .sort((a, b) => a.order - b.order)
  .map((category) => ({
    category,
    modules: category.moduleIds.flatMap((id) => moduleById.get(id) ?? []),
  }))
  .filter((shelf) => shelf.modules.length > 0);

/** A module a reader can open: marked available and present in the lesson index. */
export const isReadable = (moduleId: string): boolean => Boolean(moduleById.get(moduleId)?.isAvailable && pathwayIndex[moduleId]?.length);

const readableInOrder: string[] = [...new Set(shelves.flatMap((s) => s.modules.map((m) => m.id)))].filter(isReadable);

export const levelsOf = (moduleId: string): PathwayLevelSummary[] => pathwayIndex[moduleId] ?? [];

const lessonIdCache = new Map<string, string[]>();
export function lessonIdsOf(moduleId: string): string[] {
  let ids = lessonIdCache.get(moduleId);
  if (!ids) {
    ids = levelsOf(moduleId).flatMap((level) => level.lessons.map((l) => l.id));
    lessonIdCache.set(moduleId, ids);
  }
  return ids;
}

export const lessonPath = (moduleId: string, lessonId: string): string => `/m/${moduleId}/${lessonId}`;
export const modulePath = (moduleId: string): string => `/m/${moduleId}`;

export interface LessonPlace {
  level: PathwayLevelSummary;
  levelIndex: number;
  lesson: PathwayLessonSummary;
  lessonIndex: number;
}

export function locate(moduleId: string, lessonId: string | undefined): LessonPlace | null {
  const levels = levelsOf(moduleId);
  for (let levelIndex = 0; levelIndex < levels.length; levelIndex++) {
    const lessonIndex = levels[levelIndex].lessons.findIndex((l) => l.id === lessonId);
    if (lessonIndex !== -1) return { level: levels[levelIndex], levelIndex, lesson: levels[levelIndex].lessons[lessonIndex], lessonIndex };
  }
  return null;
}

/** "Level 3: Your Future Self" and "Your Future Self" both read as the latter. */
export const levelName = (level: PathwayLevelSummary): string => level.title.replace(/^Level\s+\d+\s*[:.-]\s*/i, '');

/**
 * The module an endless reader continues into: the next unfinished module on the same shelf, then one the
 * reader has started, then the next unfinished module in Library order.
 */
export function relatedModule(moduleId: string, completed: ReadonlySet<string>): string | null {
  const unfinished = (id: string) => id !== moduleId && isReadable(id) && completedIn(id, completed) < lessonIdsOf(id).length;
  const shelf = shelves.find((s) => s.modules.some((m) => m.id === moduleId))?.modules.map((m) => m.id) ?? [];
  const after = <T,>(list: T[], item: T): T[] => {
    const i = list.indexOf(item);
    return [...list.slice(i + 1), ...list.slice(0, Math.max(i, 0))];
  };
  return (
    after(shelf, moduleId).find(unfinished) ??
    readableInOrder.find((id) => unfinished(id) && completedIn(id, completed) > 0) ??
    after(readableInOrder, moduleId).find(unfinished) ??
    null
  );
}

export interface NextOptions {
  /** Continue into a related module when this one ends. Off: the last lesson leads back to the Library. */
  endless: boolean;
  completed: ReadonlySet<string>;
}

export function nextStop(moduleId: string, place: LessonPlace, { endless, completed }: NextOptions): NextStop {
  const levels = levelsOf(moduleId);
  const sibling = place.level.lessons[place.lessonIndex + 1];
  if (sibling) return { kind: 'lesson', to: lessonPath(moduleId, sibling.id), label: 'Next lesson', title: sibling.title };

  const nextLevel = levels.slice(place.levelIndex + 1).find((level) => level.lessons.length > 0);
  if (nextLevel) return { kind: 'level', to: lessonPath(moduleId, nextLevel.lessons[0].id), label: 'Next level', title: levelName(nextLevel) };

  const nextModuleId = endless ? relatedModule(moduleId, completed) : null;
  const resume = nextModuleId ? resumePlace(nextModuleId, completed) : null;
  if (nextModuleId && resume) {
    return { kind: 'module', to: lessonPath(nextModuleId, resume.lesson.id), label: 'Next module', title: moduleById.get(nextModuleId)!.title };
  }

  return { kind: 'library', to: '/', label: 'Module finished', title: 'Back to the Library' };
}

/** The module id a `NextStop` leads into, when it leaves the current module. */
export const nextModuleOf = (stop: NextStop): string | null => (stop.kind === 'module' ? stop.to.split('/')[2] : null);

/** The first lesson not yet read, or the first lesson when all are read. */
export function resumePlace(moduleId: string, completed: ReadonlySet<string>, after?: string): LessonPlace | null {
  const ids = lessonIdsOf(moduleId);
  if (!ids.length) return null;
  const start = after ? ids.indexOf(after) + 1 : 0;
  const id = ids.slice(start).find((x) => !completed.has(x)) ?? ids.find((x) => !completed.has(x)) ?? ids[0];
  return locate(moduleId, id);
}

export const completedIn = (moduleId: string, completed: ReadonlySet<string>): number => lessonIdsOf(moduleId).reduce((n, id) => n + (completed.has(id) ? 1 : 0), 0);
