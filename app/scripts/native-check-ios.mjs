// Builds a test copy of the iOS app with scripts/native-selftest.js added, runs it on a booted simulator and saves
// results and screenshots. The product is untouched: the script is added to the synced web folder only.
//   npm run build:mobile && node scripts/native-check-ios.mjs
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const APP = 'com.trinetry.polymind';
const app = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.resolve(app, '../docs/store/evidence/ios');
mkdirSync(out, { recursive: true });
const sh = (cmd, args, opts = {}) => execFileSync(cmd, args, { encoding: 'utf8', maxBuffer: 256 << 20, ...opts });
const simctl = (...args) => sh('xcrun', ['simctl', ...args]);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const pub = path.join(app, 'ios/App/App/public');
copyFileSync(path.join(app, 'scripts/native-selftest.js'), path.join(pub, 'selftest.js'));
const index = path.join(pub, 'index.html');
const html = readFileSync(index, 'utf8');
if (!html.includes('selftest.js')) writeFileSync(index, html.replace('</body>', '<script src="/selftest.js"></script></body>'));

console.log('building the test app…');
sh('xcodebuild', ['-project', 'App.xcodeproj', '-scheme', 'App', '-configuration', 'Debug', '-sdk', 'iphonesimulator', '-destination', 'generic/platform=iOS Simulator', '-derivedDataPath', 'build', 'CODE_SIGNING_ALLOWED=NO', 'build'], { cwd: path.join(app, 'ios/App'), stdio: ['ignore', 'ignore', 'inherit'] });
const bundle = path.join(app, 'ios/App/build/Build/Products/Debug-iphonesimulator/App.app');

const device = process.argv[2] ?? 'booted';
const quiet = (...args) => { try { simctl(...args); } catch { /* not running or not installed */ } };
quiet('terminate', device, APP);
quiet('uninstall', device, APP);
simctl('install', device, bundle);
const launch = () => simctl('launch', device, APP);
launch();
const docs = path.join(simctl('get_app_container', device, APP, 'data').trim(), 'Documents/selftest-progress.json');
rmSync(docs, { force: true });

const results = [];
let seen = 0, idle = 0, errors = [];
while (idle < 240) {
  await sleep(500);
  let entry = null;
  try { entry = existsSync(docs) ? JSON.parse(readFileSync(docs, 'utf8')) : null; } catch { /* mid-write */ }
  if (!entry || entry.seq <= seen) { idle++; continue; }
  seen = entry.seq; idle = 0;
  if (entry.done) { errors = entry.errors ?? []; break; }
  if (entry.shot) { await sleep(600); simctl('io', device, 'screenshot', path.join(out, `${entry.shot}.png`)); }
  if (entry.name) {
    results.push({ name: entry.name, ok: Boolean(entry.ok), detail: String(entry.detail ?? '') });
    console.log(`${entry.ok ? 'PASS' : 'FAIL'} ${entry.name}${entry.detail ? ` (${entry.detail})` : ''}`);
  }
  if (entry.next === 'restart') { await sleep(1200); quiet('terminate', device, APP); await sleep(1500); launch(); }
}
if (idle >= 240) results.push({ name: 'the run finished', ok: false, detail: `no progress for 2 minutes after step ${seen}` });
results.push({ name: 'no page errors', ok: errors.length === 0, detail: errors.slice(0, 3).join(' | ') });
console.log(`${errors.length === 0 ? 'PASS' : 'FAIL'} no page errors`);
quiet('terminate', device, APP);
const info = JSON.parse(simctl('list', 'devices', 'booted', '-j'));
const [runtime, list] = Object.entries(info.devices).find(([, l]) => l.length) ?? ['', [{}]];
writeFileSync(path.join(out, 'results.json'), JSON.stringify({ ranAt: new Date().toISOString(), device: list[0].name, ios: runtime.split('.').pop(), results }, null, 2));
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
