// CloudFront content loader + offline cache for Polymind mobile.
//
// SECURITY NOTE: everything under mobile-content/ and mobile-assets/ is PUBLIC.
// The distribution has no trusted key group or signer, so any URL can be fetched
// by anyone. That is acceptable for the free catalog, which already ships in the
// public web bundle. Paid content MUST NOT use these paths. See
// docs/plans/todo-paid-content-protection.md before adding any premium lesson.
//
// Strategy:
//   1. Serve the tiny bundled catalog instantly on first launch.
//   2. Fetch catalog/manifest from CloudFront and cache them in AsyncStorage.
//   3. Fetch a module JSON on first open, cache it, and serve it offline later.
//   4. Deduplicate concurrent requests for the same module.
//   5. Prefetch level images with expo-image's disk cache.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { POLYMIND_CONFIG } from '@polymind/core';

import bundledCatalogJson from './generated/catalog.json';
import {
  levelImageUrl,
  moduleImageUrl,
  prefetchImages,
} from './imageResolver';
import type {
  CachedFlashcardRecord,
  CachedModuleRecord,
  ContentCacheStats,
  ContentManifest,
  FlashcardIndex,
  MobileCatalog,
  MobileModuleContent,
  SpacedRepetitionCard,
} from './types';
import { ContentError } from './types';

const CDN_BASE = POLYMIND_CONFIG.assetCdnBaseUrl.replace(/\/+$/, '');
const CONTENT_BASE = `${CDN_BASE}/mobile-content/v1`;
const CACHE_ROOT = 'polymind:content:v1';
const CATALOG_CACHE_KEY = `${CACHE_ROOT}:catalog`;
const MANIFEST_CACHE_KEY = `${CACHE_ROOT}:manifest`;
const MODULE_CACHE_PREFIX = `${CACHE_ROOT}:module:`;
const FLASHCARD_CACHE_PREFIX = `${CACHE_ROOT}:flashcards:`;
const REQUEST_TIMEOUT_MS = 8000;
const MANIFEST_REFRESH_MS = 5 * 60 * 1000;

const bundledCatalog = bundledCatalogJson as unknown as MobileCatalog;

let activeManifest: ContentManifest | null = null;
let manifestPromise: Promise<ContentManifest | null> | null = null;
let lastManifestCheckAt = 0;
let lastCatalogCheckAt = 0;

const moduleInFlight = new Map<string, Promise<MobileModuleContent>>();
const flashcardInFlight = new Map<string, Promise<SpacedRepetitionCard[]>>();

export interface GetCatalogOptions {
  forceRefresh?: boolean;
}

export interface GetModuleOptions {
  forceRefresh?: boolean;
  prefetchImages?: boolean;
}

// ---------------------------------------------------------------------------
// Fetch helper
// ---------------------------------------------------------------------------

async function fetchJson<T>(url: string, timeoutMs = REQUEST_TIMEOUT_MS): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });

    if (!response.ok) {
      throw new ContentError(
        `Content request failed with HTTP ${response.status}: ${url}`,
        'HTTP_ERROR',
        response.status,
      );
    }

    // CloudFront maps 403/404 to 200 + /index.html for the web SPA, so a missing
    // content file arrives as HTML with a success status. Reject anything that is
    // not JSON instead of handing it to response.json().
    const contentType = response.headers.get('content-type') ?? '';
    if (!contentType.includes('json')) {
      throw new ContentError(
        `Expected JSON but received "${contentType || 'unknown'}" from ${url}`,
        'INVALID_PAYLOAD',
        response.status,
      );
    }

    try {
      return (await response.json()) as T;
    } catch {
      throw new ContentError(
        `Malformed JSON from ${url}`,
        'INVALID_PAYLOAD',
        response.status,
      );
    }
  } catch (error) {
    if (error instanceof ContentError) throw error;
    const message = error instanceof Error ? error.message : String(error);
    throw new ContentError(`Content request failed: ${message}`, 'NETWORK_ERROR');
  } finally {
    clearTimeout(timeout);
  }
}

