// Writes the lesson files for the demo app: one module per shelf (scripts/demo.json), each cut to its first whole
// levels, about a tenth of the library in all. The demo build (npm run build:demo) ships only these files, so the
// rest of the library cannot be pulled out of the app. Output is src/data/demo/, which is not committed.
//   node scripts/gen-demo-content.mjs
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const app = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { modules, maxLessonsPerModule } = JSON.parse(readFileSync(path.join(app, 'scripts/demo.json'), 'utf8'));
const out = path.join(app, 'src/data/demo');
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

const server = await createServer({
  root: app, logLevel: 'error', appType: 'custom',
  server: { middlewareMode: true, hmr: false, ws: false },
  optimizeDeps: { noDiscovery: true, include: [] },
});
try {
  const { loadPathway, hasPathway } = await server.ssrLoadModule('/src/data/pathway-loader.ts');
  const { pathwayTitles } = await server.ssrLoadModule('/src/data/pathway-titles.generated.ts');
  const keep = {};
  let total = 0;
  for (const id of modules) {
    if (!hasPathway(id)) throw new Error(`scripts/demo.json names "${id}", which has no lessons`);
    const levels = [];
    let count = 0;
    // Whole levels only, and always the first one, so a module never stops in the middle of a level.
    for (const level of await loadPathway(id)) {
      if (levels.length > 0 && count + level.lessons.length > maxLessonsPerModule) break;
      levels.push(level);
      count += level.lessons.length;
    }
    writeFileSync(path.join(out, `${id}.json`), JSON.stringify(levels));
    keep[id] = levels.flatMap((level) => level.lessons.map((lesson) => lesson.id));
    total += count;
    console.log(`${id}: ${levels.length} levels, ${count} lessons`);
  }
  writeFileSync(path.join(out, 'keep.json'), JSON.stringify(keep));
  const { modulesMeta } = await server.ssrLoadModule('/src/data/modules-meta.ts');
  const all = modulesMeta.filter((m) => m.isAvailable).reduce((n, m) => n + (pathwayTitles[m.id] ?? []).reduce((k, level) => k + level[3].length, 0), 0);
  console.log(`demo: ${modules.length} modules, ${total} of ${all} lessons (${((total / all) * 100).toFixed(1)}%)`);
} finally {
  await server.close();
}
