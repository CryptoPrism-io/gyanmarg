// Rebuilds src/data/quizzes/<moduleId>.json from the last commit that still had lesson quizzes.
// Run from app/: node scripts/extract-quizzes.mts --src <worktree of bea7c8c^>   (needs node_modules symlinked into <src>/app)
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const srcIdx = process.argv.indexOf('--src');
if (srcIdx < 0) throw new Error('usage: extract-quizzes.mts --src <worktree of bea7c8c^>');
const OLD_APP = path.resolve(process.argv[srcIdx + 1], 'app');
const OUT = path.join(APP, 'src/data/quizzes');

type Quiz = { question: string; options: string[]; correct: number; explanation: string };

const { createServer } = await import(path.join(OLD_APP, 'node_modules/vite/dist/node/index.js'));
const server = await createServer({
  root: OLD_APP,
  configFile: path.join(OLD_APP, 'vite.config.ts'),
  server: { middlewareMode: true, fs: { strict: false } },
  appType: 'custom',
  logLevel: 'error',
});

function validate(q: any): Quiz | null {
  if (!q || typeof q.question !== 'string' || !q.question.trim()) return null;
  if (!Array.isArray(q.options) || q.options.length < 2 || !q.options.every((o: unknown) => typeof o === 'string' && o.trim())) return null;
  if (!Number.isInteger(q.correct) || q.correct < 0 || q.correct >= q.options.length) return null;
  return { question: q.question, options: q.options, correct: q.correct, explanation: typeof q.explanation === 'string' ? q.explanation : '' };
}

try {
  const loader = await server.ssrLoadModule('/src/data/pathway-loader.ts');
  const { modules } = await server.ssrLoadModule('/src/data/modules.ts');
  const { pathwayIndex } = await server.ssrLoadModule('/@fs' + path.join(APP, 'src/data/pathway-index.generated.ts'));

  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });

  let written = 0, lessonGone = 0, invalid = 0, bytes = 0, files = 0;
  const lenLongest = { yes: 0 };
  const pos: number[] = [];
  const optCounts: Record<number, number> = {};

  for (const m of modules) {
    if (!loader.hasPathway(m.id)) continue;
    const live = new Set<string>((pathwayIndex[m.id] ?? []).flatMap((l: any) => l.lessons.map((x: any) => x.id)));
    const out: Record<string, Quiz> = {};
    for (const level of await loader.loadPathway(m.id)) {
      for (const lesson of level.lessons) {
        const raw = lesson.content?.quiz;
        if (!raw) continue;
        if (!live.has(lesson.id)) { lessonGone++; continue; }
        const q = validate(raw);
        if (!q) { invalid++; continue; }
        out[lesson.id] = q;
        written++;
        const lens = q.options.map((o) => o.length);
        if (lens[q.correct] === Math.max(...lens)) lenLongest.yes++;
        pos[q.correct] = (pos[q.correct] ?? 0) + 1;
        optCounts[q.options.length] = (optCounts[q.options.length] ?? 0) + 1;
      }
    }
    if (!Object.keys(out).length) continue;
    const text = JSON.stringify(out, null, 1) + '\n';
    fs.writeFileSync(path.join(OUT, `${m.id}.json`), text);
    bytes += Buffer.byteLength(text);
    files++;
  }

  const pct = (n: number) => ((100 * n) / written).toFixed(1) + '%';
  console.log(`modules: ${files}  quizzes written: ${written}  dropped: ${lessonGone} lesson gone, ${invalid} invalid  bytes: ${bytes}`);
  console.log(`correct is longest option: ${lenLongest.yes} (${pct(lenLongest.yes)})`);
  console.log('option counts:', JSON.stringify(optCounts));
  console.log('correct position:', [0, 1, 2, 3, 4].map((i) => `${'ABCDE'[i]}=${pos[i] ?? 0} (${pct(pos[i] ?? 0)})`).join('  '));
} finally {
  await server.close();
}
