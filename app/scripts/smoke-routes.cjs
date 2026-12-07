// The browser smoke suite, against `vite preview` of a fresh build. Fails on any page error.
//   npm run build && npx vite preview --port 4173
//   node scripts/smoke-routes.cjs http://localhost:4173 [shots-dir] [--quick | section flags...] [--jobs N]
// No flag runs the full suite, the pre-deploy gate: every section below once, up to --jobs (default 4) at a time,
// each in its own browser contexts. Each section's PASS/FAIL lines are held and printed in the order listed, so the
// output reads the same however the sections interleave. docs/smoke-suite.md has what each part covers and why.
//   --quick     the core in about 2 minutes: every screen at phone width, each reading mode to its end card, the share
//               sheet and one PNG, one invite link, Settings root and one page, one light and one dark palette
//   --cards     every invite card kind at its three sizes through the real draw path (saved as sample-*.png in shots-dir)
//   --library   every Library view at 390, 440 and 1440
//   --palettes  Sepia on a dark and a light device, older stored themes, a choice painted before the app script
//   --you       the You screen, seeded and new, in Night (desktop) and Sepia (phone)
//   --settings  the settings tree at 1440 and 375
//   --modes     each reading mode read end to end at desktop, opened and finished from near its end on a phone,
//               auto-next, the feed, quiz checks and the quick settings sheet
//   --main      every screen, redirects, a full lesson into the next one, nav, You after reading, presets, an old store
//   --gamify    badges            --league   the League tab against a mocked API
//   --share     the share sheet, links and PNG sizes (the cards are --cards)
//   --firstrun  a new visitor's opening and end card   --invite   invite links landing with the sharer's banner
// Section flags combine. Optional second argument: a directory for screenshots (and saved PNGs).
const { chromium } = require('playwright');
const { AsyncLocalStorage } = require('async_hooks');
const fs = require('fs');
const path = require('path');

const argv = process.argv.slice(2);
const jobsAt = argv.findIndex((a) => a === '--jobs' || a.startsWith('--jobs='));
const JOBS = Math.max(1, Number(jobsAt < 0 ? 4 : argv[jobsAt].includes('=') ? argv[jobsAt].split('=')[1] : argv[jobsAt + 1]) || 4);
const args = argv.filter((a, i) => !a.startsWith('--') && !(jobsAt >= 0 && !argv[jobsAt].includes('=') && i === jobsAt + 1));
const BASE = args[0] || 'http://localhost:4173';
/** The live site invite links point at (scripts/site.json). */
const SITE = JSON.parse(fs.readFileSync(path.join(__dirname, 'site.json'), 'utf8')).url.replace(/\/+$/, '');
const SHOTS = args[1];
const FLAGS = argv.filter((a) => a.startsWith('--') && !a.startsWith('--jobs')).map((a) => a.slice(2));
const WIDTHS = [
  { name: 'desktop', viewport: { width: 1440, height: 900 }, isMobile: false },
  { name: 'phone', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
];

const SCREENS = [
  { path: '/', heading: 'The library' },
  { path: '/m/stoicism', heading: 'Stoicism' },
  { path: '/m/stoicism/stoic-001', heading: 'What is Stoicism' },
  { path: '/settings', heading: 'Settings' },
  { path: '/you', heading: 'Your reading' },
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
/** The running section's output buffer (see runSections), so sections running side by side print whole and in order. */
const section = new AsyncLocalStorage();
const check = (ok, msg) => {
  const line = `${ok ? 'PASS' : 'FAIL'} ${msg}`;
  if (!ok) failures++;
  const out = section.getStore();
  if (out) out.lines.push(line);
  else console.log(line);
};

async function shot(page, width, name) {
  if (!SHOTS) return;
  fs.mkdirSync(SHOTS, { recursive: true });
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(SHOTS, `${width}-${name}.png`) });
}

/** Clicks the label of a visually hidden radio, as a reader would. */
const pick = (scope, name) => scope.locator('label', { has: (scope.page ? scope.page() : scope).getByRole('radio', { name, exact: true }) }).click();

const h1 = (page) => page.locator('h1').first().textContent({ timeout: 10000 }).catch(() => '');

/**
 * Resolves once the open layout has reported its first card, which fills part of the reader's progress line. The
 * report and the layout's key listener are set up in the same commit, so after this a key press is never lost to a
 * layout that has not mounted yet (on a loaded machine, a press right after the page appears can be).
 */
const layoutReady = (page) =>
  page.waitForFunction(() => {
    const line = document.querySelector('[data-testid="reader-progress"]');
    return line && new DOMMatrix(getComputedStyle(line).transform).a > 0;
  }, null, { timeout: 15000 });

/** Scrolls the reader one card at a time with the keyboard until the end card is on screen. */
async function readToEnd(page, onMiddle) {
  const scroller = page.locator('.reel-scroller');
  await scroller.waitFor();
  const total = await page.locator('.reel-scroller > section').count();
  await layoutReady(page);
  for (let i = 1; i < total; i++) {
    await page.keyboard.press('ArrowDown');
    // Wait for the reader's progress line to reach this card, not for a fixed time. The reel's own aria-valuenow is
    // not enough: it changes at render, while the reel rebinds its key listener (and reports the card that moves this
    // line) in an effect after it, so a press sent in between still reaches the old listener and is lost.
    const settled = await page.waitForFunction(([card, sections]) => {
      const line = document.querySelector('[data-testid="reader-progress"]');
      return line && new DOMMatrix(getComputedStyle(line).transform).a >= (card + 1) / sections - 1e-6;
    }, [i, total], { timeout: 5000 }).then(() => true, () => false);
    if (!settled) {
      const at = await page.evaluate(() => ({
        now: document.querySelector('[role="progressbar"]')?.getAttribute('aria-valuenow'),
        sections: document.querySelectorAll('.reel-scroller > section').length,
        scrollTop: document.querySelector('.reel-scroller')?.scrollTop,
        focus: document.activeElement?.outerHTML.slice(0, 80),
        url: location.pathname + location.search,
      }));
      throw new Error(`readToEnd: card ${i} of ${total} never settled (${JSON.stringify(at)})`);
    }
    if (i === Math.floor(total / 2) && onMiddle) await onMiddle();
  }
  await page.getByTestId('next-stop').waitFor({ state: 'visible' });
  const box = await page.getByTestId('next-stop').boundingBox();
  const vh = page.viewportSize().height;
  return box && box.y >= 0 && box.y + box.height <= vh;
}

const READER = { mode: 'reels', quizzes: false, showXp: true, showStreak: true, celebrations: false, autoNext: false, endless: true, fontScale: 1.05 };

async function setPrefs(page, reader) {
  await page.evaluate((r) => {
    localStorage.clear();
    localStorage.setItem('gyanmarg-user', JSON.stringify({ state: { name: null, favoriteModules: [], reader: r }, version: 1 }));
  }, { ...READER, ...reader });
}

/** On screen, not just in the DOM: every layout renders its end card from the start. */
const visible = (page, testId) =>
  page.evaluate((id) => {
    const el = document.querySelector(`[data-testid="${id}"]`);
    if (!el) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight && r.right <= innerWidth;
  }, testId);

const wheel = async (page, dy) => {
  const { width, height } = page.viewportSize();
  await page.mouse.move(width / 2, height / 2);
  await page.mouse.wheel(0, dy);
};

/** One step forward in each mode, repeated until the end card's Next button is on screen. */
const STEP = {
  reels: (page) => page.keyboard.press('ArrowDown'),
  pages: (page) => page.keyboard.press('ArrowRight'),
  article: (page) => wheel(page, 700),
  stories: (page) => page.getByRole('button', { name: 'Next card' }).click(),
  focus: (page) => page.keyboard.press('Enter'),
  listen: (page) => wheel(page, 700),
  speed: (page) => page.getByRole('button', { name: 'Skip to the end' }).click(),
  twice: (page) => page.keyboard.press('ArrowRight'),
};

async function readInMode(page, mode, onMiddle) {
  for (let i = 0; i < 400 && !(await visible(page, 'next-stop')); i++) {
    if (i === (mode === 'focus' ? 6 : 3) && onMiddle && mode !== 'listen' && mode !== 'speed') await onMiddle();
    await STEP[mode](page);
    await page.waitForTimeout(mode === 'article' || mode === 'listen' ? 120 : 60);
  }
  return visible(page, 'next-stop');
}

const stored = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('gyanmarg-user')).state.reader);
const twiceAt = (page) => page.evaluate(() => { const t = document.querySelector('[data-testid="twice"]'); return t ? { phase: t.dataset.phase, card: Number(t.dataset.card) } : null; });
const waitForPhase = (page, phase, minCard = 0, timeout = 20000) =>
  page.waitForFunction(([p, c]) => { const t = document.querySelector('[data-testid="twice"]'); return t && t.dataset.phase === p && Number(t.dataset.card) >= c; }, [phase, minCard], { timeout }).then(() => true, () => false);
/** Read twice's timers run at this share of real time; set on the page, read as each timer starts. */
const speedUp = (page, scale) => page.evaluate((s) => { window.__readerTimeScale = s; }, scale);

async function checkQuickSheet(page, w, check, tag) {
  await page.goto(BASE + '/');
  await setPrefs(page, { mode: 'reels' });
  await page.goto(BASE + '/m/stoicism/stoic-001');
  await page.locator('.reel-scroller').waitFor();
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press('ArrowDown');
    await page.waitForTimeout(450);
  }
  const trigger = page.getByTestId('quick-settings');
  const box = await trigger.boundingBox();
  check(box.width >= 44 && box.height >= 44 && (await trigger.getAttribute('aria-label')) === 'Reading settings', tag(`the Aa button is a labelled 44px control (${box.width}x${box.height})`));
  await page.keyboard.press('s');
  const sheet = page.getByRole('dialog', { name: 'Reading' });
  check(await sheet.isVisible(), tag('s opens the reading sheet'));
  await shot(page, w.name, 'sheet-open');
  let inside = true;
  for (let i = 0; i < 16; i++) {
    await page.keyboard.press(i % 5 === 4 ? 'Shift+Tab' : 'Tab');
    inside &&= await page.evaluate(() => Boolean(document.activeElement?.closest('[role="dialog"]')));
  }
  check(inside, tag('Tab and Shift+Tab keep focus inside the sheet'));
  const small = await sheet.evaluate((el) => [...el.querySelectorAll('button, label')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 1 && (r.width < 44 || r.height < 44); }).map((e) => e.getAttribute('aria-label') || e.textContent.trim().slice(0, 20)));
  check(small.length === 0, tag(`every sheet control is at least 44px (${small.join(', ') || 'none smaller'})`));

  await pick(sheet, 'Stories');
  await page.getByTestId('stories').waitFor();
  const slide = await page.locator('[data-testid="stories"]').locator('xpath=..').locator('p.sr-only').textContent();
  check(/^Slide 4 of/.test(slide) && (await sheet.isVisible()), tag(`switching reels to stories mid-lesson keeps card 4 and the sheet (${slide})`));
  await pick(sheet, 'Read twice');
  await page.getByTestId('twice').waitFor();
  check((await twiceAt(page)).card === 3, tag(`switching on to Read twice keeps card 4 (card ${(await twiceAt(page)).card + 1})`));
  check((await sheet.getByRole('group', { name: 'Speed' }).count()) === 1 && (await sheet.getByRole('group', { name: 'Review time' }).count()) === 1, tag('Read twice shows its speed and review time in the sheet'));

  const before = (await stored(page)).fontScale;
  await sheet.getByRole('button', { name: 'More text size' }).click();
  await page.keyboard.press(']');
  const scale = await page.evaluate(() => getComputedStyle(document.querySelector('[style*="--reader-scale"]')).getPropertyValue('--reader-scale').trim());
  check((await stored(page)).fontScale === Math.round((before + 0.1) * 100) / 100 && Number(scale) === (await stored(page)).fontScale, tag(`the + button and ] each raise the text size, stored and applied (${before} to ${scale})`));
  await page.keyboard.press('Escape');
  check(!(await sheet.isVisible()) && (await page.evaluate(() => document.activeElement?.dataset.testid)) === 'quick-settings', tag('Esc closes the sheet and focus returns to the Aa button'));
  await page.keyboard.press('[');
  check((await stored(page)).fontScale === Math.round((before + 0.05) * 100) / 100 && /Text \d+%/.test(await page.locator('[aria-live="polite"]').filter({ hasText: 'Text' }).first().textContent()), tag('[ lowers the text size with the sheet closed and says so'));
  await page.keyboard.press('=');
  check((await stored(page)).wpm === 375, tag(`= raises the speed (${(await stored(page)).wpm})`));
  await page.keyboard.press('s');
  await page.keyboard.press('s');
  check(!(await sheet.isVisible()), tag('s closes the sheet again'));

  await page.goto(BASE + '/');
  await setPrefs(page, { mode: 'speed' });
  await page.goto(BASE + '/m/stoicism/stoic-001');
  await page.getByRole('button', { name: 'Start' }).click();
  await page.waitForTimeout(500);
  await page.keyboard.press('s');
  const held = await page.getByTestId('rsvp-word').textContent();
  await page.waitForTimeout(900);
  const stillHeld = await page.getByTestId('rsvp-word').textContent();
  await page.keyboard.press('Escape');
  await page.waitForTimeout(900);
  const resumed = await page.getByTestId('rsvp-word').textContent();
  check(held === stillHeld && resumed !== held, tag(`speed read holds while the sheet is open and resumes on close ("${held}", "${stillHeld}", "${resumed}")`));

  await page.goto(BASE + '/');
  await setPrefs(page, { mode: 'twice' });
  await page.goto(BASE + '/m/stoicism/stoic-001');
  await page.getByTestId('twice').waitFor();
  await speedUp(page, 0.25);
  check(await waitForPhase(page, 'flash', 1), tag('Read twice moves from the cover to the first fast pass by itself'));
  await page.keyboard.press(' ');
  await shot(page, w.name, 'twice-flash');
  const paused = await twiceAt(page);
  await page.waitForTimeout(400);
  check(JSON.stringify(paused) === JSON.stringify(await twiceAt(page)), tag('space pauses Read twice'));
  await page.keyboard.press(' ');
  check(await waitForPhase(page, 'hold', 1), tag('after the fast pass the whole card stays up to read again'));
  await page.keyboard.press(' ');
  await shot(page, w.name, 'twice-hold');
  await page.keyboard.press('ArrowLeft');
  check((await twiceAt(page)).phase === 'flash' && (await twiceAt(page)).card === paused.card, tag('left repeats the card from its fast pass'));
  await page.keyboard.press('ArrowRight');
  check((await twiceAt(page)).card === paused.card + 1, tag('right skips to the next card'));

  await page.goto(BASE + '/');
  await setPrefs(page, { mode: 'twice', autoNext: true, quizzes: true });
  await page.goto(BASE + '/m/stoicism/stoic-001');
  await page.getByTestId('twice').waitFor();
  await speedUp(page, 0.02);
  await page.waitForURL('**/m/stoicism/stoic-002', { timeout: 30000 }).catch(() => {});
  const done = await page.evaluate(() => JSON.parse(localStorage.getItem('gyanmarg-progress') || '{"state":{"completed":[]}}').state.completed);
  check(new URL(page.url()).pathname === '/m/stoicism/stoic-002' && done.includes('stoic-001'), tag('Read twice plays through stoic-001, records it and opens stoic-002 by itself'));
  check(await waitForPhase(page, 'flash', 1), tag('Read twice keeps playing in the next lesson'));
  const waiting = await waitForPhase(page, 'wait', 1);
  const quizCard = await twiceAt(page);
  await page.waitForTimeout(300);
  check(waiting && JSON.stringify(quizCard) === JSON.stringify(await twiceAt(page)), tag(`a quiz card waits for an answer (card ${quizCard.card + 1})`));
  await page.getByTestId('quiz').getByRole('button').first().click();
  await page.getByTestId('next-stop').waitFor({ timeout: 15000 }).catch(() => {});
  check(await visible(page, 'next-stop'), tag('after the answer Read twice runs on to the end card'));
}

const readerProgress = (page) => page.getByTestId('reader-progress').evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).a);
const completedLessons = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('gyanmarg-progress') || '{"state":{"completed":[]}}').state.completed);

/**
 * Each reading mode without a full read: open stoic-001, take a few steps and see the reader move, reopen it at its
 * last card (?card=, the path a feed post or a mode switch takes) and step on to the end card, which records the
 * lesson and opens stoic-002. The feed scrolls until stoic-002 starts below stoic-001.
 */
