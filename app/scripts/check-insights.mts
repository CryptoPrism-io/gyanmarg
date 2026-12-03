// Proves the You screen's numbers and the flow path from synthetic reading logs, one per reader we design for.
// Run from app/: node scripts/check-insights.mts
process.env.TZ = 'UTC';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { createServer } = await import(path.join(APP, 'node_modules/vite/dist/node/index.js'));

let failed = 0;
const assert = (ok: boolean, msg: string) => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${msg}`);
  if (!ok) failed++;
};
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

const server = await createServer({
  root: APP,
  configFile: path.join(APP, 'vite.config.ts'),
  server: { middlewareMode: true, fs: { strict: false } },
  appType: 'custom',
  logLevel: 'silent',
  optimizeDeps: { noDiscovery: true, include: [] },
});

try {
  const log = await server.ssrLoadModule('/src/state/readingLog.ts');
  const r = await server.ssrLoadModule('/src/lib/insights/reading.ts');
  const n = await server.ssrLoadModule('/src/lib/insights/notes.ts');
  const p = await server.ssrLoadModule('/src/lib/insights/path.ts');
  const { lessonFacts } = await server.ssrLoadModule('/src/lib/insights/lessons.ts');
  const { levelsOf } = await server.ssrLoadModule('/src/lib/catalog.ts');

  const NOW = new Date('2026-12-03T15:00:00Z'); // a Thursday
  type Visit = Record<string, unknown>;
  const visit = (lessonId: string, startedAt: string, extra: Visit = {}): Visit => ({
    lessonId, moduleId: lessonFacts(lessonId)?.moduleId ?? 'stoicism', startedAt, endedAt: startedAt,
    activeSeconds: 300, cardsSeen: 10, totalCards: 10, mode: 'reels', completed: true, wordsRead: 1190, ...extra,
  });
  const logOf = (visits: Visit[]) => visits.reduce((acc: unknown, v) => log.recordSession(acc, v), log.EMPTY_LOG);
  const talliesOf = (visits: Visit[]) => log.allTallies(logOf(visits));
  const stoic = levelsOf('stoicism').flatMap((l: { lessons: { id: string }[] }) => l.lessons.map((x) => x.id)) as string[];
  const NO_STREAK = { current: 0, longest: 0, lastActiveDate: null };

  const week = [
    visit(stoic[0], '2026-11-30T08:10:00Z'),
    visit(stoic[1], '2026-12-01T13:00:00Z', { mode: 'speed', activeSeconds: 120 }),
    visit(stoic[2], '2026-12-02T19:30:00Z', { mode: 'article' }),
    visit(stoic[3], '2026-12-03T23:30:00Z', { completed: false, cardsSeen: 3, wordsRead: 300, activeSeconds: 90 }),
    visit(stoic[2], '2026-11-20T09:00:00Z'),
  ];
  const t = talliesOf(week);
  const completed = [stoic[0], stoic[1], stoic[2], 'eq-001'];

  const tot = r.totals(t, completed);
  assert(tot.lessons === 4 && tot.sessions === 5 && tot.minutes === Math.round((300 * 3 + 120 + 90) / 60) && tot.words === 1190 * 4 + 300 && tot.daysActive === 5,
    `totals count finished lessons, visible minutes, words and days (${JSON.stringify(tot)})`);

  const st = r.streaks(t, NO_STREAK, NOW);
  assert(st.current === 4 && st.longest === 4, `four days in a row up to today make a streak of 4 (${JSON.stringify(st)})`);
  assert(r.streaks(t, NO_STREAK, new Date('2026-12-04T10:00:00Z')).current === 4, 'a streak holds through the next day before reading');
  assert(r.streaks(t, NO_STREAK, new Date('2026-12-06T10:00:00Z')).current === 0, 'a missed day ends the streak');
  assert(r.streaks([], { current: 9, longest: 30, lastActiveDate: '2026-12-03' }, NOW).longest === 30, 'the stored streak from before the log still counts');

  const cal = r.calendar(t, NOW);
  const flat = cal.flat();
  const today = flat.find((d: { day: string }) => d.day === '2026-12-03');
  assert(cal.length === 12 && cal.every((w: unknown[]) => w.length === 7) && cal[11][0].day === '2026-11-30', 'the calendar is 12 weeks of 7 days, Monday first, ending this week');
  assert(today.minutes === 2 && today.level === 1 && flat.find((d: { day: string }) => d.day === '2026-11-30').level === 1 && cal[11][6].future, 'calendar days carry minutes, a shade, and future days are marked');

  const tod = r.timeOfDayHistogram(t);
  assert(same(tod.map((b: { sessions: number }) => b.sessions), [2, 1, 1, 1]), `visits fall into morning, afternoon, evening, night (${tod.map((b: { sessions: number }) => b.sessions)})`);
  const modes = r.modeUsage(t);
  assert(modes[0].key === 'reels' && modes[0].sessions === 3 && modes.length === 9, 'mode usage lists every mode, most used first');

  const top = r.topModules(t, completed);
  assert(top[0].id === 'stoicism' && top[0].lessons === 3 && top.some((m: { id: string }) => m.id === 'emotional-intelligence'), `top modules rank by finished lessons (${top.map((m: { id: string; lessons: number }) => `${m.id}:${m.lessons}`)})`);
  assert(r.topCategories(t, completed).length >= 1, 'top categories roll modules up to their shelf');

  assert(r.wpmOf(t) === Math.round((1190 * 3 + 300) / ((300 * 3 + 90) / 60)), `pace counts only self-paced modes (${r.wpmOf(t)})`);
  assert(r.wpmOf(talliesOf([visit(stoic[0], '2026-12-01T08:00:00Z', { mode: 'listen' })])) === null, 'pace is unknown with only app-paced reading');
  const trend = r.speedTrend(t, NOW);
  assert(trend.length === 12 && trend[11].week === '2026-11-30' && trend[11].wpm !== null && trend[0].wpm === null, 'the speed trend has one point per week, empty weeks null');
  assert(r.completionRate(t) === 4 / 5 && r.completionRate([]) === null, 'completion rate is finished visits over visits');

  const many = Array.from({ length: log.LOG_LIMIT + 40 }, (_, i) => visit(stoic[i % stoic.length], new Date(Date.UTC(2026, 0, 1) + i * 3_600_000).toISOString()));
  const rolled = log.allTallies(logOf(many));
  const raw = many.map((v) => log.tallyOf(v));
  assert(same(r.totals(rolled, []), r.totals(raw, [])) && same(r.timeOfDayHistogram(rolled), r.timeOfDayHistogram(raw)) && r.wpmOf(rolled) === r.wpmOf(raw)
    && same(r.calendar(rolled, new Date('2026-03-31T00:00:00Z')), r.calendar(raw, new Date('2026-03-31T00:00:00Z'))),
    'analytics read the same after old visits roll into tallies');

  const groups = n.finishedByModule(['eq-001', stoic[2], stoic[0], 'no-such-lesson']);
  assert(groups[0].moduleId === 'stoicism' && same(groups[0].items, [stoic[0], stoic[2]]) && groups[1].moduleId === 'emotional-intelligence' && groups.length === 2,
    'finished lessons group by module, last read module first, lessons in book order, unknown ids dropped');
  const star = (cardId: string, moduleId: string, cardType: string, at: string) => ({ cardId, lessonId: 'x', moduleId, cardType, title: '', content: cardId, starredAt: at });
  const sv = n.saved([star('a', 'stoicism', 'content', '2026-12-01'), star('b', 'stoicism', 'quote', '2026-12-03'), star('c', 'emotional-intelligence', 'quote', '2026-12-02')]);
  assert(sv.cards[0].moduleId === 'stoicism' && same(sv.cards[0].items.map((c: { cardId: string }) => c.cardId), ['b', 'a']) && same(sv.quotes.map((c: { cardId: string }) => c.cardId), ['b', 'c']),
    'saved cards group by module newest first, quotes listed apart');

  const reviewed = { [stoic[0]]: '2026-11-01T00:00:00Z', [stoic[1]]: '2026-12-03T10:00:00Z', [stoic[2]]: '2026-11-20T00:00:00Z' };
  const five = n.pickReview([stoic[0], stoic[1], stoic[2], stoic[3], stoic[4]], reviewed, NOW);
  assert(same(five, [stoic[3], stoic[4], stoic[0], stoic[2]]), `review picks never-reviewed, then the longest since review, and rests what was reviewed today (${five})`);
  assert(n.pickReview(completed, {}, NOW, 2).length === 2, 'review picks at most the count asked for');

  // Readers for the flow path, each reading 12 lessons of Stoicism in the last two weeks.
  const reader = (shape: (i: number) => Visit) =>
    Array.from({ length: 12 }, (_, i) => visit(stoic[i], new Date(Date.UTC(2026, 10, 20 + i, 19)).toISOString(), shape(i)));
  const skimmer = reader(() => ({ activeSeconds: 180, wordsRead: 1190 }));
  const steady = reader((i) => ({ activeSeconds: 300, ...(i % 6 === 5 ? { completed: false, cardsSeen: 6, wordsRead: 700 } : {}) }));
  const struggling = reader((i) => ({ activeSeconds: 600, wordsRead: i % 2 ? 1190 : 450, ...(i % 2 ? {} : { completed: false, cardsSeen: 4 }) }));
  const doneOf = (visits: Visit[]) => visits.filter((v) => v.completed).map((v) => v.lessonId as string);
  const last = { moduleId: 'stoicism', lessonId: stoic[11], at: NOW.toISOString() };
  const easy = p.flowPath(talliesOf(skimmer), doneOf(skimmer), last, NOW);
  const right = p.flowPath(talliesOf(steady), doneOf(steady), last, NOW);
  const hard = p.flowPath(talliesOf(struggling), doneOf(struggling), last, NOW);
  assert(easy.balance.state === 'too easy' && easy.balance.settled, `finishing every lesson at a skim reads as too easy (${easy.balance.score.toFixed(2)})`);
  assert(right.balance.state === 'just right', `finishing most at a typical pace reads as just right (${right.balance.score.toFixed(2)})`);
  assert(hard.balance.state === 'too hard', `leaving half early at a slow pace reads as too hard (${hard.balance.score.toFixed(2)})`);
  assert(hard.balance.evidence.some((e: string) => /50% before the last card/.test(e)) && hard.balance.evidence.some((e: string) => /slower than a typical 238/.test(e)), `the evidence says why in plain words (${hard.balance.evidence.join(' ')})`);
  const fresh = p.flowPath(talliesOf(reader(() => ({})).slice(0, 2)), [stoic[0], stoic[1]], null, NOW);
  assert(!fresh.balance.settled && fresh.balance.state === 'just right' && /few more/.test(fresh.balance.evidence[0]), 'two visits are too few to judge, and it says so');

  for (const [name, path_] of [['too easy', easy], ['just right', right], ['too hard', hard]] as const) {
    const kinds = path_.picks.map((x: { kind: string }) => x.kind);
    const ids = new Set(path_.picks.map((x: { lessonId: string }) => x.lessonId));
    const [comfort, justRight, stretch] = path_.picks;
    assert(same(kinds, ['comfort', 'just right', 'stretch']) && ids.size === 3, `${name}: three different picks, comfort, just right, stretch`);
    assert(comfort.moduleId === 'stoicism' && !doneOf(name === 'too easy' ? skimmer : name === 'too hard' ? struggling : steady).includes(comfort.lessonId), `${name}: comfort continues Stoicism with an unread lesson (${comfort.title})`);
    assert(stretch.gap >= justRight.gap && stretch.gap <= 0.35 + 1e-9, `${name}: the stretch is a bigger step that stays in reach (${justRight.gap} then ${stretch.gap})`);
    assert(path_.picks.every((x: { reason: string }) => x.reason.length > 20 && !/undefined|NaN/.test(x.reason)), `${name}: each pick has a plain reason (${stretch.reason})`);
  }
  assert(easy.picks[1].gap >= hard.picks[1].gap, `the just-right pick aims higher for a reader finding it easy (${easy.picks[1].gap} vs ${hard.picks[1].gap})`);
  assert(same(p.flowPath(talliesOf(steady), doneOf(steady), last, NOW), right), 'the same log always gives the same path');
  assert(right.trail[0].state === 'done' && right.trail[1].state === 'now' && right.trail[1].lessonId === right.picks[0].lessonId && right.trail.length === 5, 'the trail shows the last finished lesson, the comfort pick and three ahead');

  const newcomer = p.flowPath([], [], null, NOW);
  assert(newcomer.picks.length === 3 && newcomer.picks.every((x: { reason: string }) => /first lesson/.test(x.reason)), 'a new reader gets three first lessons');
  const lessonA = lessonFacts(stoic[0]);
  const deep = lessonFacts(stoic[stoic.length - 1]);
  assert(p.difficulty(deep) > p.difficulty(lessonA), 'a lesson deep in the module is harder than the first');
} finally {
  await server.close();
}

console.log(failed ? `${failed} FAILED` : 'all insights checks passed');
process.exit(failed ? 1 : 0);
