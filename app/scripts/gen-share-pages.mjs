// Writes the static share pages Facebook and WhatsApp read for link previews: public/s/<slug>/index.html with
// og: and twitter: tags, and a 1200x630 og.jpg beside it, drawn by Playwright from the app's own link card
// (src/share/cards.ts). One page per readable module's "finished" badge, plus a generic "read". A person who
// opens the page is sent on into the app with a script; crawlers stay on it and read the tags. An invite link
// (src/share/invite.ts) carries a query: the page forwards it to the app's /invite route, adding the page's module
// as m when the query has none, so the lesson opens with the sharer's banner. Without a query it opens the module.
// No og:url: Facebook would treat it as the canonical link and drop the invite's query from the post.
// The pages are committed; re-run after adding a module. Imports .ts files, so it needs Node 22.18+.
//   node scripts/gen-share-pages.mjs           write every page and image
//   node scripts/gen-share-pages.mjs --check   fail if a page or image is missing
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outRoot = path.join(appRoot, 'public/s');
const SITE = JSON.parse(readFileSync(path.join(appRoot, 'scripts/site.json'), 'utf8')).url;
const MAX_BYTES = 120 * 1024;

const { modules } = await import(path.join(appRoot, 'src/data/modules.ts'));
const { pathwayTitles } = await import(path.join(appRoot, 'src/data/pathway-titles.generated.ts'));
const { cardHtml, platesFor } = await import(path.join(appRoot, 'src/share/cards.ts'));

const minutesOf = (id) => (pathwayTitles[id] ?? []).reduce((n, level) => n + level[3].reduce((m, lesson) => m + (Number(lesson[2]) || 0), 0), 0);
const lessonsOf = (id) => (pathwayTitles[id] ?? []).reduce((n, level) => n + level[3].length, 0);
const readable = modules.filter((m) => m.isAvailable && lessonsOf(m.id) > 0);
const totalLessons = readable.reduce((n, m) => n + lessonsOf(m.id), 0);

/** Every page: slug, where it sends a reader, its tags, and the card it previews. */
const pages = [
  {
    slug: 'read',
    to: '/',
    title: 'Read with me on Polymind',
    description: `${readable.length} modules, ${totalLessons.toLocaleString('en-US')} short lessons on philosophy, psychology, science, money and history. Free to read, no sign-up.`,
    card: { kind: 'read', modules: readable.length, lessons: totalLessons },
  },
  ...readable.map((m) => {
    const n = lessonsOf(m.id);
    const hours = Math.max(1, Math.round(minutesOf(m.id) / 60));
    return {
      slug: `finished-${m.id}`,
      to: `/m/${m.id}`,
      moduleId: m.id,
      title: `I finished ${m.title} on Polymind`,
      description: `${n} short lessons on ${m.title}, about ${hours} hours of reading. Free to read on Polymind, no sign-up.`,
      card: {
        kind: 'badge',
        badgeId: `finished-${m.id}`,
        name: `Finished ${m.title}`,
        description: `Every lesson in ${m.title}, read to the last card.`,
        moduleId: m.id,
        facts: [{ value: String(n), label: 'lessons' }, { value: String(hours), label: 'hours' }],
      },
    };
  }),
];

const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

function pageHtml(p) {
  const image = `${SITE}/s/${p.slug}/og.jpg`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(p.title)}</title>
<meta name="description" content="${esc(p.description)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Polymind">
<meta property="og:title" content="${esc(p.title)}">
<meta property="og:description" content="${esc(p.description)}">
<meta property="og:image" content="${image}">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(p.title)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(p.title)}">
<meta name="twitter:description" content="${esc(p.description)}">
<meta name="twitter:image" content="${image}">
<meta name="theme-color" content="#F2EADB">
<script>(function(){var q=location.search;if(q.length>1){var p=new URLSearchParams(q);${p.moduleId ? `if(!p.has('m'))p.set('m',${JSON.stringify(p.moduleId)});` : ''}location.replace('/invite?'+p.toString()+location.hash)}else location.replace(${JSON.stringify(`${p.to}?ref=share`)})})();</script>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#F2EADB;color:#33281D;font:18px/1.5 Georgia,serif}a{color:#25594F}</style>
</head>
<body>
<p><a href="${p.to}?ref=share">${esc(p.title.replace(/^I finished /, 'Open ').replace(/ on Polymind$/, ' on Polymind'))}</a></p>
</body>
</html>
`;
}

const missing = pages.filter((p) => !existsSync(path.join(outRoot, p.slug, 'index.html')) || !existsSync(path.join(outRoot, p.slug, 'og.jpg')));
if (process.argv.includes('--check')) {
  if (missing.length) {
    console.error(`share pages missing: ${missing.map((p) => p.slug).join(', ')}. Run node scripts/gen-share-pages.mjs`);
    process.exit(1);
  }
  console.log(`share pages ok: ${pages.length}`);
  process.exit(0);
}

const { chromium } = (await import('playwright')).default;
const dataUrl = (file, type) => `data:${type};base64,${readFileSync(file).toString('base64')}`;
const font = (f) => dataUrl(path.join(appRoot, 'src/assets/fonts', f), 'font/woff2');
const fontCss = `@font-face{font-family:'Newsreader';font-style:normal;font-weight:400 500;src:url(${font('newsreader-latin-400-500.woff2')}) format('woff2')}
@font-face{font-family:'Newsreader';font-style:italic;font-weight:400;src:url(${font('newsreader-latin-italic-400.woff2')}) format('woff2')}
html,body{margin:0;padding:0}`;
const plate = (id, theme) => {
  const file = path.join(appRoot, 'src/assets/plates', `${id}-${theme}.webp`);
  return existsSync(file) ? dataUrl(file, 'image/webp') : dataUrl(path.join(appRoot, 'src/assets/plates', `personal-development-${theme}.webp`), 'image/webp');
};

const browser = await chromium.launch({ channel: 'chrome' });
const tab = await browser.newPage({ viewport: { width: 1200, height: 630 } });
const sizes = [];
for (const p of pages) {
  const dir = path.join(outRoot, p.slug);
  mkdirSync(dir, { recursive: true });
  const plates = Object.fromEntries(platesFor(p.card, 'link').map(({ moduleId, theme }) => [`${moduleId}-${theme}`, plate(moduleId, theme)]));
  await tab.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>${fontCss}</style></head><body>${cardHtml(p.card, 'link', plates, new Date(NaN))}</body></html>`);
  await tab.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map((img) => img.decode().catch(() => {})));
  });
  let jpg;
  for (const quality of [86, 80, 74, 68, 62, 56]) {
    jpg = await tab.screenshot({ type: 'jpeg', quality, clip: { x: 0, y: 0, width: 1200, height: 630 } });
    if (jpg.length <= MAX_BYTES) break;
  }
  writeFileSync(path.join(dir, 'og.jpg'), jpg);
  writeFileSync(path.join(dir, 'index.html'), pageHtml(p));
  sizes.push(jpg.length);
}
await browser.close();
const over = pages.filter((p) => statSync(path.join(outRoot, p.slug, 'og.jpg')).size > MAX_BYTES);
console.log(`share pages: ${pages.length} written, images ${Math.round(Math.min(...sizes) / 1024)} to ${Math.round(Math.max(...sizes) / 1024)} KB${over.length ? `, over ${MAX_BYTES / 1024} KB: ${over.map((p) => p.slug).join(', ')}` : ''}`);
