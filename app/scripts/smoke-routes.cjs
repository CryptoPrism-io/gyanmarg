// Walks every screen, every redirect, and a full lesson read into the next one, at desktop and phone width.
// Fails on any page error. Optional third argument: a directory for screenshots.
//   npm run build && npx vite preview --port 4173
//   node scripts/smoke-routes.cjs http://localhost:4173 [shots-dir]
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE = process.argv[2] || 'http://localhost:4173';
const SHOTS = process.argv[3];
const WIDTHS = [
  { name: 'desktop', viewport: { width: 1440, height: 900 }, isMobile: false },
  { name: 'phone', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
];

const SCREENS = [
  { path: '/', heading: 'Library' },
  { path: '/m/stoicism', heading: 'Stoicism' },
  { path: '/m/stoicism/stoic-001', heading: 'What is Stoicism' },
  { path: '/settings', heading: 'Settings' },
  { path: '/privacy', heading: 'Privacy Policy' },
  { path: '/terms', heading: 'Terms' },
  { path: '/no-such-page', heading: 'Page not found' },
  { path: '/m/no-such-module', heading: 'Page not found' },
  { path: '/m/physics-engineering', heading: 'Physics' },
];

const REDIRECTS = {
  '/pathway/stoicism/stoic-level1/stoic-001': '/m/stoicism/stoic-001',
  '/pathway/stoicism/stoic-level1': '/m/stoicism',
  '/pathway/stoicism': '/m/stoicism',
  '/pathway': '/',
  '/profile': '/settings',
  '/saved': '/settings',
  '/review': '/settings',
  '/dashboard': '/',
  '/explore': '/',
  '/lab/reels/stoicism/stoic-001': '/m/stoicism/stoic-001',
  '/preview/stoicism/stoic-001': '/m/stoicism/stoic-001',
  '/m/stoicism/no-such-lesson': '/m/stoicism',
};

// What the stores persisted before they were versioned (see scripts/check-migration.mts).
const LEGACY_PROGRESS = JSON.stringify({
  state: {
    userProgress: { xp: 1730, level: 4, lessonsCompleted: ['stoic-001', 'stoic-002'], currentStreak: 6, lastActivityDate: new Date().toISOString().slice(0, 10) },
    pathwayProgress: { completedLessons: ['stoic-002', 'stoic-003'], totalXP: 1500 },
    lastViewedLesson: { lessonId: 'stoic-004', moduleId: 'stoicism', timestamp: '2026-12-02T09:00:00.000Z' },
  },
  version: 0,
});

let failures = 0;
const check = (ok, msg) => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${msg}`);
  if (!ok) failures++;
};

async function shot(page, width, name) {
  if (!SHOTS) return;
  fs.mkdirSync(SHOTS, { recursive: true });
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(SHOTS, `${width}-${name}.png`) });
}

const h1 = (page) => page.locator('h1').first().textContent({ timeout: 10000 }).catch(() => '');

/** Scrolls the reader one card at a time with the keyboard until the end card is on screen. */
async function readToEnd(page, onMiddle) {
  const scroller = page.locator('.reel-scroller');
  await scroller.waitFor();
  const total = await page.locator('.reel-scroller > section').count();
  for (let i = 1; i < total; i++) {
    await page.keyboard.press('ArrowDown');
    await page.waitForTimeout(450);
    if (i === Math.floor(total / 2) && onMiddle) await onMiddle();
  }
  await page.getByTestId('next-stop').waitFor({ state: 'visible' });
  const box = await page.getByTestId('next-stop').boundingBox();
  const vh = page.viewportSize().height;
  return box && box.y >= 0 && box.y + box.height <= vh;
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  for (const w of WIDTHS) {
    const ctx = await browser.newContext({ viewport: w.viewport, isMobile: w.isMobile, hasTouch: w.hasTouch, serviceWorkers: 'block', reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(`${page.url()}: ${e.message}`));
    const tag = (msg) => `[${w.name}] ${msg}`;

    for (const s of SCREENS) {
      await page.goto(BASE + s.path);
      const text = await h1(page);
      check(text.includes(s.heading), tag(`${s.path} shows "${s.heading}" (got "${text.trim().slice(0, 50)}")`));
    }

    for (const [from, to] of Object.entries(REDIRECTS)) {
      await page.goto(BASE + from);
      await page.waitForURL((u) => u.pathname === to, { timeout: 10000 }).catch(() => {});
      check(new URL(page.url()).pathname === to, tag(`${from} redirects to ${to} (at ${new URL(page.url()).pathname})`));
    }

    await page.evaluate(() => localStorage.clear());
    await page.goto(BASE + '/');
    await page.locator('h1').waitFor();
    check((await page.getByTestId('continue').count()) === 0, tag('a new reader sees no Continue row'));
    await shot(page, w.name, 'library-new');

    await page.goto(BASE + '/m/stoicism/stoic-001');
    await page.locator('.reel-scroller').waitFor();
    check((await page.locator('button[aria-label^="Go to card"]:visible').count() > 0) === !w.isMobile, tag('card dots are labelled buttons from md up'));
    const small = await page.$$eval('button:visible, a:visible', (els) =>
      els.filter((e) => { const r = e.getBoundingClientRect(); return r.width > 1 && (r.width < 44 || r.height < 44); }).map((e) => e.getAttribute('aria-label') || e.textContent.trim().slice(0, 30)));
    check(small.length === 0, tag(`every reader control is at least 44px (${small.join(', ') || 'none smaller'})`));
    const fitted = await readToEnd(page, () => shot(page, w.name, 'reader-mid'));
    check(fitted, tag('the end card shows "Next lesson" on screen'));
    await shot(page, w.name, 'reader-end');
    const stats = await page.getByTestId('end-stats').textContent();
    check(/\+\d+ XP/.test(stats), tag(`the end card shows the XP earned (${stats.trim()})`));
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('gyanmarg-progress')).state);
    check(stored.completed.includes('stoic-001') && stored.xp > 0, tag(`finishing records the lesson and XP (xp ${stored.xp})`));
    check((await page.getByTestId('next-stop').textContent()).includes('Next lesson'), tag('the end card offers the next lesson'));
    const fill = await page.getByTestId('next-stop').evaluate((e) => getComputedStyle(e).backgroundColor);
    check(fill !== 'rgba(0, 0, 0, 0)', tag(`the Next lesson button is filled with the accent (${fill})`));
    await page.getByTestId('next-stop').click();
    await page.waitForURL('**/m/stoicism/stoic-002');
    await page.waitForFunction(() => !/^What is Stoicism/.test(document.querySelector('h1')?.textContent ?? ''));
    await page.waitForTimeout(300);
    const top = await page.evaluate(() => document.querySelector('.reel-scroller').scrollTop);
    const firstTitle = await h1(page);
    check(top === 0 && firstTitle.length > 0, tag(`Next lesson opens the next lesson at its first card (scrollTop ${top}, "${firstTitle.trim().slice(0, 40)}")`));

    await page.goto(BASE + '/m/stoicism/stoic-008');
    await readToEnd(page);
    check((await page.getByTestId('next-stop').textContent()).includes('Next level'), tag('the last lesson of a level leads to the next level'));
    await page.waitForURL('**/m/stoicism/stoic-009', { timeout: 9000 }).catch(() => {});
    check(new URL(page.url()).pathname === '/m/stoicism/stoic-009', tag('with auto-next on, the next lesson opens by itself after the countdown'));
    await page.goto(BASE + '/m/stoicism/stoic-080');
    await readToEnd(page);
    const moduleStop = await page.getByTestId('next-stop');
    const href = await moduleStop.getAttribute('href');
    check((await moduleStop.textContent()).includes('Next module') && href.startsWith('/m/') && !href.startsWith('/m/stoicism/'), tag(`the last lesson of a module leads into another module (${href})`));

    await page.goto(BASE + '/');
    await page.getByTestId('continue').waitFor();
    check((await page.getByTestId('continue').getAttribute('href')) === '/m/stoicism/stoic-080', tag('the Continue row resumes the last lesson read'));
    check(/XP/.test(await page.getByTestId('header-stats').textContent()), tag('the header shows XP'));
    await shot(page, w.name, 'library');

    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(200);
    const tiles = page.locator('main ul a[href^="/m/"]');
    await tiles.last().click();
    await page.locator('h1').waitFor();
    await page.waitForTimeout(150);
    check((await page.evaluate(() => window.scrollY)) === 0, tag('a module opened from the bottom of the Library starts at the top'));
    await page.goto(BASE + '/m/stoicism');
    await page.locator('h1').waitFor();
    await shot(page, w.name, 'module');

    await page.goto(BASE + '/settings');
    await page.getByRole('switch', { name: 'Show XP' }).click();
    await page.goto(BASE + '/');
    await page.locator('h1').waitFor();
    check(!/XP/.test((await page.getByTestId('header-stats').textContent().catch(() => '')) || ''), tag('turning XP off in Settings hides it in the header'));
    await page.goto(BASE + '/settings');
    await page.getByRole('switch', { name: 'Show XP' }).click();
    await page.locator('h1').waitFor();
    await shot(page, w.name, 'settings');

    await page.evaluate((legacy) => { localStorage.clear(); localStorage.setItem('gyanmarg-progress', legacy); }, LEGACY_PROGRESS);
    await page.goto(BASE + '/');
    await page.getByTestId('continue').waitFor();
    const legacy = await page.evaluate(() => JSON.parse(localStorage.getItem('gyanmarg-progress')));
    check(legacy.version === 1 && legacy.state.xp === 1730 && legacy.state.completed.length === 3 && legacy.state.streak.current === 6, tag('a reader from before the store versions keeps XP, lessons and streak'));
    check((await page.getByTestId('header-stats').textContent()).includes('1,730'), tag('their XP shows in the header'));

    check(errors.length === 0, tag(`no page errors${errors.length ? `: ${errors.join(' | ')}` : ''}`));
    await ctx.close();
  }
  await browser.close();
  console.log(failures ? `${failures} FAILED` : 'smoke passed');
  process.exit(failures ? 1 : 0);
})();
