import { useEffect, useMemo, useRef } from 'react';
import type { ReaderMode } from '@/state/modes';
import { useProgress } from '@/state/progress';
import type { Card } from './types';

/** A stretch with no new card counts as this much at most, so a reader who walks away does not inflate their minutes. */
const IDLE_CAP_MS = 5 * 60_000;

const words = (s: string | undefined): number => (s ? s.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length : 0);

export function cardWords(card: Card): number {
  if (card.type === 'quiz' || card.type === 'visualization') return words(card.title);
  if (card.quote) return words(card.title) + words(card.quote.text);
  if (card.table) return words([card.title, ...card.table.headers, ...card.table.rows.flat()].join(' '));
  return words(card.title) + words(card.kicker) + words(card.content);
}

interface Visit {
  startedAt: string;
  first: number;
  furthest: number;
  activeMs: number;
  /** When the current visible stretch began, or null while the tab is hidden. */
  since: number | null;
  completed: boolean;
}

export interface ReadingLogger {
  /** The reader reached this card; `cards.length` means the end card. */
  seen: (card: number) => void;
  finished: () => void;
}

/**
 * Logs one visit per open lesson: written when the lesson finishes, when the tab hides and when the reader
 * leaves it. Each write replaces the last one for the same visit.
 */
export function useReadingLog(moduleId: string, lessonId: string, cards: Card[], mode: ReaderMode, start: number): ReadingLogger {
  const latest = useRef({ cards, mode });
  useEffect(() => {
    latest.current = { cards, mode };
  });
  const visit = useRef<Visit | null>(null);
  const startRef = useRef(start);
  // The Lesson stays mounted across auto-next, so each lesson's opening card is read fresh; this effect runs before the visit effect below.
  useEffect(() => {
    startRef.current = start;
  });

  const logger = useMemo(() => {
    const tick = (v: Visit) => {
      const now = Date.now();
      if (v.since !== null) v.activeMs += Math.min(now - v.since, IDLE_CAP_MS);
      v.since = document.visibilityState === 'hidden' ? null : now;
    };
    const write = (v: Visit) => {
      const { cards: all, mode: m } = latest.current;
      const total = all.length;
      const last = v.completed ? total - 1 : Math.min(v.furthest, total - 1);
      const first = Math.min(v.first, Math.max(last, 0));
      const activeSeconds = Math.round(v.activeMs / 1000);
      if (!v.completed && last <= first && activeSeconds < 5) return;
      useProgress.getState().logSession({
        lessonId,
        moduleId,
        startedAt: v.startedAt,
        endedAt: new Date().toISOString(),
        activeSeconds,
        cardsSeen: total ? last - first + 1 : 0,
        totalCards: total,
        mode: m,
        completed: v.completed,
        wordsRead: all.slice(first, last + 1).reduce((n, c) => n + cardWords(c), 0),
      });
    };
    return {
      tick, write,
      seen: (card: number) => {
        const v = visit.current;
        if (!v) return;
        tick(v);
        v.furthest = Math.max(v.furthest, card);
      },
      finished: () => {
        const v = visit.current;
        if (!v) return;
        tick(v);
        v.completed = true;
        write(v);
      },
    };
  }, [moduleId, lessonId]);

  useEffect(() => {
    const first = startRef.current;
    const v: Visit = {
      startedAt: new Date().toISOString(),
      first,
      furthest: first,
      activeMs: 0,
      since: document.visibilityState === 'hidden' ? null : Date.now(),
      completed: false,
    };
    visit.current = v;
    const onVisibility = () => {
      logger.tick(v);
      if (document.visibilityState === 'hidden') logger.write(v);
    };
    const onPageHide = () => {
      logger.tick(v);
      logger.write(v);
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onPageHide);
      logger.tick(v);
      logger.write(v);
      if (visit.current === v) visit.current = null;
    };
  }, [logger]);

  return useMemo(() => ({ seen: logger.seen, finished: logger.finished }), [logger]);
}
