#!/usr/bin/env node
/**
 * Export Polymind web content into versioned, CDN-ready JSON for the mobile app.
 *
 * Owner: Opencode
 * Spec: docs/plans/handoff-opencode-content-cloudfront.md
 *
 * Outputs (all local, nothing is uploaded):
 *   mobile-content/v1/catalog.json
 *   mobile-content/v1/modules/{module-id}.json
 *   mobile-content/v1/flashcards/{module-id}.json
 *   mobile-content/v1/flashcards/index.json
 *   mobile-content/v1/manifest.json
 *
 * Also generates the tiny bundled catalog + image map used by the app shell:
 *   mobile/src/services/content/generated/catalog.json
 *   mobile/src/services/content/generated/imageMap.ts
 *
 * Usage:
 *   node scripts/export-mobile-content.mjs
 *   node scripts/export-mobile-content.mjs --pretty
 */

import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import crypto from 'node:crypto';

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const APP_SRC = path.join(REPO_ROOT, 'app', 'src');
const DATA_DIR = path.join(APP_SRC, 'data');
const ASSETS_DIR = path.join(APP_SRC, 'assets', 'ai-images');
const MODULE_IMAGES_FILE = path.join(APP_SRC, 'lib', 'moduleImages.ts');

const CONTENT_ROOT = path.join(REPO_ROOT, 'mobile-content');
const OUT_DIR = path.join(CONTENT_ROOT, 'v1');
const MODULES_OUT = path.join(OUT_DIR, 'modules');
const FLASHCARDS_OUT = path.join(OUT_DIR, 'flashcards');
const GENERATED_DIR = path.join(
  REPO_ROOT,
  'mobile',
  'src',
  'services',
  'content',
  'generated',
);

const PRETTY = process.argv.includes('--pretty');
const SCHEMA_VERSION = 1;
const CONTENT_VERSION_PREFIX = 'v1';

const MODULE_ID_ALIASES = {
  'python-data-science': 'python-data',
  communication: 'communication-rhetoric',
  brain: 'brain-neuroscience',
};

function log(...args) {
  console.log('[export-mobile-content]', ...args);
}

function fail(message) {
  console.error('[export-mobile-content] ERROR:', message);
  process.exit(1);
}

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function writeJson(file, value, pretty = PRETTY) {
  const json = pretty ? JSON.stringify(value, null, 2) : JSON.stringify(value);
  fs.writeFileSync(file, json + '\n', 'utf8');
  return Buffer.byteLength(json + '\n', 'utf8');
}

function sha256(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

// ---------------------------------------------------------------------------
// 1. Bundle the web data modules with esbuild so TypeScript + `@/` aliases
//    resolve exactly the way they do in the web app.
// ---------------------------------------------------------------------------

function loadWebContent() {
  const esbuildPath = path.join(REPO_ROOT, 'app', 'node_modules', 'esbuild');
  let esbuild;
  try {
    esbuild = require(esbuildPath);
  } catch (error) {
    fail(
      `Could not load esbuild from app/node_modules. Run "npm install" in app/ first. (${error.message})`,
    );
  }

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'polymind-content-'));
  const bundle = path.join(tempDir, 'bundle.cjs');

  log('bundling web data with esbuild...');
  esbuild.buildSync({
    stdin: {
      contents: [
        "export { modules } from './modules';",
        "export { moduleCategories } from './categories';",
        "export { allFlashcards } from './flashcards-index';",
      ].join('\n'),
      resolveDir: DATA_DIR,
      sourcefile: 'polymind-content-entry.ts',
      loader: 'ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node20',
    outfile: bundle,
    alias: { '@': APP_SRC },
    logLevel: 'error',
  });

  // eslint-disable-next-line import/no-dynamic-require
  const loaded = require(bundle);

  if (!Array.isArray(loaded.modules) || loaded.modules.length === 0) {
    fail('Web bundle did not export any modules.');
  }
  if (!Array.isArray(loaded.moduleCategories)) {
    fail('Web bundle did not export moduleCategories.');
  }

  return {
    modules: loaded.modules,
    moduleCategories: loaded.moduleCategories,
    allFlashcards: Array.isArray(loaded.allFlashcards) ? loaded.allFlashcards : [],
    tempDir,
  };
}

