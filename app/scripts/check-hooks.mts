// Checks every cliffhanger hook in src/data/hooks/<moduleId>.json against its own lesson, so a share card can't
// promise something the lesson doesn't hold. A hook fails when it:
//   - is shorter than 20 or longer than 140 characters
//   - doesn't end as a question or a half idea ("?" or "…")
//   - names a number, a capitalised name or a quoted phrase that the lesson's text doesn't contain
//   - belongs to a lesson id the module doesn't have, or to a lesson with no takeaway
//   node scripts/check-hooks.mts            check every module file
//   node scripts/check-hooks.mts <moduleId> check one
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const hooksDir = path.join(appRoot, 'src/data/hooks');
const only = process.argv[2];

const server = await createServer({
  root: appRoot,
  logLevel: 'error',
  appType: 'custom',
  server: { middlewareMode: true, hmr: false, ws: false },
  optimizeDeps: { noDiscovery: true, include: [] },
});

type Lesson = { id: string; content?: { overview?: string; mainContent?: string; keyTakeaway?: string; actionItem?: string } };
const norm = (s: string) => s.toLowerCase().replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ');
const SENTENCE_START = new Set(['but', 'then', 'so', 'and', 'or', 'yet', 'now', 'ask', 'forget', 'stop', 'try', 'imagine', 'picture', 'meet', 'think', 'guess', 'two', 'three', 'four', 'five', 'six', 'seven', 'ten', 'all', 'any', 'each', 'few', 'many', 'more', 'less', 'no', 'nobody', 'everyone', 'someone', 'anyone', 'here', 'after', 'before', 'once', 'until', 'while', 'without', 'with', 'from', 'by', 'between', 'behind', 'beyond', 'under', 'over', 'inside', 'why\'d', 'what', 'why', 'how', 'when', 'which', 'who', 'where', 'is', 'are', 'can', 'could', 'should', 'would', 'do', 'does', 'did', 'the', 'a', 'an', 'you', 'your', 'most', 'one', 'some', 'every', 'if', 'in', 'on', 'at', 'for', 'to', 'it', 'its', 'there', 'this', 'that', 'not', 'i', 'we', 'they', 'he', 'she', 'what\'s', 'why\'s', 'don\'t', 'isn\'t']);

function problems(hook: string, lesson: Lesson): string[] {
  const out: string[] = [];
  const text = norm([lesson.content?.overview, lesson.content?.mainContent, lesson.content?.keyTakeaway, lesson.content?.actionItem].filter(Boolean).join(' \n '));
  if (!lesson.content?.keyTakeaway?.trim()) out.push('lesson has no takeaway');
  const h = hook.trim();
  if (h.length < 20 || h.length > 140) out.push(`length ${h.length}`);
  if (!/[?…]$/.test(h)) out.push('must end with ? or …');
  for (const raw of h.match(/\d[\d,.]*%?/g) ?? []) {
    const n = raw.replace(/[,.]+$/, '');
    if (!text.includes(norm(n))) out.push(`number "${n}" not in lesson`);
  }
  // Double quotes, curly quotes, and single quotes used as quote marks (not apostrophes inside words).
  const quoted = [...(h.match(/["“][^"”]{3,}["”]/g) ?? []), ...(h.match(/(?<![\p{L}])['‘][^'’]{3,}['’](?![\p{L}])/gu) ?? [])];
  for (const q of quoted) if (!text.includes(norm(q.slice(1, -1)))) out.push(`quote ${q} not in lesson`);
  const words = h.split(/\s+/);
  words.forEach((w, i) => {
    const bare = w.replace(/^[^\p{L}]+|[^\p{L}']+$/gu, '').replace(/['’]s$/u, '');
    if (!/^\p{Lu}/u.test(bare)) return;
    const startsSentence = i === 0 || /[.?!:…]["”’']?$/.test(words[i - 1]);
    if (startsSentence && SENTENCE_START.has(bare.toLowerCase())) return;
    if (!text.includes(norm(bare))) out.push(`name "${bare}" not in lesson`);
  });
  return out;
}

let failed = 0;
let passed = 0;
try {
  const { loadPathway } = await server.ssrLoadModule('/src/data/pathway-loader.ts');
  const files = existsSync(hooksDir) ? readdirSync(hooksDir).filter((f) => f.endsWith('.json')) : [];
  const targets = only ? files.filter((f) => f === `${only}.json`) : files;
  if (only && !targets.length) throw new Error(`no hooks file for ${only}`);
  for (const file of targets.sort()) {
    const moduleId = file.replace(/\.json$/, '');
    const hooks = JSON.parse(readFileSync(path.join(hooksDir, file), 'utf8')) as Record<string, string>;
    const levels = (await loadPathway(moduleId)) as { lessons: Lesson[] }[];
    const lessons = new Map(levels.flatMap((l) => l.lessons).map((l) => [l.id, l]));
    let bad = 0;
    for (const [lessonId, hook] of Object.entries(hooks)) {
      const lesson = lessons.get(lessonId);
      const issues = lesson ? problems(hook, lesson) : ['no such lesson in this module'];
      if (issues.length) {
        bad++;
        console.log(`FAIL ${moduleId}/${lessonId}: ${issues.join('; ')}\n     ${hook}`);
      }
    }
    const total = Object.keys(hooks).length;
    passed += total - bad;
    failed += bad;
    console.log(`${bad ? 'FAIL' : 'ok  '} ${moduleId}: ${total - bad}/${total} hooks pass, ${lessons.size} lessons`);
  }
  console.log(failed ? `hooks: ${failed} failing, ${passed} passing` : `hooks ok: ${passed} across ${targets.length} modules`);
} finally {
  await server.close();
}
process.exit(failed ? 1 : 0);
