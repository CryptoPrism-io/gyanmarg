#!/usr/bin/env node
/**
 * Verify the exported mobile content payload without touching AWS.
 *
 * Checks:
 *   - manifest SHA-256 + byte sizes match every emitted file
 *   - catalog/module/flashcard JSON shape
 *   - every module imageKey and level imageKey exists on disk
 *   - lesson counts, quiz shapes, and duplicate ids
 *   - bundled mobile catalog matches the CDN catalog
 *
 * Usage: node scripts/verify-mobile-content.mjs
 */

import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const CONTENT_DIR = path.join(REPO_ROOT, 'mobile-content', 'v1');
const ASSETS_DIR = path.join(REPO_ROOT, 'app', 'src', 'assets', 'ai-images');
const BUNDLED_CATALOG = path.join(
  REPO_ROOT,
  'mobile',
  'src',
  'services',
  'content',
  'generated',
  'catalog.json',
);

const errors = [];
const warnings = [];

function error(message) {
  errors.push(message);
}

function warn(message) {
  warnings.push(message);
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function sha256(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

function assetExists(key) {
  return fs.existsSync(path.join(ASSETS_DIR, key));
}

function main() {
  if (!fs.existsSync(path.join(CONTENT_DIR, 'manifest.json'))) {
    console.error('Missing mobile-content/v1/manifest.json. Run "npm run export:mobile-content".');
    process.exit(1);
  }

  const manifest = readJson(path.join(CONTENT_DIR, 'manifest.json'));
  const catalog = readJson(path.join(CONTENT_DIR, 'catalog.json'));

  // 1. Manifest hashes.
  for (const [rel, meta] of Object.entries(manifest.files)) {
    const file = path.join(CONTENT_DIR, rel);
    if (!fs.existsSync(file)) {
      error(`Manifest references missing file: ${rel}`);
      continue;
    }
    const buffer = fs.readFileSync(file);
    if (buffer.byteLength !== meta.bytes) {
      error(`Byte size mismatch for ${rel}: manifest ${meta.bytes}, actual ${buffer.byteLength}`);
    }
    if (sha256(buffer) !== meta.sha256) {
      error(`SHA-256 mismatch for ${rel}`);
    }
  }

  // 2. Catalog shape.
  if (catalog.schemaVersion !== 1) error('Catalog schemaVersion is not 1.');
  if (!Array.isArray(catalog.categories) || catalog.categories.length === 0) {
    error('Catalog has no categories.');
  }
  if (!Array.isArray(catalog.modules) || catalog.modules.length === 0) {
    error('Catalog has no modules.');
  }
  if (catalog.contentVersion !== manifest.contentVersion) {
    error('Catalog and manifest contentVersion differ.');
  }

  const moduleIds = new Set();
  for (const module of catalog.modules) {
    if (moduleIds.has(module.id)) error(`Duplicate catalog module id: ${module.id}`);
    moduleIds.add(module.id);
    if (!assetExists(module.imageKey)) {
      error(`Missing module image for ${module.id}: ${module.imageKey}`);
    }
  }

  // 3. Bundled catalog.
  if (!fs.existsSync(BUNDLED_CATALOG)) {
    error('Bundled catalog is missing.');
  } else {
    const bundled = readJson(BUNDLED_CATALOG);
    if (bundled.contentVersion !== catalog.contentVersion) {
      error('Bundled catalog contentVersion differs from CDN catalog.');
    }
    if (bundled.modules.length !== catalog.modules.length) {
      error('Bundled catalog module count differs from CDN catalog.');
    }
  }

  // 4. Module payloads.
  let totalLevels = 0;
  let totalLessons = 0;
  let totalQuizzes = 0;
  const globalLessonIds = new Set();

  for (const catalogModule of catalog.modules) {
    if (!catalogModule.isAvailable) continue;

    const file = path.join(CONTENT_DIR, 'modules', `${catalogModule.id}.json`);
    if (!fs.existsSync(file)) {
      error(`Available module has no payload: ${catalogModule.id}`);
      continue;
    }

    const module = readJson(file);
    if (module.id !== catalogModule.id) error(`Module id mismatch in ${catalogModule.id}.json`);
    if (!Array.isArray(module.levels)) {
      error(`Module ${module.id} has no levels array.`);
      continue;
    }

    if (module.levels.length !== catalogModule.levelCount) {
      error(
        `Level count mismatch for ${module.id}: catalog ${catalogModule.levelCount}, payload ${module.levels.length}`,
      );
    }

    let lessonCount = 0;
    for (const level of module.levels) {
      totalLevels += 1;
      if (!level.id || !level.title) error(`Module ${module.id} has a level without id/title.`);
      if (!level.imageKey || !assetExists(level.imageKey)) {
        error(`Missing level image for ${level.id}: ${level.imageKey}`);
      }
      if (!Array.isArray(level.lessons)) {
        error(`Level ${level.id} has no lessons array.`);
        continue;
      }

      for (const lesson of level.lessons) {
        lessonCount += 1;
        totalLessons += 1;
        if (!lesson.id || !lesson.title) {
          error(`Level ${level.id} has a lesson without id/title.`);
          continue;
        }
        if (globalLessonIds.has(lesson.id)) {
          warn(`Duplicate lesson id across content: ${lesson.id}`);
        }
        globalLessonIds.add(lesson.id);
        if (!lesson.content || typeof lesson.content.mainContent !== 'string') {
          error(`Lesson ${lesson.id} has no content.mainContent.`);
        }
        if (lesson.content?.quiz) {
          totalQuizzes += 1;
          const quiz = lesson.content.quiz;
          if (!Array.isArray(quiz.options) || quiz.options.length < 2) {
            error(`Lesson ${lesson.id} quiz has fewer than 2 options.`);
          } else if (
            typeof quiz.correct !== 'number' ||
            quiz.correct < 0 ||
            quiz.correct >= quiz.options.length
          ) {
            error(`Lesson ${lesson.id} quiz correct index is out of range.`);
          }
        }
      }
    }

    if (lessonCount !== catalogModule.lessonCount) {
      error(
        `Lesson count mismatch for ${module.id}: catalog ${catalogModule.lessonCount}, payload ${lessonCount}`,
      );
    }
  }

  if (totalLevels !== manifest.counts.levels) {
    error(`Manifest level count ${manifest.counts.levels} != actual ${totalLevels}.`);
  }
  if (totalLessons !== manifest.counts.lessons) {
    error(`Manifest lesson count ${manifest.counts.lessons} != actual ${totalLessons}.`);
  }

  // 5. Flashcards.
  let totalFlashcards = 0;
  for (const [moduleId, count] of Object.entries(
    readJson(path.join(CONTENT_DIR, 'flashcards', 'index.json')).byModule,
  )) {
    const file = path.join(CONTENT_DIR, 'flashcards', `${moduleId}.json`);
    if (!fs.existsSync(file)) {
      error(`Flashcard index references missing file: ${moduleId}.json`);
      continue;
    }
    const cards = readJson(file);
    if (!Array.isArray(cards)) {
      error(`Flashcards for ${moduleId} are not an array.`);
      continue;
    }
    if (cards.length !== count) {
      error(`Flashcard count mismatch for ${moduleId}: index ${count}, file ${cards.length}`);
    }
    totalFlashcards += cards.length;
    for (const card of cards) {
      if (!card.id || !card.front || !card.back) {
        error(`Flashcard in ${moduleId}.json is missing id/front/back.`);
      }
    }
  }
  if (totalFlashcards !== manifest.counts.flashcards) {
    error(`Manifest flashcard count ${manifest.counts.flashcards} != actual ${totalFlashcards}.`);
  }

  // 6. Coverage warnings.
  const missingPayloads = catalog.modules
    .filter((module) => module.isAvailable)
    .filter(
      (module) =>
        !fs.existsSync(path.join(CONTENT_DIR, 'modules', `${module.id}.json`)),
    );
  if (missingPayloads.length > 0) {
    error(`Available modules missing payloads: ${missingPayloads.map((m) => m.id).join(', ')}`);
  }

  const contentBytes =
    Object.values(manifest.files).reduce((sum, file) => sum + file.bytes, 0) +
    fs.statSync(path.join(CONTENT_DIR, 'manifest.json')).size;

  console.log('');
  console.log('Mobile content verification');
  console.log('===========================');
  console.log(`Content version : ${manifest.contentVersion}`);
  console.log(`Catalog modules : ${catalog.modules.length} (${catalog.modules.filter((m) => m.isAvailable).length} available)`);
  console.log(`Levels          : ${totalLevels}`);
  console.log(`Lessons         : ${totalLessons}`);
  console.log(`Quizzes         : ${totalQuizzes}`);
  console.log(`Flashcards      : ${totalFlashcards}`);
  console.log(`Content size    : ${(contentBytes / (1024 * 1024)).toFixed(1)} MB`);
  console.log(`Manifest files  : ${Object.keys(manifest.files).length}`);

  if (warnings.length > 0) {
    console.log('');
    console.log(`Warnings (${warnings.length}):`);
    for (const message of warnings) console.log(`  - ${message}`);
  }

  if (errors.length > 0) {
    console.log('');
    console.log(`FAILED with ${errors.length} error(s):`);
    for (const message of errors) console.log(`  - ${message}`);
    process.exit(1);
  }

  console.log('');
  console.log('PASS: payload is internally consistent and every referenced image exists.');
}

main();