function moduleUrl(moduleId: string): string {
  return `${CONTENT_BASE}/modules/${moduleId}.json`;
}

function flashcardsUrl(moduleId: string): string {
  return `${CONTENT_BASE}/flashcards/${moduleId}.json`;
}

/**
 * Turn a failed fetch into a message a user can act on. Cache misses caused by
 * real network loss stay vague ("not available offline yet"); a bad payload or
 * an HTTP failure is reported as a download problem.
 */
function toContentError(label: string, error: unknown): ContentError {
  if (error instanceof ContentError) {
    if (error.code === 'HTTP_ERROR' || error.code === 'INVALID_PAYLOAD') {
      return new ContentError(
        `${label} could not be downloaded.`,
        error.code,
        error.status,
      );
    }
  }
  return new ContentError(`${label} is not available offline yet.`, 'OFFLINE_NO_CACHE');
}

// ---------------------------------------------------------------------------
// Manifest
// ---------------------------------------------------------------------------

export function getBundledCatalog(): MobileCatalog {
  return bundledCatalog;
}

export async function fetchManifest(options: { forceRefresh?: boolean } = {}): Promise<
  ContentManifest | null
> {
  const { forceRefresh = false } = options;

  if (!forceRefresh && activeManifest) return activeManifest;
  if (manifestPromise) return manifestPromise;

  manifestPromise = (async () => {
    try {
      const manifest = await fetchJson<ContentManifest>(
        `${CONTENT_BASE}/manifest.json`,
        5000,
      );
      activeManifest = manifest;
      lastManifestCheckAt = Date.now();
      await AsyncStorage.setItem(MANIFEST_CACHE_KEY, JSON.stringify(manifest));
      return manifest;
    } catch {
      const cached = await AsyncStorage.getItem(MANIFEST_CACHE_KEY);
      if (cached) {
        try {
          activeManifest = JSON.parse(cached) as ContentManifest;
          return activeManifest;
        } catch {
          // Corrupt cache: fall through to null.
        }
      }
      return null;
    } finally {
      manifestPromise = null;
    }
  })();

  return manifestPromise;
}

// ---------------------------------------------------------------------------
// Catalog
// ---------------------------------------------------------------------------

