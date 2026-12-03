// Measures where the artwork sits on every dark plate: how much of the frame it fills and how far its
// centre of mass is from the frame's centre. Fails on plates that are nearly empty or pushed to one side.
//   node scripts/check-plates.mjs [--json out.json]
import { readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIRS = ['src/assets/plates', 'src/assets/plates/levels'];
const MIN_FILL = 0.06;      // share of the frame the artwork must cover
const MAX_FILL = 0.6;       // more than this reads as a flood of brass, not a picture
const MAX_OFFSET = 0.16;    // centre of mass may sit at most this far from centre, as a share of width/height

export async function measure(file) {
  const { data, info } = await sharp(file).grayscale().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  let n = 0, sx = 0, sy = 0, mass = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const v = data[y * w + x];
    if (v > 60) { n++; const m = v - 60; mass += m; sx += x * m; sy += y * m; }
  }
  const fill = n / (w * h);
  const cx = mass ? sx / mass / w : 0.5, cy = mass ? sy / mass / h : 0.5;
  return { fill: +fill.toFixed(3), dx: +(cx - 0.5).toFixed(3), dy: +(cy - 0.5).toFixed(3) };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const rows = [];
  for (const dir of DIRS) for (const f of readdirSync(path.join(APP, dir)).filter((f) => f.endsWith('-dark.webp'))) {
    const m = await measure(path.join(APP, dir, f));
    const bad = m.fill < MIN_FILL ? 'empty' : m.fill > MAX_FILL ? 'flooded' : Math.abs(m.dx) > MAX_OFFSET || Math.abs(m.dy) > MAX_OFFSET ? 'off-centre' : null;
    rows.push({ plate: path.join(dir, f).replace('src/assets/plates/', ''), ...m, bad });
  }
  const bad = rows.filter((r) => r.bad);
  const at = process.argv.indexOf('--json');
  if (at > 0) writeFileSync(process.argv[at + 1], JSON.stringify(rows, null, 1));
  for (const r of bad.sort((a, b) => a.fill - b.fill).slice(0, 25)) console.log(`FAIL ${r.bad} ${r.plate} fill ${r.fill} dx ${r.dx} dy ${r.dy}`);
  console.log(JSON.stringify({ plates: rows.length, empty: bad.filter((r) => r.bad === 'empty').length, offCentre: bad.filter((r) => r.bad === 'off-centre').length, flooded: bad.filter((r) => r.bad === 'flooded').length }));
  process.exitCode = bad.length ? 1 : 0;
}
