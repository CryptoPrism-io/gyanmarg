/** Things to remember: each finished lesson's takeaway, saved cards and quotes, and which five to review next. */
import type { StarredCard } from '@/state/migrate';
import type { ReviewedAt } from '@/state/readingLog';
import { lessonFacts, moduleTitle } from './lessons';

export interface ModuleGroup<T> {
  moduleId: string;
  title: string;
  items: T[];
}

function groupByModule<T>(items: T[], moduleOf: (item: T) => string | undefined): ModuleGroup<T>[] {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const moduleId = moduleOf(item);
    if (!moduleId) continue;
    groups.set(moduleId, [...(groups.get(moduleId) ?? []), item]);
  }
  return [...groups.entries()].map(([moduleId, list]) => ({ moduleId, title: moduleTitle(moduleId), items: list }));
}

/**
 * Finished lessons grouped by module, the module read most recently first and lessons in book order.
 * Ids the titles index no longer knows are left out.
 */
export function finishedByModule(completed: readonly string[]): ModuleGroup<string>[] {
  const recency = new Map<string, number>();
  completed.forEach((id, i) => {
    const m = lessonFacts(id)?.moduleId;
    if (m) recency.set(m, i);
  });
  return groupByModule([...completed], (id) => lessonFacts(id)?.moduleId)
    .map((g) => ({ ...g, items: g.items.sort((a, b) => lessonFacts(a)!.position - lessonFacts(b)!.position) }))
    .sort((a, b) => recency.get(b.moduleId)! - recency.get(a.moduleId)!);
}

export interface Saved {
  cards: ModuleGroup<StarredCard>[];
  quotes: StarredCard[];
}

/** Saved cards by module, newest first, with quotations also listed on their own. */
export function saved(starred: readonly StarredCard[]): Saved {
  const newest = [...starred].sort((a, b) => b.starredAt.localeCompare(a.starredAt));
  return { cards: groupByModule(newest, (c) => c.moduleId), quotes: newest.filter((c) => c.cardType === 'quote') };
}

const DAY_MS = 86_400_000;

/**
 * Up to `count` finished lessons to review: never reviewed first, then the longest since a review.
 * Ties go to the lesson finished earlier. A lesson reviewed in the last day waits, unless nothing else is left.
 */
export function pickReview(completed: readonly string[], reviewedAt: ReviewedAt, now: Date, count = 5): string[] {
  const known = completed.filter((id) => lessonFacts(id));
  const order = new Map(known.map((id, i) => [id, i]));
  const byAge = [...known].sort((a, b) => (reviewedAt[a] ?? '').localeCompare(reviewedAt[b] ?? '') || order.get(a)! - order.get(b)!);
  const due = byAge.filter((id) => !reviewedAt[id] || now.getTime() - Date.parse(reviewedAt[id]) >= DAY_MS);
  return (due.length ? due : byAge).slice(0, count);
}
