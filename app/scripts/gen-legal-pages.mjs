// Writes plain HTML copies of the Privacy Policy and Terms (public/legal/privacy.html, public/legal/terms.html).
// The app stores need a policy address that shows its text without running scripts; /privacy is drawn by React.
// The text is taken from the built app, so there is one source: src/screens/PrivacyPolicy.tsx and TermsOfService.tsx.
//   npm run build && npx vite preview --port 4173 &   then: node scripts/gen-legal-pages.mjs [--check]
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const app = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const site = JSON.parse(readFileSync(path.join(app, 'scripts/site.json'), 'utf8'));
const base = process.env.SMOKE_BASE ?? 'http://localhost:4173';
const check = process.argv.includes('--check');
const outDir = path.join(app, 'public/legal');
mkdirSync(outDir, { recursive: true });

const css = `
:root{color-scheme:light dark}
body{margin:0;background:#F2EADB;color:#33281D;font:17px/1.6 Georgia,'Times New Roman',serif}
main{max-width:44rem;margin:0 auto;padding:2.5rem 1.25rem 4rem}
h1{font-size:2rem;font-weight:400;margin:0 0 .4rem}
h2{font-size:1.15rem;color:#25594F;border-bottom:1px solid #D9CDB8;padding-bottom:.4rem;margin:2.2rem 0 .8rem}
p,li{color:#5F5040}ul{padding-left:1.2rem}a{color:#25594F}strong{color:#33281D}
code{background:#EAE1CF;padding:0 .25rem}
.box{border:1px solid #D9CDB8;background:#EAE1CF;padding:1rem;margin-top:.8rem}
footer{margin-top:3rem;padding-top:1.2rem;border-top:1px solid #D9CDB8;font-size:.9rem}
footer a{margin-right:1rem}
@media (prefers-color-scheme:dark){body{background:#0F0D0B;color:#E6DCCB}p,li{color:#B8AB97}h2,a{color:#D9B48A}h2,.box,footer{border-color:#3A322A}.box,code{background:#1A1612}strong{color:#E6DCCB}}
`;

const pages = [
  { route: '/privacy', file: 'privacy.html', title: 'Privacy Policy' },
  { route: '/terms', file: 'terms.html', title: 'Terms of Service' },
];

const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage();
let stale = 0;
for (const { route, file, title } of pages) {
  await page.goto(base + route, { waitUntil: 'networkidle' });
  await page.waitForSelector('article h1');
  // Keep the words and their structure; drop the app's class names, and point links at the live site.
  const body = await page.evaluate((siteUrl) => {
    const article = document.querySelector('article').cloneNode(true);
    article.querySelector(':scope > div:last-child')?.remove(); // the in-app footer links
    for (const el of article.querySelectorAll('*')) {
      const boxed = /\bborder\b/.test(el.className) && el.tagName === 'DIV';
      [...el.attributes].forEach((a) => a.name !== 'href' && el.removeAttribute(a.name));
      if (boxed) el.setAttribute('class', 'box');
      if (el.tagName === 'A' && el.getAttribute('href')?.startsWith('/')) el.setAttribute('href', siteUrl + el.getAttribute('href'));
    }
    return article.innerHTML.replace(/<!--.*?-->/g, '').replace(/\s+\n/g, '\n').trim();
  }, site.url);
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title} · ${site.name}</title>
<link rel="canonical" href="${site.url}/legal/${file}">
<style>${css}</style>
</head>
<body>
<main>
${body}
<footer><a href="${site.url}/">${site.name}</a><a href="${site.url}/legal/privacy.html">Privacy Policy</a><a href="${site.url}/legal/terms.html">Terms of Service</a></footer>
</main>
</body>
</html>
`;
  const target = path.join(outDir, file);
  // The copyright year is the only thing that changes without an edit; it is not in the plain copy.
  if (check) {
    if (!existsSync(target) || readFileSync(target, 'utf8') !== html) { console.error(`stale: public/legal/${file}`); stale++; }
  } else {
    writeFileSync(target, html);
    console.log(`wrote public/legal/${file} (${Math.round(html.length / 1024)} KB)`);
  }
}
await browser.close();
if (stale) process.exit(1);
if (check) console.log('legal pages match the app');
