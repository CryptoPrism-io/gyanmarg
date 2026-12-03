import { useEffect, useState } from 'react';
import { useProgress } from '@/state/progress';

type Catalog = typeof import('@/lib/catalog');

export type ContinueTarget =
  | { kind: 'loading' }
  | { kind: 'none' }
  | { kind: 'lesson'; to: string; lessonTitle: string; moduleTitle: string };

// The catalog carries the titles index, which the entry chunk must not import, so the shell loads it on demand.
let catalog: Catalog | null = null;
const loadCatalog = (): Promise<Catalog> => import('@/lib/catalog').then((m) => (catalog = m));

/** The lesson the reader last had open, as the Library's Continue row resumes it. */
export function useContinue(): ContinueTarget {
  const lastRead = useProgress((s) => s.lastRead);
  const [loaded, setLoaded] = useState(catalog);
  useEffect(() => {
    if (!loaded) loadCatalog().then(setLoaded, () => {});
  }, [loaded]);

  if (!loaded) return { kind: 'loading' };
  const place = lastRead && loaded.isReadable(lastRead.moduleId) ? loaded.locate(lastRead.moduleId, lastRead.lessonId) : null;
  if (!lastRead || !place) return { kind: 'none' };
  return {
    kind: 'lesson',
    to: loaded.lessonPath(lastRead.moduleId, place.lesson.id),
    lessonTitle: place.lesson.title,
    moduleTitle: loaded.moduleById.get(lastRead.moduleId)!.title,
  };
}
