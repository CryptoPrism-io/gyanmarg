/**
 * The flow path: how hard reading feels lately, how far the reader has come in each module, and three next
 * lessons pitched around that: one comfortable, one just above, one a stretch. Deterministic: the same
 * progress and log always give the same answer.
 */
import { isReadable, levelsOf, resumePlace } from '@/lib/catalog';
import type { LastRead } from '@/state/migrate';
import { localDay, type ReadingTally } from '@/state/readingLog';
import { categoryOf, lessonFacts, moduleTitle, readableModules, shelfmates, type LessonFacts } from './lessons';
import { PACED_MODES, TYPICAL_WPM, wpmOf } from './reading';

export type Balance = 'too easy' | 'just right' | 'too hard';

export interface Signals {
  sessions: number;
  /** Share of opened lessons read to the end. */
  completion: number;
  /** Share of opened lessons left before the last card. */
  abandon: number;
  /** Self-paced words a minute, or null without enough self-paced reading. */
  wpm: number | null;
  secondsPerCard: number | null;
}

export interface BalanceReading {
  state: Balance;
  /** 0 is far too easy, 1 far too hard; the thirds map to the three states. */
  score: number;
  /** False until there are enough visits to judge; the state then reads 'just right'. */
  settled: boolean;
  signals: Signals;
  /** Plain sentences, the facts behind the state. */
  evidence: string[];
}

const MIN_SESSIONS = 4;
const RECENT_DAYS = 28;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const clamp01 = (v: number) => clamp(v, 0, 1);

export function signalsOf(tallies: ReadingTally[]): Signals {
  const s = tallies.reduce((a, t) => ({
    sessions: a.sessions + t.sessions,
    completed: a.completed + t.completed,
    abandoned: a.abandoned + t.abandoned,
    seconds: a.seconds + (PACED_MODES.has(t.mode) ? 0 : t.activeSeconds),
    cards: a.cards + (PACED_MODES.has(t.mode) ? 0 : t.cardsSeen),
  }), { sessions: 0, completed: 0, abandoned: 0, seconds: 0, cards: 0 });
  return {
    sessions: s.sessions,
    completion: s.sessions ? s.completed / s.sessions : 0,
    abandon: s.sessions ? s.abandoned / s.sessions : 0,
    wpm: wpmOf(tallies),
    secondsPerCard: s.cards ? Math.round(s.seconds / s.cards) : null,
  };
}

/**
 * Leaving lessons early, finishing few and reading slowly all push toward 'too hard'; finishing everything
 * at a skim pushes toward 'too easy'. A typical reader (80% finished, 10% left early, typical pace) scores 0.5.
 */
export function strain(s: Signals): number {
  const pace = s.wpm === null ? 1 : s.wpm / TYPICAL_WPM;
  return clamp01(0.5 + 0.6 * (s.abandon - 0.1) + 0.4 * (0.8 - s.completion) + 0.25 * clamp(1 - pace, -1, 1));
}

const stateOf = (score: number): Balance => (score < 1 / 3 ? 'too easy' : score > 2 / 3 ? 'too hard' : 'just right');

const pct = (x: number) => `${Math.round(x * 100)}%`;

function evidenceOf(s: Signals, settled: boolean): string[] {
  if (!settled) return [`You have opened ${s.sessions} lesson${s.sessions === 1 ? '' : 's'} so far. After a few more, this tunes itself to how you read.`];
  const lines = [`You finished ${pct(s.completion)} of the lessons you opened lately.`];
  if (s.abandon > 0) lines.push(`You left ${pct(s.abandon)} before the last card.`);
  else lines.push('You never left one before the last card.');
  if (s.wpm !== null) {
    const ratio = s.wpm / TYPICAL_WPM;
    const how = ratio > 1.25 ? 'faster than' : ratio < 0.8 ? 'slower than' : 'close to';
    lines.push(`You read about ${s.wpm} words a minute, ${how} a typical ${TYPICAL_WPM}.`);
  }
  return lines;
}

/** Recent tallies: the last four weeks, or all of them while that holds too few visits to judge. */
export function recent(tallies: ReadingTally[], now: Date): ReadingTally[] {
  const from = localDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() - RECENT_DAYS));
  const last = tallies.filter((t) => t.day >= from);
  return last.reduce((n, t) => n + t.sessions, 0) >= MIN_SESSIONS ? last : tallies;
}

export function balance(tallies: ReadingTally[], now: Date): BalanceReading {
  const signals = signalsOf(recent(tallies, now));
  const settled = signals.sessions >= MIN_SESSIONS;
  const score = settled ? strain(signals) : 0.5;
  return { state: settled ? stateOf(score) : 'just right', score, settled, signals, evidence: evidenceOf(signals, settled) };
}

/**
 * How demanding a lesson is, 0 to 1: how deep its level sits in the module (most of it), how long it is,
 * and how big the module is. Uses the titles index only.
 */