async function skimModes(page, w, tag, modes = [...Object.keys(STEP), 'feed']) {
  await page.goto(BASE + '/');
  await setPrefs(page, { mode: 'reels' });
  await page.goto(BASE + '/m/stoicism/stoic-001');
  const bar = page.getByRole('progressbar', { name: 'Lesson progress' });
  await bar.waitFor();
  const cards = Number(await bar.getAttribute('aria-valuemax'));
  for (const mode of modes) {
    await page.goto(BASE + '/');
    await setPrefs(page, { mode });
    await page.goto(BASE + '/m/stoicism/stoic-001');
    if (mode === 'feed') {
      await page.getByTestId('feed').waitFor();
      for (let i = 0; i < 200 && (await page.locator('[data-lesson="stoic-002"]').count()) === 0; i++) {
        await wheel(page, 900);
        await page.waitForTimeout(80);
      }
      check((await page.locator('[data-lesson="stoic-002"]').count()) > 0, tag('feed: scrolling past stoic-001 runs into stoic-002'));
      // The feed records a lesson when its end marker scrolls past, a little after the next lesson starts below it.
      for (let i = 0; i < 100 && !(await completedLessons(page)).includes('stoic-001'); i++) {
        await wheel(page, 900);
        await page.waitForTimeout(80);
      }
      check((await completedLessons(page)).includes('stoic-001'), tag('feed: scrolling past a lesson records it'));
      continue;
    }
    await page.locator('h1, [data-testid="mode-ready"]').first().waitFor({ timeout: 10000 }).catch(() => {});
    // The progress line is aria-hidden and zero wide until the layout reports a card, so wait for it in the DOM.
    await page.getByTestId('reader-progress').waitFor({ state: 'attached' });
    if (mode === 'speed') {
      await page.getByRole('button', { name: 'Start' }).click();
      await page.waitForFunction(() => { const t = document.querySelector('[data-testid="rsvp-word"]')?.textContent.trim(); return t && t !== 'Ready'; }, null, { timeout: 5000 }).catch(() => {});
      const word = (await page.getByTestId('rsvp-word').textContent()).trim();
      check(word.length > 0 && word !== 'Ready', tag(`speed read flashes words ("${word}")`));
      await page.getByRole('button', { name: 'Pause' }).click();
    } else if (mode === 'listen') {
      check((await page.locator('[data-sentence]').count()) > 10, tag('listen lays the lesson out sentence by sentence'));
    } else {
      // Article reports a card only once it scrolls, so wait for its lazy chunk to mount and for the loader, which
      // covers the page and takes the wheel, to close; the others report their opening card as they mount. A wheel
      // or key before that is lost.
      if (mode === 'article') {
        await page.getByTestId('article').waitFor();
        await page.locator('#app-loader').waitFor({ state: 'detached', timeout: 10000 });
      } else await layoutReady(page);
      const before = await readerProgress(page);
      for (let i = 0; i < (mode === 'focus' ? 8 : 3); i++) {
        await STEP[mode](page);
        await page.waitForTimeout(mode === 'article' ? 120 : 60);
      }
      await page.waitForFunction((b) => new DOMMatrix(getComputedStyle(document.querySelector('[data-testid="reader-progress"]')).transform).a > b, before, { timeout: 5000 }).catch(() => {});
      const after = await readerProgress(page);
      check(after > before, tag(`${mode}: a few steps move the reader on (progress ${before.toFixed(2)} to ${after.toFixed(2)})`));
    }
    await shot(page, w.name, `mode-${mode}-mid`);
    await page.goto(BASE + `/m/stoicism/stoic-001?card=${cards - 1}`);
    await page.locator('h1, [data-testid="mode-ready"]').first().waitFor({ timeout: 10000 }).catch(() => {});
    check(await readInMode(page, mode), tag(`${mode}: opened at its last card, stoic-001 steps on to the Next button`));
    check((await completedLessons(page)).includes('stoic-001'), tag(`${mode}: finishing records the lesson`));
    await page.getByTestId('next-stop').click();
    await page.waitForURL('**/m/stoicism/stoic-002', { timeout: 10000 }).catch(() => {});
    check(new URL(page.url()).pathname === '/m/stoicism/stoic-002', tag(`${mode}: Next opens stoic-002 (at ${new URL(page.url()).pathname})`));
  }
}

/** Each of the given modes read end to end through stoic-001 into stoic-002 (desktop). */
async function readModes(page, w, tag, modes) {
  const lessonTitle = { 'stoic-001': 'What is Stoicism', 'stoic-002': '' };
  for (const mode of modes) {
    await page.goto(BASE + '/');
    await setPrefs(page, { mode });
    await page.goto(BASE + '/m/stoicism/stoic-001');
    await page.locator('h1, [data-testid="mode-ready"]').first().waitFor({ timeout: 10000 }).catch(() => {});
    await page.waitForTimeout(300);
    if (mode === 'speed') {
      await page.getByRole('button', { name: 'Start' }).click();
      await page.waitForTimeout(600);
      const word = await page.getByTestId('rsvp-word').textContent();
      check(word.trim().length > 0 && word !== 'Ready', tag(`speed read flashes words ("${word.trim()}")`));
      await shot(page, w.name, 'mode-speed-mid');
      await page.getByRole('button', { name: 'Pause' }).click();
    }
    if (mode === 'listen') {
      const status = await page.getByTestId('listen-status').textContent().catch(() => '');
      check((await page.locator('[data-sentence]').count()) > 10, tag(`listen lays the lesson out sentence by sentence (${status.trim() || 'voice ready'})`));
      await page.locator('[data-sentence="8"]').click();
      await page.waitForTimeout(300);
      await shot(page, w.name, 'mode-listen-mid');
      const pause = page.getByRole('button', { name: 'Pause', exact: true });
      if (await pause.count()) await pause.click();
    }
    const reached = await readInMode(page, mode, () => shot(page, w.name, `mode-${mode}-mid`));
    check(reached, tag(`${mode}: reading through stoic-001 reaches the Next button`));
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('gyanmarg-progress') || '{"state":{"completed":[]}}').state);
    check(stored.completed.includes('stoic-001'), tag(`${mode}: finishing records the lesson`));
    await page.getByTestId('next-stop').click();
    await page.waitForURL('**/m/stoicism/stoic-002', { timeout: 10000 }).catch(() => {});
    check(new URL(page.url()).pathname === '/m/stoicism/stoic-002', tag(`${mode}: Next opens stoic-002 (at ${new URL(page.url()).pathname})`));
    await page.waitForTimeout(400);
    // The heading, not the page: the desktop spread lists the level's lessons, stoic-001 among them.
    const text = await page.locator('h1').first().textContent().catch(() => '');
    check(!text.includes(lessonTitle['stoic-001']) || mode === 'article', tag(`${mode}: the next lesson replaces the last one`));
  }

}

/** Article with auto-next runs into the next lesson; the feed runs into stoic-002 and other modules, and a post opens at its card. */
async function checkModeFlows(page, w, tag) {
  await page.goto(BASE + '/');
  await setPrefs(page, { mode: 'article', autoNext: true });
  await page.goto(BASE + '/m/stoicism/stoic-001');
  await page.getByTestId('article').waitFor();
  for (let i = 0; i < 200 && new URL(page.url()).pathname.endsWith('stoic-001'); i++) {
    await wheel(page, 700);
    await page.waitForTimeout(80);
  }
  check(new URL(page.url()).pathname === '/m/stoicism/stoic-002', tag('article with auto-next: scrolling on runs into the next lesson'));

  await page.goto(BASE + '/');
  await setPrefs(page, { mode: 'feed' });
  await page.goto(BASE + '/m/stoicism/stoic-001');
  await page.getByTestId('feed').waitFor();
  await shot(page, w.name, 'mode-feed-mid');
  for (let i = 0; i < 200 && (await page.locator('[data-lesson="stoic-002"]').count()) === 0; i++) {
    await wheel(page, 900);
    await page.waitForTimeout(80);
  }
  check((await page.locator('[data-lesson="stoic-002"]').count()) > 0, tag('feed: scrolling past stoic-001 runs into stoic-002'));
  for (let i = 0; i < 60; i++) {
    await wheel(page, 1200);
    await page.waitForTimeout(80);
  }
  const lessonsInFeed = await page.$$eval('[data-lesson]', (els) => [...new Set(els.map((e) => e.dataset.lesson))]);
  check(lessonsInFeed.some((id) => !id.startsWith('stoic-')), tag(`feed: pages in posts from other modules (${lessonsInFeed.length} lessons)`));
  const feedDone = await page.evaluate(() => JSON.parse(localStorage.getItem('gyanmarg-progress') || '{"state":{"completed":[]}}').state.completed);
  check(feedDone.includes('stoic-001'), tag('feed: scrolling past a lesson records it'));
  const post = page.locator('[data-lesson="stoic-002"] a').nth(1);
  const postHref = await post.getAttribute('href');
  await post.click();
  await page.waitForURL((u) => u.pathname === '/m/stoicism/stoic-002' && u.searchParams.has('card'), { timeout: 10000 }).catch(() => {});
  await page.locator('.reel-scroller').waitFor({ timeout: 10000 }).catch(() => {});
  const opened = await page.evaluate(() => document.querySelector('.reel-scroller')?.scrollTop ?? -1);
  check(opened > 0, tag(`feed: a post opens its lesson at that card (${postHref}, scrollTop ${opened})`));

}

/** Quiz checks off hide the quiz, on show it; an answer explains itself and never blocks Next. */
async function checkQuizzes(page, w, tag) {
  for (const quizzes of [false, true]) {
    await page.goto(BASE + '/');
    await setPrefs(page, { mode: 'reels', quizzes });
    await page.goto(BASE + '/m/stoicism/stoic-002');
    await page.locator('.reel-scroller').waitFor();
    await page.waitForTimeout(500);
    const quiz = page.getByTestId('quiz');
    check((await quiz.count()) === (quizzes ? 1 : 0), tag(`quiz checks ${quizzes ? 'on shows' : 'off hides'} the lesson quiz`));
    if (quizzes) {
      await quiz.scrollIntoViewIfNeeded();
      await shot(page, w.name, 'mode-quiz');
      await quiz.getByRole('button').first().click();
      const feedback = await page.getByTestId('quiz-feedback').textContent();
      check(/Right\.|Not quite\./.test(feedback) && feedback.length > 20, tag(`answering shows the explanation (${feedback.trim().slice(0, 40)})`));
      check(await readInMode(page, 'reels'), tag('the quiz never blocks Next'));
    }
  }
}

const PALETTE_BG = { sepia: '#F2EADB', cyanotype: '#E8EBF0', night: '#0F0D0B', 'hc-dark': '#0B0A08', 'hc-light': '#FBF8F2' };
const rgb = (hex) => `rgb(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ')})`;

/** Presets read back as themselves, the preview follows the text size, search filters the registry, Reset asks before it erases. */
async function checkSettings(page, w, tag) {
  const current = () => page.getByTestId('preset-current').textContent();
  const checkedPreset = () => page.locator('[data-preset]:has(input:checked)').evaluateAll((els) => els.map((e) => e.dataset.preset));
  await page.goto(BASE + '/settings/setups');
  await page.locator('[data-preset]').first().waitFor();
  const names = await page.locator('[data-preset]').evaluateAll((els) => els.map((e) => [e.dataset.preset, e.querySelector('input').getAttribute('aria-label')]));
  check(names.length === 6, tag(`six presets in the Setups list (${names.map((n) => n[1]).join(', ')})`));
  for (const [id, name] of names) {
    await page.locator(`[data-preset="${id}"]`).click();
    const now = await current();
    const on = await checkedPreset();
    check(now.includes(name) && on.length === 1 && on[0] === id, tag(`${name} applied is checked and is the Setups row's value (${now.trim()})`));
  }
  const speed = names.find(([id]) => id === 'speed');
  await page.locator('[data-preset="speed"]').click();
  const r = await stored(page);
  check(r.mode === 'twice' && r.wpm === 400 && r.font === 'lexend' && r.fontScale === 1.15 && r.measure === 'narrow' && r.letterSpacing === 0.04, tag(`${speed[1]} stores its fields (${r.mode}, ${r.wpm} wpm, ${r.fontScale})`));
  await page.goto(BASE + '/settings/appearance');
  await page.getByRole('button', { name: 'More text size' }).click();
  check((await current()).includes('Custom'), tag('changing the text size after a preset reads as Custom'));
  const previewSize = await page.getByTestId('settings-preview').evaluate((el) => getComputedStyle(el.querySelector('h2').parentElement).fontSize);
  check(previewSize === `${(19 * 1.2).toFixed(1)}px`, tag(`the preview at the top of Appearance follows the text size (${previewSize})`));
  await page.goto(BASE + '/settings/setups');
  await page.locator('[data-preset]').first().waitFor();
  check((await checkedPreset()).length === 0, tag('with Custom settings no setup is checked'));

  // Speed and review time per mode, and the note where they went, are checked once in checkSettingsTree.
  await page.goto(BASE + '/settings');
  const search = page.getByTestId('settings-search');
  await search.fill('dyslexia');
  const hits = await page.locator('[data-testid="settings-rows"] [data-setting]').evaluateAll((els) => els.map((e) => e.dataset.setting));
  check(hits.includes('font') && hits.includes('letters') && hits.includes('ruler') && !hits.includes('palette') && !hits.includes('xp'), tag(`search "dyslexia" finds font, spacing and ruler across pages (${hits.join(', ')})`));
  await search.fill('zzzz');
  check((await page.locator('[data-testid="settings-rows"] [data-setting]').count()) === 0 && /No setting matches/.test(await page.getByTestId('settings-rows').textContent()), tag('a search with no match says so'));
  await search.fill('');
  check(await page.getByTestId('settings-list').isVisible(), tag('clearing the search brings the list back'));
  await page.goto(BASE + '/settings/data');
  await page.getByTestId('reset').waitFor();
  check((await page.locator('[data-setting="sync"]').count()) === 0 && (await page.getByTestId('account-card').count()) === 0, tag('sync and the account card are hidden when sign-in is not set up'));
  const resetLast = await page.evaluate(() => { const rows = [...document.querySelectorAll('[data-page] [data-setting]')]; return rows[rows.length - 1]?.dataset.setting; });
  const red = await page.getByTestId('reset').evaluate((el) => getComputedStyle(el).color === getComputedStyle(document.documentElement).getPropertyValue('--pm-danger').trim() || el.className.includes('text-danger'));
  check(resetLast === 'reset' && red, tag(`Reset progress is alone at the bottom of Your data, in red (${resetLast})`));
  const before = await page.evaluate(() => JSON.parse(localStorage.getItem('gyanmarg-progress')).state.completed.length);
  await page.getByTestId('reset').click();
  const asked = await page.getByRole('alertdialog').isVisible();
  await page.getByRole('button', { name: 'Cancel' }).click();
  const kept = await page.evaluate(() => JSON.parse(localStorage.getItem('gyanmarg-progress')).state.completed.length);
  check(asked && kept === before && before > 0, tag(`Reset asks first, and Cancel keeps all ${kept} lessons`));
  await page.getByTestId('reset').click();
  await shot(page, w.name, 'settings-danger');
  await page.getByTestId('reset-confirm').click();
  const after = await page.evaluate(() => JSON.parse(localStorage.getItem('gyanmarg-progress')).state.completed.length);
  check(after === 0, tag(`confirming erases progress (${before} to ${after})`));
}

/** Every setting by its label, as the page that holds it shows it. Speed and review time show only for Read twice, their note only otherwise. */
const SETTING_LABELS = [
  'Palette', 'Switch to Night after sunset', 'Font', 'Text size', 'Line height', 'Letter spacing', 'Line width', 'Library view',
  'Reading mode', 'Speed', 'Review time', 'Speed and review time', 'Open the next lesson by itself', 'Keep going after a module',
  'Reduce motion', 'Reading ruler', 'Underline key terms', 'Show XP', 'Show streak', 'Celebrations', 'Quiz checks', 'Sync', 'Backup', 'Reset progress',
];
const SETTINGS_PAGES = [
  ['setups', 'Setups', '/settings/setups'], ['appearance', 'Appearance', '/settings/appearance'], ['reading', 'Reading', '/settings/reading'],
  ['focus', 'Focus and accessibility', '/settings/focus'], ['motivation', 'Motivation', '/settings/motivation'], ['library', 'Library', '/settings/library'], ['data', 'Your data', '/settings/data'],
];
const DEEP_PAGES = [['font', 'Font', '/settings/appearance/font'], ['spacing', 'Spacing and width', '/settings/appearance/spacing']];

