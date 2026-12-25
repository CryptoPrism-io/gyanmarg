// Drives the installed Android app on a running emulator or phone and saves evidence.
// It talks to the app's own web view over the Chrome DevTools Protocol, so every check runs inside the real app.
//   node scripts/native-check.mjs [path/to/app-debug.apk]
// Needs: adb on PATH or ANDROID_HOME set, one device attached, a debug build (web view debugging is on in debug).
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

// The demo app (npm run build:demo, gradle -Pdemo) has its own id; its activity keeps the full app's class name.
const APP = process.env.POLYMIND_APP_ID ?? 'com.trinetry.polymind';
const ACTIVITY = `${APP}/com.trinetry.polymind.MainActivity`;
const DEMO = APP.endsWith('.demo');
const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.resolve(process.env.POLYMIND_EVIDENCE_DIR ?? path.join(here, '../../docs/store/evidence/android'));
mkdirSync(out, { recursive: true });
const adbBin = process.env.ANDROID_HOME ? path.join(process.env.ANDROID_HOME, 'platform-tools/adb') : 'adb';
const adb = (...args) => execFileSync(adbBin, args, { encoding: 'utf8', maxBuffer: 64 << 20 });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok: Boolean(ok), detail: String(detail) });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` (${detail})` : ''}`);
};
const shot = (name) => writeFileSync(path.join(out, `${name}.png`), execFileSync(adbBin, ['exec-out', 'screencap', '-p'], { maxBuffer: 64 << 20 }));
const foreground = () => adb('shell', 'dumpsys', 'activity', 'activities').match(/topResumedActivity=.*? ([\w.]+)\/[\w.$]+/)?.[1] ?? '';

let browser;
async function attach() {
  await browser?.close().catch(() => {});
  for (let i = 0; i < 40; i++) {
    const pid = adb('shell', `pidof ${APP} || true`).trim();
    if (pid && adb('shell', 'cat', '/proc/net/unix').includes(`webview_devtools_remote_${pid}`)) {
      adb('forward', 'tcp:9333', `localabstract:webview_devtools_remote_${pid}`);
      try {
        browser = await chromium.connectOverCDP('http://127.0.0.1:9333');
        const page = browser.contexts()[0]?.pages()[0];
        if (page) return page;
      } catch { /* the socket is up before the page is */ }
    }
    await sleep(500);
  }
  throw new Error('could not reach the app web view');
}
async function launch({ cold = true } = {}) {
  adb('shell', 'cmd', 'statusbar', 'collapse'); // a freshly booted emulator can leave its Quick Settings panel over the app
  if (cold) adb('shell', 'am', 'force-stop', APP);
  adb('shell', 'am', 'start', '-n', ACTIVITY);
  const page = await attach();
  await page.waitForFunction(() => document.getElementById('root')?.children.length > 0 && !document.getElementById('app-loader'), null, { timeout: 30_000 }).catch(() => {});
  await sleep(800);
  return page;
}
const go = async (page, route) => {
  await page.evaluate((r) => { history.pushState({}, '', r); dispatchEvent(new PopStateEvent('popstate')); }, route);
  await sleep(1200);
};
const patchPrefs = (page, reader) => page.evaluate((r) => {
  const raw = JSON.parse(localStorage.getItem('gyanmarg-user') ?? '{"state":{"reader":{}},"version":1}');
  raw.state.reader = { ...raw.state.reader, ...r };
  localStorage.setItem('gyanmarg-user', JSON.stringify(raw));
}, reader);

const apk = process.argv[2];
if (apk) {
  adb('install', '-r', apk);
  adb('shell', 'pm', 'clear', APP);
}

// 1. Cold start
const errors = [];
let page = await launch();
page.on('pageerror', (e) => errors.push(String(e)));
const env = await page.evaluate(() => ({
  native: window.Capacitor?.isNativePlatform?.(), platform: window.Capacitor?.getPlatform?.(), origin: location.origin,
  rendered: document.getElementById('root').children.length > 0, sw: Boolean(navigator.serviceWorker?.controller),
  signIn: Boolean(document.querySelector('[data-testid=nav-sign-in]')),
}));
check('cold start renders inside the native app', env.native && env.rendered, `${env.platform} ${env.origin}`);
check('no service worker controls the app (files are bundled)', !env.sw);
check('sign-in is hidden in the v1 build', !env.signIn);
shot('01-library');

// The demo app: a tenth of the library, one module on every shelf, and nothing else reachable.
if (DEMO) {
  const demo = await page.evaluate(async () => {
    const line = [...document.querySelectorAll('p')].map((p) => p.textContent).find((t) => /modules (on|and)/.test(t)) ?? '';
    history.pushState({}, '', '/m/quantum-mechanics/qm-001');
    dispatchEvent(new PopStateEvent('popstate'));
    await new Promise((r) => setTimeout(r, 1500));
    const blocked = document.getElementById('root').innerText.slice(0, 160);
    history.pushState({}, '', '/');
    dispatchEvent(new PopStateEvent('popstate'));
    await new Promise((r) => setTimeout(r, 1200));
    return { line, blocked };
  });
  const [modules, lessons] = [demo.line.match(/(\d+) modules/)?.[1], demo.line.match(/([\d,]+) (?:short )?lessons/)?.[1]];
  check('demo: the Library counts only the demo set', Number(modules) === 14 && Number(String(lessons).replace(',', '')) < 600, demo.line.trim());
  check('demo: a lesson outside the demo set does not open', !/Schr|quantum state|wave function/i.test(demo.blocked), demo.blocked.replace(/\s+/g, ' ').slice(0, 80));
}

// Adult modules ask for one age confirmation, and download nothing until it is given.
if (!DEMO) {
  await go(page, '/m/dating-attraction');
  const gate = await page.evaluate(() => ({ gate: Boolean(document.querySelector('[data-testid=age-gate]')), lessons: document.querySelectorAll('a[href^="/m/dating-attraction/"]').length }));
  check('an adult module asks for age confirmation and lists no lessons', gate.gate && gate.lessons === 0, JSON.stringify(gate));
  shot('02a-age-confirmation');
  await go(page, '/m/dating-attraction/da-001');
  check('a lesson link into an adult module is held back too', await page.evaluate(() => Boolean(document.querySelector('[data-testid=age-gate]')) && !/Sexual Selection|brain systems/i.test(document.body.innerText)));
  await page.evaluate(() => document.querySelector('[data-testid=age-gate-confirm]')?.click());
  await sleep(2500);
  check('after confirming, the lesson opens', await page.evaluate(() => !document.querySelector('[data-testid=age-gate]') && document.getElementById('root').innerText.length > 80));
  await go(page, '/m/options-trading');
  check('the confirmation is asked once, not per module', await page.evaluate(() => !document.querySelector('[data-testid=age-gate]') && document.querySelectorAll('a[href^="/m/options-trading/"]').length > 0));
  await go(page, '/');
}

// 2. Safe areas
const insets = await page.evaluate(() => {
  const probe = Object.assign(document.createElement('div'), { style: 'position:fixed;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom)' });
  document.body.append(probe);
  const s = getComputedStyle(probe);
  const r = { top: parseFloat(s.paddingTop), bottom: parseFloat(s.paddingBottom), vh: innerHeight, screen: screen.height };
  probe.remove();
  const header = document.querySelector('header');
  const tabs = document.querySelector('[data-testid=tab-bar]');
  r.headerPad = header ? parseFloat(getComputedStyle(header).paddingTop) : null;
  r.tabsPad = tabs ? parseFloat(getComputedStyle(tabs).paddingBottom) : null;
  return r;
});
check('top bar clears the status bar and camera cut-out', insets.headerPad !== null && insets.headerPad >= insets.top, JSON.stringify(insets));
check('tab bar clears the gesture bar', insets.tabsPad !== null && insets.tabsPad >= insets.bottom);

// 3. Module, then a lesson in every reading mode
await go(page, '/m/wealth-building');
check('a module opens', await page.evaluate(() => document.body.innerText.length > 200 && location.pathname === '/m/wealth-building'));
shot('02-module');
const MODES = ['reels', 'pages', 'article', 'feed', 'stories', 'focus', 'listen', 'speed', 'twice'];
for (const [i, mode] of MODES.entries()) {
  await patchPrefs(page, { mode });
  await page.evaluate(() => location.assign('/m/wealth-building/wb-5'));
  await sleep(3500);
  page = await attach();
  page.on('pageerror', (e) => errors.push(`${mode}: ${e}`));
  const state = await page.evaluate(() => ({
    text: document.getElementById('root').innerText.length, path: location.pathname,
    mode: JSON.parse(localStorage.getItem('gyanmarg-user')).state.reader.mode,
    problem: [...document.querySelectorAll('[role=alert],[role=status]')].map((n) => n.textContent).join(' | '),
  }));
  check(`reading mode "${mode}" shows the lesson`, state.path.endsWith('/wb-5') && state.text > 80 && state.mode === mode, `${state.text} chars${state.problem ? `; says: ${state.problem}` : ''}`);
  shot(`03-mode-${i + 1}-${mode}`);
}

// 4. Listen: the speech shim, from a cold start straight into the lesson (the phone's engine is still starting)
await patchPrefs(page, { mode: 'listen' });
await sleep(2000); // a web view writes localStorage to disk a moment later; a kill before that loses the change
page = await launch();
await go(page, '/m/wealth-building/wb-5');
await sleep(2500);
const speech = await page.evaluate(async () => {
  const voices = speechSynthesis.getVoices();
  const spoke = await new Promise((resolve) => {
    const u = new SpeechSynthesisUtterance('Polymind reads this aloud.');
    u.onend = () => resolve('ended');
    u.onerror = (e) => resolve(`error: ${e.error}`);
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
    setTimeout(() => resolve('no end event in 12 s'), 12_000);
  });
  return { voices: voices.length, english: voices.filter((v) => /^en/i.test(v.lang)).length, spoke, text: document.body.innerText.includes('cannot read aloud') };
});
check('Listen: the phone has voices', speech.voices > 0, `${speech.voices} voices, ${speech.english} English`);
check('Listen: a sentence is spoken to the end', speech.spoke === 'ended', speech.spoke);
check('Listen: no "cannot read aloud" or "no voice" message after a cold start', !speech.text && !(await page.evaluate(() => /No voice is installed/.test(document.body.innerText))));
// The real screen: press Play and watch the highlighted sentence move on by itself.
await page.evaluate(() => [...document.querySelectorAll('button.btn')].find((b) => /^(Play|Resume)$/.test(b.textContent.trim()))?.click());
const advanced = await page.waitForFunction(() => parseInt(document.querySelector('[data-testid=listen-status]')?.textContent ?? '0', 10) >= 3, null, { timeout: 45_000 }).then(() => true, () => false);
check('Listen: the lesson opened in Listen after the cold start', await page.evaluate(() => Boolean(document.querySelector('[data-testid=listen]'))));
check('Listen: Play reads on from sentence to sentence', advanced, await page.evaluate(() => document.querySelector('[data-testid=listen-status]')?.textContent));
shot('03-listen-playing');
await page.evaluate(() => [...document.querySelectorAll('button.btn')].find((b) => b.textContent.trim() === 'Pause')?.click());
await patchPrefs(page, { mode: 'reels' });

// 5. Search
await go(page, '/');
await page.evaluate(() => [...document.querySelectorAll('[data-testid=tab-bar] a, [data-testid=tab-bar] button')].find((n) => /search/i.test(n.textContent + n.getAttribute('aria-label')))?.click());
await sleep(800);
const typed = await page.evaluate(() => {
  const input = document.querySelector('[role=dialog] input');
  if (!input) return false;
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, 'stoic');
  input.dispatchEvent(new Event('input', { bubbles: true }));
  return true;
});
await sleep(1500);
const hits = await page.evaluate(() => document.querySelectorAll('[role=dialog] a').length);
check('search finds lessons', typed && hits > 0, `${hits} results for "stoic"`);
shot('04-search');

// 6. Back button: closes the sheet, then goes back a screen, then leaves the app from the Library
// With the keyboard up, Android spends the first back on hiding it; the next one reaches the app.
for (let i = 0; i < 2 && (await page.evaluate(() => Boolean(document.querySelector('[role=dialog]')))); i++) {
  adb('shell', 'input', 'keyevent', '4');
  await sleep(900);
}
check('back closes the search sheet and stays on the page', await page.evaluate(() => !document.querySelector('[role=dialog]') && location.pathname === '/'));
await go(page, '/m/wealth-building');
await go(page, '/m/wealth-building/wb-5');
adb('shell', 'input', 'keyevent', '4');
await sleep(900);
check('back from a lesson returns to its module', await page.evaluate(() => location.pathname) === '/m/wealth-building');
adb('shell', 'input', 'keyevent', '4');
await sleep(900);
check('back from the module returns to the Library', await page.evaluate(() => location.pathname) === '/');
adb('shell', 'input', 'keyevent', '4');
await sleep(1500);
check('back from the Library leaves the app', foreground() !== APP, `foreground: ${foreground()}`);

// 7. A setting and progress survive a full restart
page = await launch();
await patchPrefs(page, { palette: 'night' });
await page.evaluate(() => {
  const raw = JSON.parse(localStorage.getItem('gyanmarg-progress') ?? 'null');
  window.__before = raw ? JSON.stringify(raw.state.completedLessons ?? raw.state) .length : 0;
});
await go(page, '/settings/appearance');
shot('05-settings');
page = await launch();
const after = await page.evaluate(() => ({ palette: JSON.parse(localStorage.getItem('gyanmarg-user')).state.reader.palette, theme: document.documentElement.dataset.theme, bg: getComputedStyle(document.body).backgroundColor }));
check('a changed setting survives a restart', after.palette === 'night');
if (!DEMO) check('the age confirmation survives a restart', await page.evaluate(() => localStorage.getItem('gyanmarg-adult') === 'yes'));
check('the Night palette paints dark', after.theme === 'dark', after.bg);
shot('06-dark-library');
await go(page, '/m/wealth-building/wb-5');
shot('07-dark-lesson');

// 8. Offline: airplane mode, cold start, a lesson never opened before
adb('shell', 'cmd', 'connectivity', 'airplane-mode', 'enable');
adb('shell', 'svc', 'wifi', 'disable');
adb('shell', 'svc', 'data', 'disable');
await sleep(4000);
page = await launch();
// A web view keeps reporting navigator.onLine as true, so the phone's own network state is the proof.
const cut = /unreachable|100% packet loss/i.test(adb('shell', 'ping -c1 -W2 8.8.8.8 2>&1 || true'));
await go(page, '/m/stoicism');
const lessonHref = await page.evaluate(() => [...document.querySelectorAll('a[href^="/m/stoicism/"]')][3]?.getAttribute('href'));
if (lessonHref) await go(page, lessonHref);
await sleep(2500);
const offline = await page.evaluate(() => ({ text: document.getElementById('root').innerText.length, path: location.pathname, images: [...document.images].filter((i) => i.complete && i.naturalWidth === 0).length }));
check('offline: a lesson never opened before reads in airplane mode', cut && offline.text > 200 && offline.path.split('/').length === 4, `network cut: ${cut}; ${JSON.stringify(offline)}`);
shot('08-offline-lesson');
await go(page, '/');
await sleep(1500);
const covers = await page.evaluate(() => ({ total: document.images.length, broken: [...document.images].filter((i) => i.complete && i.naturalWidth === 0).length }));
check('offline: Library covers load from the app', covers.total > 0 && covers.broken === 0, JSON.stringify(covers));
shot('09-offline-library');
adb('shell', 'cmd', 'connectivity', 'airplane-mode', 'disable');
adb('shell', 'svc', 'wifi', 'enable');
adb('shell', 'svc', 'data', 'enable');
await sleep(4000);

// 9. The storage copy: send the app to the background, empty localStorage, restart
await page.evaluate(() => {
  const raw = JSON.parse(localStorage.getItem('gyanmarg-progress') ?? '{"state":{},"version":2}');
  raw.state.xp = 777;
  localStorage.setItem('gyanmarg-progress', JSON.stringify(raw));
});
adb('shell', 'input', 'keyevent', '3');
await sleep(2500);
page = await launch({ cold: false });
await page.evaluate(() => localStorage.clear());
page = await launch();
await sleep(2500);
page = await attach();
const restored = await page.evaluate(() => ({ xp: JSON.parse(localStorage.getItem('gyanmarg-progress') ?? 'null')?.state?.xp, palette: JSON.parse(localStorage.getItem('gyanmarg-user') ?? 'null')?.state?.reader?.palette }));
check('progress comes back after the web storage is emptied', restored.xp === 777 && restored.palette === 'night', JSON.stringify(restored));

// 10. Share sheet and outside links
await page.evaluate(() => void navigator.share({ text: 'A line from Polymind', url: 'https://d38xyhaonwcjz3.cloudfront.net/' }).catch(() => {}));
await sleep(2500);
const sheet = adb('shell', 'dumpsys', 'activity', 'activities').match(/topResumedActivity=.*/)?.[0] ?? '';
check('share opens the phone share sheet', /Chooser|Resolver|intentresolver/i.test(sheet), sheet.slice(0, 120));
shot('10-share-sheet');
adb('shell', 'input', 'keyevent', '4');
await sleep(1000);
page = await launch({ cold: false });
await page.evaluate(() => void window.open('https://example.com/', '_blank'));
await sleep(3500);
const outside = adb('shell', 'dumpsys', 'activity', 'activities').match(/topResumedActivity=.*/)?.[0] ?? '';
check('an outside link opens in the browser, not in the app', !outside.includes(ACTIVITY), outside.slice(0, 120));
shot('11-outside-link');
adb('shell', 'input', 'keyevent', '4');

check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
await patchPrefs(await launch(), { palette: 'sepia' }).catch(() => {});
writeFileSync(path.join(out, 'results.json'), JSON.stringify({ ranAt: new Date().toISOString(), device: adb('shell', 'getprop', 'ro.product.model').trim(), android: adb('shell', 'getprop', 'ro.build.version.release').trim(), results }, null, 2));
await browser?.close().catch(() => {});
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
