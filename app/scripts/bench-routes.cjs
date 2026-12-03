// Route load benchmark: phone viewport, Fast 4G (9 Mbps down, 60 ms), 4x CPU slowdown, cache off.
// Reports the median of 3 cold loads per route. Sizes are bytes on the wire (vite preview gzips).
//   npm run build && npx vite preview --port 4173
//   node scripts/bench-routes.cjs http://localhost:4173 after.json
const { chromium } = require('playwright');
const fs = require('fs');

const BASE = process.argv[2] || 'http://localhost:4173';
const OUT = process.argv[3] || 'bench.json';
const RUNS = 3;
const LESSON_ROUTE = '/pathway/stoicism/stoic-level1/stoic-001';
const LESSON_TITLE = 'What is Stoicism? Philosophy for Modern Life';
const ROUTES = ['/', '/explore', '/dashboard', '/pathway', '/pathway/stoicism', LESSON_ROUTE, '/profile'];

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const results = {};
  for (const route of ROUTES) {
    const runs = [];
    for (let i = 0; i < RUNS; i++) {
      // The service worker is blocked: once it claims the page, later requests go through it, are not
      // throttled, and report 0 bytes here, which hides the lesson chunk and every image.
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
      const page = await ctx.newPage();
      const cdp = await ctx.newCDPSession(page);
      await cdp.send('Network.enable');
      await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
      await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 60, downloadThroughput: 9e6 / 8, uploadThroughput: 1.5e6 / 8 });
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });

      let total = 0;
      const byType = {};
      const typeOf = {};
      const fileOf = {};
      const big = {};
      let errs = 0;
      cdp.on('Network.requestWillBeSent', (e) => { fileOf[e.requestId] = e.request.url.split('/').pop(); });
      cdp.on('Network.responseReceived', (e) => { typeOf[e.requestId] = e.type; });
      cdp.on('Network.loadingFinished', (e) => {
        total += e.encodedDataLength;
        const type = typeOf[e.requestId] || 'Other';
        byType[type] = (byType[type] || 0) + e.encodedDataLength;
        if (e.encodedDataLength > 300000) big[fileOf[e.requestId]] = Math.round(e.encodedDataLength / 1024);
      });
      page.on('pageerror', () => { errs++; });

      const t0 = Date.now();
      await page.goto(BASE + route, { waitUntil: 'networkidle', timeout: 300000 });
      const idleMs = Date.now() - t0;
      const lcp = await page.evaluate(() => new Promise((resolve) => {
        new PerformanceObserver((list) => {
          const entries = list.getEntries();
          resolve(Math.round(entries[entries.length - 1].startTime));
        }).observe({ type: 'largest-contentful-paint', buffered: true });
        setTimeout(() => resolve(-1), 3000);
      }));
      const rootKids = await page.evaluate(() => document.getElementById('root')?.children.length || 0);
      const lessonShown = route === LESSON_ROUTE ? await page.getByText(LESSON_TITLE).first().isVisible() : undefined;
      runs.push({
        idleMs, lcp, rootKids, errs, big, lessonShown,
        totalKB: Math.round(total / 1024),
        jsKB: Math.round((byType.Script || 0) / 1024),
        imgKB: Math.round((byType.Image || 0) / 1024),
      });
      await ctx.close();
    }
    const median = (key) => runs.map((r) => r[key]).sort((a, b) => a - b)[Math.floor(runs.length / 2)];
    results[route] = {
      idleMs: median('idleMs'), lcp: median('lcp'), totalKB: median('totalKB'), jsKB: median('jsKB'), imgKB: median('imgKB'),
      rootKids: median('rootKids'), errs: median('errs'),
      lessonShown: runs.every((r) => r.lessonShown !== false) ? runs[0].lessonShown : false,
      spread: runs.map((r) => r.idleMs), lcpSpread: runs.map((r) => r.lcp), big: runs[0].big,
    };
    console.log(route, JSON.stringify(results[route]));
  }
  fs.writeFileSync(OUT, JSON.stringify(results, null, 2));
  await browser.close();
})();