/** The Settings list and its pages: the walk, every setting by label, row values, the account card, old links and the Aa sheet's links. */
async function checkSettingsTree(browser, w) {
  const tag = (msg) => `[${w.name} settings] ${msg}`;
  const wide = w.viewport.width >= 768;
  const ctx = await browser.newContext({ viewport: w.viewport, isMobile: w.isMobile, hasTouch: w.hasTouch, serviceWorkers: 'block', reducedMotion: 'reduce' });
  // A build without sign-in reads this seam (see sync/useAccount.ts), so the account card can be shown and signed in.
  await ctx.addInitScript(() => {
    const asha = { uid: 'u1', email: 'asha@example.com', displayName: 'Asha Rao', photoURL: null };
    window.__polymindLeagueTest = { user: sessionStorage.getItem('settings-signed-in') ? asha : null, signInAs: asha };
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(`${page.url()}: ${e.message}`));
  const at = () => new URL(page.url()).pathname;
  const title = () => page.getByTestId('page-title').textContent();
  // The router renders the new page in a transition, so the URL changes a moment before the page does.
  const opened = (id) => page.locator(`[data-page="${id}"]`).waitFor().then(() => true, () => false);
  const listShown = () => page.getByTestId('settings-list').isVisible();
  await page.goto(BASE + '/');
  await setPrefs(page, { mode: 'reels', palette: 'sepia', fontScale: 1 });
  await page.evaluate(() => localStorage.setItem('gyanmarg-progress', JSON.stringify({ state: { completed: ['stoic-001', 'stoic-002', 'stoic-003'] }, version: 2 })));

  await page.goto(BASE + '/settings');
  await page.getByTestId('settings-list').waitFor();
  await page.locator('#app-loader').waitFor({ state: 'detached', timeout: 10000 }).catch(() => {});
  const card = page.getByTestId('account-card');
  check(/Sign in/.test(await card.textContent()) && /every device/.test(await card.textContent()), tag('signed out, the account card at the top says what signing in gives'));
  await page.getByTestId('account-card-sign-in').click();
  check(/Asha Rao/.test(await card.textContent()) && /Sync, league, backup/.test(await card.textContent()), tag('signing in from the card shows the name and sync line'));
  await page.evaluate(() => sessionStorage.setItem('settings-signed-in', '1'));
  const rootRows = await page.locator('[data-testid="settings-list"] a[data-testid^="row-"]').evaluateAll((els) => els.map((e) => e.dataset.testid.slice(4)));
  check(rootRows.join() === SETTINGS_PAGES.map((p) => p[0]).join(), tag(`the root rows are Setups, the four topics, Library and Your data (${rootRows.join(', ')})`));
  const empty = await page.locator('[data-testid="settings-list"] a[data-testid^="row-"]').evaluateAll((els) => els.filter((e) => !e.querySelector('[data-testid^="value-"], [data-testid="preset-current"]')?.textContent.trim()).map((e) => e.dataset.testid));
  check(empty.length === 0, tag(`every root row shows its current value (${empty.join(', ') || 'all do'})`));
  await shot(page, w.name, 'settings-root');

  for (const [id, name, path] of SETTINGS_PAGES) {
    await page.getByTestId(`row-${id}`).click();
    await page.waitForURL((u) => u.pathname === path);
    await opened(id);
    const shown = (await title()).trim();
    const kept = wide ? await listShown() : !(await listShown());
    check(shown === name && kept, tag(`${name} opens at ${path}${wide ? ' beside the list' : ' in place of the list'}`));
    await page.goBack();
    await page.waitForURL((u) => u.pathname === '/settings');
    check(await listShown(), tag(`browser Back from ${name} returns to the list`));
  }
  await page.getByTestId('row-appearance').click();
  await page.waitForURL((u) => u.pathname === '/settings/appearance');
  for (const [id, name, path] of DEEP_PAGES) {
    await page.getByTestId(`row-${id}`).click();
    await page.waitForURL((u) => u.pathname === path);
    await opened(id);
    const back = page.getByTestId('settings-back');
    check((await title()).trim() === name && (await back.isVisible()) && (await back.textContent()).trim() === 'Appearance', tag(`${name} opens one level down, its Back button named Appearance`));
    await back.click();
    await page.waitForURL((u) => u.pathname === '/settings/appearance');
    await opened('appearance');
    check((await title()).trim() === 'Appearance', tag(`the Back button returns from ${name} to Appearance`));
  }
  await page.goBack();
  await page.waitForURL((u) => u.pathname === '/settings', { timeout: 5000 }).catch(() => {});
  check(at() === '/settings', tag(`the Back button popped history, so browser Back reaches the list (${at()})`));
  if (!wide) {
    await page.getByTestId('row-reading').click();
    await page.waitForURL((u) => u.pathname === '/settings/reading');
    const back = page.getByTestId('settings-back');
    check((await back.textContent()).trim() === 'Settings', tag('on a phone, a top page\'s Back button is named Settings'));
    await back.click();
    await page.waitForURL((u) => u.pathname === '/settings');
  }

  // Every setting by its label, somewhere in the pages.
  const found = new Set();
  const collect = async () => {
    const text = await page.locator('[data-page]').innerText();
    for (const label of SETTING_LABELS) if (text.includes(label)) found.add(label);
  };
  await page.goto(BASE + '/settings/reading');
  await pick(page, 'Read twice');
  for (const [, , path] of [...SETTINGS_PAGES, ...DEEP_PAGES]) {
    await page.goto(BASE + path);
    await page.locator('[data-page]').waitFor();
    await collect();
    const sideways = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    const small = await page.locator('[data-page]').evaluate((el) => [...el.querySelectorAll('a, button, label:not([for]), input[type=range]')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 1 && r.height < 44; }).map((e) => e.textContent.trim().slice(0, 20) || e.getAttribute('aria-label')));
    check(sideways <= 0 && small.length === 0, tag(`${path}: no sideways scroll (${sideways}) and every control is 44px tall (${small.join(', ') || 'all are'})`));
  }
  await page.goto(BASE + '/settings/reading');
  await pick(page, 'Reels');
  await collect();
  check(found.size === 24, tag(`all 24 settings are reachable by label (${found.size}: missing ${SETTING_LABELS.filter((l) => !found.has(l)).join(', ') || 'none'})`));

  // Speed and review time only for the modes that use them.
  const shownFor = [];
  const noteFor = [];
  for (const mode of ['Reels', 'Book pages', 'One long article', 'Endless feed', 'Stories', 'Focus', 'Listen', 'Speed read', 'Read twice']) {
    await pick(page, mode);
    const wpm = await page.locator('[data-setting="wpm"]').count();
    const review = await page.locator('[data-setting="review"]').count();
    if (wpm) shownFor.push(mode + (review ? ' (+review)' : ''));
    if (await page.locator('[data-setting="paced-note"]').isVisible()) noteFor.push(mode);
  }
  check(shownFor.join() === 'Speed read,Read twice (+review)', tag(`Speed shows only for Speed read and Read twice, review time only for Read twice (${shownFor.join(', ')})`));
  check(noteFor.join() === 'Reels,Book pages,One long article,Endless feed,Stories,Focus,Listen', tag(`every other mode says where speed and review time went (${noteFor.join(', ')})`));

  // Row values follow changes.
  const value = (id) => page.getByTestId(id === 'setups' ? 'preset-current' : `value-${id}`).textContent();
  await pick(page, 'Book pages');
  await page.goto(BASE + '/settings/appearance');
  await pick(page, 'Night');
  await page.getByRole('button', { name: 'More text size' }).click();
  await page.goto(BASE + '/settings');
  await page.getByTestId('settings-list').waitFor();
  const appearance = await value('appearance');
  const reading = await value('reading');
  check(appearance.includes('Night') && appearance.includes('105%') && reading === 'Book pages', tag(`row values follow palette, size and mode (${appearance}; ${reading})`));
  check((await painted(page)).palette === 'night', tag('the palette swatch at the top of Appearance repaints the app'));

  // Setups: a checkmark on the matching setup, else Custom.
  await page.getByTestId('row-setups').click();
  await page.locator('[data-preset="calm"]').click();
  const calmChecked = await page.locator('[data-preset]:has(input:checked)').evaluateAll((els) => els.map((e) => e.dataset.preset));
  check(calmChecked.join() === 'calm' && (await value('setups')) === 'Calm reader', tag(`picking Calm reader checks it and the Setups row reads it (${calmChecked.join()})`));
  await shot(page, w.name, 'settings-setups');
  await page.goto(BASE + '/settings/appearance/spacing');
  await page.locator('#s-ls').evaluate((el) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, '0.06');
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  check((await value('setups')) === 'Custom', tag('changing letter spacing after a setup reads Custom'));
  await page.goto(BASE + '/settings/setups');
  check((await page.locator('[data-preset]:has(input:checked)').count()) === 0, tag('and no setup is checked'));

  // Search results open the page that holds the setting.
  await page.goto(BASE + '/settings');
  await page.getByTestId('settings-search').fill('letter');
  await page.locator('[data-setting="letters"] a').click();
  await page.waitForURL((u) => u.pathname === '/settings/appearance/spacing');
  await opened('spacing');
  check(new URL(page.url()).hash === '#set-letters' && (await page.locator('#set-letters').isVisible()), tag('a search result opens the page that holds it'));
  await shot(page, w.name, 'settings-search-open');

  // Old links.
  for (const [g, path, name] of [['data', '/settings/data', 'Your data'], ['look', '/settings/appearance', 'Appearance'], ['learn', '/settings/motivation', 'Motivation']]) {
    await page.goto(BASE + `/settings?g=${g}`);
    await page.waitForURL((u) => u.pathname === path, { timeout: 5000 }).catch(() => {});
    await opened(path.split('/').pop());
    check(at() === path && (await title()).trim() === name, tag(`an old /settings?g=${g} link lands on ${name}`));
    if (g === 'data') check(/Asha Rao/.test(await page.locator('[data-page]').textContent()) && (await page.locator('[data-setting="sync"]').count()) === 1, tag('Your data shows the signed-in account and its sync rows'));
  }
  await page.goto(BASE + '/settings/no-such-page');
  await page.waitForURL((u) => u.pathname === '/settings', { timeout: 5000 }).catch(() => {});
  check(at() === '/settings', tag('an unknown settings page goes to the list'));

  // The reader's Aa sheet links to the matching page.
  for (const [testId, path] of [['more-reading', '/settings/reading'], ['more-appearance', '/settings/appearance']]) {
    await page.goto(BASE + '/m/stoicism/stoic-001');
    await page.getByTestId('quick-settings').click();
    await page.getByTestId(testId).click();
    await page.waitForURL((u) => u.pathname === path, { timeout: 5000 }).catch(() => {});
    check(at() === path, tag(`the Aa sheet's ${testId} link opens ${path} (${at()})`));
  }

  check(errors.length === 0, tag(`no page errors${errors.length ? `: ${errors.join(' | ')}` : ''}`));
  await ctx.close();
}

const THEME_COLOR = { dark: '#17140F', light: '#E8EBF0' };
const BG = { dark: 'rgb(23, 20, 15)', light: 'rgb(232, 235, 240)' };
const painted = (page) =>
  page.evaluate(() => ({ palette: document.documentElement.dataset.palette, theme: document.documentElement.dataset.theme, meta: document.querySelector('meta[name="theme-color"]').content, bg: getComputedStyle(document.body).backgroundColor }));
const isPainted = (p, palette) => p.palette === palette && p.theme === (palette === 'night' || palette === 'hc-dark' ? 'dark' : 'light') && p.meta === PALETTE_BG[palette] && p.bg === rgb(PALETTE_BG[palette]);

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const LIBRARY_VIEWS = ['list', 'grid', 'shelves', 'stack', 'spines'];

/** Books on the Library: unique modules, and the titles cut off or turned sideways where they should not be. */
const libraryBooks = (page) =>
  page.evaluate(() => {
    const view = document.querySelector('[role="tabpanel"]').dataset.view;
    const ids = new Set([...document.querySelectorAll('[data-book]')].map((a) => a.getAttribute('href')));
    const cut = [...document.querySelectorAll('[data-book-title]')]
      .filter((t) => {
        const r = t.getBoundingClientRect();
        const sideways = getComputedStyle(t).writingMode !== 'horizontal-tb';
        return !r.width || !r.height || t.scrollWidth > t.clientWidth + 1 || t.scrollHeight > t.clientHeight + 1 || (sideways && view !== 'spines');
      })
      .map((t) => t.textContent);
    const small = [...document.querySelectorAll('[role="tabpanel"] a, [role="tablist"] button, [aria-label="Show books"] button')]
      .filter((e) => { const r = e.getBoundingClientRect(); return r.width > 1 && (r.width < 44 || r.height < 44) && !e.closest('[aria-hidden]'); })
      .map((e) => e.textContent.trim().slice(0, 30));
    return { view, ids: [...ids], cut, small };
  });

const lessonIdsOf = (moduleId) => {
  const src = fs.readFileSync(path.join(__dirname, '../src/data/pathway-titles.generated.ts'), 'utf8');
  const titles = JSON.parse(JSON.parse(src.match(/JSON\.parse\((".*")\)/s)[1]));
  return titles[moduleId].flatMap((level) => level[3].map((l) => l[0]));
};

/** Every Library view at phone and desktop width: all 72 modules with whole titles, filters, the remembered view, and auto. */
async function checkLibrary(browser, widths = [390, 440, 1440]) {
  const temple = lessonIdsOf('temple-science');
  const psych = lessonIdsOf('psychology');
  const seeded = JSON.stringify({ state: { completed: [...temple, psych[0], psych[1]], lastRead: { moduleId: 'psychology', lessonId: psych[2], at: new Date().toISOString() } }, version: 2 });
  for (const width of widths) {
    const ctx = await browser.newContext({ viewport: { width, height: 900 }, isMobile: width < 768, hasTouch: width < 768, serviceWorkers: 'block', reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(`${page.url()}: ${e.message}`));
    const tag = (msg) => `[library ${width}] ${msg}`;
    await page.goto(BASE + '/');
    await page.evaluate((p) => { localStorage.clear(); localStorage.setItem('gyanmarg-progress', p); }, seeded);
    await page.goto(BASE + '/');
    await page.locator('[role="tabpanel"]').waitFor();

    const auto = await page.locator('[role="tabpanel"]').getAttribute('data-view');
    if (width !== 440) check(auto === (width < 768 ? 'list' : 'spines'), tag(`auto shows ${width < 768 ? 'List' : 'Spines'} (got ${auto})`));
    check((await page.getByTestId('continue').getAttribute('href')) === `/m/psychology/${psych[2]}`, tag('Reading now continues the last lesson'));

    for (const view of LIBRARY_VIEWS) {
      await page.getByRole('tab', { name: view[0].toUpperCase() + view.slice(1) }).click();
      await page.locator(`[role="tabpanel"][data-view="${view}"]`).waitFor();
      const books = await libraryBooks(page);
      check(books.ids.length === 72, tag(`${view} shows all 72 modules (${books.ids.length})`));
      if (width < 768) check(books.cut.length === 0, tag(`${view} titles are whole and upright${books.cut.length ? `: ${books.cut.slice(0, 4).join(', ')}` : ''}`));
      check(books.small.length === 0, tag(`${view} targets are at least 44px${books.small.length ? `: ${books.small.slice(0, 4).join(', ')}` : ''}`));
    }

    await page.getByRole('button', { name: 'In progress' }).click();
    check(same(await page.evaluate(() => [...new Set([...document.querySelectorAll('[data-book]')].map((a) => a.getAttribute('href')))]), ['/m/psychology']), tag('In progress shows only the book being read'));
    await page.getByRole('tab', { name: 'Grid' }).click();
    check(same(await page.evaluate(() => [...new Set([...document.querySelectorAll('[data-book]')].map((a) => a.getAttribute('href')))]), ['/m/psychology']), tag('the filter holds when the view changes'));
    await page.getByRole('button', { name: 'Finished' }).click();
    check(same(await page.evaluate(() => [...new Set([...document.querySelectorAll('[data-book]')].map((a) => a.getAttribute('href')))]), ['/m/temple-science']), tag('Finished shows only the finished book'));

    await page.getByRole('tab', { name: 'Stack' }).focus();
    await page.keyboard.press('ArrowRight');
    check((await page.getByRole('tab', { name: 'Spines' }).getAttribute('aria-selected')) === 'true' && (await page.evaluate(() => document.activeElement.textContent)) === 'Spines', tag('arrow keys move along the view tabs'));
    await page.keyboard.press('ArrowLeft');
    await page.reload();
    await page.locator('[role="tabpanel"]').waitFor();
    check((await page.locator('[role="tabpanel"]').getAttribute('data-view')) === 'stack' && (await page.getByRole('tab', { name: 'Stack' }).getAttribute('aria-selected')) === 'true', tag('the chosen view survives a reload'));
    check((await page.evaluate(() => JSON.parse(localStorage.getItem('gyanmarg-user')).state.libraryView)) === 'stack', tag('the view is stored as prefs.libraryView'));

    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.locator('[role="tabpanel"]').waitFor();
    await page.getByRole('button', { name: 'Finished' }).click();
    const empty = (await page.getByTestId('library-empty').textContent()) || '';
    check(/Read every lesson in a book/.test(empty), tag(`a new reader's Finished says what to do (${empty.trim().slice(0, 50)})`));
    await page.getByRole('button', { name: 'Show all books' }).click();
    check((await libraryBooks(page)).ids.length === 72, tag('Show all books brings every module back'));

    check(errors.length === 0, tag(`no page errors${errors.length ? `: ${errors.join(' | ')}` : ''}`));
    await ctx.close();
  }
}

/**
 * Palettes on one device scheme: Sepia by default on the Library and in the reader, a stored older theme read as its
 * palette, and a choice painted before the app's script runs. The full suite runs the dark device at desktop width and
 * the light one on a phone: painting does not depend on width.
 */
async function checkThemes(browser, w, schemes = ['dark', 'light']) {
  const tag = (msg) => `[${w.name} palettes] ${msg}`;
  for (const scheme of schemes) {
    const ctx = await browser.newContext({ viewport: w.viewport, isMobile: w.isMobile, hasTouch: w.hasTouch, serviceWorkers: 'block', reducedMotion: 'reduce', colorScheme: scheme });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(`${page.url()}: ${e.message}`));
    await page.goto(BASE + '/');
    await page.evaluate(() => localStorage.clear());
    for (const s of [SCREENS[0], SCREENS[2]]) {
      await page.goto(BASE + s.path);
      const text = await h1(page);
      const p = await painted(page);
      check(text.includes(s.heading) && isPainted(p, 'sepia'), tag(`${scheme} device, new reader: ${s.path} is ${p.palette} (${p.bg}, theme-color ${p.meta})`));
    }

    for (const [theme, palette] of [['dark', 'night'], ['light', 'cyanotype'], ['auto', 'sepia']]) {
      await page.evaluate((t) => localStorage.setItem('gyanmarg-user', JSON.stringify({ state: { name: null, favoriteModules: [], reader: { mode: 'reels', theme: t } }, version: 1 })), theme);
      await page.goto(BASE + '/');
      const p = await painted(page);
      check(isPainted(p, palette), tag(`a stored ${theme} theme opens as ${palette} (${p.palette})`));
    }

    await page.goto(BASE + '/settings/appearance');
    await pick(page, 'Night');
    const switched = await painted(page);
    check(isPainted(switched, 'night') && (await stored(page)).palette === 'night', tag(`choosing Night in Settings repaints at once (${switched.bg})`));
    await page.route('**/assets/index-*.js', async (route) => { await new Promise((r) => setTimeout(r, 1500)); await route.continue(); });
    const reload = page.reload();
    await page.waitForTimeout(600);
    const early = await painted(page);
    check(isPainted(early, 'night'), tag(`a reload paints Night before the app script runs (${early.palette})`));
    await reload;
    await page.unroute('**/assets/index-*.js');
    await page.evaluate(() => {
      const prefs = JSON.parse(localStorage.getItem('gyanmarg-user'));
      prefs.state.reader.palette = 'hc-light';
      localStorage.setItem('gyanmarg-user', JSON.stringify(prefs));
    });
    await page.goto(BASE + '/m/stoicism/stoic-001');
    check(isPainted(await painted(page), 'hc-light'), tag('a stored high contrast light palette paints'));
    // The step above slowed the app script on purpose; wait for this load's loader to close before tapping.
    await page.waitForFunction(() => !document.getElementById('app-loader'), null, { timeout: 15000 });
    await page.getByTestId('quick-settings').click();
    await pick(page.getByRole('dialog', { name: 'Reading' }), 'Sepia');
    check((await painted(page)).theme === 'light' && (await stored(page)).palette === 'sepia' && (await stored(page)).lightPalette === 'sepia', tag('Sepia in the reading sheet paints light again'));
    check(errors.length === 0, tag(`no page errors${errors.length ? `: ${errors.join(' | ')}` : ''}`));
    await ctx.close();
  }
}

