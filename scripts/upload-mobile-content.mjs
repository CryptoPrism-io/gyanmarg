#!/usr/bin/env node
/**
 * Approval-gated upload for Polymind mobile content + images.
 *
 * Owner: Opencode
 * Spec: docs/plans/handoff-opencode-content-cloudfront.md
 *
 * Default is a DRY RUN. Nothing touches AWS unless you pass --execute and type
 * the confirmation phrase.
 *
 *   node scripts/upload-mobile-content.mjs
 *   node scripts/upload-mobile-content.mjs --execute
 *   node scripts/upload-mobile-content.mjs --execute --invalidate
 *
 * Rules enforced here:
 *   - additive sync only (no --delete)
 *   - never touches existing web paths outside mobile-content/ and mobile-assets/
 *   - CloudFront invalidation is opt-in (--invalidate) and still confirmed
 *
 * SECURITY NOTE: these prefixes are public and unauthenticated. Never sync paid
 * content here. See docs/plans/todo-paid-content-protection.md.
 */

import { spawnSync } from 'node:child_process';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');

const BUCKET = 'gyanmarg-prod';
const DISTRIBUTION_ID = 'E1XLQPBNNEVOB8';
const CONTENT_DIR = path.join(REPO_ROOT, 'mobile-content', 'v1');
const MODULE_IMAGES_DIR = path.join(REPO_ROOT, 'app', 'src', 'assets', 'ai-images', 'modules');
const LEVEL_IMAGES_DIR = path.join(REPO_ROOT, 'app', 'src', 'assets', 'ai-images', 'levels');

const CONTENT_PREFIX = `s3://${BUCKET}/mobile-content/v1`;
const MODULE_IMAGES_PREFIX = `s3://${BUCKET}/mobile-assets/images/modules`;
const LEVEL_IMAGES_PREFIX = `s3://${BUCKET}/mobile-assets/images/levels`;

const EXECUTE = process.argv.includes('--execute');
const INVALIDATE = process.argv.includes('--invalidate');

function formatMb(bytes) {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function directoryStats(dir) {
  if (!fs.existsSync(dir)) return { count: 0, bytes: 0 };
  let count = 0;
  let bytes = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const nested = directoryStats(full);
      count += nested.count;
      bytes += nested.bytes;
    } else {
      count += 1;
      bytes += fs.statSync(full).size;
    }
  }
  return { count, bytes };
}

function readManifest() {
  const manifestPath = path.join(CONTENT_DIR, 'manifest.json');
  if (!fs.existsSync(manifestPath)) {
    console.error(
      'Missing mobile-content/v1/manifest.json. Run "npm run export:mobile-content" first.',
    );
    process.exit(1);
  }
  return JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
}

function buildCommands() {
  return [
    {
      label: 'Module images',
      args: [
        's3',
        'sync',
        MODULE_IMAGES_DIR,
        MODULE_IMAGES_PREFIX,
        '--cache-control',
        'public,max-age=604800',
        '--exclude',
        '*.DS_Store',
      ],
    },
    {
      label: 'Level images',
      args: [
        's3',
        'sync',
        LEVEL_IMAGES_DIR,
        LEVEL_IMAGES_PREFIX,
        '--cache-control',
        'public,max-age=604800',
        '--exclude',
        '*.DS_Store',
      ],
    },
    {
      label: 'Content JSON',
      args: [
        's3',
        'sync',
        CONTENT_DIR,
        CONTENT_PREFIX,
        '--cache-control',
        'public,max-age=300',
        '--exclude',
        '*.DS_Store',
      ],
    },
  ];
}

