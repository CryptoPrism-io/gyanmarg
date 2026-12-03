// Fails unless every visualization the reader registers can be reached from a lesson, and every lesson
// that closes with a visualization has one registered. A lesson id like `stoic-viz-level2` closes level
// `stoic-level2` with the visualization vizLevelMap assigns to that level (see reader/useCardStack.ts).
// Run from app/: node scripts/check-viz-reach.mts
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { createServer } = await import(path.join(APP, 'node_modules/vite/dist/node/index.js'));
const server = await createServer({ root: APP, configFile: path.join(APP, 'vite.config.ts'), server: { middlewareMode: true }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } });

try {
  const { pathwayIndex } = await server.ssrLoadModule('/src/data/pathway-index.generated.ts');
  const { getVizForLevel } = await server.ssrLoadModule('/src/data/vizLevelMap.ts');
  const lessonIds: string[] = Object.values(pathwayIndex as Record<string, { lessons: { id: string }[] }[]>)
    .flat()
    .flatMap((level) => level.lessons.map((l) => l.id));
  const vizLessons = lessonIds.filter((id) => id.includes('-viz-'));
  const reachable = new Set(vizLessons.map((id) => getVizForLevel(id.replace('-viz-', '-'))?.vizId).filter(Boolean) as string[]);

  const vizSource = readFileSync(path.join(APP, 'src/reader/Viz.tsx'), 'utf8');
  const registered = new Map([...vizSource.matchAll(/'([a-z0-9-]+)': lazy\(\(\) => import\('@\/components\/visualizations\/(\w+)'\)/g)].map((m) => [m[1], m[2]]));
  const files = readdirSync(path.join(APP, 'src/components/visualizations')).map((f) => f.replace(/\.tsx$/, ''));

  const problems = [
    ...[...reachable].filter((id) => !registered.has(id)).map((id) => `a lesson closes with ${id}, which Viz.tsx does not register`),
    ...[...registered.keys()].filter((id) => !reachable.has(id)).map((id) => `Viz.tsx registers ${id}, which no lesson reaches`),
    ...files.filter((f) => ![...registered.values()].includes(f)).map((f) => `components/visualizations/${f}.tsx is not registered`),
  ];
  console.log(JSON.stringify({ vizLessons, reachable: [...reachable], registered: registered.size, files: files.length }));
  for (const p of problems) console.log(`FAIL ${p}`);
  if (problems.length) process.exitCode = 1;
  else console.log('every registered visualization is reachable');
} finally {
  await server.close();
}