/** The You link: in the desktop top bar, or the phone's tab. Its label carries the streak and XP. */
const youLink = (page) => page.locator('[data-testid="header-stats"]:visible, [data-testid="tab-you"]:visible');
/** The You link's accessible name: its text without the parts hidden from assistive tech. */
const youName = (page) =>
  youLink(page).evaluate((el) => {
    const copy = el.cloneNode(true);
    copy.querySelectorAll('[aria-hidden]').forEach((n) => n.remove());
    return copy.textContent.replace(/\s+/g, ' ').replace(' :', ':').trim();
  });

/** The top links on desktop and the bottom tabs on phone: each goes where it says and marks itself current. */
async function checkNav(page, w, check, tag, lastLesson) {
  const phone = w.isMobile;
  // The router renders the new screen in a transition, so the URL changes before the links re-render.
  const marked = (loc) => loc.and(page.locator('[aria-current="page"]')).waitFor({ timeout: 10000 }).then(() => true, () => false);
  const current = (loc) => loc.getAttribute('aria-current');
  await page.goto(BASE + '/settings');
  await page.locator('h1').waitFor();
  const tabs = page.getByTestId('tab-bar');
  check((await tabs.isVisible()) === phone, tag(`the bottom tab bar shows only on phone (${await tabs.isVisible()})`));
  const bar = phone ? tabs : page.getByRole('navigation', { name: 'Main' });
  const library = bar.getByRole('link', { name: 'Library' });
  const you = phone ? page.getByTestId('tab-you') : page.getByTestId('header-stats');

  await library.click();
  await page.waitForURL((u) => u.pathname === '/');
  check((await marked(library)) && (await current(you)) === null, tag('Library goes to the Library and marks itself current'));
  await page.goto(BASE + '/m/stoicism');
  await page.locator('h1').waitFor();
  check(await marked(library), tag('a module page keeps Library current'));
  await you.click();
  await page.waitForURL((u) => u.pathname === '/you');
  check((await marked(you)) && (await current(library)) === null, tag('You goes to You and marks itself current'));

  const search = phone ? tabs.getByRole('button', { name: 'Search' }) : page.getByRole('button', { name: 'Search lessons' });
  await search.click();
  const dialog = page.getByRole('dialog', { name: 'Search' });
  check(await dialog.waitFor().then(() => true, () => false), tag('Search opens the search dialog'));
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'detached' });

  const cont = page.getByTestId(phone ? 'tab-continue' : 'nav-continue');
  check((await cont.getAttribute('href')) === lastLesson, tag(`Continue points at the last lesson read (${await cont.getAttribute('href')})`));
  await cont.click();
  await page.waitForURL((u) => u.pathname === lastLesson);
  await page.getByTestId('reader-back').waitFor();
  check(!(await tabs.isVisible()) && (await page.locator('a.wordmark').count()) === 0, tag('Continue opens the last lesson, with no tabs or top bar in the reader'));
  const place = await page.getByTestId('reader-place').textContent();
  check(/^Lesson \d+ of \d+/.test(place.trim()), tag(`the reader bar says where the lesson sits (${place.trim()})`));
  await page.getByTestId('reader-back').click();
  await page.waitForURL((u) => u.pathname === '/m/' + lastLesson.split('/')[2]);
  check((await h1(page)).length > 0, tag(`the back link returns to the module (${new URL(page.url()).pathname})`));

  const small = await page.$$eval('header a:visible, header button:visible, [data-testid="tab-bar"] a:visible, [data-testid="tab-bar"] button:visible', (els) =>
    els.filter((e) => { const r = e.getBoundingClientRect(); return r.width < 44 || r.height < 44; }).map((e) => e.getAttribute('aria-label') || e.textContent.trim().slice(0, 30)));
  check(small.length === 0, tag(`every nav control is at least 44px (${small.join(', ') || 'none smaller'})`));
}

const DAY_MS = 86_400_000;

/** A month of reading: stoicism most days, a few habit lessons, two left early, a saved quote. Synthetic, for the smoke only. */
function seededProgress() {
  const now = Date.now();
  const lessons = [...Array.from({ length: 10 }, (_, i) => ['stoicism', `stoic-${String(i + 1).padStart(3, '0')}`]), ...[1, 2, 3, 4].map((i) => ['personal-development', `mm-habits-00${i}`])];
  const modes = ['reels', 'reels', 'pages', 'article', 'reels', 'focus', 'speed'];
  const hours = [7, 13, 20, 22, 8, 19, 21];
  const sessions = lessons.map(([moduleId, lessonId], i) => {
    const start = new Date(now - (lessons.length - i) * 2 * DAY_MS);
    start.setHours(hours[i % hours.length], 15, 0, 0);
    const activeSeconds = 280 + (i % 5) * 60;
    const completed = i !== 4 && i !== 9;
    return {
      lessonId, moduleId, startedAt: start.toISOString(), endedAt: new Date(start.getTime() + activeSeconds * 1000).toISOString(),
      activeSeconds, cardsSeen: completed ? 10 : 6, totalCards: 10, mode: modes[i % modes.length], completed, wordsRead: Math.round(activeSeconds * 3.6),
    };
  });
  const completed = sessions.filter((v) => v.completed).map((v) => v.lessonId);
  const today = new Date(now).toISOString().slice(0, 10);
  return JSON.stringify({
    state: {
      completed, xp: completed.length * 50, level: 1, streak: { current: 2, longest: 5, lastActiveDate: today },
      lastRead: { moduleId: 'stoicism', lessonId: 'stoic-010', at: new Date(now - DAY_MS).toISOString() },
      starredCards: [{ cardId: 'stoic-001#q', lessonId: 'stoic-001', moduleId: 'stoicism', cardType: 'quote', title: 'Epictetus', content: 'Make the best use of what is in your power, and take the rest as it happens.', starredAt: new Date(now - DAY_MS).toISOString() }],
      bookmarks: [], readingLog: { sessions, rollups: [], rolledBefore: null }, reviewedAt: {},
    },
    version: 2,
  });
}

async function youShot(page, name) {
  if (!SHOTS) return;
  const dir = path.join(SHOTS, 'you');
  fs.mkdirSync(dir, { recursive: true });
  await page.locator('#app-loader').waitFor({ state: 'detached', timeout: 10000 }).catch(() => {});
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(dir, `${name}.png`), fullPage: true });
}

/** The You screen in both themes: seeded with a month of reading, then as a brand-new reader. */
async function checkYou(browser, w, schemes = ['dark', 'light']) {
  for (const scheme of schemes) {
    const tag = (msg) => `[${w.name} you ${scheme}] ${msg}`;
    const ctx = await browser.newContext({ viewport: w.viewport, isMobile: w.isMobile, hasTouch: w.hasTouch, serviceWorkers: 'block', reducedMotion: 'reduce', colorScheme: scheme });
    let page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(`${page.url()}: ${e.message}`));
    const name = (state, tab) => `${w.name}-${scheme}-${state}-${tab}`;

    await page.goto(BASE + '/');
    await page.evaluate(([seed, palette]) => {
      localStorage.clear();
      localStorage.setItem('gyanmarg-progress', seed);
      localStorage.setItem('gyanmarg-user', JSON.stringify({ state: { name: null, favoriteModules: [], reader: { palette } }, version: 1 }));
    }, [seededProgress(), scheme === 'dark' ? 'night' : 'sepia']);
    await page.goto(BASE + '/');
    const pill = youLink(page);
    await pill.waitFor();
    const box = await pill.boundingBox();
    const label = await youName(page);
    check(box.height >= 44 && box.width >= 44 && /^You: 2 days, 600 XP$/.test(label), tag(`the You link is a labelled 44px link (${Math.round(box.width)}x${Math.round(box.height)}, "${label}")`));
    await pill.click();
    await page.waitForURL((u) => u.pathname === '/you');
    check(await page.locator('h1', { hasText: 'Your reading' }).waitFor().then(() => true, () => false), tag('the You link opens You'));

    const totals = (await page.getByTestId('you-totals').textContent()).replace(/\s+/g, ' ');
    check(/Lessons read\s*12/.test(totals) && /Minutes read\s*[1-9]/.test(totals) && /Days active\s*14/.test(totals) && /Longest streak\s*5 days/.test(totals), tag(`Reading shows the seeded totals (${totals})`));
    const cells = await page.getByTestId('you-calendar').locator('span').count();
    check(cells === 84, tag(`the calendar has twelve weeks of days (${cells})`));
    check((await page.getByTestId('you-top-modules').locator('li').count()) === 2 && /\d+%/.test(await page.getByTestId('you-pace').textContent()), tag('most-read modules and the completion rate show'));
    await youShot(page, name('seeded', 'reading'));

    await page.getByTestId('you-tab-remember').click();
    check(new URL(page.url()).searchParams.get('tab') === 'remember', tag('the tab is kept in the URL'));
    const first = (await page.getByTestId('you-review').locator('h3').textContent()).trim();
    await page.getByTestId('you-review-show').click();
    await page.waitForFunction(() => !document.querySelector('[data-testid="you-review-note"]').textContent.includes('Loading'), null, { timeout: 10000 }).catch(() => {});
    const note = await page.getByTestId('you-review-note').textContent();
    check(note.length > 20 && !note.includes('Loading'), tag(`Review 5 shows the lesson's note ("${first}": ${note.trim().slice(0, 40)})`));
    await page.getByTestId('you-review-next').click();
    const reviewed = await page.evaluate(() => JSON.parse(localStorage.getItem('gyanmarg-progress')).state.reviewedAt);
    check(Object.keys(reviewed).length === 1 && (await page.getByTestId('you-review').textContent()).includes('2 of 5'), tag(`Reviewed, next marks the note reviewed and moves on (${Object.keys(reviewed).join(', ')})`));
    check((await page.getByTestId('you-saved').textContent()).includes('Make the best use'), tag('the saved quote is listed'));
    await page.waitForFunction(() => [...document.querySelectorAll('[data-testid="you-notes"]')].every((g) => !g.textContent.includes('Loading')), null, { timeout: 10000 }).catch(() => {});
    const groups = await page.getByTestId('you-notes').allTextContents();
    check(groups.length === 2 && groups.every((g) => !g.includes('Loading')), tag(`notes are grouped by module (${groups.length} groups)`));
    await youShot(page, name('seeded', 'remember'));

    await page.getByTestId('you-tab-path').click();
    const bal = await page.getByTestId('you-balance').textContent();
    check(/Reading feels (too easy|just right|too hard)/.test(bal) && bal.includes('You finished'), tag(`Your path states the balance with its evidence (${bal.replace(/\s+/g, ' ').slice(0, 90)})`));
    const picks = page.getByTestId('you-pick');
    const kinds = await picks.evaluateAll((els) => els.map((e) => e.dataset.kind));
    check(kinds.join() === 'comfort,just right,stretch', tag(`three picks: ${kinds.join(', ')}`));
    await youShot(page, name('seeded', 'path'));
    const start = picks.first().getByTestId('you-pick-start');
    const target = await start.getAttribute('href');
    const pickTitle = (await picks.first().locator('h3').textContent()).trim();
    await start.click();
    await page.waitForURL((u) => u.pathname === target);
    check(await page.locator('h1', { hasText: pickTitle }).waitFor().then(() => true, () => false), tag(`Start opens the pick's lesson (${target}, "${pickTitle}")`));
    check(errors.length === 0, tag(`no page errors${errors.length ? `: ${errors.join(' | ')}` : ''}`));
    await ctx.close();

    const fresh = await browser.newContext({ viewport: w.viewport, isMobile: w.isMobile, hasTouch: w.hasTouch, serviceWorkers: 'block', reducedMotion: 'reduce', colorScheme: scheme });
    page = await fresh.newPage();
    errors.length = 0;
    page.on('pageerror', (e) => errors.push(`${page.url()}: ${e.message}`));
    await page.goto(BASE + '/you');
    check((await page.getByTestId('you-empty').textContent()).includes('Finish your first lesson'), tag('a new reader sees what to do first on Reading'));
    check((await page.getByTestId('you-empty-start').getAttribute('href')).startsWith('/m/'), tag('the empty state starts a lesson'));
    await youShot(page, name('empty', 'reading'));
    await page.getByTestId('you-tab-remember').click();
    check(await page.getByTestId('you-empty').filter({ hasText: 'your notes start here' }).waitFor().then(() => true, () => false), tag('a new reader sees an empty Things to remember'));
    await youShot(page, name('empty', 'remember'));
    await page.getByTestId('you-tab-path').click();
    await page.getByTestId('you-balance').waitFor();
    check((await page.getByTestId('you-pick').count()) === 3 && (await page.getByTestId('you-balance').textContent()).includes('opened 0 lessons'), tag('a new reader gets three first lessons and a plain note on the balance'));
    await youShot(page, name('empty', 'path'));

    check(errors.length === 0, tag(`new reader: no page errors${errors.length ? `: ${errors.join(' | ')}` : ''}`));
    await fresh.close();
  }
}

/** Every lesson of temple-science (the smallest module) read at 13:00 on the last few days, and a three-day streak. Synthetic, for the smoke only. */
function finishedModuleProgress() {
  const now = Date.now();
  const ids = lessonIdsOf('temple-science');
  const sessions = ids.map((lessonId, i) => {
    const start = new Date(now - (3 - Math.floor(i / 5)) * DAY_MS);
    start.setHours(13, i, 0, 0);
    return {
      lessonId, moduleId: 'temple-science', startedAt: start.toISOString(), endedAt: new Date(start.getTime() + 300_000).toISOString(),
      activeSeconds: 300, cardsSeen: 10, totalCards: 10, mode: 'reels', completed: true, wordsRead: 1000,
    };
  });
  const today = new Date(now).toISOString().slice(0, 10);
  return {
    lessons: ids.length,
    seed: JSON.stringify({
      state: {
        completed: ids, xp: ids.length * 50, level: 2, streak: { current: 3, longest: 3, lastActiveDate: today }, lastRead: null,
        starredCards: [], bookmarks: [], readingLog: { sessions, rollups: [], rolledBefore: null }, reviewedAt: {},
      },
      version: 2,
    }),
  };
}

const GAMIFY_WIDTHS = [WIDTHS[0], { name: 'phone-375', viewport: { width: 375, height: 740 }, isMobile: true, hasTouch: true }];
const EXPECT_EARNED = ['first-page', 'streak-3', 'lessons-10', 'module-temple-science'];

/** Badges: the shelf on You from a seeded finished module, then the end card line a first lesson earns. */
async function checkGamify(browser, w) {
  const tag = (msg) => `[${w.name} badges] ${msg}`;
  const ctx = await browser.newContext({ viewport: w.viewport, isMobile: w.isMobile, hasTouch: w.hasTouch, serviceWorkers: 'block', reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(`${page.url()}: ${e.message}`));

  const { seed, lessons } = finishedModuleProgress();
  await page.goto(BASE + '/');
  await page.evaluate((s) => {
    localStorage.clear();
    localStorage.setItem('gyanmarg-progress', s);
  }, seed);
  await page.goto(BASE + '/you?tab=badges');
  const shelf = page.getByTestId('badges');
  await shelf.waitFor({ timeout: 10000 });
  check((await page.getByTestId('you-tab-badges').getAttribute('aria-selected')) === 'true', tag('?tab=badges opens the Badges tab'));
  const earned = await page.getByTestId('badge-earned').evaluateAll((els) => els.map((e) => e.dataset.badge));
  const locked = await page.getByTestId('badge-locked').count();
  check(EXPECT_EARNED.every((id) => earned.includes(id)) && earned.length === EXPECT_EARNED.length, tag(`earned: ${earned.join(', ')}`));
  check(locked > 30 && Number(await shelf.getAttribute('data-locked')) === locked, tag(`the rest are locked (${locked})`));
  const hundred = (await page.locator('[data-testid="badge-locked"][data-badge="lessons-100"]').textContent()).replace(/\s+/g, ' ');
  check(hundred.includes(`${lessons} of 100 lessons`), tag(`a locked badge shows its progress (${hundred.trim()})`));
  check((await page.getByTestId('badge-share').count()) === earned.length, tag('every earned badge has a Share button'));
  const plate = await page.locator('[data-testid="badge-earned"][data-badge="module-temple-science"] img').getAttribute('src');
  check(/temple-science-(dark|light)/.test(plate || ''), tag(`the module badge uses its cover plate (${plate})`));
  await page.waitForFunction((n) => Object.keys(JSON.parse(localStorage.getItem('gyanmarg-badges') || '{"state":{"earnedAt":{}}}').state.earnedAt).length === n, EXPECT_EARNED.length, { timeout: 5000 }).catch(() => {});
  const stamped = await page.evaluate(() => JSON.parse(localStorage.getItem('gyanmarg-badges') || 'null'));
  check(stamped && Object.keys(stamped.state.earnedAt).sort().join() === [...EXPECT_EARNED].sort().join(), tag(`earned dates are stored under gyanmarg-badges (${stamped ? Object.keys(stamped.state.earnedAt).join(', ') : 'none'})`));
  await page.locator('[data-testid="badge-earned"][data-badge="module-temple-science"] [data-testid="badge-share"]').click();
  const fit = await page.evaluate(() => ({ page: document.scrollingElement.scrollWidth, view: innerWidth }));
  check(fit.page <= fit.view, tag(`no sideways scroll (${fit.page} in ${fit.view})`));
  const small = await page.$$eval('[role="tabpanel"] button, [role="tablist"] button', (els) =>
    els.filter((e) => { const r = e.getBoundingClientRect(); return r.width > 1 && (r.width < 44 || r.height < 44); }).map((e) => e.textContent.trim()));
  check(small.length === 0, tag(`tabs and Share buttons are at least 44px (${small.join(', ') || 'none smaller'})`));
  await shot(page, w.name, 'badges');

  for (const celebrations of [false, true]) {
    await page.goto(BASE + '/');
    await setPrefs(page, { celebrations });
    await page.goto(BASE + '/m/stoicism/stoic-001');
    await readToEnd(page);
    const line = page.getByTestId('end-badge');
    const shown = await line.waitFor({ timeout: 5000 }).then(() => true, () => false);
    const text = shown ? (await line.textContent()).replace(/\s+/g, ' ') : '';
    check(shown && text.includes('Badge earned: First page'), tag(`a first lesson's end card says "Badge earned: First page" (celebrations ${celebrations ? 'on' : 'off'}; ${text.trim()})`));
    check((await page.getByTestId('end-badge-share').count()) === 1, tag('the badge line has a Share button'));
    check(await visible(page, 'next-stop'), tag('the next stop stays on screen with the badge line'));
    await shot(page, w.name, `end-badge-${celebrations ? 'celebrate' : 'quiet'}`);
  }
  await page.goto(BASE + '/m/stoicism/stoic-002');
  await readToEnd(page);
  await page.waitForTimeout(800);
  check((await page.getByTestId('end-badge').count()) === 0, tag('a second lesson that earns nothing shows no badge line'));

  check(errors.length === 0, tag(`no page errors${errors.length ? `: ${errors.join(' | ')}` : ''}`));
  await ctx.close();
}

// The League tab against a mocked /leagues/me. A local build has no Firebase config, so the League tab reads the test
// seam window.__polymindLeagueTest for who is signed in (src/league/session.ts); a configured build never reads it.
// The members are test fixtures served by the mock; the app itself never invents any.
const LEAGUE_NAMES = ['Mira K.', 'Tomás R.', 'Ines V.', 'Dev P.', 'Sana Q.', 'Liu W.', 'Ola B.', 'Ravi N.', 'Kemi A.', 'Noor H.', 'Pia L.',
  'Jon E.', 'Uma S.', 'Ali F.', 'Zoe T.', 'Ken O.', 'Amy D.', 'Raj G.', 'Eva M.', 'Ben C.', 'Ida J.', 'Max Y.', 'Lea U.', 'Sam I.', 'Kai Z.',
  'Ana X.', 'Leo Q.', 'Mei R.', 'Tom V.'];
function leagueView({ name, size, rank, lastWeek }) {
  const now = new Date();
  const monday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + ((8 - now.getUTCDay()) % 7 || 7)));
  const others = LEAGUE_NAMES.slice(0, size - 1);
  const names = [...others.slice(0, rank - 1), name, ...others.slice(rank - 1)];
  const members = names.map((displayName, i) => ({ rank: i + 1, displayName, xp: (size - i) * 40, you: i === rank - 1 }));
  return { week: '2026-W49', endsAt: monday.toISOString(), tier: 'brass', displayName: name, rank, members, promote: 5, demote: 5, lastWeek };
}