function printPlan(manifest, images) {
  const contentBytes =
    Object.values(manifest.files).reduce((sum, file) => sum + file.bytes, 0) +
    fs.statSync(path.join(CONTENT_DIR, 'manifest.json')).size;
  const contentCount = Object.keys(manifest.files).length + 1;
  const imageCount = images.modules.count + images.levels.count;
  const imageBytes = images.modules.bytes + images.levels.bytes;

  console.log('');
  console.log('Polymind mobile content upload plan');
  console.log('===================================');
  console.log(`AWS identity target : arn:aws:iam::405633560616:user/pranav (account 405633560616)`);
  console.log(`Region              : us-east-1`);
  console.log(`Content version     : ${manifest.contentVersion}`);
  console.log(`Content             : ${contentCount} files, ${formatMb(contentBytes)}`);
  console.log(`Images              : ${imageCount} files, ${formatMb(imageBytes)}`);
  console.log(`TOTAL               : ${contentCount + imageCount} files, ${formatMb(contentBytes + imageBytes)}`);
  console.log('');
  console.log('S3 prefixes (new mobile-only paths):');
  console.log(`  ${MODULE_IMAGES_PREFIX}/`);
  console.log(`  ${LEVEL_IMAGES_PREFIX}/`);
  console.log(`  ${CONTENT_PREFIX}/`);
  console.log('');
  console.log('Commands (additive; NO --delete):');

  for (const command of buildCommands()) {
    console.log('');
    console.log(`# ${command.label}`);
    console.log(`aws ${command.args.map(quoteArg).join(' ')}`);
  }

  console.log('');
  console.log('# Optional: invalidate CloudFront after content changes (production-affecting)');
  console.log(
    `aws cloudfront create-invalidation --distribution-id ${DISTRIBUTION_ID} --paths "/mobile-content/v1/*" "/mobile-assets/images/*"`,
  );
  console.log('');
  console.log('Nothing has been uploaded.');
}

function quoteArg(value) {
  return /[\s*]/.test(value) ? `"${value}"` : value;
}

async function confirm(phrase) {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    const answer = await rl.question(`Type ${phrase} to continue: `);
    return answer.trim() === phrase;
  } finally {
    rl.close();
  }
}

function runAws(args) {
  const result = spawnSync('aws', args, { stdio: 'inherit' });
  if (result.error) {
    throw new Error(`Failed to run aws CLI: ${result.error.message}`);
  }
  if (result.status !== 0) {
    throw new Error(`aws ${args.slice(0, 3).join(' ')} exited with code ${result.status}`);
  }
}

function verifyIdentity() {
  const result = spawnSync('aws', ['sts', 'get-caller-identity', '--output', 'json'], {
    encoding: 'utf8',
  });
  if (result.status !== 0) {
    throw new Error(
      'Could not verify AWS identity. Run "aws login" (or configure credentials) first.',
    );
  }
  console.log('AWS caller identity:');
  console.log(result.stdout.trim());
}

async function main() {
  const manifest = readManifest();
  const images = {
    modules: directoryStats(MODULE_IMAGES_DIR),
    levels: directoryStats(LEVEL_IMAGES_DIR),
  };

  printPlan(manifest, images);

  if (!EXECUTE) {
    console.log('');
    console.log('Dry run only. Re-run with --execute after pranav approves the plan.');
    return;
  }

  console.log('');
  console.log('EXECUTE MODE REQUESTED.');
  const approved = await confirm('UPLOAD');
  if (!approved) {
    console.log('Not approved. Nothing was uploaded.');
    return;
  }

  verifyIdentity();

  for (const command of buildCommands()) {
    console.log('');
    console.log(`Uploading: ${command.label}`);
    runAws(command.args);
  }

  console.log('');
  console.log('Upload complete.');

  if (INVALIDATE) {
    console.log('');
    console.log('Invalidation requested.');
    const invalidateApproved = await confirm('INVALIDATE');
    if (!invalidateApproved) {
      console.log('Invalidation skipped.');
      return;
    }
    runAws([
      'cloudfront',
      'create-invalidation',
      '--distribution-id',
      DISTRIBUTION_ID,
      '--paths',
      '/mobile-content/v1/*',
      '/mobile-assets/images/*',
    ]);
    console.log('Invalidation created.');
  } else {
    console.log(
      'CloudFront invalidation not requested. Content uses max-age=300, so updates propagate within ~5 minutes.',
    );
  }
}

main().catch((error) => {
  console.error('');
  console.error('Upload failed:', error.message);
  process.exit(1);
});
