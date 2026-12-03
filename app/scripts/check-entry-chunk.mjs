// Fails if the built entry chunk statically imports anything other than vendor chunks.
// A barrel import in a file the entry reaches (Navbar, PageLayout, their hooks) is the usual cause:
// it drags the lesson index or the visualization library onto every screen.
// Run after `npm run build`: node scripts/check-entry-chunk.mjs
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dist');
const html = readFileSync(path.join(dist, 'index.html'), 'utf8');
const entry = html.match(/<script type="module"[^>]*src="[^"]*\/(assets\/index-[^"]+\.js)"/)?.[1];
if (!entry) throw new Error('entry script not found in dist/index.html');

const code = readFileSync(path.join(dist, entry), 'utf8');
const staticImports = [...code.matchAll(/(?:^|[;}\s])import\s*(?:[^"'()]*?\s*from\s*)?["']\.\/([^"']+)["']/g)].map((m) => m[1]);
const unexpected = [...new Set(staticImports)].filter((file) => !/-vendor-/.test(file));

if (unexpected.length > 0) {
  console.error(`entry chunk ${entry} statically imports non-vendor chunks:\n  ${unexpected.join('\n  ')}`);
  process.exit(1);
}
console.log(`entry ok: ${entry} (${Math.round(code.length / 1024)} KB) imports only ${[...new Set(staticImports)].join(', ')}`);
