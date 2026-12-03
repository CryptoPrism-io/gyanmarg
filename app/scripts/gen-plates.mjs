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

/** The crop window for a target size: the given zoom and position, as a sharp extract region. */
function windowAt(width, height, { w, h }, crop) {
  const ch = Math.round(Math.min(height, (width * h) / w) / crop.zoom);
  const cw = Math.round((ch * w) / h);
  return { left: Math.round((width - cw) * crop.x), top: Math.round((height - ch) * crop.y), width: cw, height: ch };
}

/** Brass-on-ink tones from a grey buffer. `lift` raises mid-tones; `spread` stretches distance from the background instead of brightness. */
function tone(grey, lift, spread) {
  const out = new Uint8Array(grey.length);
  let bg = 0;
  if (spread) {
    const hist = new Uint32Array(256);
    for (const v of grey) hist[v]++;
    for (let i = 0, seen = 0; i < 256; i++) if ((seen += hist[i]) >= grey.length / 2) { bg = i; break; }
  }
  for (let i = 0; i < grey.length; i++) {
    const v = spread ? Math.min(1, (Math.abs(grey[i] - bg) / 255) * spread) : grey[i] / 255;
    const lifted = v ** (1 / (1 + lift));
    out[i] = Math.round(255 * Math.min(1, Math.max(0, (lifted - 0.5) * 1.25 + 0.5) * 1.05));
  }
  return out;
}

/** Share of the frame that prints as brass, and how far its centre of mass sits from the middle. Same rule as check-plates.mjs. */
function placement(g, w, h) {
  let n = 0, sx = 0, sy = 0, mass = 0;
  for (let i = 0; i < g.length; i++) {
    // Brightness of the printed pixel, weighted like sharp's greyscale, so this agrees with check-plates.mjs.
    const rgb = BRASS.map((b, c) => Math.max(INK[c], b * (g[i] / 255)));
    const v = 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
    if (v > 60) { n++; const m = v - 60; mass += m; sx += (i % w) * m; sy += Math.floor(i / w) * m; }
  }
  return { fill: n / g.length, dx: mass ? sx / mass / w - 0.5 : 0, dy: mass ? sy / mass / h - 0.5 : 0 };
}
const placed = (m) => m.fill >= 0.06 && m.fill <= 0.6 && Math.abs(m.dx) <= 0.16 && Math.abs(m.dy) <= 0.16;

/** The crop position along the free axis that holds the most artwork (distance from the background tone). */
async function densestCrop(source, size, zoom, byDensity = false) {
  const meta = await sharp(source).metadata();
  const { data, info } = await sharp(source).grayscale().resize(160).raw().toBuffer({ resolveWithObject: true });
  const hist = new Uint32Array(256);
  for (const v of data) hist[v]++;
  let bg = 0;
  for (let i = 0, seen = 0; i < 256; i++) if ((seen += hist[i]) >= data.length / 2) { bg = i; break; }
  let best = { score: -1, crop: { zoom, x: 0.5, y: 0.5 } };
  for (let step = 0; step <= 20; step++) {
    const t = step / 20;
    for (const crop of [{ zoom, x: t, y: 0.5 }, { zoom, x: 0.5, y: t }]) {
      const r = windowAt(meta.width, meta.height, size, crop);
      const sx = info.width / meta.width;
      let score = 0;
      for (let y = Math.floor(r.top * sx); y < Math.floor((r.top + r.height) * sx); y++)
        for (let x = Math.floor(r.left * sx); x < Math.floor((r.left + r.width) * sx); x++) score += Math.abs(data[y * info.width + x] - bg);
      if (byDensity) score /= r.width * r.height;
      score *= 1 - 0.15 * Math.abs(t - 0.5);
      if (score > best.score) best = { score, crop };
    }
  }
  return best.crop;
}

async function greyOf(source, { w, h }, crop) {
  const { width, height } = await sharp(source).metadata();
  return sharp(source).extract(windowAt(width, height, { w, h }, crop)).resize(w, h).grayscale().normalise().raw().toBuffer();
}

/**
 * Prints one plate. The fixed crop and tone come first; a plate whose artwork ends up nearly empty or pushed to a side
 * retries with the crop moved to where the artwork is, then with dark-on-dark art read as distance from its background.
 */
async function plate(source, size, crop, lift, out) {
  const { w, h } = size;
  const tries = [async () => tone(await greyOf(source, size, crop), lift, 0)];
  const moved = densestCrop(source, size, crop.zoom);
  tries.push(async () => tone(await greyOf(source, size, await moved), lift, 0));
  for (const extra of [0.6, 1.2]) tries.push(async () => tone(await greyOf(source, size, await moved), lift + extra, 0));
  for (const spread of [2.5, 4]) tries.push(async () => tone(await greyOf(source, size, await moved), lift, spread));
  // Artwork near an edge even in the best window: zoom in on where it is densest.
  for (const zoom of [1.4, 1.7]) {
    const tight = densestCrop(source, size, zoom, true);
    tries.push(async () => tone(await greyOf(source, size, await tight), lift, 0));
    tries.push(async () => tone(await greyOf(source, size, await tight), lift, 2.5));
  }
  // Keep the first attempt that is placed well; when none is, the one closest to it.
  const badness = (m) => Math.max(0, 0.06 - m.fill) * 10 + Math.max(0, m.fill - 0.6) * 3 + Math.max(0, Math.abs(m.dx) - 0.16) + Math.max(0, Math.abs(m.dy) - 0.16);
  let g, best = Infinity;
  for (const t of tries) {
    const attempt = await t();
    const b = badness(placement(attempt, w, h));
    if (b < best) { best = b; g = attempt; }
    if (b === 0) break;
  }
  const dark = Buffer.alloc(w * h * 3);
  for (let i = 0; i < w * h; i++) for (let c = 0; c < 3; c++) dark[i * 3 + c] = Math.max(INK[c], Math.round(BRASS[c] * (g[i] / 255)));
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
