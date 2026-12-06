import { KEYS } from '@/state/keys';
import { useProgress, progressData } from '@/state/progress';
import { usePrefs, prefsData } from '@/state/prefs';
import { fetchCloudDoc, writeCloudDoc } from './api';
import { onUserChange, signInWithApple, signInWithGoogle, signOut as firebaseSignOut, deleteFirebaseUser } from './firebase';
import { getSession, setSession } from './session';
import { planSync } from './wire';

const DEBOUNCE_MS = 2000;

let started = false;
let running = false;
let queued = false;
let applying = false;
let timer: ReturnType<typeof setTimeout> | null = null;

function readSpaced(): unknown | null {
  try {
    const raw = localStorage.getItem(KEYS.spacedRepetition);
    return raw ? (JSON.parse(raw) as { state?: unknown }).state ?? null : null;
  } catch {
    return null;
  }
}

function writeSpaced(state: unknown): void {
  try {
    const raw = localStorage.getItem(KEYS.spacedRepetition);
    const version = raw ? ((JSON.parse(raw) as { version?: number }).version ?? 0) : 0;
    const next = JSON.stringify({ state, version });
    if (next !== raw) localStorage.setItem(KEYS.spacedRepetition, next);
  } catch {
    // Storage is full or blocked. Progress still syncs; the flashcard copy stays as it was.
  }
}

/** Pull, union, apply here, push the union. The stores update in place, so nothing reloads. */
export async function syncNow(): Promise<void> {
  if (!getSession().user) return;
  if (running) {
    queued = true;
    return;
  }
  running = true;
  setSession({ status: 'syncing', error: null });
  try {
    const cloud = await fetchCloudDoc();
    const plan = planSync(
      { progress: progressData(useProgress.getState()), prefs: prefsData(usePrefs.getState()), spacedRepetition: readSpaced() },
      cloud,
    );
    applying = true;
    try {
      useProgress.setState(plan.local.progress);
      usePrefs.setState(plan.local.prefs);
      if (plan.local.spacedRepetition !== null) writeSpaced(plan.local.spacedRepetition);
    } finally {
      applying = false;
    }
    if (plan.push) await writeCloudDoc(plan.push, cloud !== null);
    setSession({ status: 'idle', lastSyncAt: new Date().toISOString() });
  } catch (error) {
    setSession({ status: 'error', error: error instanceof Error ? error.message : 'Sync failed' });
  } finally {
    running = false;
    if (queued) {
      queued = false;
      schedule();
    }
  }
}

function schedule(): void {
  if (applying || !getSession().user) return;
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    void syncNow();
  }, DEBOUNCE_MS);
}

function setFlag(value: 'on' | 'off'): void {
  try {
    localStorage.setItem(KEYS.sync, value);
  } catch {
    // Without the flag the engine simply loads again from Settings.
  }
}

export function start(): void {
  if (started) return;
  started = true;

  onUserChange((user) => {
    setSession({ ready: true, user, ...(user ? {} : { status: 'idle', error: null, lastSyncAt: null }) });
    setFlag(user ? 'on' : 'off');
    if (user) void syncNow();
  });

  useProgress.subscribe(schedule);
  usePrefs.subscribe(schedule);

  document.addEventListener('visibilitychange', () => {
    if (!getSession().user) return;
    if (document.visibilityState === 'visible') {
      void syncNow();
    } else if (timer) {
      clearTimeout(timer);
      timer = null;
      void syncNow();
    }
  });
}

export async function signIn(): Promise<void> {
  setSession({ error: null });
  try {
    await signInWithGoogle();
  } catch (error) {
    setSession({ status: 'error', error: error instanceof Error ? error.message : 'Sign-in failed' });
  }
}

export async function signInApple(): Promise<void> {
  setSession({ error: null });
  try {
    await signInWithApple();
  } catch (error) {
    setSession({ status: 'error', error: error instanceof Error ? error.message : 'Sign-in failed' });
  }
}

export async function signOut(): Promise<void> {
  await firebaseSignOut();
}

export async function deleteAccount(): Promise<void> {
  await deleteFirebaseUser();
  useProgress.getState().reset();
  usePrefs.getState().reset();
  try {
    localStorage.removeItem(KEYS.spacedRepetition);
    localStorage.removeItem(KEYS.habits);
    localStorage.removeItem(KEYS.sync);
  } catch {
    // Ignore storage errors on reset.
  }
}
