// The core set the loader waits for: the titles index, the screen being opened, the Library's first
// covers, and the module the reader will most likely open. Everything else is background.ts's job.
// Only dynamic imports here, so the entry chunk stays vendor-only (scripts/check-entry-chunk.mjs).
import { KEYS } from '@/state/keys';
import { markCoreReady, setCoreProgress } from './loader';

/** Library tiles visible without scrolling: two rows of four on desktop, four rows of two on a phone. */
export const FIRST_SCREEN_COVERS = 8;

export interface BootHints {
  /** The module in the URL (/m/:id...), else the last-read module. */
  focusModule: string | null;
  lastReadModule: string | null;
  quizzes: boolean;
}

function readPersisted(key: string): Record<string, unknown> | null {
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : null;
    return parsed && typeof parsed === 'object' && parsed.state && typeof parsed.state === 'object' ? parsed.state : null;
  } catch {
    return null;
  }
}

/** Reads the persisted Zustand stores directly: the stores themselves live in lazy chunks. */
export function readBootHints(pathname = location.pathname): BootHints {
  const progress = readPersisted(KEYS.progress);
  const prefs = readPersisted(KEYS.prefs);
  const lastRead = progress?.lastRead as { moduleId?: unknown } | undefined;
  const lastReadModule = typeof lastRead?.moduleId === 'string' ? lastRead.moduleId : null;
  const routeModule = /^\/m\/([^/]+)/.exec(pathname)?.[1] ?? null;
  const reader = prefs?.reader as { quizzes?: unknown } | undefined;
  return { focusModule: routeModule ? decodeURIComponent(routeModule) : lastReadModule, lastReadModule, quizzes: reader?.quizzes === true };
}

export function preloadImage(url: string): Promise<void> {
  const img = new Image();
  img.decoding = 'async';
  img.src = url;
  return img.decode().catch(() => {});
}

function routeChunk(pathname: string): Promise<unknown> | null {
  if (pathname === '/') return import('@/screens/Library');
  if (/^\/m\/[^/]+\/[^/]+/.test(pathname)) return import('@/screens/Reader');
  if (/^\/m\/[^/]+\/?$/.test(pathname)) return import('@/screens/Module');
  return null;
}

/** Loads the core set, reporting each finished piece to the loader. Never rejects; failures count as done. */
export async function loadCore(hints: BootHints, pathname = location.pathname): Promise<void> {
  const expected = 2 + FIRST_SCREEN_COVERS + (hints.focusModule ? 2 : 0);
  let done = 0;
  const pending: Promise<unknown>[] = [];
  const track = (p: Promise<unknown>) => {
    const settled = p.catch(() => {}).then(() => setCoreProgress(++done, expected));
    pending.push(settled);
    return settled;
  };

  track(routeChunk(pathname) ?? Promise.resolve());

  // catalog brings the titles index with it.
  const lookups = Promise.all([import('@/lib/catalog'), import('@/lib/moduleImages')]);
  await track(
    lookups.then(([catalog, images]) => {
      const covers = catalog.shelves
        .flatMap((s) => s.modules.map((m) => m.id))
        .filter(catalog.isReadable)
        .slice(0, FIRST_SCREEN_COVERS);
      for (const id of covers) track(preloadImage(images.getModuleImage(id)));
      const focus = hints.focusModule;
      if (focus && catalog.isReadable(focus)) {
        track(import('@/data/pathway-loader').then((l) => l.loadPathway(focus)));
        track(preloadImage(images.getModuleImage(focus)));
      }
    }),
  );

  // `pending` grows while the lookups resolve, so wait until it stops growing.
  for (let seen = 0; seen < pending.length; ) {
    seen = pending.length;
    await Promise.all(pending);
  }
  markCoreReady();
}
