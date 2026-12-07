/**
 * A second copy of the reader's data in the phone's own storage. A web view's localStorage can be emptied by the
 * system when the phone runs low on space; the stores still read and write localStorage, and this file only keeps
 * the copy fresh and puts it back when localStorage comes up empty.
 */
import { Preferences } from '@capacitor/preferences';
import { KEYS } from '@/state/keys';

/** The stores' keys, and the Listen voice the reader picked (reader/voices.ts). */
const mine = (key: string): boolean => key.startsWith('gyanmarg-') || key === 'polymind-voice';

/** What the copy holds, so only keys that changed are written again. */
const written = new Map<string, string>();

async function copyOut(): Promise<void> {
  for (const key of Object.keys(localStorage).filter(mine)) {
    const value = localStorage.getItem(key) ?? '';
    if (written.get(key) === value) continue;
    await Preferences.set({ key, value });
    written.set(key, value);
  }
}

/** Puts the copy back when the stores' own keys are gone. Returns true when it restored anything. */
async function restore(): Promise<boolean> {
  if (localStorage.getItem(KEYS.progress) !== null || localStorage.getItem(KEYS.prefs) !== null) return false;
  const saved = (await Preferences.keys()).keys.filter(mine);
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
    // A restore that failed part-way must not be followed by saving: that would replace the good copy with
    // whatever this half-empty session holds. The next launch tries again.
    return;
  }
  // The reader writes its last visit on these same events (reader/useReadingLog.ts), so the copy waits a tick.
  const save = () => setTimeout(() => void copyOut().catch(() => {}), 0);
  document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && save());
  window.addEventListener('pagehide', save);
  setInterval(save, 30_000);
}
