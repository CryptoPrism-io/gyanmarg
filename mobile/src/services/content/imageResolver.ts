// CloudFront image resolver for Polymind mobile.
//
// Replaces the web app's static `import ... from '@/assets/...'` calls in
// app/src/lib/moduleImages.ts. Filenames are captured at export time in
// generated/imageMap.ts, because ids and asset filenames do not always match
// (for example `ai-ml` -> `module-ai-machine-learning.webp`).

import { POLYMIND_CONFIG } from '@polymind/core';
import { Image } from 'expo-image';

import {
  DEFAULT_MODULE_IMAGE_KEY,
  levelImageKeys,
  moduleImageKeys,
} from './generated/imageMap';

const CDN_BASE = POLYMIND_CONFIG.assetCdnBaseUrl.replace(/\/+$/, '');
const IMAGE_PREFIX = 'mobile-assets/images';

/** Neutral dark placeholder used until a real image resolves. */
export const IMAGE_BLURHASH =
  'L5H2EC=PM+yV0g-mq.wG9c010J}I';

export function getModuleImageKey(moduleId: string, imageKey?: string | null): string {
  if (imageKey) return imageKey;
  return moduleImageKeys[moduleId] ?? DEFAULT_MODULE_IMAGE_KEY;
}

export function getLevelImageKey(
  levelId: string,
  moduleId?: string,
  imageKey?: string | null,
): string {
  if (imageKey) return imageKey;
  return (
    levelImageKeys[levelId] ??
    (moduleId ? moduleImageKeys[moduleId] : undefined) ??
    DEFAULT_MODULE_IMAGE_KEY
  );
}

export function imageUrlFromKey(key: string): string {
  const normalized = key.replace(/^\/+/, '');
  return `${CDN_BASE}/${IMAGE_PREFIX}/${normalized}`;
}

export function moduleImageUrl(moduleId: string, imageKey?: string | null): string {
  return imageUrlFromKey(getModuleImageKey(moduleId, imageKey));
}

export function levelImageUrl(
  levelId: string,
  moduleId?: string,
  imageKey?: string | null,
): string {
  return imageUrlFromKey(getLevelImageKey(levelId, moduleId, imageKey));
}

export function moduleImageSource(moduleId: string, imageKey?: string | null) {
  const key = getModuleImageKey(moduleId, imageKey);
  return {
    uri: imageUrlFromKey(key),
    cacheKey: `polymind-image:${key}`,
    blurhash: IMAGE_BLURHASH,
  };
}

export function levelImageSource(
  levelId: string,
  moduleId?: string,
  imageKey?: string | null,
) {
  const key = getLevelImageKey(levelId, moduleId, imageKey);
  return {
    uri: imageUrlFromKey(key),
    cacheKey: `polymind-image:${key}`,
    blurhash: IMAGE_BLURHASH,
  };
}

/**
 * Warm expo-image's disk cache. Failures are non-fatal: a module still works
 * offline once its JSON is cached, and images re-download when online.
 */
export async function prefetchImages(urls: string[]): Promise<boolean> {
  const unique = [...new Set(urls.filter(Boolean))];
  if (unique.length === 0) return true;
  try {
    return await Image.prefetch(unique, 'disk');
  } catch {
    return false;
  }
}
