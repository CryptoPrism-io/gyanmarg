// Writes src/lesson-xp.json (lesson id -> xpReward) from the app's pathway index.
// Run: node scripts/gen-lesson-xp.mjs [--check]   (Node 22.6+, for .ts type stripping)
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const indexPath = here('../../../app/src/data/pathway-index.generated.ts');
const outPath = here('../src/lesson-xp.json');

const { pathwayIndex } = await import(pathToFileURL(indexPath).href);

const xp = {};
for (const moduleId of Object.keys(pathwayIndex)) {
  for (const level of pathwayIndex[moduleId]) {
    for (const lesson of level.lessons) {
      if (lesson.id in xp) continue; // a repeated id keeps the reward it has first in the index
      xp[lesson.id] = Math.max(0, Math.round(Number(lesson.xpReward) || 0));
    }
  }
}
const sorted = Object.fromEntries(Object.entries(xp).sort(([a], [b]) => a.localeCompare(b)));
const lines = Object.entries(sorted).map(([id, n]) => `  ${JSON.stringify(id)}: ${n}`);
const text = `{\n${lines.join(',\n')}\n}\n`;

if (process.argv.includes('--check')) {
  let current = '';
  try {
    current = readFileSync(outPath, 'utf8');
  } catch {}
  if (current !== text) {
    console.error('src/lesson-xp.json is stale. Run: node scripts/gen-lesson-xp.mjs');
    process.exit(1);
  }
  console.log(`lesson-xp.json is current (${Object.keys(sorted).length} lessons)`);
} else {
  writeFileSync(outPath, text);
  console.log(`wrote src/lesson-xp.json (${Object.keys(sorted).length} lessons)`);
}
