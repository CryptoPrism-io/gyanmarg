// Run after `vite build` (npm run build does): writes dist/precache.json for the service worker and
// stamps the build version into dist/sw.js, so every deploy that changes an asset ships a new worker.
//   node scripts/gen-precache.mjs [distDir]
// precache.json = { version, base, core, quiz, assets }
//   core    stored before a new worker takes over: the entry and the Library, Module and Reader screens
//   quiz    quiz chunks; the worker downloads them only for a reader with quiz checks on
//   assets  every file in dist/assets in download order: core, other scripts and styles, module covers,
//           the rest. The worker drops cached files that are not in this list.
// Reads dist/.vite/manifest.json (build.manifest: true in vite.config.ts).
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.resolve(process.argv[2] ?? path.join(appRoot, 'dist'));
const rawBase = process.env.VITE_ASSET_BASE ?? '';
const base = rawBase ? (rawBase.endsWith('/') ? rawBase : `${rawBase}/`) : '/';

const CORE_SOURCES = ['index.html', 'src/screens/Library.tsx', 'src/screens/Module.tsx', 'src/screens/Reader.tsx', 'src/data/loader-facts.generated.json'];
const QUIZ = /^src\/data\/quizzes\/[^/]+\.json$/;
const COVER = /^src\/assets\/plates\/[^/]+\.webp$/;

const manifest = JSON.parse(readFileSync(path.join(dist, '.vite/manifest.json'), 'utf8'));
const files = new Set(readdirSync(path.join(dist, 'assets')).map((f) => `assets/${f}`));

const core = new Set();
// A screen that another chunk also imports is emitted as a shared chunk keyed `_<Name>-<hash>.js`
// instead of by its source path, so fall back to the one chunk carrying that screen's name.
const resolve = (key) => {
  if (manifest[key]) return manifest[key];
  const name = path.basename(key).replace(/\.[^.]+$/, '');
  const shared = Object.entries(manifest).filter(([k, c]) => k.startsWith('_') && c.name === name);
  if (shared.length !== 1) throw new Error(`gen-precache: ${key} is not in the build manifest (${shared.length} chunks named ${name})`);
  return shared[0][1];
};
const visit = (key) => {
  const chunk = resolve(key);
  if (core.has(chunk.file)) return;
  core.add(chunk.file);
  for (const css of chunk.css ?? []) core.add(css);
  for (const imp of chunk.imports ?? []) visit(imp);
};
CORE_SOURCES.forEach(visit);

const filesOf = (test) => Object.entries(manifest).filter(([key]) => test.test(key)).map(([, chunk]) => chunk.file);
const quiz = filesOf(QUIZ).sort();
const covers = filesOf(COVER).sort();

// Share pages (public/s/, about 8 MB of link-preview images) are for crawlers and are never precached.
if ([...files].some((f) => f.startsWith('s/') || f.includes('/s/'))) throw new Error('gen-precache: share pages under /s/ must not be precached');

const rank = (f) => (core.has(f) ? 0 : /\.(js|css)$/.test(f) ? 1 : covers.includes(f) ? 2 : 3);
const assets = [...files].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
const coreList = [...core].filter((f) => files.has(f)).sort();

const version = createHash('sha256').update(JSON.stringify({ assets, base })).digest('hex').slice(0, 12);
writeFileSync(path.join(dist, 'precache.json'), JSON.stringify({ version, base, core: coreList, quiz, assets }) + '\n');

const swPath = path.join(dist, 'sw.js');
const sw = readFileSync(swPath, 'utf8');
const stamped = sw.replace(/const VERSION = '[^']*';/, `const VERSION = '${version}';`);
if (!stamped.includes(`const VERSION = '${version}';`)) throw new Error("sw.js has no `const VERSION = '...';` line to stamp");
writeFileSync(swPath, stamped);

const kb = (list) => Math.round(list.reduce((n, f) => n + readFileSync(path.join(dist, f)).length, 0) / 1024);
console.log(JSON.stringify({ version, base, core: coreList.length, coreKB: kb(coreList), quiz: quiz.length, assets: assets.length, assetsKB: kb(assets) }));
