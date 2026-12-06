// Checks every lesson's keyTakeaway, which the end card shows as a pull quote, the share sheet sends as a full
// quote and /you lists under Things to remember. Fails (exit 1) when a takeaway:
//   - is identical (normalised) to another lesson's takeaway
//   - is identical or near-identical to its own lesson's overview
//   - is shorter than 40 characters or ends mid-sentence (no final . ! ? or a dangling word like "the")
// Warns (exit 0) when a takeaway shares little vocabulary with its own lesson but much with a neighbour's (two
// lessons either side in the same module): those need a human read, so they print with their scores.
//   node scripts/check-takeaways.mts            check every module
//   node scripts/check-takeaways.mts <moduleId> check one
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const only = process.argv[2];

const server = await createServer({
  root: appRoot,
  logLevel: 'error',
  appType: 'custom',
  server: { middlewareMode: true, hmr: false, ws: false },
  optimizeDeps: { noDiscovery: true, include: [] },
});

type Lesson = { id: string; title: string; content?: { overview?: string; mainContent?: string; keyTakeaway?: string; actionItem?: string } };
type Entry = { moduleId: string; lesson: Lesson; takeaway: string; index: number };

const norm = (s: string) =>
  s.toLowerCase().replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/[^\p{L}\p{N}' ]+/gu, ' ').replace(/\s+/g, ' ').trim();

const STOP = new Set(
  ('a an the and or but if then so of to in on at by for with from into onto as is are was were be been being it its this that these those ' +
    'you your yours we our us they their them he she his her i me my not no do does did can could should would will may might must ' +
    'have has had what which who whom when where why how all any each every some more most less many much very just than too also ' +
    'about over under out up down only own same such there here one two other others like through between because while both even ' +
    'own way make makes made get gets got thing things something anything everything lesson lessons key takeaway').split(' '),
);
// Crude stem so "habits" and "habit", "building" and "build" meet.
const stem = (w: string) => w.replace(/'s$/, '').replace(/(ing|ed|es|s|ly)$/, '');
const words = (s: string) => norm(s).split(' ').filter((w) => w.length > 2 && !STOP.has(w)).map(stem).filter((w) => w.length > 2);
const vocab = (s: string) => new Set(words(s));
const share = (tw: string[], v: Set<string>) => (tw.length ? tw.filter((w) => v.has(w)).length / tw.length : 0);

// The lesson's own text, not counting its takeaway.
const lessonText = (l: Lesson) => [l.title, l.content?.overview, l.content?.mainContent, l.content?.actionItem].filter(Boolean).join(' \n ');

// Words no finished sentence ends on ("who you are." and "what you rely on." are fine, "into a trusted" is not).
const DANGLING = new Set(['the', 'a', 'an', 'and', 'or', 'but', 'of', 'your', 'their', 'its', 'my', 'our', 'explore', 'than', 'trusted']);

function shape(t: string): string[] {
  const out: string[] = [];
  if (t.length < 40) out.push(`under 40 characters (${t.length})`);
  const tail = t.replace(/[)"”’'*_\]]+$/u, '');
  if (!/[.!?]$/.test(tail)) out.push('no final . ! or ?');
  const last = norm(tail).split(' ').pop() ?? '';
  if (DANGLING.has(last)) out.push(`ends on "${last}"`);
  return out;
}

function nearOverview(t: string, overview: string): number {
  const a = norm(t);
  const b = norm(overview);
  if (!a || !b) return 0;
  if (a === b) return 1;
  if (a.length > 30 && (b.includes(a) || a.includes(b))) return 1;
  const ta = new Set(a.split(' '));
  const tb = new Set(b.split(' '));
  const inter = [...ta].filter((w) => tb.has(w)).length;
  return inter / (ta.size + tb.size - inter);
}

// Template filler from generated modules: "Understanding X is crucial for success in <subject>." says nothing.
const FILLER = /^understanding .{1,60} is (crucial|essential) for (success in|advancing in|mastery)\b/;
const filler = (t: string) => FILLER.test(norm(t)) && t.length < 120;

// Neighbour warnings read by hand and judged fine (the takeaway does belong to its own lesson). Listed here so a
// later run prints only new ones.
const REVIEWED = new Set([
  'pd-intro', 'pd-mastery-2', 'bruce-intro', 'bruce-striking', 'synthesis-integration', 'strat-024', 'sys-058', 'dt-055',
  'webdev-003', 'ent-004', 'ent-064', 'opt-040', 'mlearn-002', 'decide-003', 'anthro-061', 'par-035', 'upan-046',
]);

// Overlap thresholds: own share below OWN_MAX and a neighbour at least GAP higher.
const OWN_MAX = 0.85;
const GAP = 0.2;

const failures: string[] = [];
const hidden = new Set<string>(); // modules shown as Coming Soon
const fillerHidden = new Map<string, number>();
let reviewed = 0;
const warnings: { line: string; gap: number }[] = [];
let lessonCount = 0;
try {
  const { modules } = await server.ssrLoadModule('/src/data/modules.ts');
  const { loadPathway, hasPathway } = await server.ssrLoadModule('/src/data/pathway-loader.ts');
  const ids = (modules as { id: string }[]).map((m) => m.id).filter((id) => hasPathway(id) && (!only || id === only));
  for (const m of modules as { id: string; isAvailable?: boolean }[]) if (!m.isAvailable) hidden.add(m.id);
  if (only && !ids.length) throw new Error(`no pathway for ${only}`);
  const all: Entry[] = [];
  const perModule = new Map<string, Entry[]>();
  for (const moduleId of ids) {
    const levels = (await loadPathway(moduleId)) as { lessons: Lesson[] }[];
    const entries = levels
      .flatMap((l) => l.lessons)
      .map((lesson, index) => ({ moduleId, lesson, takeaway: (lesson.content?.keyTakeaway ?? '').trim(), index }));
    perModule.set(moduleId, entries);
    all.push(...entries);
  }
  lessonCount = all.length;

  // 1. Duplicates across the whole catalog.
  const byText = new Map<string, Entry[]>();
  for (const e of all) {
    if (!e.takeaway) continue;
    const k = norm(e.takeaway);
    byText.set(k, [...(byText.get(k) ?? []), e]);
  }
  for (const group of byText.values()) {
    if (group.length < 2) continue;
    const names = group.map((e) => e.lesson.id).join(', ');
    for (const e of group) failures.push(`DUP      ${e.moduleId}/${e.lesson.id}: same takeaway as ${names}\n         ${e.takeaway}`);
  }

  for (const [moduleId, entries] of perModule) {
    const vocabs = entries.map((e) => vocab(lessonText(e.lesson)));
    for (const e of entries) {
      const id = `${moduleId}/${e.lesson.id}`;
      if (!e.takeaway) {
        failures.push(`MISSING  ${id}: no takeaway`);
        continue;
      }
      // 2. Copy of its own overview.
      const ov = nearOverview(e.takeaway, e.lesson.content?.overview ?? '');
      if (ov >= 0.8) failures.push(`OVERVIEW ${id}: ${ov === 1 ? 'same as' : `${Math.round(ov * 100)}% like`} the overview\n         ${e.takeaway}`);
      // 3. Too short or cut off.
      const s = shape(e.takeaway);
      if (s.length) failures.push(`SHAPE    ${id}: ${s.join('; ')}\n         ${e.takeaway}`);
      // Filler: a warning, and only a count for Coming Soon modules nobody can open.
      if (filler(e.takeaway)) {
        if (hidden.has(moduleId)) fillerHidden.set(moduleId, (fillerHidden.get(moduleId) ?? 0) + 1);
        else warnings.push({ gap: 2, line: `FILLER    ${id}: template sentence\n          ${e.lesson.title} | ${e.takeaway}` });
        continue;
      }
      // 4. Belongs to a neighbour.
      const tw = words(e.takeaway);
      if (tw.length < 3) continue;
      const own = share(tw, vocabs[e.index]);
      let best = 0;
      let bestId = '';
      let copies = '';
      for (let d = -2; d <= 2; d++) {
        const n = entries[e.index + d];
        if (!d || !n) continue;
        const sc = share(tw, vocabs[e.index + d]);
        if (sc > best) [best, bestId] = [sc, n.lesson.id];
        // A shifted field: this takeaway is a neighbour's overview.
        if (!copies && nearOverview(e.takeaway, n.lesson.content?.overview ?? '') >= 0.7) copies = n.lesson.id;
      }
      if (copies || (own < OWN_MAX && best - own >= GAP - 1e-9)) {
        if (!copies && REVIEWED.has(e.lesson.id)) {
          reviewed++;
          continue;
        }
        warnings.push({
          gap: copies ? 1 + best - own : best - own,
          line: `NEIGHBOUR ${id}: own ${own.toFixed(2)}, ${bestId} ${best.toFixed(2)}${copies ? `, copies ${copies}'s overview` : ''}\n          ${e.lesson.title} | ${e.takeaway}`,
        });
      }
    }
  }
} finally {
  await server.close();
}

warnings.sort((a, b) => b.gap - a.gap);
for (const w of warnings) console.log(w.line);
for (const f of failures) console.log(f);
for (const [m, n] of fillerHidden) console.log(`FILLER    ${m} (Coming Soon): ${n} template takeaways, not listed`);
console.log(
  `takeaways: ${lessonCount} lessons, ${failures.length} failing, ${warnings.length} warnings to read ` +
    `(neighbour: own < ${OWN_MAX} and a neighbour +${GAP}, or a neighbour's overview; ${reviewed} reviewed and fine)`,
);
process.exit(failures.length ? 1 : 0);
