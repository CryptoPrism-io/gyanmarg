import { useEffect, useMemo, useState } from 'react';
import { modulesMeta } from '@/data/modules-meta';

export interface SearchResult {
  moduleId: string;
  moduleName: string;
  levelName: string;
  lessonId: string;
  lessonTitle: string;
}

// Built the first time search opens, from the content-free index, so search covers every
// lesson without downloading lesson text.
let searchIndex: SearchResult[] | null = null;
let searchIndexLoad: Promise<SearchResult[]> | null = null;

function loadSearchIndex(): Promise<SearchResult[]> {
  searchIndexLoad ??= import('@/data/pathway-index.generated').then(({ pathwayIndex }) => {
    const index: SearchResult[] = [];
    for (const mod of modulesMeta) {
      if (!mod.isAvailable) continue;
      for (const level of pathwayIndex[mod.id] ?? []) {
        for (const lesson of level.lessons) {
          index.push({ moduleId: mod.id, moduleName: mod.title, levelName: level.title, lessonId: lesson.id, lessonTitle: lesson.title });
        }
      }
    }
    searchIndex = index;
    return index;
  });
  // A failed download must not stick: the next time search opens it tries again.
  searchIndexLoad.catch(() => {
    searchIndexLoad = null;
  });
  return searchIndexLoad;
}

function matchScore(text: string, query: string): number {
  const lower = text.toLowerCase();
  if (lower === query) return 100;
  if (lower.startsWith(query)) return 80;
  if (lower.includes(query)) return 60;
  const words = query.split(/\s+/);
  const matched = words.filter((w) => lower.includes(w)).length;
  if (matched === words.length) return 50;
  return matched > 0 ? 30 * (matched / words.length) : 0;
}

export interface ModuleHit {
  id: string;
  title: string;
  subtitle: string;
}

/** Lesson and module matches for `query`. The index loads once `active` is true. */
export function useSearch(active: boolean, query: string) {
  const [index, setIndex] = useState<SearchResult[] | null>(searchIndex);

  useEffect(() => {
    if (!active || index) return;
    let stale = false;
    loadSearchIndex().then(
      (loaded) => {
        if (!stale) setIndex(loaded);
      },
      () => {},
    );
    return () => {
      stale = true;
    };
  }, [active, index]);

  return useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return { modules: [] as ModuleHit[], lessons: [] as SearchResult[], total: index?.length ?? 0 };
    const modules = modulesMeta
      .filter((m) => m.isAvailable && matchScore(`${m.title} ${m.subtitle}`, q) >= 50)
      .slice(0, 5)
      .map(({ id, title, subtitle }) => ({ id, title, subtitle }));
    const scored: { result: SearchResult; score: number }[] = [];
    for (const item of index ?? []) {
      const score = matchScore(item.lessonTitle, q) * 3 + matchScore(item.moduleName, q) * 2;
      if (score > 0) scored.push({ result: item, score });
    }
    scored.sort((a, b) => b.score - a.score);
    return { modules, lessons: scored.slice(0, 20).map((s) => s.result), total: index?.length ?? 0 };
  }, [query, index]);
}