export function difficulty(f: LessonFacts): number {
  const level = f.levelCount > 1 ? f.levelIndex / (f.levelCount - 1) : 0;
  const length = clamp01((f.minutes - 8) / 12);
  const size = clamp01((f.moduleLessons - 40) / 80);
  return clamp01(0.6 * level + 0.25 * length + 0.15 * size);
}

/**
 * Skill in a module, 0 to 1: the hardest lesson finished there, nudged down when that module's reading
 * strains and when its cards take longer than the reader's usual. A module not started borrows half the
 * skill of the started modules on its shelf.
 */
export function moduleSkill(moduleId: string, completed: ReadonlySet<string>, tallies: ReadingTally[]): number {
  const done = [...completed].map(lessonFacts).filter((f): f is LessonFacts => f?.moduleId === moduleId);
  if (!done.length) {
    const mates = shelfmates(moduleId).filter((id) => [...completed].some((l) => lessonFacts(l)?.moduleId === id));
    return mates.length ? 0.5 * Math.max(...mates.map((id) => moduleSkill(id, completed, tallies))) : 0;
  }
  const depth = Math.max(...done.map(difficulty));
  const mine = tallies.filter((t) => t.moduleId === moduleId);
  const own = signalsOf(mine);
  const all = signalsOf(tallies);
  const strained = own.sessions >= 2 ? strain(own) : 0.5;
  const slower = own.secondsPerCard && all.secondsPerCard ? clamp(own.secondsPerCard / all.secondsPerCard - 1, -1, 1) : 0;
  return clamp01(depth + 0.2 * (0.5 - strained) - 0.05 * slower);
}

export type PickKind = 'comfort' | 'just right' | 'stretch';

export interface Pick {
  kind: PickKind;
  moduleId: string;
  lessonId: string;
  title: string;
  minutes: number;
  difficulty: number;
  /** Difficulty minus the reader's skill in that module. */
  gap: number;
  reason: string;
}

type Source = 'continue' | 'next level' | 'leap' | 'same shelf' | 'first steps';

interface Candidate {
  source: Source;
  facts: LessonFacts;
  /** The module the reader came from, for a lesson in a new one. */
  from?: string;
  gap: number;
}

/** How far above skill the just-right pick aims: further when reading is easy, none when it is hard. */
const AIM: Record<Balance, number> = { 'too easy': 0.15, 'just right': 0.08, 'too hard': 0 };
const STRETCH_MAX = 0.35;

const REASON: Record<Source, (c: Candidate) => string> = {
  'continue': (c) => `Next in ${moduleTitle(c.facts.moduleId)}, ${c.facts.minutes} minutes. It picks up where you left off.`,
  'next level': (c) => `Level ${c.facts.levelIndex + 1} of ${moduleTitle(c.facts.moduleId)}, ${c.facts.minutes} minutes. A step past what you have finished there.`,
  'leap': (c) => `Jumps ahead to Level ${c.facts.levelIndex + 1} of ${moduleTitle(c.facts.moduleId)}, ${c.facts.minutes} minutes. A real stretch, still in reach.`,
  'same shelf': (c) => `New: ${moduleTitle(c.facts.moduleId)}, on the ${categoryOf(c.facts.moduleId)?.name ?? 'same'} shelf as ${moduleTitle(c.from ?? '')}. It starts from the basics.`,
  'first steps': (c) => `A first lesson in ${moduleTitle(c.facts.moduleId)}, ${c.facts.minutes} minutes.`,
};

/** Started modules, the one read last first, then by their latest finished lesson. */
function startedModules(completed: readonly string[], lastRead: LastRead | null): string[] {
  const order: string[] = [];
  for (let i = completed.length - 1; i >= 0; i--) {
    const m = lessonFacts(completed[i])?.moduleId;
    if (m && !order.includes(m)) order.push(m);
  }
  const last = lastRead && isReadable(lastRead.moduleId) ? [lastRead.moduleId] : [];
  return [...new Set([...last, ...order])].filter(isReadable);
}

function candidates(completed: readonly string[], lastRead: LastRead | null, skill: (m: string) => number, leapTo: number): Candidate[] {
  const done = new Set(completed);
  const started = startedModules(completed, lastRead);
  const out: Candidate[] = [];
  const add = (source: Source, lessonId: string | undefined, from?: string) => {
    const facts = lessonId ? lessonFacts(lessonId) : undefined;
    if (!facts || done.has(facts.lessonId) || out.some((c) => c.facts.lessonId === facts.lessonId)) return;
    out.push({ source, facts, from, gap: difficulty(facts) - skill(facts.moduleId) });
  };

  for (const moduleId of started.slice(0, 3)) {
    const after = lastRead?.moduleId === moduleId ? lastRead.lessonId : undefined;
    add('continue', resumePlace(moduleId, done, after)?.lesson.id);
    const levels = levelsOf(moduleId);
    const reached = Math.max(-1, ...[...done].map(lessonFacts).filter((f) => f?.moduleId === moduleId).map((f) => f!.levelIndex));
    const unreadFrom = (level: number) => levels.slice(level).flatMap((l) => l.lessons).find((l) => !done.has(l.id))?.id;
    add('next level', unreadFrom(reached + 1));
    const leaps = levels.slice(reached + 2).flatMap((l) => l.lessons.find((x) => !done.has(x.id)) ?? []).map((l) => lessonFacts(l.id)!);
    const leap = leaps.sort((a, b) => Math.abs(difficulty(a) - skill(moduleId) - leapTo) - Math.abs(difficulty(b) - skill(moduleId) - leapTo))[0];
    add('leap', leap?.lessonId);
  }
  for (const moduleId of started.slice(0, 3)) {
    for (const mate of shelfmates(moduleId).filter((id) => !started.includes(id)).slice(0, 2)) add('same shelf', levelsOf(mate)[0]?.lessons[0]?.id, moduleId);
  }
  if (!started.length) for (const moduleId of readableModules().slice(0, 6)) add('first steps', levelsOf(moduleId)[0]?.lessons[0]?.id);
  return out;
}

