/**
 * Sign-in and sync actions for the top bar's account button and the Settings account card.
 * Firebase loads on `warm` (pointer or focus near a sign-in button) or on the first action, never before.
 *
 * Test seam: a build without sign-in configured reads `window.__polymindLeagueTest` (see `league/session.ts`) when
 * asked to (`seam: true`), so the smoke test can show the Settings account card. A configured build never reads it.
 */
import { useReducer, useRef, useState } from 'react';
import { KEYS } from '@/state/keys';
import type { SignInProvider } from './nativeSignIn';
import { isSyncConfigured, loadSync, useSession, type SessionUser } from './session';

type Engine = Awaited<ReturnType<typeof loadSync>>;

/** A device that signed in before shows the account while Firebase reports back, not a "Sign in" that flips. */
export const signedInBefore = (): boolean => {
  try {
    return localStorage.getItem(KEYS.sync) === 'on';
  } catch {
    return false;
  }
};

const clock = (at: string) => new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

export interface Account {
  /** Sign-in exists on this build. Everything else is meaningless when false. */
  available: boolean;
  /** Signed out for sure: Firebase has answered, or this device never signed in. */
  signedOut: boolean;
  user: SessionUser | null;
  syncing: boolean;
  error: string | null;
  /** "Synced at 11:14", "Syncing…", "Not synced: …" or "Waiting to sync". */
  syncLine: string;
  /** "11:14" once synced, else null. */
  syncedAt: string | null;
  busy: boolean;
  warm: () => void;
  signIn: (provider?: SignInProvider) => Promise<void>;
  syncNow: () => Promise<void>;
  signOut: () => Promise<void>;
}

export function useAccount({ seam: allowSeam = false }: { seam?: boolean } = {}): Account {
  const session = useSession();
  const engine = useRef<Engine | null>(null);
  const [busy, setBusy] = useState(false);
  const [seamSyncedAt, setSeamSyncedAt] = useState<string | null>(null);
  const [, rerender] = useReducer((n: number) => n + 1, 0);
  const seam = allowSeam && !isSyncConfigured ? window.__polymindLeagueTest : undefined;

  const run = async (action: (m: Engine) => Promise<void>) => {
    setBusy(true);
    try {
      await action(engine.current ?? (engine.current = await loadSync()));
    } catch {
      /* the session shows sync errors; a failed download leaves the button to try again */
    } finally {
      setBusy(false);
    }
  };

  if (seam) {
    const syncedAt = seamSyncedAt ? clock(seamSyncedAt) : null;
    return {
      available: true,
      signedOut: !seam.user,
      user: seam.user,
      syncing: false,
      error: null,
      syncLine: syncedAt ? `Synced at ${syncedAt}` : 'Waiting to sync',
      syncedAt,
      busy: false,
      warm: () => {},
      signIn: async () => {
        seam.user = seam.signInAs ?? null;
        rerender();
      },
      syncNow: async () => {
        seam.syncs = (seam.syncs ?? 0) + 1;
        setSeamSyncedAt(new Date().toISOString());
      },
      signOut: async () => {
        seam.user = null;
        rerender();
      },
    };
  }

  const syncedAt = session.lastSyncAt ? clock(session.lastSyncAt) : null;
  return {
    available: isSyncConfigured,
    signedOut: !session.user && (session.ready || !signedInBefore()),
    user: session.user,
    syncing: session.status === 'syncing',
    error: session.status === 'error' ? session.error : null,
    syncLine:
      session.status === 'syncing' ? 'Syncing…'
      : session.status === 'error' ? `Not synced: ${session.error ?? 'unknown error'}`
      : syncedAt ? `Synced at ${syncedAt}`
      : 'Waiting to sync',
    syncedAt,
    busy,
    warm: () => {
      if (engine.current) return;
      void loadSync().then((m) => (engine.current = m), () => {});
    },
    signIn: (provider) => run((m) => m.signIn(provider)),
    syncNow: () => run((m) => m.syncNow()),
    signOut: () => run((m) => m.signOut()),
  };
}

/** The reader's picture, or their initial in a square. */
export const initialOf = (user: SessionUser): string => (user.displayName || user.email || '?').trim()[0]?.toUpperCase() ?? '?';
export const nameOf = (user: SessionUser | null): string => user?.displayName || user?.email || 'Your account';
