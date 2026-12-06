// Writes the source pictures @capacitor/assets needs (resources/), from the app's own mark (public/icons/icon.svg).
// Run, then: npx capacitor-assets generate --assetPath resources
import { mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const app = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(app, 'resources');
mkdirSync(out, { recursive: true });

const INK = '#0A0A0B'; // the icon's ground, as in public/icons
const SPLASH = { light: '#F2EADB', dark: '#0F0D0B' }; // Sepia and Night page colours (index.html)
const svg = readFileSync(path.join(app, 'public/icons/icon.svg'));

const mark = (size) => sharp(svg, { density: 72 * (size / 512) * 2 }).resize(size, size).png().toBuffer();
const flat = (size, color) => sharp({ create: { width: size, height: size, channels: 4, background: color } });

await flat(1024, INK).composite([{ input: await mark(1024) }]).png().toFile(path.join(out, 'icon-only.png'));
await flat(1024, INK).png().toFile(path.join(out, 'icon-background.png'));
// Adaptive icons crop to the middle two thirds, so the mark sits inside that.
await flat(1024, { r: 0, g: 0, b: 0, alpha: 0 }).composite([{ input: await mark(680) }]).png().toFile(path.join(out, 'icon-foreground.png'));

const tile = async (size) => {
  const round = Buffer.from(`<svg width="${size}" height="${size}"><rect width="${size}" height="${size}" rx="${size * 0.22}" fill="#fff"/></svg>`);
  return sharp(await flat(size, INK).composite([{ input: await mark(size) }]).png().toBuffer()).composite([{ input: round, blend: 'dest-in' }]).png().toBuffer();
};
for (const [name, color] of [['splash', SPLASH.light], ['splash-dark', SPLASH.dark]]) {
  await flat(2732, color).composite([{ input: await tile(560) }]).png().toFile(path.join(out, `${name}.png`));
}
console.log('resources/ written: icon-only, icon-foreground, icon-background, splash, splash-dark');
