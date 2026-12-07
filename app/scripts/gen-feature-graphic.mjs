// Draws the Google Play feature graphic (1024 x 500) from the app's own type, colours and cover plates.
//   node scripts/gen-feature-graphic.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import sharp from 'sharp';

const app = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.resolve(app, '../docs/store/screenshots/google-play-feature/feature-graphic-1024x500.png');
const b64 = (file) => readFileSync(path.join(app, file)).toString('base64');
const plate = (id) => `data:image/webp;base64,${b64(`src/assets/plates/${id}-light.webp`)}`;
const covers = ['stoicism', 'wealth-building', 'personal-development', 'brain-neuroscience'];

const html = `<!doctype html><html><head><style>
@font-face{font-family:N;font-weight:400 500;src:url(data:font/woff2;base64,${b64('src/assets/fonts/newsreader-latin-400-500.woff2')})}
@font-face{font-family:N;font-style:italic;src:url(data:font/woff2;base64,${b64('src/assets/fonts/newsreader-latin-italic-400.woff2')})}
*{margin:0;box-sizing:border-box}
body{width:1024px;height:500px;background:#F2EADB;font-family:N,serif;color:#33281D;display:flex;align-items:center;overflow:hidden}
.t{padding-left:64px;width:470px;flex:none}
h1{font-size:76px;font-weight:500;color:#7B2D22;letter-spacing:-.01em;line-height:1}
p{font-size:29px;line-height:1.3;margin-top:22px;color:#33281D}
small{display:block;font-size:20px;font-style:italic;color:#5F5040;margin-top:20px}
.c{display:flex;gap:18px;margin-left:8px;transform:rotate(-4deg) translateY(6px)}
.c img{width:132px;height:165px;object-fit:cover;border:1px solid #D9CDB8;background:#EAE1CF;padding:6px}
.c img:nth-child(2){margin-top:44px}.c img:nth-child(3){margin-top:-18px}.c img:nth-child(4){margin-top:30px}
</style></head><body>
<div class="t"><h1>Polymind</h1><p>Big ideas, one short<br>lesson at a time.</p><small>72 modules, 5,173 lessons. Free to read.</small></div>
<div class="c">${covers.map((c) => `<img src="${plate(c)}">`).join('')}</div>
</body></html>`;

const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1024, height: 500 }, deviceScaleFactor: 1 });
await page.setContent(html);
await page.waitForTimeout(600);
// Play rejects an alpha channel on this image.
writeFileSync(out, await sharp(await page.screenshot({ type: 'png' })).removeAlpha().png().toBuffer());
await browser.close();
console.log(out);
