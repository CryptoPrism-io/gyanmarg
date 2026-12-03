import { useCallback, useEffect, useState } from 'react';
import { hasPathway, loadPathway } from '@/data/pathway-loader';
import type { PathwayLevel } from '@/types';

export type PathwayState =
  | { status: 'loading'; levels: null }
  | { status: 'ready'; levels: PathwayLevel[] }
  | { status: 'error'; levels: null; retry: () => void };

const NO_LEVELS: PathwayLevel[] = [];
const LOADING: PathwayState = { status: 'loading', levels: null };

// Read during render so a module that already loaded shows at once, with no skeleton frame.
const loaded = new Map<string, PathwayLevel[]>();

/** Lesson content for one module. A module id with no pathway is `ready` with no levels. */
export function usePathway(moduleId: string | undefined): PathwayState {
  const [failedId, setFailedId] = useState<string | null>(null);
  const [, setLoadedCount] = useState(0);
  const [attempt, setAttempt] = useState(0);

  const loadable = moduleId !== undefined && hasPathway(moduleId);
  const levels = loadable ? loaded.get(moduleId) : NO_LEVELS;

  useEffect(() => {
    if (!loadable || loaded.has(moduleId)) return;
    let stale = false;
    loadPathway(moduleId).then(
      (result) => {
        loaded.set(moduleId, result);
        if (!stale) setLoadedCount((n) => n + 1);
      },
      () => {
        if (!stale) setFailedId(moduleId);
      },
    );
    return () => {
      stale = true;
    };
  }, [moduleId, loadable, attempt]);

  const retry = useCallback(() => {
    setFailedId(null);
    setAttempt((n) => n + 1);
  }, []);

  if (levels) return { status: 'ready', levels };
  if (failedId === moduleId) return { status: 'error', levels: null, retry };
  return LOADING;
}
