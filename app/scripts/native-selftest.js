// Runs inside the iOS app, in the simulator test build only. scripts/native-check-ios.mjs copies this file into the
// synced web folder (ios/App/App/public, which `cap sync` regenerates) and adds one script tag; it is never in dist.
// A WKWebView cannot be driven from outside the way Android's web view can, so the checks run in the page: each
// step writes its result to a file in the app's Documents folder, and the host script watches that file, takes the
// screenshots and restarts the app when a step asks for it.
(() => {
  const KEY = '__selftest';
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const state = () => JSON.parse(localStorage.getItem(KEY) ?? '{"i":0,"seq":0}');
  const save = (s) => localStorage.setItem(KEY, JSON.stringify(s));
  const report = (entry) => window.Capacitor.nativePromise('Filesystem', 'writeFile', { path: 'selftest-progress.json', data: JSON.stringify(entry), directory: 'DOCUMENTS', encoding: 'utf8' });
  const go = async (route) => {
    history.pushState({}, '', route);
    dispatchEvent(new PopStateEvent('popstate'));
    await sleep(1500);
  };
  const prefs = (reader) => {
    const raw = JSON.parse(localStorage.getItem('gyanmarg-user') ?? '{"state":{"reader":{}},"version":1}');
    raw.state.reader = { ...raw.state.reader, ...reader };
    localStorage.setItem('gyanmarg-user', JSON.stringify(raw));
  };
  const text = () => document.getElementById('root').innerText;
  const LESSON = '/m/wealth-building/wb-5';
  const MODES = ['reels', 'pages', 'article', 'feed', 'stories', 'focus', 'listen', 'speed', 'twice'];

  // A step returns { name, ok, detail?, shot?, next? }. next: 'reload:<route>' or 'restart'. A step with no name is setup only.
  const steps = [
    async () => ({
      name: 'cold start renders inside the native app', shot: '01-library',
      ok: window.Capacitor.isNativePlatform() && document.getElementById('root').children.length > 0,
      detail: `${window.Capacitor.getPlatform()} ${location.origin}`,
    }),
    async () => ({ name: 'no service worker controls the app (files are bundled)', ok: !navigator.serviceWorker?.controller }),
    async () => ({ name: 'sign-in is hidden in the v1 build', ok: !document.querySelector('[data-testid=nav-sign-in]') }),
    async () => {
      const probe = Object.assign(document.createElement('div'), { style: 'position:fixed;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom)' });
      document.body.append(probe);
      const top = parseFloat(getComputedStyle(probe).paddingTop), bottom = parseFloat(getComputedStyle(probe).paddingBottom);
      probe.remove();
      const headerPad = parseFloat(getComputedStyle(document.querySelector('header')).paddingTop);
      const tabsPad = parseFloat(getComputedStyle(document.querySelector('[data-testid=tab-bar]')).paddingBottom);
      return { name: 'top bar clears the notch and the tab bar clears the home bar', ok: top > 0 && headerPad >= top && tabsPad >= bottom, detail: JSON.stringify({ top, bottom, headerPad, tabsPad }) };
    },
    async () => {
      await go('/m/wealth-building');
      return { name: 'a module opens', ok: text().length > 200 && location.pathname === '/m/wealth-building', shot: '02-module' };
    },
    ...MODES.flatMap((mode, n) => [
      async () => (prefs({ mode }), { next: `reload:${LESSON}` }),
      async () => {
        await sleep(2500);
        const got = JSON.parse(localStorage.getItem('gyanmarg-user')).state.reader.mode;
        return { name: `reading mode "${mode}" shows the lesson`, ok: location.pathname === LESSON && text().length > 80 && got === mode, detail: `${text().length} chars`, shot: `03-mode-${n + 1}-${mode}` };
      },
    ]),
    async () => (prefs({ mode: 'listen' }), { next: `reload:${LESSON}` }),
    async () => {
      await sleep(3000);
      const voices = speechSynthesis.getVoices().length;
      const spoke = await new Promise((resolve) => {
        const u = new SpeechSynthesisUtterance('Polymind reads this aloud.');
        u.onend = () => resolve('ended');
        u.onerror = (e) => resolve(`error: ${e.error}`);
        speechSynthesis.cancel();
        speechSynthesis.speak(u);
        setTimeout(() => resolve('no end event in 15 s'), 15000);
      });
      return { name: 'Listen: a sentence is spoken to the end', ok: spoke === 'ended', detail: `${spoke}; ${voices} voices` };
    },
    async () => {
      [...document.querySelectorAll('button.btn')].find((b) => /^(Play|Resume)$/.test(b.textContent.trim()))?.click();
      const status = () => document.querySelector('[data-testid=listen-status]')?.textContent ?? '';
      for (let i = 0; i < 90 && parseInt(status(), 10) < 3; i++) await sleep(500);
      const result = { name: 'Listen: Play reads on from sentence to sentence', ok: parseInt(status(), 10) >= 3, detail: status(), shot: '03-listen-playing' };
      setTimeout(() => [...document.querySelectorAll('button.btn')].find((b) => b.textContent.trim() === 'Pause')?.click(), 2600);
      return result;
    },
    async () => (prefs({ mode: 'reels' }), { next: 'reload:/' }),
    async () => {
      await sleep(1500);
      [...document.querySelectorAll('[data-testid=tab-bar] a, [data-testid=tab-bar] button')].find((n) => /search/i.test(n.textContent + n.getAttribute('aria-label')))?.click();
      await sleep(900);
      const input = document.querySelector('[role=dialog] input');
      if (input) {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, 'stoic');
        input.dispatchEvent(new Event('input', { bubbles: true }));
      }
      await sleep(1500);
      const hits = document.querySelectorAll('[role=dialog] a').length;
      return { name: 'search finds lessons', ok: hits > 0, detail: `${hits} results for "stoic"`, shot: '04-search' };
    },
    async () => (prefs({ palette: 'night' }), { next: 'restart' }),
    async () => {
      const reader = JSON.parse(localStorage.getItem('gyanmarg-user')).state.reader;
      return { name: 'a changed setting survives a full restart, and Night paints dark', ok: reader.palette === 'night' && document.documentElement.dataset.theme === 'dark', detail: getComputedStyle(document.body).backgroundColor, shot: '06-dark-library' };
    },
    async () => {
      await go(LESSON);
      return { name: 'a lesson in the Night palette', ok: location.pathname === LESSON && text().length > 80, shot: '07-dark-lesson' };
    },
    async () => {
      const raw = JSON.parse(localStorage.getItem('gyanmarg-progress') ?? '{"state":{},"version":2}');
      raw.state.xp = 777;
      localStorage.setItem('gyanmarg-progress', JSON.stringify(raw));
      await sleep(33000); // the storage copy runs every 30 s while the app is open
      for (const key of Object.keys(localStorage)) if (key.startsWith('gyanmarg-')) localStorage.removeItem(key);
      return { next: 'restart' };
    },
    async () => {
      await sleep(3000);
      const xp = JSON.parse(localStorage.getItem('gyanmarg-progress') ?? 'null')?.state?.xp;
      const palette = JSON.parse(localStorage.getItem('gyanmarg-user') ?? 'null')?.state?.reader?.palette;
      return { name: 'progress comes back after the web storage is emptied', ok: xp === 777 && palette === 'night', detail: JSON.stringify({ xp, palette }) };
    },
    async () => {
      prefs({ palette: 'sepia' });
      window.open('https://example.com/', '_blank');
      await sleep(3500);
      return { name: 'an outside link opens in the in-app browser sheet (judge from the screenshot)', ok: true, detail: 'screenshot only', shot: '11-outside-link', next: 'restart' };
    },
    async () => {
      void navigator.share({ text: 'A line from Polymind', url: 'https://d38xyhaonwcjz3.cloudfront.net/' }).catch(() => {});
      await sleep(3500);
      return { name: 'share opens the iPhone share sheet (judge from the screenshot)', ok: typeof navigator.share === 'function', detail: 'screenshot only', shot: '10-share-sheet', next: 'restart' };
    },
  ];

  const run = async () => {
    const errors = [];
    addEventListener('error', (e) => errors.push(String(e.message)));
    for (let waited = 0; waited < 30000 && (document.getElementById('app-loader') || !document.getElementById('root')?.children.length); waited += 250) await sleep(250);
    await sleep(1200);
    for (;;) {
      const s = state();
      if (s.i >= steps.length) return report({ seq: s.seq + 1, done: true, errors });
      let result;
      try {
        result = await steps[s.i]();
      } catch (error) {
        result = { name: `step ${s.i} threw`, ok: false, detail: String(error) };
      }
      save({ i: s.i + 1, seq: s.seq + 1 });
      await sleep(2000); // let the web view write localStorage to disk before anything restarts it
      await report({ seq: s.seq + 1, ...result });
      if (result.shot || result.next === 'restart') await sleep(3000);
      if (result.next === 'restart') return;
      if (result.next?.startsWith('reload:')) return location.assign(result.next.slice(7));
    }
  };
  if (window.Capacitor?.isNativePlatform?.()) void run();
})();
