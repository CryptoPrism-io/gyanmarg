/**
 * Who is signed in, for the League tab. Real builds read the sync session (Firebase loads only when the tab opens).
 *
 * Test seam: a build without sign-in configured (no VITE_FIREBASE_* and VITE_POLYMIND_API_URL, like a local
 * `vite build`) has no way to sign in at all, so it reads `window.__polymindLeagueTest` instead. A configured build
 * never reads it, so production behaviour is unchanged; and the server checks every token anyway.
 */
import { useEffect, useReducer, useState } from 'react';
import { isSyncConfigured, loadSync, useSession, type SessionUser } from '@/sync/session';

export interface LeagueTestSeam {
  /** The signed-in reader, or null for signed out. */
  user: SessionUser | null;
  /** Who Sign in signs in as. */
  signInAs?: SessionUser;
  token?: string;
  /** Counts the syncs a join asked for. */
  syncs?: number;
}

declare global {
  interface Window {
    __polymindLeagueTest?: LeagueTestSeam;
  }
}

export const testSeam = (): LeagueTestSeam | undefined => (isSyncConfigured ? undefined : window.__polymindLeagueTest);

export type LeagueSession =
  | { state: 'unavailable' }
  | { state: 'loading' }
  | { state: 'failed'; retry: () => void }
  | { state: 'out'; signIn: () => Promise<void>; error: string | null }
  | { state: 'in'; user: SessionUser };

export function useLeagueSession(): LeagueSession {
  const session = useSession();
  const seam = testSeam();
  const [, rerender] = useReducer((n: number) => n + 1, 0);
  const [engine, setEngine] = useState<'loading' | 'ok' | 'failed'>('loading');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!isSyncConfigured) return;
    let live = true;
    loadSync().then(
      () => live && setEngine('ok'),
      () => live && setEngine('failed'),
    );
    return () => {
      live = false;
    };
  }, [attempt]);

  if (seam) {
    if (seam.user) return { state: 'in', user: seam.user };
    return {
      state: 'out',
      error: null,
      signIn: async () => {
        seam.user = seam.signInAs ?? null;
        rerender();
      },
    };
  }
  if (!isSyncConfigured) return { state: 'unavailable' };
  if (engine === 'failed') {
    const retry = () => {
      setEngine('loading');
      setAttempt((n) => n + 1);
    };
    return { state: 'failed', retry };
  }
  if (!session.ready) return { state: 'loading' };
  if (session.user) return { state: 'in', user: session.user };
  return {
    state: 'out',
    error: session.status === 'error' ? session.error : null,
    signIn: async () => {
      const m = await loadSync();
      await m.signIn();
    },
  };
}

/** After joining, push this device's reading log so the server can count this week's lessons. */
export async function syncReadingLog(): Promise<void> {
  const seam = testSeam();
  if (seam) {
    seam.syncs = (seam.syncs ?? 0) + 1;
    return;
  }
  const m = await loadSync();
  await m.syncNow();
}

/** The Firebase ID token every league request carries, or null when nobody is signed in. */
export async function idToken(): Promise<string | null> {
  const seam = testSeam();
  if (seam) return seam.user ? (seam.token ?? 'test-token') : null;
  const { getFirebaseAuth } = await import('@/sync/firebase');
  const user = getFirebaseAuth().currentUser;
  return user ? user.getIdToken() : null;
}