async function readCatalogCache(): Promise<MobileCatalog | null> {
  try {
    const raw = await AsyncStorage.getItem(CATALOG_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as MobileCatalog;
    if (!parsed || !Array.isArray(parsed.modules)) return null;
    return parsed;
  } catch {
    return null;
  }
}

async function writeCatalogCache(catalog: MobileCatalog): Promise<void> {
  try {
    await AsyncStorage.setItem(CATALOG_CACHE_KEY, JSON.stringify(catalog));
  } catch {
    // Cache writes are best-effort; the bundled catalog still works.
  }
}

export async function getCachedCatalog(): Promise<MobileCatalog> {
  return (await readCatalogCache()) ?? bundledCatalog;
}

async function refreshCatalogInBackground(cachedVersion: string): Promise<void> {
  if (Date.now() - lastCatalogCheckAt < MANIFEST_REFRESH_MS) return;
  lastCatalogCheckAt = Date.now();

  try {
    const manifest = await fetchManifest({ forceRefresh: true });
    if (!manifest || manifest.contentVersion === cachedVersion) return;
    const catalog = await fetchJson<MobileCatalog>(`${CONTENT_BASE}/catalog.json`);
    await writeCatalogCache(catalog);
  } catch {
    // Offline: keep serving the cached catalog.
  }
}

export async function getCatalog(
  options: GetCatalogOptions = {},
): Promise<MobileCatalog> {
  const { forceRefresh = false } = options;

  if (!forceRefresh) {
    const cached = await readCatalogCache();
    if (cached) {
      void refreshCatalogInBackground(cached.contentVersion);
      return cached;
    }
  }

  try {
    await fetchManifest({ forceRefresh });
    const catalog = await fetchJson<MobileCatalog>(`${CONTENT_BASE}/catalog.json`);
    await writeCatalogCache(catalog);
    return catalog;
  } catch {
    return (await readCatalogCache()) ?? bundledCatalog;
  }
}

// ---------------------------------------------------------------------------
// Module content
// ---------------------------------------------------------------------------

async function readModuleCache(moduleId: string): Promise<CachedModuleRecord | null> {
  try {
    const raw = await AsyncStorage.getItem(MODULE_CACHE_PREFIX + moduleId);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedModuleRecord;
    if (!parsed?.data || !Array.isArray(parsed.data.levels)) return null;
    return parsed;
  } catch {
    return null;
  }
}

async function writeModuleCache(
  moduleId: string,
  contentVersion: string,
  data: MobileModuleContent,
): Promise<void> {
  const record: CachedModuleRecord = {
    contentVersion,
    savedAt: new Date().toISOString(),
    data,
  };
  try {
    await AsyncStorage.setItem(MODULE_CACHE_PREFIX + moduleId, JSON.stringify(record));
  } catch {
    // Large modules can fail on constrained devices; keep the in-memory copy.
  }
}

export async function getCachedModule(
  moduleId: string,
): Promise<MobileModuleContent | null> {
  const cached = await readModuleCache(moduleId);
  return cached?.data ?? null;
}

export async function isModuleCached(moduleId: string): Promise<boolean> {
  return (await readModuleCache(moduleId)) !== null;
}

export async function prefetchModuleImages(
  module: MobileModuleContent,
): Promise<boolean> {
  const urls = [
    moduleImageUrl(module.id, module.imageKey),
    ...module.levels.map((level) =>
      levelImageUrl(level.id, module.id, level.imageKey),
    ),
  ];
  return prefetchImages(urls);
}

async function refreshModuleInBackground(
  moduleId: string,
  cachedVersion: string,
): Promise<void> {
  if (Date.now() - lastManifestCheckAt < MANIFEST_REFRESH_MS) return;

  try {
    const manifest = await fetchManifest({ forceRefresh: true });
    if (!manifest || manifest.contentVersion === cachedVersion) return;
    const data = await fetchJson<MobileModuleContent>(moduleUrl(moduleId));
    await writeModuleCache(moduleId, manifest.contentVersion, data);
  } catch {
    // Offline: keep serving the cached module.
  }
}

function loadModuleFromNetwork(
  moduleId: string,
  shouldPrefetchImages: boolean,
): Promise<MobileModuleContent> {
  const existing = moduleInFlight.get(moduleId);
  if (existing) return existing;

  const promise = (async () => {
    const manifestRequest = fetchManifest();

    try {
      const data = await fetchJson<MobileModuleContent>(moduleUrl(moduleId));
      const manifest = await manifestRequest;
      await writeModuleCache(
        moduleId,
        manifest?.contentVersion ?? 'unknown',
        data,
      );
      if (shouldPrefetchImages) {
        void prefetchModuleImages(data);
      }
      return data;
    } catch (error) {
      const cached = await readModuleCache(moduleId);
      if (cached) return cached.data;

      throw toContentError(`Module "${moduleId}"`, error);
    } finally {
      moduleInFlight.delete(moduleId);
    }
  })();

  moduleInFlight.set(moduleId, promise);
  return promise;
}

export async function getModule(
  moduleId: string,
  options: GetModuleOptions = {},
): Promise<MobileModuleContent> {
  const { forceRefresh = false, prefetchImages: shouldPrefetchImages = true } =
    options;

  if (!forceRefresh) {
    const cached = await readModuleCache(moduleId);
    if (cached) {
      if (!activeManifest) {
        void refreshModuleInBackground(moduleId, cached.contentVersion);
        if (shouldPrefetchImages) void prefetchModuleImages(cached.data);
        return cached.data;
      }
      if (activeManifest.contentVersion === cached.contentVersion) {
        if (shouldPrefetchImages) void prefetchModuleImages(cached.data);
        return cached.data;
      }
    }
  }

  return loadModuleFromNetwork(moduleId, shouldPrefetchImages);
}

export async function prefetchModule(
  moduleId: string,
): Promise<MobileModuleContent> {
  const module = await getModule(moduleId, { prefetchImages: true });
  await prefetchModuleImages(module);
  return module;
}

// ---------------------------------------------------------------------------
// Flashcards
// ---------------------------------------------------------------------------

async function readFlashcardCache(
  moduleId: string,
): Promise<CachedFlashcardRecord | null> {
  try {
    const raw = await AsyncStorage.getItem(FLASHCARD_CACHE_PREFIX + moduleId);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedFlashcardRecord;
    if (!parsed || !Array.isArray(parsed.data)) return null;
    return parsed;
  } catch {
    return null;
  }
}

async function writeFlashcardCache(
  moduleId: string,
  contentVersion: string,
  data: SpacedRepetitionCard[],
): Promise<void> {
  const record: CachedFlashcardRecord = {
    contentVersion,
    savedAt: new Date().toISOString(),
    data,
  };
  try {
    await AsyncStorage.setItem(
      FLASHCARD_CACHE_PREFIX + moduleId,
      JSON.stringify(record),
    );
  } catch {
    // Best-effort cache.
  }
}

export async function getFlashcards(
  moduleId: string,
  options: { forceRefresh?: boolean } = {},
): Promise<SpacedRepetitionCard[]> {
  const { forceRefresh = false } = options;

  if (!forceRefresh) {
    const cached = await readFlashcardCache(moduleId);
    if (cached) return cached.data;
  }

  const existing = flashcardInFlight.get(moduleId);
  if (existing) return existing;

  const promise = (async () => {
    const manifestRequest = fetchManifest();
    try {
      const data = await fetchJson<SpacedRepetitionCard[]>(
        flashcardsUrl(moduleId),
      );
      const manifest = await manifestRequest;
      await writeFlashcardCache(moduleId, manifest?.contentVersion ?? 'unknown', data);
      return data;
    } catch (error) {
      const cached = await readFlashcardCache(moduleId);
      if (cached) return cached.data;
      throw toContentError(`Flashcards for "${moduleId}"`, error);
    } finally {
      flashcardInFlight.delete(moduleId);
    }
  })();

  flashcardInFlight.set(moduleId, promise);
  return promise;
}

export async function getFlashcardIndex(): Promise<FlashcardIndex | null> {
  try {
    return await fetchJson<FlashcardIndex>(`${CONTENT_BASE}/flashcards/index.json`);
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Cache management
// ---------------------------------------------------------------------------

export async function getContentCacheStats(): Promise<ContentCacheStats> {
  const keys = await AsyncStorage.getAllKeys();
  const contentKeys = keys.filter((key) => key.startsWith(CACHE_ROOT));
  const pairs = await AsyncStorage.multiGet(contentKeys);

  let bytes = 0;
  for (const [, value] of pairs) {
    if (value) bytes += value.length;
  }

  return {
    catalogCached: contentKeys.includes(CATALOG_CACHE_KEY),
    moduleCount: contentKeys.filter((key) => key.startsWith(MODULE_CACHE_PREFIX))
      .length,
    flashcardModuleCount: contentKeys.filter((key) =>
      key.startsWith(FLASHCARD_CACHE_PREFIX),
    ).length,
    bytes,
  };
}

export async function clearContentCache(): Promise<void> {
  const keys = await AsyncStorage.getAllKeys();
  const contentKeys = keys.filter((key) => key.startsWith(CACHE_ROOT));
  if (contentKeys.length > 0) {
    await AsyncStorage.multiRemove(contentKeys);
  }
  activeManifest = null;
  lastManifestCheckAt = 0;
  lastCatalogCheckAt = 0;
}