async function checkLeague(browser, w) {
  const tag = (msg) => `[${w.name} league] ${msg}`;
  const ctx = await browser.newContext({ viewport: w.viewport, isMobile: w.isMobile, hasTouch: w.hasTouch, serviceWorkers: 'block', reducedMotion: 'reduce' });
  await ctx.addInitScript(() => {
    const asha = { uid: 'u1', email: 'asha@example.com', displayName: 'Asha Rao', photoURL: null };
    window.__polymindLeagueTest = sessionStorage.getItem('league-signed-in') ? { user: asha } : { user: null, signInAs: asha };
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(`${page.url()}: ${e.message}`));
  const server = { joined: false, name: '', size: 1, rank: 1, lastWeek: null, fail: 0, calls: [] };
  await page.route('**/leagues/me', async (route) => {
    const req = route.request();
    server.calls.push({ method: req.method(), body: req.postData(), auth: req.headers().authorization });
    if (server.fail > 0) {
      server.fail--;
      return route.fulfill({ status: 500, body: '{"error":"boom"}', contentType: 'application/json' });
    }
    if (req.method() === 'DELETE') {
      server.joined = false;
      return route.fulfill({ status: 204 });
    }
    if (req.method() === 'PUT') {
      server.joined = true;
      server.name = JSON.parse(req.postData()).displayName;
    }
    if (!server.joined) return route.fulfill({ status: 404, body: '{"error":"not joined"}', contentType: 'application/json' });
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(leagueView(server)) });
  });
  const shotL = async (name) => {
    if (!SHOTS) return;
    fs.mkdirSync(path.join(SHOTS, 'league'), { recursive: true });
    await page.locator('#app-loader').waitFor({ state: 'detached', timeout: 10000 }).catch(() => {});
    await page.screenshot({ path: path.join(SHOTS, 'league', `${w.name}-${name}.png`), fullPage: true });
  };
  const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  const seen = (id) => page.getByTestId(id).waitFor({ timeout: 10000 }).then(() => true, () => false);

  // Reached from the tab bar with the keyboard.
  await page.goto(BASE + '/you?tab=badges');
  await page.getByTestId('you-tab-badges').focus();
  await page.keyboard.press('ArrowRight');
  check(new URL(page.url()).searchParams.get('tab') === 'league' && (await page.evaluate(() => document.activeElement?.dataset.testid)) === 'you-tab-league', tag('ArrowRight from Badges selects and focuses League'));

  // Signed out.
  check(await seen('league-signed-out'), tag('signed out shows what leagues are'));
  const pitch = await page.getByTestId('league-signed-out').textContent();
  check(/30 readers/.test(pitch) && /top 5 move up/.test(pitch) && /bottom 5 move down/.test(pitch) && /only the name you pick/.test(pitch), tag(`the pitch says weekly, 30 readers, up 5, down 5, only your name (${pitch.trim().slice(0, 60)}…)`));
  check(server.calls.length === 0, tag('signed out sends no league request'));
  check(await fits(), tag('signed out fits the width'));
  await shotL('signed-out');

  // Sign in, then join with a padded name.
  await page.getByTestId('league-sign-in').click();
  check(await seen('league-join'), tag('signing in with no league shows the join form (GET 404)'));
  const prefill = await page.getByTestId('league-name').inputValue();
  check(prefill === 'Asha R.', tag(`the name is prefilled as first name and surname initial (${prefill})`));
  check((await page.getByTestId('league-join').textContent()).includes('syncs from this device'), tag('the join note says XP counts this week and syncs from this device'));
  await shotL('join');
  await page.getByTestId('league-name').fill('x');
  await page.getByTestId('league-name-submit').click();
  check((await page.getByTestId('league-name-form').textContent()).includes('at least 2') && !server.calls.some((c) => c.method === 'PUT'), tag('a one-letter name is refused before any request'));
  await page.getByTestId('league-name').fill('   Asha the reader  ');
  await page.getByTestId('league-name-submit').click();
  check(await seen('league-joined'), tag('joining shows the league'));
  const put = server.calls.find((c) => c.method === 'PUT');
  check(put && JSON.parse(put.body).displayName === 'Asha the reader' && /^Bearer /.test(put.auth), tag(`PUT carries the trimmed name and a bearer token (${put && put.body})`));
  check((await seen('league-empty')) && (await page.getByTestId('league-empty').textContent()) === 'You are the first here this week.', tag('a league of one says you are the first here'));
  await page.waitForFunction(() => window.__polymindLeagueTest.syncs === 1, null, { timeout: 5000 }).catch(() => {});
  check((await page.evaluate(() => window.__polymindLeagueTest.syncs)) === 1, tag('joining asks for a sync'));
  await shotL('joined-alone');

  // A full board with last week's result.
  Object.assign(server, { size: 30, rank: 12, name: 'Asha the reader', lastWeek: { week: '2026-W48', tier: 'leather', rank: 3, outcome: 'up' } });
  await page.evaluate(() => sessionStorage.setItem('league-signed-in', '1'));
  await page.reload();
  check(await seen('league-board'), tag('a joined reader sees the board on load'));
  const rows = page.getByTestId('league-member');
  check((await rows.count()) === 30, tag(`the board lists 30 members (${await rows.count()})`));
  const you = page.locator('[data-testid="league-member"][data-you]');
  const youBg = await you.evaluate((e) => getComputedStyle(e).backgroundColor);
  check((await you.count()) === 1 && (await you.textContent()).startsWith('12Asha the reader') && youBg !== 'rgba(0, 0, 0, 0)', tag(`your row is rank 12 and highlighted (${youBg})`));
  check((await page.locator('[data-zone="up"]').count()) === 5 && (await page.locator('[data-zone="down"]').count()) === 5, tag('the top 5 and bottom 5 are marked'));
  check((await page.getByTestId('league-podium').locator('li').count()) === 3, tag('the podium shows three'));
  check((await page.getByTestId('league-tier').textContent()) === 'Brass league', tag('the tier is named'));
  const weekLine = await page.getByTestId('league-week').textContent();
  check(/12th of 30\. Ends .+, \d+ (day|hour|minute)s? .*left\.$/.test(weekLine), tag(`rank and time left show (${weekLine})`));
  const last = await page.getByTestId('league-last-week').textContent();
  check(last.startsWith('You moved up to Brass.') && last.includes('3rd in Leather'), tag(`last week shows as one line (${last})`));
  check(await fits(), tag('the board fits the width'));
  await shotL('board');
  await page.getByTestId('league-share').click();
  check(await seen('share-sheet'), tag('Share opens the share sheet with the league card'));
  await page.keyboard.press('Escape');
  await page.getByTestId('share-sheet').waitFor({ state: 'detached', timeout: 5000 }).catch(() => {});

  // Change the name.
  await page.getByTestId('league-change-name').click();
  check((await page.getByTestId('league-name').inputValue()) === 'Asha the reader', tag('Change name starts from the current name'));
  await page.getByTestId('league-name').fill('Asha');
  await page.getByTestId('league-name-submit').click();
  await page.getByTestId('league-change-name').waitFor({ timeout: 5000 }).catch(() => {});
  const puts = server.calls.filter((c) => c.method === 'PUT');
  check(JSON.parse(puts[puts.length - 1].body).displayName === 'Asha' && (await you.textContent()).startsWith('12Asha'), tag('Change name sends a PUT and the board shows the new name'));

  // Leave.
  await page.getByTestId('league-leave').click();
  check(await seen('league-leave-confirm'), tag('Leave asks first'));
  await shotL('leave-confirm');
  await page.getByTestId('league-leave-confirm').click();
  check(await seen('league-join'), tag('after leaving the join form is back'));
  check(server.calls.some((c) => c.method === 'DELETE'), tag('leaving sends DELETE'));

  // Server error, then Retry.
  server.joined = true;
  server.fail = 1;
  await page.reload();
  check(await seen('league-error-server'), tag('a 500 shows one line with Retry'));
  check((await page.getByTestId('league-error-server').textContent()).includes('500'), tag('the error line names the status'));
  await shotL('error');
  await page.getByTestId('league-retry').click();
  check(await seen('league-board'), tag('Retry loads the board'));

  // Offline.
  await ctx.setOffline(true);
  await page.getByTestId('you-tab-path').click();
  await page.getByTestId('you-tab-league').click();
  check(await seen('league-error-offline'), tag('offline shows one line with Retry'));
  await ctx.setOffline(false);
  await page.getByTestId('league-retry').click();
  check(await seen('league-board'), tag('Retry after reconnecting loads the board'));

  check(errors.length === 0, tag(`no page errors${errors.length ? `: ${errors.join(' | ')}` : ''}`));
  await ctx.close();
}

let clipboardTurn = Promise.resolve();
/** Runs fn once every earlier clipboard user is done. */
const withClipboard = (fn) => {
  const run = clipboardTurn.then(fn);
  clipboardTurn = run.catch(() => {});
  return run;
};

/** Width and height from a PNG's IHDR chunk. */
const pngSize = (file) => {
  const b = fs.readFileSync(file);
  return b.slice(1, 4).toString() === 'PNG' ? { width: b.readUInt32BE(16), height: b.readUInt32BE(20) } : null;
};

/** The seeded month plus a lesson finished an hour ago, so this week always has something to share. Synthetic, for the smoke only. */
function shareSeed() {
  const seed = JSON.parse(seededProgress());
  const end = new Date(Date.now() - 3600_000);
  const start = new Date(end.getTime() - 420_000);
  seed.state.readingLog.sessions.push({
    lessonId: 'stoic-011', moduleId: 'stoicism', startedAt: start.toISOString(), endedAt: end.toISOString(),
    activeSeconds: 420, cardsSeen: 10, totalCards: 10, mode: 'reels', completed: true, wordsRead: 1500,
  });
  seed.state.completed.push('stoic-011');
  return JSON.stringify(seed);
}

/**
 * Sharing: the sheet from a saved card, from "Share your week" and from the quote of the day. The preview draws,
 * Save image downloads a PNG of the format's real size, focus stays in the sheet, Esc closes it and focus goes back.
 */
