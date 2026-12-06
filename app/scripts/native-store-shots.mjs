// Takes the Google Play phone screenshots (1080 x 1920) from the installed debug app on a running emulator.
//   node scripts/native-store-shots.mjs
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const APP = 'com.trinetry.polymind';
const out = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../docs/store/screenshots/google-play-phone');
mkdirSync(out, { recursive: true });
const adbBin = process.env.ANDROID_HOME ? path.join(process.env.ANDROID_HOME, 'platform-tools/adb') : 'adb';
const adb = (...a) => execFileSync(adbBin, a, { encoding: 'utf8', maxBuffer: 64 << 20 });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const shot = (name) => writeFileSync(path.join(out, `${name}.png`), execFileSync(adbBin, ['exec-out', 'screencap', '-p'], { maxBuffer: 64 << 20 }));

let browser;
async function open(route, reader, progress) {
  await browser?.close().catch(() => {});
  adb('shell', 'am', 'force-stop', APP);
  adb('shell', 'am', 'start', '-n', `${APP}/.MainActivity`);
  let page;
  for (let i = 0; i < 40 && !page; i++) {
    await sleep(500);
    const pid = adb('shell', `pidof ${APP} || true`).trim();
    if (!pid || !adb('shell', 'cat', '/proc/net/unix').includes(`webview_devtools_remote_${pid}`)) continue;
    adb('forward', 'tcp:9333', `localabstract:webview_devtools_remote_${pid}`);
    browser = await chromium.connectOverCDP('http://127.0.0.1:9333').catch(() => null);
    page = browser?.contexts()[0]?.pages()[0];
  }
  if (!page) throw new Error('could not reach the app web view');
  await page.evaluate(({ reader, progress, route }) => {
    const prefs = JSON.parse(localStorage.getItem('gyanmarg-user') ?? '{"state":{"reader":{}},"version":1}');
    prefs.state.reader = { ...prefs.state.reader, ...reader };
    localStorage.setItem('gyanmarg-user', JSON.stringify(prefs));
    if (progress === 'clear') localStorage.removeItem('gyanmarg-progress');
    location.assign(route);
  }, { reader, progress, route });
  await sleep(5000);
}

adb('shell', 'wm', 'size', '1080x1920');
try {
  const day = { palette: 'sepia', nightAfterSunset: false, ruler: 'off' };
  await open('/', { ...day, mode: 'reels' }, 'clear'); shot('1-library');
  await open('/m/stoicism', { ...day, mode: 'reels' }); shot('2-module');
  await open('/m/wealth-building/wb-5', { ...day, mode: 'reels' }); shot('3-lesson-cards');
  await open('/m/wealth-building/wb-5', { ...day, mode: 'article' }); shot('4-lesson-article');
  await open('/m/stoicism/stoic-003', { palette: 'night', ruler: 'off', mode: 'pages' }); shot('5-night-reading');
  await open('/m/wealth-building/wb-5', { ...day, mode: 'listen' }); shot('6-listen');
  await open('/settings/appearance', { ...day, mode: 'reels' }); shot('7-make-it-yours');
} finally {
  adb('shell', 'wm', 'size', 'reset');
  await browser?.close().catch(() => {});
}
console.log(`screenshots written to ${out}`);