const toPick = (kind: PickKind, c: Candidate): Pick => ({
  kind,
  moduleId: c.facts.moduleId,
  lessonId: c.facts.lessonId,
  title: c.facts.title,
  minutes: c.facts.minutes,
  difficulty: Math.round(difficulty(c.facts) * 100) / 100,
  gap: Math.round(c.gap * 100) / 100,
  reason: REASON[c.source](c),
});

/**
 * Comfort: the next lesson where the reader is, else the smallest step. Just right: the lesson nearest the aim
 * above skill. Stretch: the biggest step that stays within reach. Each is a different lesson, or missing
 * when nothing is left to offer.
 */
export function picks(state: Balance, completed: readonly string[], lastRead: LastRead | null, tallies: ReadingTally[]): Pick[] {
  const done = new Set(completed);
  const skills = new Map<string, number>();
  const skill = (m: string) => skills.get(m) ?? skills.set(m, moduleSkill(m, done, tallies)).get(m)!;
  const aim = AIM[state];
  const pool = candidates(completed, lastRead, skill, Math.min(aim + 0.15, STRETCH_MAX));
  const taken = new Set<string>();
  const out: Pick[] = [];
  const take = (kind: PickKind, c: Candidate | undefined) => {
    if (!c) return;
    taken.add(c.facts.lessonId);
    out.push(toPick(kind, c));
  };
  const open = () => pool.filter((c) => !taken.has(c.facts.lessonId));

  take('comfort', open().find((c) => c.source === 'continue') ?? [...open()].sort((a, b) => a.gap - b.gap)[0]);
  take('just right', [...open()].sort((a, b) => Math.abs(a.gap - aim) - Math.abs(b.gap - aim))[0]);
  const floor = out[out.length - 1]?.gap ?? aim;
  const reachable = open().filter((c) => c.gap > floor && c.gap <= STRETCH_MAX);
  take('stretch', [...(reachable.length ? reachable : open())].sort((a, b) => b.gap - a.gap)[0]);
  return out;
}

export interface PathStep {
  lessonId: string;
  moduleId: string;
  title: string;
  minutes: number;
  state: 'done' | 'now' | 'ahead';
}

/** The trail the path tab draws: the last lesson finished in the comfort pick's module, the pick, and the next few after it. */
export function trail(comfort: Pick | undefined, completed: readonly string[], ahead = 3): PathStep[] {
  if (!comfort) return [];
  const ids = levelsOf(comfort.moduleId).flatMap((l) => l.lessons.map((x) => x.id));
  const at = ids.indexOf(comfort.lessonId);
  const done = new Set(completed);
  const before = ids.slice(0, at).filter((id) => done.has(id)).slice(-1);
  const step = (id: string, state: PathStep['state']): PathStep => {
    const f = lessonFacts(id)!;
    return { lessonId: id, moduleId: f.moduleId, title: f.title, minutes: f.minutes, state };
  };
  return [...before.map((id) => step(id, 'done')), step(comfort.lessonId, 'now'), ...ids.slice(at + 1).filter((id) => !done.has(id)).slice(0, ahead).map((id) => step(id, 'ahead'))];
}

export interface FlowPath {
  balance: BalanceReading;
  picks: Pick[];
  trail: PathStep[];
  /** Readable modules on the shelf of the comfort pick, not started yet. */
  nextModules: string[];
}

export function flowPath(tallies: ReadingTally[], completed: readonly string[], lastRead: LastRead | null, now: Date): FlowPath {
  const reading = balance(tallies, now);
  const chosen = picks(reading.state, completed, lastRead, tallies);
  const comfort = chosen.find((p) => p.kind === 'comfort');
  const started = new Set(completed.map((id) => lessonFacts(id)?.moduleId));
  return {
    balance: reading,
    picks: chosen,
    trail: trail(comfort, completed),
    nextModules: comfort ? shelfmates(comfort.moduleId).filter((id) => !started.has(id)).slice(0, 3) : [],
  };
}