async function checkShare(browser, w) {
  const tag = (msg) => `[${w.name} share] ${msg}`;
  const ctx = await browser.newContext({ viewport: w.viewport, isMobile: w.isMobile, hasTouch: w.hasTouch, serviceWorkers: 'block', reducedMotion: 'reduce', acceptDownloads: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(`${page.url()}: ${e.message}`));
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE });
  await page.goto(BASE + '/');
  await page.evaluate((seed) => {
    localStorage.clear();
    localStorage.setItem('gyanmarg-progress', seed);
    localStorage.setItem('gyanmarg-user', JSON.stringify({ state: { name: 'Asha Rao' }, version: 1 }));
  }, shareSeed());

  const sheet = page.getByTestId('share-sheet');
  const preview = page.getByTestId('share-preview');
  // One clipboard serves every context in the browser, so sections running side by side take turns with it.
  const copied = () => withClipboard(async () => {
    await page.evaluate(() => navigator.clipboard.writeText(''));
    await page.getByTestId('share-copy').click();
    await page.waitForFunction(() => navigator.clipboard.readText().then((t) => t.length > 0), null, { timeout: 5000 }).catch(() => {});
    return page.evaluate(() => navigator.clipboard.readText());
  });
  const nameSwitch = page.getByTestId('share-name-switch');
  const storedPrefs = () => page.evaluate(() => JSON.parse(localStorage.getItem('gyanmarg-user')).state);
  const drawn = async () => {
    await page.getByTestId('share-preview').and(page.locator('[data-ready="true"]')).waitFor({ timeout: 15000 });
    await page.waitForFunction(() => !/Drawing/.test(document.querySelector('[data-testid="share-status"]')?.textContent ?? ''), null, { timeout: 20000 });
  };
  const save = async (format, expect, name) => {
    await page.getByTestId(`share-format-${format}`).click();
    await drawn();
    const [download] = await Promise.all([page.waitForEvent('download', { timeout: 20000 }), page.getByTestId('share-save').click()]);
    const file = await download.path();
    const size = pngSize(file);
    check(size && size.width === expect[0] && size.height === expect[1], tag(`${name}: Save image gives a ${expect.join('x')} PNG for ${format} (${size ? `${size.width}x${size.height}` : 'not a PNG'}, ${download.suggestedFilename()})`));
    if (SHOTS) {
      fs.mkdirSync(path.join(SHOTS, 'share'), { recursive: true });
      fs.copyFileSync(file, path.join(SHOTS, 'share', `${w.name}-${download.suggestedFilename()}`));
    }
  };
  const closes = async (opener, name) => {
    for (let i = 0; i < 14; i++) await page.keyboard.press('Tab');
    check(await sheet.evaluate((el) => el.contains(document.activeElement)), tag(`${name}: Tab keeps focus inside the sheet`));
    await page.keyboard.press('Escape');
    await sheet.waitFor({ state: 'detached', timeout: 5000 }).catch(() => {});
    check((await sheet.count()) === 0, tag(`${name}: Esc closes the sheet`));
    check(await opener.evaluate((el) => el === document.activeElement), tag(`${name}: focus returns to the button that opened it`));
  };
  const fits = async (name) => {
    const box = await sheet.boundingBox();
    const width = w.viewport.width;
    check(box && box.x >= 0 && box.x + box.width <= width + 1 && (await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)), tag(`${name}: the sheet fits the ${width}px screen`));
  };

  // A saved quote, from Things to remember.
  await page.goto(BASE + '/you?tab=remember');
  const savedShare = page.getByTestId('you-saved-share').first();
  await savedShare.waitFor();
  await savedShare.click();
  await sheet.waitFor();
  check((await sheet.locator('h2').textContent()).includes('Share this quote'), tag('a saved card opens the share sheet'));
  await drawn();
  await fits('saved card');

  // The name in the link: on by default, first word only; off drops it from the link and the card, and is remembered.
  const nameLine = ((await page.getByTestId('share-name-line').textContent().catch(() => '')) || '').trim();
  check(nameLine === 'Your first name is in this link.' && (await nameSwitch.getAttribute('aria-checked').catch(() => null)) === 'true', tag(`the sheet says the first name is in the link, switch on by default ("${nameLine}")`));
  await shot(page, w.name, 'share-sheet-name-on');
  const savedLink = `${SITE}/s/finished-stoicism/index.html?k=quote&n=Asha&m=stoicism&l=stoic-001`;
  const copyOn = await copied();
  check(copyOn === `${savedLink}&ref=share-quote-copy`, tag(`Copy link is the invite link with ref=share-quote-copy (${copyOn})`));
  const qrOn = await preview.getAttribute('data-invite-url');
  check(qrOn === `${savedLink}&ref=share-quote-qr` && (await preview.getAttribute('data-invite-name')) === 'Asha', tag(`the card's QR carries the same invite with ref=share-quote-qr and the name Asha (${qrOn})`));
  // stoic-001 has a reviewed hook in data/hooks/stoicism.json, so the sheet offers Tease it.
  await page.getByTestId('share-tease').waitFor({ timeout: 5000 }).catch(() => {});
  check((await page.getByTestId('share-tease').count()) === 1, tag('a quote whose lesson has a reviewed hook offers Tease it'));
  if (await nameSwitch.count()) await nameSwitch.click();
  const copyOff = await copied();
  check(copyOff === `${SITE}/s/finished-stoicism/index.html?k=quote&m=stoicism&l=stoic-001&ref=share-quote-copy`, tag(`with the name off, Copy link has no n= (${copyOff})`));
  check(!/[?&]n=/.test((await preview.getAttribute('data-invite-url')) || 'n=') && (await preview.getAttribute('data-invite-name')) === '', tag('with the name off, the card has no name'));
  await shot(page, w.name, 'share-sheet-name-off');
  await save('story', [1080, 1920], 'saved card');
  await save('post', [1080, 1080], 'saved card');
  await closes(savedShare, 'saved card');

  // Reopened: the switch remembers off. Then a lesson with a hook offers Tease it (default) and Full quote.
  await page.evaluate(() => { window.__shareHooks = { 'stoic-001': 'What is the one thing that is always in your power?' }; });
  await savedShare.click();
  await sheet.waitFor();
  check((await nameSwitch.getAttribute('aria-checked').catch(() => null)) === 'false' && (await storedPrefs()).shareName === false, tag('name off is remembered on the next open and in prefs'));
  if (await nameSwitch.count()) await nameSwitch.click();
  check((await storedPrefs()).shareName === true, tag('turning the name back on is stored'));
  const tease = page.getByTestId('share-tease-tease');
  const full = page.getByTestId('share-tease-full');
  await tease.waitFor({ timeout: 5000 }).catch(() => {});
  check((await tease.getAttribute('aria-checked').catch(() => null)) === 'true' && (await full.count()) === 1 && (await preview.getAttribute('data-tease')) === 'true', tag('a quote with a hook offers Tease it (chosen) and Full quote'));
  await drawn().catch(() => {});
  await shot(page, w.name, 'share-sheet-tease');
  if (await full.count()) await full.click();
  check((await full.getAttribute('aria-checked').catch(() => null)) === 'true' && (await preview.getAttribute('data-tease')) === 'false', tag('Full quote can be chosen instead'));
  await drawn().catch(() => {});
  await shot(page, w.name, 'share-sheet-full');
  await page.keyboard.press('Escape');
  await sheet.waitFor({ state: 'detached', timeout: 5000 }).catch(() => {});

  // No name stored: the sheet asks once, keeps the first word, and puts it in the link.
  await page.evaluate(() => {
    const v = JSON.parse(localStorage.getItem('gyanmarg-user'));
    v.state.name = null;
    localStorage.setItem('gyanmarg-user', JSON.stringify(v));
  });
  await page.goto(BASE + '/you?tab=reading');

  // The week, from Reading.
  const weekShare = page.getByTestId('you-share-week');
  await weekShare.waitFor();
  await weekShare.click();
  await sheet.waitFor();
  const ask = page.getByTestId('share-name-ask');
  await ask.waitFor({ timeout: 5000 }).catch(() => {});
  check(await ask.isVisible().catch(() => false), tag('with no name stored, the sheet asks for a first name'));
  await shot(page, w.name, 'share-sheet-ask');
  if (await ask.count()) {
    await page.getByTestId('share-name-input').fill('Ravi Kumar');
    await page.getByTestId('share-name-save').click();
  }
  check((await storedPrefs()).name === 'Ravi' && (await ask.count()) === 0, tag(`the first name is stored in prefs (${(await storedPrefs()).name})`));
  const weekLink = await copied();
  check(weekLink.startsWith(`${SITE}/s/read/index.html?k=week&n=Ravi&`) && weekLink.endsWith('&ref=share-week-copy'), tag(`the week's Copy link names Ravi and goes through /s/read/ (${weekLink})`));
  check((await sheet.locator('h2').textContent()).includes('Share your week'), tag('Share your week opens the sheet'));
  check((await page.getByTestId('share-format-story').getAttribute('aria-checked')) === 'true', tag('the week opens as a story'));
  await save('story', [1080, 1920], 'week');
  await save('link', [1200, 630], 'week');
  await fits('week');
  await closes(weekShare, 'week');

  // The quote of the day, from the Library, offline: the card still draws and Copy link still works.
  await page.goto(BASE + '/');
  const quoteShare = page.getByTestId('quote-share');
  await quoteShare.waitFor();
  // Opened once online first: this smoke blocks the service worker, which is what keeps the sheet's code offline for readers.
  await quoteShare.click();
  await sheet.waitFor();
  await drawn();
  await page.keyboard.press('Escape');
  await sheet.waitFor({ state: 'detached', timeout: 5000 }).catch(() => {});
  await ctx.setOffline(true);
  await quoteShare.click();
  await sheet.waitFor();
  await drawn();
  check((await page.getByTestId('share-name-ask').count()) === 0, tag('the name is asked only once'));
  const statusOffline = ((await page.getByTestId('share-status').textContent()) || '').trim();
  check(!/did not draw/.test(statusOffline), tag(`offline, the card still draws (${statusOffline || 'ready'})`));
  const dayLink = await copied();
  check(dayLink === `${SITE}/s/read/index.html?k=quote&n=Ravi&ref=share-quote-copy`, tag(`offline, Copy link works; a quote with no lesson links to the starter through /s/read/ (${dayLink})`));
  await ctx.setOffline(false);
  check((await page.getByTestId('share-copy').count()) === 1 && (await page.getByTestId('share-facebook').count()) === 1, tag('the quote of the day opens the sheet with Copy link and Facebook'));
  await closes(quoteShare, 'quote of the day');

  check(errors.length === 0, tag(`no page errors${errors.length ? `: ${errors.join(' | ')}` : ''}`));
  await ctx.close();
}

// Invite cards. Sample names and numbers, synthetic, for the smoke only (the PNGs are saved as sample-*).
const CARD_URL = 'https://d38xyhaonwcjz3.cloudfront.net/s/read/?k=streak&n=Asha&d=30&ref=share-streak-story';
const CARD_HOOK = 'Why did the Stoics say a ruined dinner party is none of your business?';
const CARD_SAMPLES = [
  {
    name: 'badge-streak', layout: 'brag', gap: 'Asha is 30 days ahead.', win: '30 days in a row.',
    card: { kind: 'badge', badgeId: 'streak-30', name: '30 day streak', description: 'Read on 30 days in a row.', streakDays: 30, facts: [{ value: '30', label: 'day streak' }, { value: '112', label: 'lessons' }, { value: '9,840', label: 'XP' }] },
    invite: { url: CARD_URL, name: 'Asha' },
  },
  {
    name: 'badge-module', layout: 'brag', gap: 'Asha is 48 lessons ahead.', win: 'Finished Stoicism.',
    card: { kind: 'badge', badgeId: 'module-stoicism', name: 'Finished Stoicism', description: 'Read every lesson of Stoicism.', moduleId: 'stoicism', facts: [{ value: '48', label: 'lessons' }, { value: '11', label: 'days' }, { value: '312', label: 'minutes' }] },
    invite: { url: CARD_URL.replace('/s/read/', '/s/finished-stoicism/'), name: 'Asha Rao', address: 'polymind.app/r/asha' },
  },
  {
    name: 'week', layout: 'brag', gap: 'A Polymind reader is 9 days ahead.', win: '6 days, 14 lessons.',
    card: { kind: 'week', label: 'Week 49 · 1–7 Dec', lessons: 14, minutes: 96, streak: 9, xpByDay: [120, 80, 0, 200, 150, 90, 60] },
    invite: { url: CARD_URL, name: null },
  },
  {
    name: 'league', layout: 'brag', gap: 'Asha is 1,640 XP ahead.', win: '2nd in Brass league.',
    card: { kind: 'league', tierName: 'Brass', rank: 2, podium: [{ name: 'Ravi', xp: 1820, you: false }, { name: 'Asha', xp: 1640, you: true }, { name: 'Mei', xp: 1210, you: false }] },
    invite: { url: CARD_URL, name: 'Asha', startMinutes: 3 },
  },
  {
    name: 'quote-hook', layout: 'hook',
    card: { kind: 'quote', text: 'You have power over your mind, not outside events.', source: 'The Dichotomy of Control', moduleId: 'stoicism', lessonId: 'stoic-003', hook: CARD_HOOK },
    invite: { url: CARD_URL.replace('/s/read/', '/s/finished-stoicism/').replace('k=streak', 'k=quote&l=stoic-003'), name: 'Asha', startMinutes: 4 },
  },
  {
    name: 'quote-full', layout: 'quote',
    card: { kind: 'quote', text: 'You have power over your mind, not outside events. Realize this, and you will find strength.', author: 'Marcus Aurelius', source: 'Stoicism', moduleId: 'stoicism', lessonId: 'stoic-003' },
    invite: { url: CARD_URL, name: 'Asha', address: 'polymind.app/r/asha' },
  },
];

/**
 * Every invite card kind at story, post and link size, drawn through the app's own path (cardHtml, loadPlates,
 * drawPng, reached through the __shareTest seam in share/draw.ts): the PNG's size, the QR code (decoded back to the
 * link where Chrome can), the printed address only when given, the gap line, the start line and the hook layout.
 */
async function checkCards(browser) {
  const tag = (msg) => `[cards] ${msg}`;
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block', reducedMotion: 'reduce' });
  await ctx.addInitScript(() => { window.__shareTest = true; });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(`${page.url()}: ${e.message}`));
  await page.goto(BASE + '/');
  // Opening any share sheet loads the share chunk, which hands the seam its functions.
  await page.getByTestId('quote-share').click();
  await page.getByTestId('share-sheet').waitFor();
  const seam = await page.waitForFunction(() => typeof window.__shareTest === 'object', null, { timeout: 15000 }).then(() => true, () => false);
  check(seam, tag('the share chunk exposes the draw path to the smoke'));
  await page.keyboard.press('Escape');
  if (!seam) { await ctx.close(); return; }
  const outDir = SHOTS && path.join(SHOTS);
  if (outDir) fs.mkdirSync(outDir, { recursive: true });
  const SIZE = { story: [1080, 1920], post: [1080, 1080], link: [1200, 630] };
  const norm = (t) => (t || '').replace(/\s+/g, ' ').trim();

  for (const s of CARD_SAMPLES) {
    for (const format of ['story', 'post', 'link']) {
      const r = await page.evaluate(async ({ card, invite, format }) => {
        const { cardHtml, drawPng, loadPlates } = window.__shareTest;
        const html = cardHtml(card, format, await loadPlates(card, format), new Date(), invite);
        const host = document.createElement('div');
        host.style.cssText = 'position:fixed;left:-5000px;top:0';
        host.innerHTML = html;
        document.body.append(host);
        const text = (sel) => host.querySelector(sel)?.textContent ?? null;
        const dom = {
          qr: host.querySelectorAll('svg[data-qr]').length,
          address: text('[data-address]'),
          gap: text('[data-gap]'),
          win: text('[data-win]'),
          start: text('[data-start]'),
          hook: text('[data-hook]'),
          context: text('[data-context]'),
          all: host.textContent,
          bare: (() => { const b = document.createElement('div'); b.innerHTML = cardHtml(card, format, {}, new Date()); return b.querySelectorAll('svg[data-qr]').length; })(),
        };
        host.remove();
        const blob = await drawPng(html, format);
        let decoded = null;
        if ('BarcodeDetector' in window) {
          try {
            const found = await new window.BarcodeDetector({ formats: ['qr_code'] }).detect(await createImageBitmap(blob));
            decoded = found.map((b) => b.rawValue);
          } catch { decoded = null; }
        }
        const bytes = new Uint8Array(await blob.arrayBuffer());
        let bin = '';
        for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
        return { dom, decoded, png: btoa(bin) };
      }, { card: s.card, invite: s.invite, format });

      const name = `${s.name} ${format}`;
      const buf = Buffer.from(r.png, 'base64');
      const size = buf.slice(1, 4).toString() === 'PNG' ? [buf.readUInt32BE(16), buf.readUInt32BE(20)] : null;
      check(size && size[0] === SIZE[format][0] && size[1] === SIZE[format][1], tag(`${name}: a ${SIZE[format].join('x')} PNG (${size ? size.join('x') : 'not a PNG'})`));
      if (outDir) fs.writeFileSync(path.join(outDir, `sample-${s.name}-${format}.png`), buf);
      const d = r.dom;
      check(d.qr === 1, tag(`${name}: prints one QR code (${d.qr})`));
      if (r.decoded) check(r.decoded.includes(s.invite.url), tag(`${name}: the QR code reads back as the invite link (${r.decoded.join(', ') || 'nothing found'})`));
      check(d.bare === 0, tag(`${name}: without an invite the card prints no QR code`));
      check(s.invite.address ? norm(d.address) === s.invite.address : d.address === null && !d.all.includes('polymind.app'), tag(`${name}: the printed address ${s.invite.address ? 'is there' : 'is absent'} (${d.address})`));
      const mins = s.invite.startMinutes || 3;
      if (s.layout === 'brag') {
        check(norm(d.gap) === s.gap, tag(`${name}: the gap line reads "${s.gap}" (${norm(d.gap)})`));
        check(norm(d.win) === s.win, tag(`${name}: the win reads "${s.win}" (${norm(d.win)})`));
        check(norm(d.start) === `Start yours in ${mins} minutes.`, tag(`${name}: the start line (${norm(d.start)})`));
        check(!/Asha Rao/.test(d.all), tag(`${name}: only the first name is printed`));
      } else if (s.layout === 'hook') {
        check(norm(d.hook) === CARD_HOOK, tag(`${name}: the hook is the headline (${norm(d.hook)})`));
        check(norm(d.start) === `The answer: ${mins} minutes on Polymind`, tag(`${name}: the answer line (${norm(d.start)})`));
        check(norm(d.context).includes('The Dichotomy of Control'), tag(`${name}: the lesson is named small (${norm(d.context)})`));
        check(!d.all.includes(s.card.text), tag(`${name}: the full quote stays off a cliffhanger`));
        check(d.gap === null, tag(`${name}: a cliffhanger has no gap line`));
      } else {
        check(d.hook === null && d.all.includes('You have power over your mind'), tag(`${name}: a quote without a hook keeps the full quote`));
        check(norm(d.start) === `Read the lesson in ${mins} minutes.`, tag(`${name}: the start line (${norm(d.start)})`));
      }
    }
  }
  check(errors.length === 0, tag(`no page errors${errors.length ? `: ${errors.join(' | ')}` : ''}`));
  await ctx.close();
}

/**
 * Invite links: a share page with a query lands on a lesson with a one-line banner that names the sharer's lead.
 * The starter lesson for brag-and-gap invites, the exact lesson at its first card for a cliffhanger. Names are one
 * word of at most 20 characters and render as text; bad numbers fall back to "sent you this lesson"; a missing
 * lesson or module opens the starter; a returning reader sees no "Day 1"; old share pages still open the module.
 */