// ---------------------------------------------------------------------------
// 2. Parse app/src/lib/moduleImages.ts for id -> asset filename maps.
//    The file is a set of imports + two static records, so regex parsing is
//    stable and avoids loading 855 image assets through esbuild.
// ---------------------------------------------------------------------------

function parseImageMap() {
  if (!fs.existsSync(MODULE_IMAGES_FILE)) {
    fail(`Missing image map: ${MODULE_IMAGES_FILE}`);
  }
  const source = fs.readFileSync(MODULE_IMAGES_FILE, 'utf8');

  const imports = new Map();
  const importRe = /import\s+(\w+)\s+from\s+'@\/assets\/ai-images\/([^']+)'/g;
  let match;
  while ((match = importRe.exec(source)) !== null) {
    imports.set(match[1], match[2]);
  }

  function readRecord(recordName) {
    const start = source.indexOf(`export const ${recordName}`);
    if (start === -1) fail(`Could not find ${recordName} in moduleImages.ts`);
    const open = source.indexOf('{', start);
    const end = source.indexOf('\n};', open);
    if (open === -1 || end === -1) fail(`Could not parse ${recordName} body`);
    const body = source.slice(open + 1, end);

    const map = {};
    const entryRe = /'([^']+)'\s*:\s*(\w+)/g;
    let entry;
    while ((entry = entryRe.exec(body)) !== null) {
      const [, id, variable] = entry;
      const assetPath = imports.get(variable);
      if (assetPath) map[id] = assetPath;
    }
    return map;
  }

  const moduleImages = readRecord('moduleImages');
  const levelImages = readRecord('levelImages');

  if (Object.keys(moduleImages).length === 0) fail('Parsed zero module images.');
  if (Object.keys(levelImages).length === 0) fail('Parsed zero level images.');

  return { moduleImages, levelImages };
}

// ---------------------------------------------------------------------------
// 3. Build catalog + per-module payloads.
// ---------------------------------------------------------------------------

function buildContent({ modules, moduleCategories, allFlashcards }, imageMaps) {
  const moduleIds = new Set(modules.map((m) => m.id));
  const categoryByModule = new Map();
  const categories = moduleCategories
    .slice()
    .sort((a, b) => a.order - b.order)
    .map((category) => {
      for (const moduleId of category.moduleIds) {
        categoryByModule.set(moduleId, category);
      }
      return {
        id: category.id,
        name: category.name,
        icon: category.icon,
        description: category.description,
        color: category.color,
        order: category.order,
      };
    });

  const fallbackModuleImage =
    imageMaps.moduleImages['personal-development'] ||
    Object.values(imageMaps.moduleImages)[0];

  const catalogModules = [];
  const moduleFiles = new Map();
  const missingLevelImages = [];
  const availableWithoutPathway = [];

  for (const module of modules) {
    const category = categoryByModule.get(module.id);
    const moduleImageKey = imageMaps.moduleImages[module.id] || fallbackModuleImage;
    const levels = Array.isArray(module.pathway) ? module.pathway : [];
    const lessonCount = levels.reduce(
      (total, level) => total + (level.lessons?.length || 0),
      0,
    );
    const estimatedMinutes = levels.reduce(
      (total, level) =>
        total + (level.lessons?.reduce((sum, lesson) => sum + (lesson.duration || 0), 0) || 0),
      0,
    );

    if (module.isAvailable && levels.length === 0) {
      availableWithoutPathway.push(module.id);
    }

    catalogModules.push({
      id: module.id,
      number: module.number,
      title: module.title,
      subtitle: module.subtitle,
      description: module.description,
      icon: module.icon,
      color: module.color,
      categoryId: category?.id ?? 'uncategorized',
      categoryName: category?.name ?? 'Other',
      isAvailable: Boolean(module.isAvailable),
      levelCount: levels.length,
      lessonCount,
      estimatedMinutes,
      imageKey: moduleImageKey,
    });

    if (!module.isAvailable || levels.length === 0) continue;

    const levelsWithImages = levels.map((level) => {
      const levelImageKey = imageMaps.levelImages[level.id];
      if (!levelImageKey) missingLevelImages.push(level.id);
      return {
        ...level,
        imageKey: levelImageKey || moduleImageKey,
      };
    });

    moduleFiles.set(module.id, {
      schemaVersion: SCHEMA_VERSION,
      id: module.id,
      number: module.number,
      title: module.title,
      subtitle: module.subtitle,
      description: module.description,
      icon: module.icon,
      color: module.color,
      categoryId: category?.id ?? 'uncategorized',
      categoryName: category?.name ?? 'Other',
      imageKey: moduleImageKey,
      meta: {
        levelCount: levels.length,
        lessonCount,
        estimatedMinutes,
      },
      levels: levelsWithImages,
    });
  }

  // Flashcards: allFlashcards is already deduped + capped per pathwayId.
  const flashcardFiles = new Map();
  for (const card of allFlashcards) {
    const rawPathwayId = card.pathwayId;
    if (!rawPathwayId || rawPathwayId === 'none') continue;
    const moduleId = MODULE_ID_ALIASES[rawPathwayId] || rawPathwayId;
    if (!moduleIds.has(moduleId)) continue;
    if (!flashcardFiles.has(moduleId)) flashcardFiles.set(moduleId, []);
    flashcardFiles.get(moduleId).push(card);
  }

  return {
    categories,
    catalogModules,
    moduleFiles,
    flashcardFiles,
    fallbackModuleImage,
    missingLevelImages,
    availableWithoutPathway,
  };
}

