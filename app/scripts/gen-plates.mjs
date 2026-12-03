// Prints every module cover and level picture as a two-ink plate, once per theme, so phones never run image filters.
// dark:  brass on ink  (grey it, raise the contrast, multiply onto brass, lighten with ink)
// light: the exact RGB inverse of the dark plate, a blue-on-paper cyanotype
// Sources: src/assets/ai-images/{modules,levels}/, named in scripts/plate-sources.json (add a module or level there).
// Writes src/assets/plates/{moduleId}-{dark|light}.webp (4:5) and src/assets/plates/levels/{levelId}-{dark|light}.webp (3:2).
//   node scripts/gen-plates.mjs [--check]   --check fails when a plate is missing; both report levels without their own picture
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ART = path.join(APP, 'src/assets/ai-images');
const OUT = path.join(APP, 'src/assets/plates');
const SOURCES = JSON.parse(readFileSync(path.join(APP, 'scripts/plate-sources.json'), 'utf8'));
const BRASS = [0xc9, 0xa1, 0x5e];
const INK = [0x17, 0x14, 0x0f];
const MODULE = { w: 360, h: 450 };
const LEVEL = { w: 480, h: 320 };

/**
 * Crop per cover: zoom past the window, and where the window sits (0 to 1, like object-position).
 * mental-models is letterboxed in white, creative-writing is mostly empty, emotional-intelligence lost its heart
 * to the centre crop. ai-ml and stoicism are dark figures on dark grounds, so their mid-tones are lifted.
 */
const CROP = {
  default: { zoom: 1.18, x: 0.5, y: 0.5 },
  stoicism: { zoom: 1.08, x: 0.36, y: 0.5 },
  'mental-models': { zoom: 1.42, x: 0.58, y: 0.45 },
  'creative-writing': { zoom: 1.3, x: 0.14, y: 0.8 },
  'emotional-intelligence': { zoom: 1, x: 0.21, y: 0.6 },
};
const LEVEL_CROP = { zoom: 1.04, x: 0.5, y: 0.5 };
const LIFT = { 'ai-ml': 0.55, stoicism: 0.3 };

async function plate(source, { w, h }, crop, lift, out) {
  const { width, height } = await sharp(source).metadata();
  const ch = Math.round(Math.min(height, (width * h) / w) / crop.zoom);
  const cw = Math.round((ch * w) / h);
  const left = Math.round((width - cw) * crop.x);
  const top = Math.round((height - ch) * crop.y);
  const grey = await sharp(source).extract({ left, top, width: cw, height: ch }).resize(w, h).grayscale().normalise().raw().toBuffer();
  const dark = Buffer.alloc(w * h * 3);
  for (let i = 0; i < w * h; i++) {
    const lifted = (grey[i] / 255) ** (1 / (1 + lift));
    const g = Math.min(1, Math.max(0, (lifted - 0.5) * 1.25 + 0.5) * 1.05);
    for (let c = 0; c < 3; c++) dark[i * 3 + c] = Math.max(INK[c], Math.round(BRASS[c] * g));
  }
  const raw = { raw: { width: w, height: h, channels: 3 } };
  await sharp(dark, raw).webp({ quality: 62, effort: 6 }).toFile(`${out}-dark.webp`);
  await sharp(Buffer.from(dark.map((v) => 255 - v)), raw).webp({ quality: 62, effort: 6 }).toFile(`${out}-light.webp`);
}

const { pathwayTitles } = await import(path.join(APP, 'src/data/pathway-titles.generated.ts'));
const contentLevels = Object.values(pathwayTitles).flat().map((row) => row[0]);
const own = contentLevels.filter((id) => SOURCES.levels[id]);
console.log(JSON.stringify({ levels: contentLevels.length, ownPicture: own.length, fallBackToCover: contentLevels.length - own.length }));

const jobs = [
  ...Object.entries(SOURCES.modules).map(([id, file]) => ({ out: path.join(OUT, id), run: () => plate(path.join(ART, 'modules', file), MODULE, CROP[id] ?? CROP.default, LIFT[id] ?? 0, path.join(OUT, id)) })),
  ...own.map((id) => ({ out: path.join(OUT, 'levels', id), run: () => plate(path.join(ART, 'levels', SOURCES.levels[id]), LEVEL, LEVEL_CROP, 0, path.join(OUT, 'levels', id)) })),
];

if (process.argv.includes('--check')) {
  const missing = jobs.flatMap((j) => ['dark', 'light'].map((t) => `${j.out}-${t}.webp`)).filter((f) => !existsSync(f));
  for (const f of missing) console.log(`FAIL missing plate ${path.relative(APP, f)}`);
  if (missing.length) process.exit(1);
  console.log(`${jobs.length * 2} plates present`);
} else {
  mkdirSync(path.join(OUT, 'levels'), { recursive: true });
  for (let i = 0; i < jobs.length; i += 16) await Promise.all(jobs.slice(i, i + 16).map((j) => j.run()));
  const kb = (dir) => Math.round(readdirSync(dir).filter((f) => f.endsWith('.webp')).reduce((n, f) => n + statSync(path.join(dir, f)).size, 0) / 1024);
  console.log(JSON.stringify({ plates: jobs.length * 2, coversKB: kb(OUT), levelsKB: kb(path.join(OUT, 'levels')) }));
}