async function checkInvite(browser, w) {
  const tag = (msg) => `[${w.name} invite] ${msg}`;
  const ctx = await browser.newContext({ viewport: w.viewport, isMobile: w.isMobile, hasTouch: w.hasTouch, serviceWorkers: 'block', reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(`${page.url()}: ${e.message}`));
  page.on('dialog', (d) => { errors.push(`dialog: ${d.message()}`); d.dismiss().catch(() => {}); });
  await page.goto(BASE + '/');
  await setPrefs(page, { autoNext: false });

  const banner = page.getByTestId('invite-banner');
  const fresh = async (seed) => {
    await page.goto(BASE + '/privacy');
    await page.evaluate((s) => {
      const prefs = localStorage.getItem('gyanmarg-user');
      localStorage.clear();
      sessionStorage.clear();
      if (prefs) localStorage.setItem('gyanmarg-user', prefs);
      if (s) localStorage.setItem('gyanmarg-progress', s);
    }, seed || null);
  };
  /** Opens an invite and returns where it landed and the banner's text. */
  const land = async (url, expectPath, seed) => {
    await fresh(seed);
    await page.goto(BASE + url);
    await page.waitForURL((u) => u.pathname === expectPath, { timeout: 10000 }).catch(() => {});
    await page.locator('h1').first().waitFor({ timeout: 10000 }).catch(() => {});
    await banner.waitFor({ timeout: 5000 }).catch(() => {});
    const at = new URL(page.url()).pathname;
    const text = (await banner.count()) ? (await page.getByTestId('invite-banner-text').textContent()).trim() : null;
    return { at, text };
  };
  const expectLanding = async (url, expectPath, expectText, name, seed) => {
    const { at, text } = await land(url, expectPath, seed);
    check(at === expectPath && text === expectText, tag(`${name}: ${url} lands on ${expectPath} with "${expectText}" (at ${at}, "${text}")`));
    return text;
  };

  // Brag-and-gap: the starter lesson, with the gap.
  await expectLanding('/s/read/?k=streak&n=Asha&d=30&ref=share-streak-whatsapp', '/m/wealth-building/wb-5', 'Asha is 30 days ahead. Day 1 starts now.', 'streak invite');
  const overlap = await page.evaluate(() => {
    const el = document.querySelector('[data-testid="invite-banner"]');
    if (!el) return { bannerBottom: null, textTop: null, position: 'missing' };
    const b = el.getBoundingClientRect();
    const texts = [...document.querySelectorAll('h1, h2, p')].filter((e) => !el.contains(e) && e.getBoundingClientRect().height > 0 && e.getBoundingClientRect().top >= b.top);
    const first = texts[0]?.getBoundingClientRect();
    return { bannerBottom: Math.round(b.bottom), textTop: first ? Math.round(first.top) : null, position: getComputedStyle(el).position };
  });
  check(overlap.textTop !== null && overlap.textTop >= overlap.bannerBottom && overlap.position !== 'fixed' && overlap.position !== 'absolute', tag(`the banner sits above the lesson text, never over it (banner ends ${overlap.bannerBottom}, text starts ${overlap.textTop}, ${overlap.position})`));
  const height = await banner.evaluate((el) => Math.round(el.getBoundingClientRect().height)).catch(() => null);
  check(height !== null && height <= 72, tag(`the banner is one short band (${height}px)`));
  await page.locator('#app-loader').waitFor({ state: 'detached', timeout: 10000 }).catch(() => {});
  await shot(page, w.name, 'invite-banner');
  const dismiss = page.getByTestId('invite-dismiss');
  const dbox = await dismiss.boundingBox({ timeout: 2000 }).catch(() => null);
  check(dbox && dbox.width >= 44 && dbox.height >= 44, tag(`the dismiss button is at least 44px (${dbox ? `${Math.round(dbox.width)}x${Math.round(dbox.height)}` : 'none'})`));
  if (dbox) await dismiss.click();
  check(Boolean(dbox) && (await banner.count()) === 0, tag('the banner dismisses'));
  await page.reload();
  await page.locator('h1').first().waitFor();
  await page.waitForTimeout(300);
  check((await banner.count()) === 0, tag('a dismissed banner stays gone on reload'));

  // Cliffhanger: the exact lesson, at its first card.
  await expectLanding('/s/finished-stoicism/?k=quote&l=stoic-003&n=Asha', '/m/stoicism/stoic-003', 'Asha sent you this idea. The answer is a few cards in.', 'cliffhanger');
  const top = await page.evaluate(() => ({ scroll: document.querySelector('.reel-scroller')?.scrollTop ?? 0, card: new URL(location.href).searchParams.get('card') }));
  check(top.scroll === 0 && !top.card, tag(`the cliffhanger opens at the first card (scrollTop ${top.scroll}, card ${top.card})`));
  await page.locator('#app-loader').waitFor({ state: 'detached', timeout: 10000 }).catch(() => {});
  await shot(page, w.name, 'invite-cliffhanger');
  // The same through the file name S3 serves, as inviteUrl writes it.
  await expectLanding('/s/finished-stoicism/index.html?k=quote&l=stoic-003&n=Asha', '/m/stoicism/stoic-003', 'Asha sent you this idea. The answer is a few cards in.', 'cliffhanger via index.html');

  // Review focus 1: names.
  await expectLanding(`/s/read/index.html?k=streak&n=${encodeURIComponent('  José María 🌟 the third')}&d=30`, '/m/wealth-building/wb-5', 'José is 30 days ahead. Day 1 starts now.', 'a name with spaces and accents shows its first word');
  await expectLanding(`/s/read/index.html?k=streak&n=${encodeURIComponent('🌟🌟 star')}&d=30`, '/m/wealth-building/wb-5', '🌟🌟 is 30 days ahead. Day 1 starts now.', 'an emoji name');
  await expectLanding('/s/read/index.html?k=streak&n=Bartholomewabcdefghijklmnopqrstuvwxyz1234&d=30', '/m/wealth-building/wb-5', 'Bartholomewabcdefghi is 30 days ahead. Day 1 starts now.', 'a 40-character name is cut to 20');
  const xss = await land(`/s/read/index.html?k=streak&n=${encodeURIComponent('<img src=x onerror=alert(1)>')}&d=30`, '/m/wealth-building/wb-5');
  const injected = await banner.locator('img, script').count().catch(() => 0);
  check(Boolean(xss.text) && !/[<>]/.test(xss.text) && injected === 0, tag(`a name with markup renders as plain text (${xss.text})`));

  // Review focus 2: numbers.
  for (const [q, expect] of [
    ['k=streak&n=Asha', 'Asha sent you this lesson.'],
    ['k=streak&n=Asha&d=0', 'Asha sent you this lesson.'],
    ['k=streak&n=Asha&d=-5', 'Asha sent you this lesson.'],
    ['k=streak&n=Asha&d=abc', 'Asha sent you this lesson.'],
    ['k=week&n=Asha&d=NaN&ls=Infinity', 'Asha sent you this lesson.'],
    ['k=streak&d=abc', 'Someone sent you this lesson.'],
    ['k=streak&d=30', 'A Polymind reader is 30 days ahead. Day 1 starts now.'],
    ['k=week&n=Asha&ls=14', 'Asha is 14 lessons ahead. Lesson 1 starts now.'],
    ['k=streak&n=Asha&d=1', 'Asha is 1 day ahead. Day 1 starts now.'],
  ]) {
    const text = await expectLanding(`/s/read/index.html?${q}`, '/m/wealth-building/wb-5', expect, 'numbers');
    check(!/NaN|\b0 days|-\d/.test(text || ''), tag(`no NaN, 0 or negative in the banner (${q})`));
  }

  // Review focus 3: a lesson or module that is gone opens the starter, with the banner.
  await expectLanding('/s/finished-stoicism/?k=quote&l=stoic-999&n=Asha', '/m/wealth-building/wb-5', 'Asha sent you this lesson.', 'a missing lesson');
  await expectLanding('/s/read/?k=badge&m=no-such-module&ls=12&n=Asha', '/m/wealth-building/wb-5', 'Asha is 12 lessons ahead. Lesson 1 starts now.', 'a missing module');

  // Review focus 4: a returning reader sees the same lesson without "Day 1".
  await expectLanding('/s/read/?k=streak&n=Asha&d=30', '/m/wealth-building/wb-5', 'Asha is 30 days ahead.', 'a returning reader', seededProgress());
  await expectLanding('/s/finished-stoicism/?k=quote&l=stoic-003&n=Asha', '/m/stoicism/stoic-003', 'Asha sent you this idea. The answer is a few cards in.', 'a returning reader, cliffhanger', seededProgress());

  // Old share pages, with no query, still open the module or the Library.
  for (const [from, to] of [['/s/finished-stoicism/index.html', '/m/stoicism'], ['/s/finished-stoicism/', '/m/stoicism'], ['/s/read/index.html', '/']]) {
    await fresh();
    await page.goto(BASE + from);
    await page.waitForURL((u) => u.pathname === to, { timeout: 10000 }).catch(() => {});
    await page.waitForTimeout(300);
    check(new URL(page.url()).pathname === to && (await banner.count()) === 0, tag(`an old share link ${from} still lands on ${to} with no banner (at ${new URL(page.url()).pathname})`));
  }

  check(errors.length === 0, tag(`no page errors${errors.length ? `: ${errors.join(' | ')}` : ''}`));
  await ctx.close();
}

/**
 * A first visit: the opening above the shelves starts The Rule of 72, finishing it retires the opening, and the
 * end card offers Share this idea, the home-screen line (prompt, Not now for 14 days, never when installed) and,
 * before a long next stop, one short lesson. The old "ideas from N books" line is gone.
 */
async function checkFirstRun(browser, w) {
  const tag = (msg) => `[${w.name} firstrun] ${msg}`;
  const ctx = await browser.newContext({ viewport: w.viewport, isMobile: w.isMobile, hasTouch: w.hasTouch, serviceWorkers: 'block', reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(`${page.url()}: ${e.message}`));
  await page.goto(BASE + '/');
  await setPrefs(page, { autoNext: false });
  await page.goto(BASE + '/');

  const opening = page.getByTestId('first-visit');
  await opening.waitFor();
  await page.locator('#app-loader').waitFor({ state: 'detached', timeout: 10000 }).catch(() => {});
  const openingText = (await opening.textContent()).replace(/\s+/g, ' ');
  check(openingText.includes('Big ideas, one short lesson at a time.') && /72 modules and 5,173 short lessons\. Free to read, no sign-up\./.test(openingText), tag(`a fresh profile sees the opening (${openingText.slice(0, 110)})`));
  const start = page.getByTestId('first-visit-start');
  check((await start.textContent()).trim() === 'Start a 3-minute lesson' && (await start.getAttribute('href')) === '/m/wealth-building/wb-5', tag(`the button starts The Rule of 72 (${await start.getAttribute('href')})`));
  const fold = await page.evaluate(() => {
    const book = document.querySelector('[data-book]').getBoundingClientRect();
    const bar = document.querySelector('[data-testid="tab-library"]');
    const bottom = bar && bar.getBoundingClientRect().height > 0 ? bar.getBoundingClientRect().top : innerHeight;
    return { top: Math.round(book.top), bottom: Math.round(book.bottom), fold: Math.round(bottom) };
  });
  // A phone shows the whole first row; desktop spines are tall, so their top must show.
  check(w.isMobile ? fold.bottom <= fold.fold : fold.top + 80 <= fold.fold, tag(`the first shelf row shows above the fold under the opening (book ${fold.top}-${fold.bottom}, fold ${fold.fold})`));
  await shot(page, w.name, 'firstrun-library');

  await start.click();
  await page.waitForURL('**/m/wealth-building/wb-5');
  const fitted = await readToEnd(page);
  check(fitted, tag('the next stop is on screen at the end of the lesson'));
  check((await page.getByTestId('end-books').count()) === 0, tag('the end card no longer says "ideas from N books"'));
  const install = page.getByTestId('install-line');
  await install.waitFor({ timeout: 5000 }).catch(() => {});
  check(await install.isVisible(), tag(`after the first finished lesson the end card offers the home screen (${((await install.textContent().catch(() => '')) || '').trim()})`));
  check((await page.getByTestId('end-short').count()) === 0, tag('a short next stop (wb-6) offers no extra short lesson'));
  await shot(page, w.name, 'firstrun-endcard');

  const share = page.getByTestId('end-share');
  await share.click();
  const sheet = page.getByTestId('share-sheet');
  await sheet.waitFor();
  check((await sheet.locator('h2').textContent()).includes('Share this quote'), tag('Share this idea opens the share sheet'));
  await page.keyboard.press('Escape');
  await sheet.waitFor({ state: 'detached', timeout: 5000 }).catch(() => {});
  check((await sheet.count()) === 0, tag('Esc closes the sheet'));

  // A browser that fired beforeinstallprompt: index.html keeps the event; the line turns into a button that prompts.
  await page.evaluate(() => {
    window.__prompted = 0;
    window.deferredInstallPrompt = { prompt() { window.__prompted++; }, userChoice: Promise.resolve({ outcome: 'dismissed' }) };
    window.dispatchEvent(new CustomEvent('pwainstallready'));
  });
  const add = page.getByTestId('install-add');
  await add.waitFor({ timeout: 3000 }).catch(() => {});
  if (await add.count()) await add.click();
  await page.waitForTimeout(200);
  check((await page.evaluate(() => window.__prompted)) === 1, tag('with a kept install prompt, the button calls prompt()'));

  await page.getByTestId('install-not-now').click();
  check((await install.count()) === 0, tag('Not now hides the line'));
  const dismissed = await page.evaluate(() => localStorage.getItem('gyanmarg-install-dismissed'));
  check(Number(dismissed) > Date.now() - 60_000, tag(`Not now is remembered (${dismissed})`));

  await page.goto(BASE + '/');
  await page.locator('[role="tabpanel"]').waitFor();
  check((await page.getByTestId('first-visit').count()) === 0 && (await page.getByTestId('reading-now').count()) === 1, tag('after finishing wb-5 the Library shows Reading now, not the opening'));

  // A long next stop (stoic-002 is over 8 minutes) also offers one short lesson; Not now still holds.
  await page.goto(BASE + '/m/stoicism/stoic-001');
  check(await readToEnd(page), tag('with the short line, the next stop is still on screen'));
  const short = page.getByTestId('end-short');
  const shortText = ((await short.textContent().catch(() => '')) || '').replace(/\s+/g, ' ').trim();
  const shortHref = await short.locator('a').getAttribute('href').catch(() => null);
  check(/^Or a short one: .+ · [1-5] min$/.test(shortText) && /^\/m\/wealth-building\/wb-/.test(shortHref || ''), tag(`a long next stop shows a short one, from a started module when this one has none (${shortText}, ${shortHref})`));
  check((await page.getByTestId('install-line').count()) === 0, tag('the home-screen line stays hidden after Not now'));
  await shot(page, w.name, 'firstrun-endcard-short');

  // Installed: never shown, even with no dismissal on record.
  await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { get: () => true }));
  await page.evaluate(() => localStorage.removeItem('gyanmarg-install-dismissed'));
  await page.goto(BASE + '/m/stoicism/stoic-002');
  await readToEnd(page);
  await page.waitForTimeout(300);
  check((await page.getByTestId('install-line').count()) === 0, tag('running installed, the end card never offers the home screen'));

  check(errors.length === 0, tag(`no page errors${errors.length ? `: ${errors.join(' | ')}` : ''}`));
  await ctx.close();
}

/** One part of the reading modes in its own context (each part sets its own prefs, so the parts run side by side). */
async function checkModesSection(browser, w, part, run) {
  const ctx = await browser.newContext({ viewport: w.viewport, isMobile: w.isMobile, hasTouch: w.hasTouch, serviceWorkers: 'block', reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(`${page.url()}: ${e.message}`));
  const tag = (msg) => `[${w.name}] ${msg}`;
  await page.goto(BASE + '/');
  await run(page, w, tag);
  check(errors.length === 0, tag(`${part}: no page errors${errors.length ? `: ${errors.join(' | ')}` : ''}`));
  await ctx.close();
}

/**
 * Every screen, then a reader's first lessons in one profile: the module's books, a new reader's Library, a full lesson
 * into the next one, level and module ends, Continue, nav, You after reading, XP off, and an old store. Full (desktop)
 * adds the redirects and the Settings presets, search and Reset, none of which depend on width.
 */
async function checkMain(browser, w, full) {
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

  for (const [from, to] of full ? Object.entries(REDIRECTS) : []) {
    await page.goto(BASE + from);
    await page.waitForURL((u) => u.pathname === to, { timeout: 10000 }).catch(() => {});
    check(new URL(page.url()).pathname === to, tag(`${from} redirects to ${to} (at ${new URL(page.url()).pathname})`));
  }

  await page.goto(BASE + '/m/stoicism');
  const drawn = (await page.getByTestId('drawn-from').textContent()).replace(/\s+/g, ' ');
  check((await page.getByTestId('drawn-from').locator('li').count()) === 4 && /Inspired by 4 books/.test(drawn) && /Meditations\d+ lessons/.test(drawn), tag(`the module page lists its books with lesson counts (${drawn.slice(0, 80)})`));
  await page.goto(BASE + '/m/stoicism/stoic-010');
  const fallback = await page.getByTestId('draws-on').first().textContent();
  check(fallback === 'This module draws on 4 books', tag(`a lesson that names no book shows the module's count (${fallback})`));

  await page.evaluate(() => localStorage.clear());
  await page.goto(BASE + '/');
  await page.locator('h1').waitFor();
  check((await page.getByTestId('continue').count()) === 0, tag('a new reader sees no Continue row'));
  if (w.isMobile) {
    const none = page.getByTestId('tab-continue');
    await page.locator('#app-loader').waitFor({ state: 'detached', timeout: 10000 }).catch(() => {});
    await none.click({ force: true });
    check((await none.getAttribute('aria-disabled')) === 'true' && (await page.getByTestId('continue-hint').textContent()).includes('Open any lesson') && new URL(page.url()).pathname === '/', tag('with nothing read, the Continue tab stays put and says why'));
  } else {
    check((await page.getByTestId('nav-continue').count()) === 0, tag('a new reader sees no Continue reading button'));
  }
  await shot(page, w.name, 'library-new');

  await page.goto(BASE + '/m/stoicism/stoic-001');
  await page.locator('.reel-scroller').waitFor();
  check((await page.locator('button[aria-label^="Go to card"]:visible').count() > 0) === !w.isMobile, tag('card dots are labelled buttons from md up'));
  const small = await page.$$eval('button:visible, a:visible', (els) =>
    els.filter((e) => { const r = e.getBoundingClientRect(); return r.width > 1 && (r.width < 44 || r.height < 44); }).map((e) => e.getAttribute('aria-label') || e.textContent.trim().slice(0, 30)));
  check(small.length === 0, tag(`every reader control is at least 44px (${small.join(', ') || 'none smaller'})`));
  const drawsOn = await page.getByTestId('draws-on').first().textContent();
  check(drawsOn === 'Draws on Meditations, Letters from a Stoic and The Daily Stoic', tag(`the opening card names the books the lesson draws on (${drawsOn})`));
  const progressOf = () => page.getByTestId('reader-progress').evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).a);
  await page.waitForTimeout(400);
  const before = await progressOf();
  let middle = 0;
  const fitted = await readToEnd(page, async () => { await page.waitForTimeout(400); middle = await progressOf(); await shot(page, w.name, 'reader-mid'); });
  await page.waitForTimeout(400);
  const after = await progressOf();
  check(before > 0 && before < middle && middle < after && after === 1, tag(`the progress line advances with the cards (${before.toFixed(2)} → ${middle.toFixed(2)} → ${after.toFixed(2)})`));
  check(fitted, tag('the end card shows "Next lesson" on screen'));
  await shot(page, w.name, 'reader-end');
  check((await page.getByTestId('end-books').count()) === 0, tag('the end card no longer says "ideas from N books" (the opening card still names them)'));
  const stats = await page.getByTestId('end-stats').textContent();
  check(/\+\d+ XP/.test(stats), tag(`the end card shows the XP earned (${stats.trim()})`));
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('gyanmarg-progress')).state);
  check(stored.completed.includes('stoic-001') && stored.xp > 0, tag(`finishing records the lesson and XP (xp ${stored.xp})`));
  const visit = stored.readingLog.sessions.find((v) => v.lessonId === 'stoic-001');
  check(visit && visit.completed && visit.mode === 'reels' && visit.cardsSeen === visit.totalCards && visit.totalCards > 3 && visit.activeSeconds > 0 && visit.wordsRead > 200,
    tag(`finishing logs the visit (${visit ? `${visit.cardsSeen}/${visit.totalCards} cards, ${visit.activeSeconds}s, ${visit.wordsRead} words` : 'none'})`));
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
  const visits = await page.evaluate(() => JSON.parse(localStorage.getItem('gyanmarg-progress')).state.readingLog.sessions.map((v) => v.lessonId));
  check(visits.filter((id) => id === 'stoic-001').length === 1, tag(`leaving a finished lesson updates its visit instead of adding one (${visits.join(', ')})`));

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
  check(/XP/.test(await youName(page)), tag('the You link shows XP'));
  await checkNav(page, w, check, tag, '/m/stoicism/stoic-080');

  await page.goto(BASE + '/you?tab=remember');
  const notes = page.getByTestId('you-notes').first();
  await notes.waitFor();
  await page.waitForFunction(() => !document.querySelector('[data-testid="you-notes"]').textContent.includes('Loading'), null, { timeout: 10000 }).catch(() => {});
  const notesText = await notes.textContent();
  check(notesText.includes('Stoicism') && !notesText.includes('Loading') && notesText.length > 200, tag(`You lists the takeaways of finished lessons (${notesText.trim().slice(0, 60)})`));
  await page.getByTestId('you-tab-reading').click();
  const totalsText = await page.getByTestId('you-totals').textContent();
  check(/Lessons read[^0-9]*[1-9]/.test(totalsText) && !/Minutes read0/.test(totalsText.replace(/\s/g, '')), tag(`You counts lessons and minutes from the log (${totalsText.replace(/\s+/g, ' ').slice(0, 80)})`));
  const booksRead = (await page.getByTestId('you-books').textContent()).replace(/\s+/g, ' ');
  check(/Meditations/.test(booksRead) && (await page.getByTestId('you-books').locator('li').count()) >= 3, tag(`You lists the books read from (${booksRead.slice(0, 80)})`));
  await page.getByTestId('you-tab-path').click();
  await page.getByTestId('you-balance').waitFor();
  check((await page.getByTestId('you-pick').count()) === 3, tag('You offers a comfort, a just-right and a stretch pick'));

  await page.goto(BASE + '/');
  await page.getByTestId('continue').waitFor();
  await shot(page, w.name, 'library');

  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(200);
  const tiles = page.locator('[data-book]');
  await tiles.last().click();
  await page.locator('h1').waitFor();
  await page.waitForTimeout(150);
  check((await page.evaluate(() => window.scrollY)) === 0, tag('a module opened from the bottom of the Library starts at the top'));
  await page.goto(BASE + '/m/stoicism');
  await page.locator('h1').waitFor();
  await shot(page, w.name, 'module');

  await page.goto(BASE + '/settings/motivation');
  await page.getByRole('switch', { name: 'Show XP' }).click();
  await page.goto(BASE + '/');
  await page.locator('h1').waitFor();
  check(!/XP/.test((await youName(page)) || ''), tag('turning XP off in Settings hides it from the You link'));
  await page.goto(BASE + '/settings/motivation');
  await page.getByRole('switch', { name: 'Show XP' }).click();
  await page.getByTestId('page-title').waitFor();
  await shot(page, w.name, 'settings');
  if (full) await checkSettings(page, w, tag);

  await page.evaluate((legacy) => { localStorage.clear(); localStorage.setItem('gyanmarg-progress', legacy); }, LEGACY_PROGRESS);
  await page.goto(BASE + '/');
  await page.getByTestId('continue').waitFor();
  const legacy = await page.evaluate(() => JSON.parse(localStorage.getItem('gyanmarg-progress')));
  check(legacy.version === 2 && legacy.state.readingLog.sessions.length === 0 && legacy.state.xp === 1730 && legacy.state.completed.length === 3 && legacy.state.streak.current === 6, tag('a reader from before the store versions keeps XP, lessons and streak'));
  check((await youName(page)).includes('1,730'), tag('their XP shows on the You link'));

  check(errors.length === 0, tag(`no page errors${errors.length ? `: ${errors.join(' | ')}` : ''}`));
  await ctx.close();
}

