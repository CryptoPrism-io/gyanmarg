// Generates src/data/loader-facts.generated.json: the numbers, lesson facts and quotes the boot loader rotates.
//   node scripts/gen-loader-facts.mts          write the file
//   node scripts/gen-loader-facts.mts --check  fail if the committed file differs from the content
// Deterministic: same content in, same file out. Lesson content is loaded through Vite like check-cards.mts.
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

type Kind = 'number' | 'fact' | 'quote';
interface LoaderFact {
  kind: Kind;
  text: string;
  by?: string;
  moduleId: string | null;
}

const MAX = 140;
const TARGET = { number: 50, fact: 160, quote: 90 };

const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outFile = path.join(appRoot, 'src/data/loader-facts.generated.json');
const check = process.argv.includes('--check');

const server = await createServer({
  root: appRoot,
  logLevel: 'error',
  appType: 'custom',
  server: { middlewareMode: true, hmr: false, ws: false },
  optimizeDeps: { noDiscovery: true, include: [] },
});

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
const byHash = <T,>(key: (t: T) => string) => (a: T, b: T) => hash(key(a)) - hash(key(b)) || key(a).localeCompare(key(b));

const plain = (md: string) =>
  md
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[*_`#>]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();

const sentencesOf = (text: string) => plain(text).split(/(?<=[.!])\s+(?=["“A-Z0-9])/);

// A sentence stands alone when it needs no surrounding lesson to make sense.
const LEANS_ON_CONTEXT =
  /\b(this|these|that|the) (lesson|module|level|chapter|section|exercise|book|course|framework|practice|technique|principle|concept|idea)s?\b|\b(you'?ll learn|we will|we'll|in this|below|above|following|today|key takeaway|remember:)\b/i;
const STARTS_WITH_REFERENCE = /^(this|these|that|those|it|its|they|their|he|she|his|her|here|now|so|but|and|or|also|then|thus|hence|instead|as such|similarly|finally|first|second|third)\b/i;

// Overviews often open with a learning goal ("Learn how...", "Explore..."); a goal is not a fact.
const LEARNING_GOAL =
  /^(learn|learning|examine|discover|explore|exploring|understand|understanding|master|mastering|develop|practice|synthesize|prepare|apply|build|create|identify|analy[sz]e|study|gain|recognize|uncover|dive|delve|investigate|compare|use|integrate|design|cultivate|reflect|consider|begin|start|get|take|make|trace|see|find|unlock|harness|navigate|grasp|review|assess|evaluate|implement|embrace|establish|define|write|read|map|plan|set|become|transform|strengthen|leverage|combine|craft|connect|deepen|journey|meet|follow|unpack|decode|step|enter|look|ask|try|focus|bring|turn|put|work|let|witness|encounter|confront|challenge|celebrate|honor|appreciate|engage|immerse|experience|receive|chant|visualize|observe|contemplate|meditate|imagine|conduct|embark|address|demonstrate|choose|commit|join|return|celebrate|examines|explores|covers|introduces|discusses|delves|traces|presents|offers|provides|focuses|looks|reveals how|shows how|evidence-based|cut|track|stop|keep|stay|avoid|notice|pay|give|ensure|aim|seek|allow|spend|pick|list|note|write|draw|share|tell|say|go|run|move|act|breathe|sit|stand|walk|eat|sleep|drink|rest|wake|ask)\b/i;
// A fact states something, so it carries a finite verb; topic fragments ("The applications being built...") do not.
const STATES_SOMETHING = /\b(is|are|was|were|can|cannot|could|will|would|has|have|had|does|do|did|must|should|may|might|means|requires|makes|creates|becomes|leads|helps|comes|turns|builds|gives|takes|depends|matters|works|lies|grows|wins|beats|needs|changes)\b/i;

function standsAlone(s: string): boolean {
  if (LEARNING_GOAL.test(s) || !STATES_SOMETHING.test(s)) return false;
  if (s.length < 45 || s.length > MAX) return false;
  if (!/^["“]?[A-Z]/.test(s) || !/[.!]["”]?$/.test(s)) return false;
  if (LEANS_ON_CONTEXT.test(s) || STARTS_WITH_REFERENCE.test(s)) return false;
  if (/[:;?]|\.\.\.|…|\$\{|\bi\.e\b|\be\.g\b/.test(s)) return false;
  if ((s.match(/["“”]/g)?.length ?? 0) % 2 === 1) return false;
  if ((s.match(/\(/g)?.length ?? 0) !== (s.match(/\)/g)?.length ?? 0)) return false;
  return true;
}

const fmt = (n: number) => n.toLocaleString('en-US');

try {
  const { modulesMeta } = await server.ssrLoadModule('/src/data/modules-meta.ts');
  const { moduleCategories } = await server.ssrLoadModule('/src/data/categories.ts');
  const { pathwayIndex } = await server.ssrLoadModule('/src/data/pathway-index.generated.ts');
  const loader = await server.ssrLoadModule('/src/data/pathway-loader.ts');
  const { quotes } = await server.ssrLoadModule('/src/data/quotes.ts');

  type Summary = { lessons: { duration: number }[] };
  const titleOf = new Map<string, string>(modulesMeta.map((m: { id: string; title: string }) => [m.id, m.title]));
  const readable: string[] = modulesMeta
    .filter((m: { id: string; isAvailable: boolean }) => m.isAvailable && pathwayIndex[m.id]?.length)
    .map((m: { id: string }) => m.id);
  const lessonsIn = (id: string) => (pathwayIndex[id] as Summary[]).reduce((n, l) => n + l.lessons.length, 0);
  const minutesIn = (id: string) => (pathwayIndex[id] as Summary[]).reduce((n, l) => n + l.lessons.reduce((m, x) => m + x.duration, 0), 0);
  const hours = (min: number) => Math.round(min / 60);

  const numbers: LoaderFact[] = [];
  const totalLessons = readable.reduce((n, id) => n + lessonsIn(id), 0);
  const totalMinutes = readable.reduce((n, id) => n + minutesIn(id), 0);
  const totalLevels = readable.reduce((n, id) => n + pathwayIndex[id].length, 0);
  const biggest = [...readable].sort((a, b) => lessonsIn(b) - lessonsIn(a) || a.localeCompare(b))[0];
  const longest = [...readable].sort((a, b) => minutesIn(b) - minutesIn(a) || a.localeCompare(b))[0];
  const categories = moduleCategories.filter((c: { moduleIds: string[] }) => c.moduleIds.some((id) => readable.includes(id)));

  numbers.push(
    { kind: 'number', text: `${readable.length} modules, every one open to read.`, moduleId: null },
    { kind: 'number', text: `${fmt(totalLessons)} lessons in the library.`, moduleId: null },
    { kind: 'number', text: `About ${fmt(hours(totalMinutes))} hours of reading, in lessons of a few minutes each.`, moduleId: null },
    { kind: 'number', text: `${categories.length} categories, from ancient wisdom to code.`, moduleId: null },
    { kind: 'number', text: `${fmt(totalLevels)} levels across all modules.`, moduleId: null },
    { kind: 'number', text: `An average lesson takes ${Math.round(totalMinutes / totalLessons)} minutes to read.`, moduleId: null },
    { kind: 'number', text: `Biggest module: ${titleOf.get(biggest)}, with ${lessonsIn(biggest)} lessons.`, moduleId: biggest },
    { kind: 'number', text: `Longest read: ${titleOf.get(longest)}, about ${hours(minutesIn(longest))} hours.`, moduleId: longest },
  );
  for (const c of categories as { name: string; moduleIds: string[] }[]) {
    const ids = c.moduleIds.filter((id) => readable.includes(id));
    const n = ids.reduce((s, id) => s + lessonsIn(id), 0);
    numbers.push({ kind: 'number', text: `${c.name}: ${ids.length} ${ids.length === 1 ? 'module' : 'modules'}, ${fmt(n)} lessons.`, moduleId: null });
  }
  for (const id of readable) {
    numbers.push({ kind: 'number', text: `${titleOf.get(id)}: ${lessonsIn(id)} lessons, about ${Math.max(1, hours(minutesIn(id)))} hours of reading.`, moduleId: id });
  }

  const candidates = new Map<string, LoaderFact[]>();
  const textByModule = new Map<string, string>();
  const seen = new Set<string>();
  for (const id of readable) {
    const list: LoaderFact[] = [];
    const corpus: string[] = [];
    for (const level of await loader.loadPathway(id)) {
      for (const lesson of level.lessons) {
        const c = lesson.content ?? {};
        corpus.push(c.mainContent ?? '');
        for (const s of [...sentencesOf(c.keyTakeaway ?? ''), ...sentencesOf(c.overview ?? '')]) {
          if (!standsAlone(s) || seen.has(s)) continue;
          seen.add(s);
          list.push({ kind: 'fact', text: s, moduleId: id });
        }
      }
    }
    candidates.set(id, list.sort(byHash((f) => f.text)));
    textByModule.set(id, corpus.join('\n'));
  }

  // Round-robin across modules so no single module dominates the rotation.
  const facts: LoaderFact[] = [];
  for (let round = 0; facts.length < TARGET.fact; round++) {
    let added = false;
    for (const id of [...readable].sort()) {
      const f = candidates.get(id)![round];
      if (f && facts.length < TARGET.fact) {
        facts.push(f);
        added = true;
      }
    }
    if (!added) break;
  }

  // A quote belongs to the module that names its author most often, if any names it at least twice.
  const homeOf = (author: string): string | null => {
    let best: string | null = null;
    let bestCount = 1;
    for (const id of [...readable].sort()) {
      const count = textByModule.get(id)!.split(author).length - 1;
      if (count > bestCount) [best, bestCount] = [id, count];
    }
    return best;
  };
  const quoteFacts: LoaderFact[] = (quotes as { text: string; author: string }[])
    .map((q) => ({ text: q.text.trim(), author: q.author.trim() }))
    .filter((q) => q.text.length <= MAX)
    .sort(byHash((q) => q.text))
    .slice(0, TARGET.quote)
    .map((q) => ({ kind: 'quote', text: q.text, by: q.author, moduleId: homeOf(q.author) }));

  const pickedNumbers = [...numbers.slice(0, 8), ...numbers.slice(8).sort(byHash((f) => f.text))].slice(0, TARGET.number);

  // Interleave in a fixed rhythm: fact, quote, fact, number.
  const queues: Record<Kind, LoaderFact[]> = { fact: [...facts], quote: [...quoteFacts], number: [...pickedNumbers] };
  const rhythm: Kind[] = ['fact', 'quote', 'fact', 'number'];
  const out: LoaderFact[] = [];
  for (let i = 0; Object.values(queues).some((q) => q.length); i++) {
    const kind = rhythm[i % rhythm.length];
    const next = queues[kind].shift() ?? queues.fact.shift() ?? queues.quote.shift() ?? queues.number.shift();
    if (next) out.push(next);
  }

  const tooLong = out.filter((f) => f.text.length + (f.by?.length ?? 0) > MAX + 40 || f.text.length > MAX);
  if (tooLong.length) throw new Error(`items over ${MAX} chars: ${tooLong.map((f) => f.text).join(' | ')}`);

  const json = JSON.stringify(out, null, 1) + '\n';
  const counts = { total: out.length, number: pickedNumbers.length, fact: facts.length, quote: quoteFacts.length };
  if (check) {
    let current = '';
    try {
      current = readFileSync(outFile, 'utf8');
    } catch {}
    if (current !== json) {
      console.error('loader-facts.generated.json is stale: run node scripts/gen-loader-facts.mts');
      process.exitCode = 1;
    } else console.log(JSON.stringify({ ok: true, ...counts }));
  } else {
    writeFileSync(outFile, json);
    console.log(JSON.stringify({ wrote: path.relative(appRoot, outFile), ...counts }));
  }
} finally {
  await server.close();
}
