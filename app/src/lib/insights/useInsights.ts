import { useEffect, useMemo, useState } from 'react';
import { loadPathway } from '@/data/pathway-loader';
import { useProgress } from '@/state/progress';
import { allTallies } from '@/state/readingLog';
import { lessonFacts, moduleTitle } from './lessons';
import { finishedByModule, pickReview, saved } from './notes';
import { flowPath } from './path';
import {
  calendar, completionRate, modeUsage, speedTrend, streaks, timeOfDayHistogram, topCategories, topModules, totals, wpmOf,
} from './reading';

type LoadStatus = 'loading' | 'ready' | 'error';

export interface Note {
  lessonId: string;
  moduleId: string;
  title: string;
  /** Null while the module's lessons download, or when that failed. */
  takeaway: string | null;
}

export interface NoteGroup {
  moduleId: string;
  title: string;
  status: LoadStatus;
  notes: Note[];
}

// Takeaways by lesson id, per module, kept for the session so a second visit to You shows them at once.
const takeaways = new Map<string, Map<string, string>>();
const failed = new Set<string>();

function useTakeaways(moduleIds: string[]): { status: (moduleId: string) => LoadStatus; retry: () => void } {
  const [, setLoads] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const key = moduleIds.join(',');
  useEffect(() => {
    let live = true;
    for (const moduleId of key ? key.split(',') : []) {
      if (takeaways.has(moduleId)) continue;
      failed.delete(moduleId);
      loadPathway(moduleId).then(
        (levels) => {
          takeaways.set(moduleId, new Map(levels.flatMap((l) => l.lessons.map((x) => [x.id, x.content.keyTakeaway] as const))));
          if (live) setLoads((n) => n + 1);
        },
        () => {
          failed.add(moduleId);
          if (live) setLoads((n) => n + 1);
        },
      );
    }
    return () => {
      live = false;
    };
  }, [key, attempt]);
  return {
    status: (moduleId) => (takeaways.has(moduleId) ? 'ready' : failed.has(moduleId) ? 'error' : 'loading'),
    retry: () => setAttempt((n) => n + 1),
  };
}

const noteOf = (lessonId: string): Note => {
  const facts = lessonFacts(lessonId)!;
  return { lessonId, moduleId: facts.moduleId, title: facts.title, takeaway: takeaways.get(facts.moduleId)?.get(lessonId) ?? null };
};

/**
 * Everything the You screen shows, from the progress store. Takeaways download per module, and only once
 * `withNotes` is set, so the Reading and Your path tabs never fetch lesson text.
 */
export function useInsights(withNotes: boolean) {
  const completed = useProgress((s) => s.completed);
  const stored = useProgress((s) => s.streak);
  const readingLog = useProgress((s) => s.readingLog);
  const starred = useProgress((s) => s.starredCards);
  const reviewedAt = useProgress((s) => s.reviewedAt);
  const lastRead = useProgress((s) => s.lastRead);
  const markReviewed = useProgress((s) => s.markReviewed);
  const [now] = useState(() => new Date());

  const reading = useMemo(() => {
    const tallies = allTallies(readingLog);
    return {
      totals: totals(tallies, completed),
      streak: streaks(tallies, stored, now),
      calendar: calendar(tallies, now),
      timeOfDay: timeOfDayHistogram(tallies),
      modes: modeUsage(tallies),
      topModules: topModules(tallies, completed),
      topCategories: topCategories(tallies, completed),
      wpm: wpmOf(tallies),
      speedTrend: speedTrend(tallies, now),
      completionRate: completionRate(tallies),
      path: flowPath(tallies, completed, lastRead, now),
    };
  }, [readingLog, completed, stored, lastRead, now]);

  const groups = useMemo(() => finishedByModule(completed), [completed]);
  const loads = useTakeaways(withNotes ? groups.map((g) => g.moduleId) : []);
  // Review picks are chosen when the screen opens, so marking one reviewed does not reshuffle the five on screen.
  const [reviewIds] = useState(() => pickReview(completed, reviewedAt, now));

  const savedCards = useMemo(() => saved(starred), [starred]);

  const notes: NoteGroup[] = groups.map((g) => ({ moduleId: g.moduleId, title: g.title, status: loads.status(g.moduleId), notes: g.items.map(noteOf) }));
  const review = reviewIds.map(noteOf).map((n) => ({ ...n, moduleTitle: moduleTitle(n.moduleId) }));

  return {
    ...reading,
    notes,
    notesLoading: notes.some((g) => g.status === 'loading'),
    retryNotes: loads.retry,
    review,
    reviewLoading: review.some((n) => n.takeaway === null && loads.status(n.moduleId) === 'loading'),
    markReviewed,
    saved: savedCards,
  };
}

export type Insights = ReturnType<typeof useInsights>;