const PHONE = WIDTHS[1];
const PHONE_375 = { name: 'phone375', viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true };
const newPage = async (browser, w, extra = {}) => {
  const ctx = await browser.newContext({ viewport: w.viewport, isMobile: w.isMobile, hasTouch: w.hasTouch, serviceWorkers: 'block', reducedMotion: 'reduce', ...extra });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(`${page.url()}: ${e.message}`));
  const noErrors = (tag) => check(errors.length === 0, tag(`no page errors${errors.length ? `: ${errors.join(' | ')}` : ''}`));
  return { ctx, page, noErrors };
};

/** --quick: every screen loads at phone width with its heading. */
async function quickScreens(browser) {
  const tag = (msg) => `[quick screens] ${msg}`;
  const { ctx, page, noErrors } = await newPage(browser, PHONE);
  for (const s of SCREENS) {
    await page.goto(BASE + s.path);
    const text = await h1(page);
    check(text.includes(s.heading), tag(`${s.path} shows "${s.heading}" (got "${text.trim().slice(0, 50)}")`));
  }
  noErrors(tag);
  await ctx.close();
}

/** --quick: each reading mode opens, moves, and finishes from near its end into the next lesson. */
async function quickModes(browser, modes) {
  const tag = (msg) => `[quick modes] ${msg}`;
  const { ctx, page, noErrors } = await newPage(browser, PHONE);
  await skimModes(page, PHONE, tag, modes);
  noErrors(tag);
  await ctx.close();
}

/** --quick: the share sheet opens from the quote of the day and saves a story PNG at 1080x1920. */
async function quickShare(browser) {
  const tag = (msg) => `[quick share] ${msg}`;
  const { ctx, page, noErrors } = await newPage(browser, PHONE, { acceptDownloads: true });
  // A returning reader: a new visitor's phone Library shows the first-visit opening in place of the quote of the day.
  await page.goto(BASE + '/');
  await page.evaluate((seed) => localStorage.setItem('gyanmarg-progress', seed), seededProgress());
  await page.goto(BASE + '/');
  await page.getByTestId('quote-share').click();
  const sheet = page.getByTestId('share-sheet');
  await sheet.waitFor();
  check((await sheet.locator('h2').textContent()).length > 0, tag('the quote of the day opens the share sheet'));
  await page.getByTestId('share-format-story').click();
  await page.getByTestId('share-preview').and(page.locator('[data-ready="true"]')).waitFor({ timeout: 15000 });
  await page.waitForFunction(() => !/Drawing/.test(document.querySelector('[data-testid="share-status"]')?.textContent ?? ''), null, { timeout: 20000 });
  const [download] = await Promise.all([page.waitForEvent('download', { timeout: 20000 }), page.getByTestId('share-save').click()]);
  const size = pngSize(await download.path());
  check(size && size.width === 1080 && size.height === 1920, tag(`Save image gives a 1080x1920 story PNG (${size ? `${size.width}x${size.height}` : 'not a PNG'})`));
  noErrors(tag);
  await ctx.close();
}

/** --quick: one invite link lands on the starter lesson with the sharer's banner. */
async function quickInvite(browser) {
  const tag = (msg) => `[quick invite] ${msg}`;
  const { ctx, page, noErrors } = await newPage(browser, PHONE);
  await page.goto(BASE + '/s/read/?k=streak&n=Asha&d=30&ref=share-streak-whatsapp');
  await page.waitForURL((u) => u.pathname === '/m/wealth-building/wb-5', { timeout: 10000 }).catch(() => {});
  const text = await page.getByTestId('invite-banner-text').textContent({ timeout: 10000 }).catch(() => null);
  check(new URL(page.url()).pathname === '/m/wealth-building/wb-5' && (text || '').trim() === 'Asha is 30 days ahead. Day 1 starts now.', tag(`a streak invite lands on wb-5 with its banner (at ${new URL(page.url()).pathname}, "${(text || '').trim()}")`));
  noErrors(tag);
  await ctx.close();
}

/** --quick: the Settings list, and one page opened from it in place of the list. */
async function quickSettings(browser) {
  const tag = (msg) => `[quick settings] ${msg}`;
  const { ctx, page, noErrors } = await newPage(browser, PHONE);
  await page.goto(BASE + '/settings');
  await page.getByTestId('settings-list').waitFor();
  const rows = await page.locator('[data-testid="settings-list"] a[data-testid^="row-"]').count();
  check(rows === SETTINGS_PAGES.length, tag(`the Settings list shows its ${SETTINGS_PAGES.length} rows (${rows})`));
  await page.getByTestId('row-appearance').click();
  await page.waitForURL((u) => u.pathname === '/settings/appearance');
  await page.locator('[data-page="appearance"]').waitFor();
  check((await page.getByTestId('page-title').textContent()).trim() === 'Appearance' && !(await page.getByTestId('settings-list').isVisible()), tag('Appearance opens in place of the list'));
  noErrors(tag);
  await ctx.close();
}

/** --quick: a new reader on a light device gets Sepia; a stored Night paints dark. */
async function quickPalettes(browser) {
  const tag = (msg) => `[quick palettes] ${msg}`;
  for (const [scheme, palette] of [['light', 'sepia'], ['dark', 'night']]) {
    const { ctx, page, noErrors } = await newPage(browser, PHONE, { colorScheme: scheme });
    await page.goto(BASE + '/');
    await page.evaluate((p) => {
      localStorage.clear();
      if (p === 'night') localStorage.setItem('gyanmarg-user', JSON.stringify({ state: { name: null, favoriteModules: [], reader: { palette: p } }, version: 1 }));
    }, palette);
    await page.goto(BASE + '/');
    await page.locator('h1').first().waitFor();
    const p = await painted(page);
    check(isPainted(p, palette), tag(`${scheme} device: ${palette === 'sepia' ? 'a new reader' : 'a stored Night'} paints ${palette} (${p.palette}, ${p.bg})`));
    noErrors(tag);
    await ctx.close();
  }
}

/** The nine modes in two halves, for the phone skims. */
const SKIM_HALVES = [['reels', 'pages', 'article', 'stories', 'feed'], ['focus', 'listen', 'speed', 'twice']];

/**
 * Every section: a name, its flag group, and how to run it with a browser whose contexts the runner closes.
 * `est` is its measured length in seconds (one run, 4 jobs), used only to start the longest first; output keeps this order.
 */
const SECTIONS = [
  { name: 'cards', group: 'cards', est: 8, run: (b) => checkCards(b) },
  ...[390, 440, 1440].map((width) => ({ name: `library-${width}`, group: 'library', est: 4, run: (b) => checkLibrary(b, [width]) })),
  { name: 'palettes-dark-desktop', group: 'palettes', est: 6, run: (b) => checkThemes(b, WIDTHS[0], ['dark']) },
  { name: 'palettes-light-phone', group: 'palettes', est: 6, run: (b) => checkThemes(b, PHONE, ['light']) },
  { name: 'you-dark-desktop', group: 'you', est: 4, run: (b) => checkYou(b, WIDTHS[0], ['dark']) },
  { name: 'you-light-phone', group: 'you', est: 4, run: (b) => checkYou(b, PHONE, ['light']) },
  { name: 'settings-desktop', group: 'settings', est: 20, run: (b) => checkSettingsTree(b, WIDTHS[0]) },
  { name: 'settings-phone375', group: 'settings', est: 20, run: (b) => checkSettingsTree(b, PHONE_375) },
  // Every mode read end to end once, at desktop, in two halves; on a phone each is opened and finished from its last card.
  ...[['reels', 'pages', 'article', 'stories'], ['focus', 'listen', 'speed', 'twice']].map((modes) => ({
    name: `modes-read-${modes[0]}-to-${modes[3]}`, group: 'modes', est: modes[0] === 'focus' ? 50 : 10, run: (b) => checkModesSection(b, WIDTHS[0], 'reading', (p, w, t) => readModes(p, w, t, modes)),
  })),
  { name: 'modes-flows-desktop', group: 'modes', est: 12, run: (b) => checkModesSection(b, WIDTHS[0], 'auto-next and feed', checkModeFlows) },
  { name: 'modes-quizzes-desktop', group: 'modes', est: 3, run: (b) => checkModesSection(b, WIDTHS[0], 'quizzes', checkQuizzes) },
  ...SKIM_HALVES.map((modes, i) => ({ name: `modes-skim-phone-${i + 1}`, group: 'modes', est: i ? 47 : 22, run: (b) => checkModesSection(b, PHONE, 'skim', (p, w, t) => skimModes(p, w, t, modes)) })),
  // The quick settings sheet at both widths: its controls, focus trap and 44px targets differ on a phone.
  ...[WIDTHS[0], PHONE].map((w) => ({ name: `sheet-${w.name}`, group: 'modes', est: 30, run: (b) => checkModesSection(b, w, 'sheet', (p, w2, t) => checkQuickSheet(p, w2, check, t)) })),
  { name: 'main-desktop', group: 'main', est: 38, run: (b) => checkMain(b, WIDTHS[0], true) },
  { name: 'main-phone', group: 'main', est: 32, run: (b) => checkMain(b, PHONE, false) },
  ...GAMIFY_WIDTHS.map((w) => ({ name: `gamify-${w.name}`, group: 'gamify', est: 7, run: (b) => checkGamify(b, w) })),
  ...[WIDTHS[0], { ...PHONE_375, name: 'phone-375' }].map((w) => ({ name: `league-${w.name}`, group: 'league', est: 7, run: (b) => checkLeague(b, w) })),
  ...[WIDTHS[0], { ...PHONE, ...PHONE_375 }].map((w) => ({ name: `share-${w.name}`, group: 'share', est: 10, run: (b) => checkShare(b, w) })),
  ...[WIDTHS[0], { ...PHONE, ...PHONE_375 }].map((w) => ({ name: `firstrun-${w.name}`, group: 'firstrun', est: 7, run: (b) => checkFirstRun(b, w) })),
  ...[WIDTHS[0], { ...PHONE, ...PHONE_375 }].map((w) => ({ name: `invite-${w.name}`, group: 'invite', est: 13, run: (b) => checkInvite(b, w) })),
];
const QUICK = [
  ...SKIM_HALVES.map((modes, i) => ({ name: `quick-modes-${i + 1}`, est: i ? 47 : 22, run: (b) => quickModes(b, modes) })),
  { name: 'quick-screens', est: 10, run: quickScreens },
  { name: 'quick-palettes', est: 5, run: quickPalettes },
  { name: 'quick-settings', est: 5, run: quickSettings },
  { name: 'quick-share', est: 10, run: quickShare },
  { name: 'quick-invite', est: 5, run: quickInvite },
];

/**
 * Runs sections up to `jobs` at a time, longest first. Each runs inside section.run(), so check() fills its own buffer;
 * buffers print in list order as soon as every earlier section is done. A section that throws counts as one failure,
 * leaves a screenshot of each of its open pages in the shots directory, and has its contexts closed.
 */
async function runSections(browser, list, jobs) {
  const results = new Array(list.length);
  const started = Date.now();
  const queue = list.map((s, i) => i).sort((a, b) => (list[b].est || 0) - (list[a].est || 0));
  let printed = 0;
  const flush = () => {
    for (; printed < list.length && results[printed]; printed++) {
      const r = results[printed];
      console.log(`\n-- ${r.name} (${(r.ms / 1000).toFixed(1)}s, from ${(r.at / 1000).toFixed(0)}s)`);
      for (const line of r.lines) console.log(line);
    }
  };
  const worker = async () => {
    while (queue.length) {
      const i = queue.shift();
      const s = list[i];
      const out = { lines: [], contexts: [] };
      const scoped = { newContext: async (opts) => { const c = await browser.newContext(opts); out.contexts.push(c); return c; } };
      const t0 = Date.now();
      await section.run(out, async () => {
        try {
          await s.run(scoped);
        } catch (e) {
          check(false, `[${s.name}] stopped: ${String(e && e.message).split('\n')[0]}`);
          if (SHOTS) {
            fs.mkdirSync(SHOTS, { recursive: true });
            let n = 0;
            for (const c of out.contexts) for (const p of c.pages()) await p.screenshot({ path: path.join(SHOTS, `failed-${s.name}-${n++}.png`) }).catch(() => {});
          }
        } finally {
          for (const c of out.contexts) await c.close().catch(() => {});
        }
      });
      results[i] = { name: s.name, lines: out.lines, ms: Date.now() - t0, at: t0 - started };
      flush();
    }
  };
  await Promise.all(Array.from({ length: Math.min(jobs, list.length) }, worker));
  return results;
}

(async () => {
  const known = new Set(['quick', ...SECTIONS.map((s) => s.group)]);
  const unknown = FLAGS.filter((f) => !known.has(f));
  if (unknown.length) {
    console.error(`unknown flag: --${unknown.join(', --')} (known: --${[...known].join(', --')}, --jobs N)`);
    process.exit(2);
  }
  const list = FLAGS.includes('quick') ? QUICK : FLAGS.length ? SECTIONS.filter((s) => FLAGS.includes(s.group)) : SECTIONS;
  const t0 = Date.now();
  const browser = await chromium.launch({ channel: 'chrome' });
  const t1 = Date.now();
  const results = await runSections(browser, list, JOBS);
  const t2 = Date.now();
  // Every section has closed its contexts by now. On a loaded Mac, Chrome sometimes exits without Playwright's close
  // ever resolving; the results are already in, so give it 15 s and let process.exit end it.
  await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 15000))]);
  const secs = (ms) => `${(ms / 1000).toFixed(0)}s`;
  const slowest = [...results].sort((a, b) => b.ms - a.ms).slice(0, 5).map((r) => `${r.name} ${secs(r.ms)}`);
  console.log(`\n${list.length} sections, ${JOBS} at a time, ${secs(Date.now() - t0)} (launch ${secs(t1 - t0)}, sections ${secs(t2 - t1)}, close ${secs(Date.now() - t2)}; slowest: ${slowest.join(', ')})`);
  console.log(failures ? `${failures} FAILED` : 'smoke passed');
  process.exit(failures ? 1 : 0);
})();
