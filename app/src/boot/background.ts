// Runs once the loader has closed. Registers the service worker, warms every Library cover in this
// page, then asks the worker to download and cache the rest of the build for offline reading.
// Lesson chunks are never executed here: the worker only stores them (public/sw.js, 'download').
import { Capacitor } from '@capacitor/core';
import { isReadable, shelves } from '@/lib/catalog';
import { coverPlate } from '@/lib/plates';

type NetworkInformation = { saveData?: boolean; effectiveType?: string };

export function networkTooCostly(): boolean {
  const c = (navigator as Navigator & { connection?: NetworkInformation }).connection;
  return Boolean(c?.saveData) || c?.effectiveType === '2g' || c?.effectiveType === 'slow-2g';
}

function warmCovers() {
  const theme = document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
  const ids = [...new Set(shelves.flatMap((s) => s.modules.map((m) => m.id)))].filter(isReadable);
  for (const id of ids) {
    const img = new Image();
    img.fetchPriority = 'low';
    img.decoding = 'async';
    img.src = coverPlate(id, theme);
  }
}

export async function startBackground({ quizzes }: { quizzes: boolean }): Promise<void> {
  if (Capacitor.isNativePlatform()) return;
  if (!('serviceWorker' in navigator)) return;
  const registration = await navigator.serviceWorker.register('/sw.js').catch(() => null);
  if (!registration) return;
  setInterval(() => registration.update().catch(() => {}), 60 * 60 * 1000);
  if (networkTooCostly()) return;
  warmCovers();
  const ready = await navigator.serviceWorker.ready;
  ready.active?.postMessage({ type: 'download', quizzes });
}
