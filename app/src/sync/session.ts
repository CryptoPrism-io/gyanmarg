/**
 * Sign-in and sync status, readable by the UI without loading Firebase.
 * The engine (Firebase, network) loads only for a device that signed in, or when Settings asks for it.
 */
import { isNative } from '@/native/platform';
import { useSyncExternalStore } from 'react';
import { KEYS } from '@/state/keys';

export interface SessionUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
}

export interface Session {
  /** False until the engine has loaded and Firebase has reported who is signed in. */
  ready: boolean;
  user: SessionUser | null;
  status: 'idle' | 'syncing' | 'error';
  error: string | null;
  lastSyncAt: string | null;
}

const env = import.meta.env;
/** In the store app sign-in also needs its own switch, so a stray env file cannot turn accounts on in a release. */
export const isSyncConfigured =
  Boolean(env.VITE_FIREBASE_API_KEY && env.VITE_FIREBASE_AUTH_DOMAIN && env.VITE_FIREBASE_PROJECT_ID && env.VITE_FIREBASE_APP_ID && env.VITE_POLYMIND_API_URL) &&
  (!isNative || env.VITE_NATIVE_SIGNIN === '1');

let session: Session = { ready: false, user: null, status: 'idle', error: null, lastSyncAt: null };
const listeners = new Set<() => void>();

export function setSession(patch: Partial<Session>): void {
  session = { ...session, ...patch };
  listeners.forEach((notify) => notify());
}

export const getSession = (): Session => session;

export function useSession(): Session {
  return useSyncExternalStore(
    (notify) => {
      listeners.add(notify);
      return () => listeners.delete(notify);
    },
    getSession,
    getSession,
  );
}

let engine: Promise<typeof import('./engine')> | null = null;

/** Loads Firebase and starts listening for the signed-in user. Safe to call many times. */
export function loadSync(): Promise<typeof import('./engine')> {
  engine ??= import('./engine').then((m) => {
    m.start();
    return m;
  });
  engine.catch(() => {
    engine = null;
  });
  return engine;
}

/** At boot: load the sync engine only on a device that has signed in before. */
export async function resumeSync(): Promise<void> {
  if (!isSyncConfigured) return;
  let flag: string | null = null;
  try {
    flag = localStorage.getItem(KEYS.sync);
  } catch {
    return;
  }
  if (flag === 'off') return;
  if (flag !== 'on') {
    // Devices that signed in on an older version have no flag yet; Firebase's own database tells them apart.
    const databases = await indexedDB.databases?.().catch(() => []);
    if (!databases?.some((db) => db.name === 'firebaseLocalStorageDb')) return;
  }
  await loadSync().catch(() => {});
}
