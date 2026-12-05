/** Lookups over the content-free titles index: where a lesson sits, what comes after it, where to resume. */
import { moduleCategories } from '@/data/categories';
import { modulesMeta, type ModuleMeta } from '@/data/modules-meta';
import { pathwayTitles } from '@/data/pathway-titles.generated';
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
export const isReadable = (moduleId: string): boolean => Boolean(moduleById.get(moduleId)?.isAvailable && pathwayTitles[moduleId]?.length);

const readableInOrder: string[] = [...new Set(shelves.flatMap((s) => s.modules.map((m) => m.id)))].filter(isReadable);

const levelCache = new Map<string, PathwayLevelSummary[]>();
export function levelsOf(moduleId: string): PathwayLevelSummary[] {
  let levels = levelCache.get(moduleId);
  if (!levels) {
    levels = (pathwayTitles[moduleId] ?? []).map(([id, title, description, lessons]) => ({
      id,
      title,
      description,
      lessons: lessons.map(([id, title, duration]) => ({ id, title, duration })),
    }));
    levelCache.set(moduleId, levels);
  }
  return levels;
}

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

export interface FeedStop {
  moduleId: string;
  lessonId: string;
}

/**
 * The lessons an endless feed draws from, in order: two from the open module for every one from elsewhere.
 * Elsewhere is the open module's shelf, then modules the reader has started, each from where they left off.
 */
export function* feedQueue(moduleId: string, lessonId: string, completed: ReadonlySet<string>): Generator<FeedStop> {
  const own = lessonIdsOf(moduleId);
  const home = own.slice(Math.max(0, own.indexOf(lessonId)));
  const shelf = shelves.find((s) => s.modules.some((m) => m.id === moduleId))?.modules.map((m) => m.id) ?? [];
  const started = readableInOrder.filter((id) => completedIn(id, completed) > 0);
  const others = [...new Set([...shelf, ...started])]
    .filter((id) => id !== moduleId && isReadable(id))
    .map((id) => {
      const ids = lessonIdsOf(id);
      const from = resumePlace(id, completed)?.lesson.id;
      return { id, lessons: ids.slice(Math.max(0, from ? ids.indexOf(from) : 0)) };
    })
    .filter((o) => o.lessons.length > 0);

  let h = 0;
  let turn = 0;
  while (h < home.length || others.some((o) => o.lessons.length)) {
    for (let k = 0; k < 2 && h < home.length; k++) yield { moduleId, lessonId: home[h++] };
    const pool = others.filter((o) => o.lessons.length);
    if (pool.length) {
      const other = pool[turn++ % pool.length];
      yield { moduleId: other.id, lessonId: other.lessons.shift()! };
    }
  }
}

/** The lesson a first visit opens: The Rule of 72. Its title and minutes are read from the index, never written here. */
export const STARTER: FeedStop = { moduleId: 'wealth-building', lessonId: 'wb-5' };

/** The module and lesson a lesson path such as `/m/stoicism/stoic-002` points at. */
export function parseLessonPath(to: string): FeedStop | null {
  const [, m, moduleId, lessonId] = to.split('/');
  return m === 'm' && moduleId && lessonId ? { moduleId, lessonId } : null;
}

export interface ShortLesson extends FeedStop {
  title: string;
  minutes: number;
}

/** A lesson's title and minutes from the index, or null when the index does not have it. */
export function lessonSummary(moduleId: string, lessonId: string): ShortLesson | null {
  const lesson = isReadable(moduleId) ? locate(moduleId, lessonId)?.lesson : undefined;
  return lesson ? { moduleId, lessonId, title: lesson.title, minutes: lesson.duration } : null;
}

/**
 * One short lesson (at most `maxMinutes`) the reader has not finished, other than the open one and those in `skip`:
 * from this module first (after the open lesson, then before it), then from modules the reader has started, then the starter.
 */
export function shortLesson(moduleId: string, lessonId: string, completed: ReadonlySet<string>, skip: readonly string[] = [], maxMinutes = 5): ShortLesson | null {
  const fits = (m: string, id: string): ShortLesson | null => {
    if (id === lessonId || skip.includes(id) || completed.has(id)) return null;
    const hit = lessonSummary(m, id);
    // "Reward:" entries are visualization extras, not lessons to suggest.
    return hit && hit.minutes <= maxMinutes && !/^Reward:/.test(hit.title) ? hit : null;
  };
  const firstIn = (m: string, ids: string[]): ShortLesson | null => {
    for (const id of ids) {
      const hit = fits(m, id);
      if (hit) return hit;
    }
    return null;
  };
  const own = lessonIdsOf(moduleId);
  const at = Math.max(0, own.indexOf(lessonId));
  const sameModule = firstIn(moduleId, [...own.slice(at + 1), ...own.slice(0, at)]);
  if (sameModule) return sameModule;
  for (const m of readableInOrder) {
    if (m === moduleId || completedIn(m, completed) === 0) continue;
    const hit = firstIn(m, lessonIdsOf(m));
    if (hit) return hit;
  }
  return fits(STARTER.moduleId, STARTER.lessonId);
}
