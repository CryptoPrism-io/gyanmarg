import { useEffect, useMemo, useState, useCallback } from 'react';
import { modulesMeta } from '@/data/modules-meta';

export interface SearchResult {
  moduleId: string;
  moduleName: string;
  moduleIcon: string;
  levelId: string;
  levelName: string;
  lessonId: string;
  lessonTitle: string;
  lessonType: string;
  xpReward: number;
}

// Built the first time search opens, from the content-free index, so search covers every
// module without downloading lesson text. The Navbar mounts this hook on every screen,
// so the index itself is a dynamic import.
let _searchIndex: SearchResult[] | null = null;
let _searchIndexLoad: Promise<SearchResult[]> | null = null;

function loadSearchIndex(): Promise<SearchResult[]> {
  _searchIndexLoad ??= import('@/data/pathway-index.generated').then(({ pathwayIndex }) => {
    const index: SearchResult[] = [];
    for (const mod of modulesMeta) {
      const levels = pathwayIndex[mod.id];
      if (!mod.isAvailable || !levels) continue;
      for (const level of levels) {
        for (const lesson of level.lessons) {
          index.push({
            moduleId: mod.id,
            moduleName: mod.title,
            moduleIcon: mod.icon,
            levelId: level.id,
            levelName: level.title,
            lessonId: lesson.id,
            lessonTitle: lesson.title,
            lessonType: lesson.type,
            xpReward: lesson.xpReward,
          });
        }
      }
    }
    _searchIndex = index;
    return index;
  });
  // A failed download must not stick: the next time search opens it tries again.
  _searchIndexLoad.catch(() => {
    _searchIndexLoad = null;
  });
  return _searchIndexLoad;
}

// Simple fuzzy match — case-insensitive substring
function matchScore(text: string, query: string): number {
  const lower = text.toLowerCase();
  const q = query.toLowerCase();
  if (lower === q) return 100;
  if (lower.startsWith(q)) return 80;
  if (lower.includes(q)) return 60;
  // Check individual words
  const words = q.split(/\s+/);
  const matchedWords = words.filter(w => lower.includes(w));
  if (matchedWords.length === words.length) return 50;
  if (matchedWords.length > 0) return 30 * (matchedWords.length / words.length);
  return 0;
}

export function useSearch() {
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);

  const [index, setIndex] = useState<SearchResult[] | null>(_searchIndex);

  useEffect(() => {
    if (!isOpen || index) return;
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
  }, [isOpen, index]);

  const results = useMemo(() => {
    if (!index || !query || query.length < 2) return [];

    const scored: { result: SearchResult; score: number }[] = [];

    for (const item of index) {
      // Score on title (highest weight) and module name
      const titleScore = matchScore(item.lessonTitle, query) * 3;
      const moduleScore = matchScore(item.moduleName, query) * 2;
      const totalScore = titleScore + moduleScore;

      if (totalScore > 0) {
        scored.push({ result: item, score: totalScore });
      }
    }

    // Sort by score descending, limit to 20
    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, 20).map(s => s.result);
  }, [query, index]);

  // Group results by module
  const groupedResults = useMemo(() => {
    const groups: Record<string, { moduleName: string; moduleIcon: string; results: SearchResult[] }> = {};
    for (const r of results) {
      if (!groups[r.moduleId]) {
        groups[r.moduleId] = { moduleName: r.moduleName, moduleIcon: r.moduleIcon, results: [] };
      }
      groups[r.moduleId].results.push(r);
    }
    return Object.entries(groups);
  }, [results]);

  const open = useCallback(() => setIsOpen(true), []);
  const close = useCallback(() => { setIsOpen(false); setQuery(''); }, []);

  return {
    query,
    setQuery,
    results,
    groupedResults,
    isOpen,
    open,
    close,
    totalIndexed: index?.length ?? 0,
  };
}
