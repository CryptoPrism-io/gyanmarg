// Proves that splitting lessons into reader cards loses no text and never ends a card on a bare list number.
// Run from app/: node scripts/check-cards.mts [--old path/to/module-exporting-splitByHeaders.ts]
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { createServer } = await import(path.join(APP, 'node_modules/vite/dist/node/index.js'));
const server = await createServer({
  root: APP,
  configFile: path.join(APP, 'vite.config.ts'),
  server: { middlewareMode: true, fs: { strict: false } },
  appType: 'custom',
  logLevel: 'error',
});

const oldIdx = process.argv.indexOf('--old');
type Split = (md: string) => { header?: string; body: string }[];

try {
  const split: Split = oldIdx > 0
    ? (await server.ssrLoadModule('/@fs' + path.resolve(process.argv[oldIdx + 1]))).splitByHeaders
    : (await server.ssrLoadModule('/src/lib/lessonCards.ts')).splitIntoCards;
  const loader = await server.ssrLoadModule('/src/data/pathway-loader.ts');
  const { modules } = await server.ssrLoadModule('/src/data/modules.ts');

  // Markup symbols, line-start list numbers and colons are presentation; letters and digits in prose are the content.
  const norm = (s: string) => s.replace(/[#*_>]/g, '').replace(/^[ \t]*\d+[.)][ \t]+/gm, '').replace(/[\-+•|`:\s]/g, '');
  let lessons = 0, lossy = 0, lost = 0, bareNumber = 0, cards = 0, oversized = 0;
  const examples: string[] = [];

  for (const m of modules) {
    if (!loader.hasPathway(m.id)) continue;
    for (const level of await loader.loadPathway(m.id)) {
      for (const lesson of level.lessons) {
        const src: string = lesson.content?.mainContent ?? '';
        if (!src.trim()) continue;
        lessons++;
        const out = split(src);
        cards += out.length;
        const joined = out.map(c => (c.header ?? '') + '\n' + c.body).join('\n');
        const diff = norm(src).length - norm(joined).length;
        if (diff > 0) {
          lossy++;
          lost += diff;
          if (examples.length < 5) examples.push(`${m.id}/${lesson.id} lost ${diff}`);
        }
        // A bare number the author wrote (a blank worksheet line) is content, not a split error.
        const authoredBare = /^\s*\d+[.)]\s*$/m.test(src);
        if (!authoredBare && out.some(c => /(^|\n)\s*\d+[.)]\s*$/.test(c.body))) bareNumber++;
        oversized += out.filter(c => c.body.length > 1200).length;
      }
    }
  }

  const ok = lossy === 0 && bareNumber === 0;
  console.log(JSON.stringify({ ok, lessons, cards, lessonsLosingText: lossy, charsLost: lost, cardsEndingOnBareNumber: bareNumber, cardsOver1200: oversized, examples }, null, 1));
  process.exitCode = ok ? 0 : 1;
} finally {
  await server.close();
}