// ---------------------------------------------------------------------------
// 4. Write everything.
// ---------------------------------------------------------------------------

function main() {
  const startedAt = Date.now();
  log('repo root:', REPO_ROOT);

  const webContent = loadWebContent();
  const imageMaps = parseImageMap();
  const content = buildContent(webContent, imageMaps);

  if (content.availableWithoutPathway.length > 0) {
    log(
      'WARNING: available modules without pathway content:',
      content.availableWithoutPathway.join(', '),
    );
  }
  if (content.missingLevelImages.length > 0) {
    log(
      `WARNING: ${content.missingLevelImages.length} levels have no dedicated image and will fall back to the module image.`,
    );
  }

  // Fresh output directories.
  fs.rmSync(OUT_DIR, { recursive: true, force: true });
  ensureDir(MODULES_OUT);
  ensureDir(FLASHCARDS_OUT);
  ensureDir(GENERATED_DIR);

  // Build the catalog once with stable fields so the content version only
  // changes when actual content changes.
  const catalogBase = {
    schemaVersion: SCHEMA_VERSION,
    contentVersion: '',
    generatedAt: '',
    basePath: 'mobile-content/v1',
    categories: content.categories,
    modules: content.catalogModules,
  };

  const hash = crypto.createHash('sha256');
  hash.update(JSON.stringify(catalogBase));
  hash.update(JSON.stringify(imageMaps.moduleImages));
  hash.update(JSON.stringify(imageMaps.levelImages));
  for (const moduleId of [...content.moduleFiles.keys()].sort()) {
    hash.update(moduleId);
    hash.update(JSON.stringify(content.moduleFiles.get(moduleId)));
  }
  for (const moduleId of [...content.flashcardFiles.keys()].sort()) {
    hash.update('fc:' + moduleId);
    hash.update(JSON.stringify(content.flashcardFiles.get(moduleId)));
  }
  const contentVersion = `${CONTENT_VERSION_PREFIX}-${hash.digest('hex').slice(0, 12)}`;
  const generatedAt = new Date().toISOString();

  const catalog = {
    ...catalogBase,
    contentVersion,
    generatedAt,
  };

  let totalBytes = 0;
  totalBytes += writeJson(path.join(OUT_DIR, 'catalog.json'), catalog);

  for (const [moduleId, payload] of content.moduleFiles) {
    totalBytes += writeJson(path.join(MODULES_OUT, `${moduleId}.json`), payload);
  }

  const flashcardIndex = {
    schemaVersion: SCHEMA_VERSION,
    contentVersion,
    generatedAt,
    total: 0,
    byModule: {},
  };
  for (const [moduleId, cards] of content.flashcardFiles) {
    totalBytes += writeJson(path.join(FLASHCARDS_OUT, `${moduleId}.json`), cards);
    flashcardIndex.byModule[moduleId] = cards.length;
    flashcardIndex.total += cards.length;
  }
  totalBytes += writeJson(path.join(FLASHCARDS_OUT, 'index.json'), flashcardIndex);

  // Manifest: sha256 + byte size for every emitted content file.
  const files = {};
  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
        continue;
      }
      const rel = path.relative(OUT_DIR, full).split(path.sep).join('/');
      const buffer = fs.readFileSync(full);
      files[rel] = { bytes: buffer.byteLength, sha256: sha256(buffer) };
    }
  }
  walk(OUT_DIR);

  const manifest = {
    schemaVersion: SCHEMA_VERSION,
    contentVersion,
    generatedAt,
    basePath: 'mobile-content/v1',
    counts: {
      modules: content.moduleFiles.size,
      levels: [...content.moduleFiles.values()].reduce(
        (sum, payload) => sum + payload.meta.levelCount,
        0,
      ),
      lessons: [...content.moduleFiles.values()].reduce(
        (sum, payload) => sum + payload.meta.lessonCount,
        0,
      ),
      flashcards: flashcardIndex.total,
    },
    files,
  };
  writeJson(path.join(OUT_DIR, 'manifest.json'), manifest);

  // Bundled catalog for instant first-launch rendering (no network needed).
  writeJson(path.join(GENERATED_DIR, 'catalog.json'), catalog);

  // Generated image map for deterministic CloudFront URL resolution.
  const imageMapTs = buildImageMapModule(
    imageMaps.moduleImages,
    imageMaps.levelImages,
    content.fallbackModuleImage,
  );
  fs.writeFileSync(path.join(GENERATED_DIR, 'imageMap.ts'), imageMapTs, 'utf8');

  // The catalog file is the only generated file the mobile bundle imports.
  // imageMap.ts is TypeScript so it is typechecked like any other source file.

  const moduleCount = content.moduleFiles.size;
  const flashcardModuleCount = content.flashcardFiles.size;
  const mb = (bytes) => (bytes / (1024 * 1024)).toFixed(1);

  log('');
  log('Export complete.');
  log(`  content version : ${contentVersion}`);
  log(`  modules         : ${moduleCount} (${manifest.counts.lessons} lessons, ${manifest.counts.levels} levels)`);
  log(`  flashcard files : ${flashcardModuleCount} (${flashcardIndex.total} cards)`);
  log(`  content size    : ${mb(totalBytes)} MB`);
  log(`  output          : ${path.relative(REPO_ROOT, OUT_DIR)}`);
  log(`  bundled catalog : ${path.relative(REPO_ROOT, path.join(GENERATED_DIR, 'catalog.json'))}`);
  log(`  image map       : ${path.relative(REPO_ROOT, path.join(GENERATED_DIR, 'imageMap.ts'))}`);
  log(`  elapsed         : ${((Date.now() - startedAt) / 1000).toFixed(1)}s`);
  log('');
  log('Nothing was uploaded. Review the approval gate in the handoff before syncing to AWS.');
}

function buildImageMapModule(moduleImages, levelImages, fallbackModuleImage) {
  const sortedModules = Object.fromEntries(
    Object.entries(moduleImages).sort(([a], [b]) => a.localeCompare(b)),
  );
  const sortedLevels = Object.fromEntries(
    Object.entries(levelImages).sort(([a], [b]) => a.localeCompare(b)),
  );

  return `// AUTO-GENERATED by scripts/export-mobile-content.mjs
// Do not edit by hand. Regenerate with: npm run export:mobile-content
//
// Maps Polymind module/level ids to the asset filename under
// app/src/assets/ai-images/, served from CloudFront at
// \${POLYMIND_CONFIG.assetCdnBaseUrl}mobile-assets/images/<key>.

export const DEFAULT_MODULE_IMAGE_KEY = ${JSON.stringify(fallbackModuleImage)};

export const moduleImageKeys: Record<string, string> = ${JSON.stringify(
    sortedModules,
    null,
    2,
  )};

export const levelImageKeys: Record<string, string> = ${JSON.stringify(
    sortedLevels,
    null,
    2,
  )};
`;
}

main();
