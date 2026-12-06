/**
 * A second copy of the reader's data in the phone's own storage. A web view's localStorage can be emptied by the
 * system when the phone runs low on space; the stores still read and write localStorage, and this file only keeps
 * the copy fresh and puts it back when localStorage comes up empty.
 */
import { Preferences } from '@capacitor/preferences';
import { KEYS } from '@/state/keys';

const PREFIX = 'gyanmarg-';
let last = '';

const ownKeys = (): string[] => Object.keys(localStorage).filter((k) => k.startsWith(PREFIX));

async function copyOut(): Promise<void> {
  const keys = ownKeys();
  const stamp = keys.map((k) => `${k}:${localStorage.getItem(k)?.length ?? 0}:${localStorage.getItem(k)?.slice(-64)}`).join('|');
  if (stamp === last) return;
  last = stamp;
  await Promise.all(keys.map((key) => Preferences.set({ key, value: localStorage.getItem(key) ?? '' })));
}

/** Puts the copy back when the stores' own keys are gone. Returns true when it restored anything. */
async function restore(): Promise<boolean> {
  if (localStorage.getItem(KEYS.progress) !== null || localStorage.getItem(KEYS.prefs) !== null) return false;
  const { keys } = await Preferences.keys();
  const saved = keys.filter((k) => k.startsWith(PREFIX));
  if (!saved.includes(KEYS.progress) && !saved.includes(KEYS.prefs)) return false;
  for (const key of saved) {
    const { value } = await Preferences.get({ key });
    if (value !== null) localStorage.setItem(key, value);
  }
  return true;
}

export async function keepNativeCopy(): Promise<void> {
  try {
    // The stores have already read an empty localStorage by now, so a restore needs one reload to take effect.
    if (await restore()) return location.reload();
  } catch {
    /* no copy to restore */
  }
  const save = () => void copyOut().catch(() => {});
  document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && save());
  window.addEventListener('pagehide', save);
  setInterval(save, 30_000);
}
