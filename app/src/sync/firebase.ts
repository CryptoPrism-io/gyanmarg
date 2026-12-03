import { initializeApp, getApps } from 'firebase/app';
import { getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut as firebaseSignOut, type Auth } from 'firebase/auth';
import type { SessionUser } from './session';

const env = import.meta.env;

let auth: Auth | null = null;

export function getFirebaseAuth(): Auth {
  if (auth) return auth;
  const app = getApps()[0] ?? initializeApp({
    apiKey: env.VITE_FIREBASE_API_KEY,
    authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: env.VITE_FIREBASE_PROJECT_ID,
    storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId: env.VITE_FIREBASE_APP_ID,
  });
  auth = getAuth(app);
  return auth;
}

export function onUserChange(callback: (user: SessionUser | null) => void): () => void {
  return onAuthStateChanged(getFirebaseAuth(), (u) =>
    callback(u ? { uid: u.uid, email: u.email, displayName: u.displayName, photoURL: u.photoURL } : null),
  );
}

/** Resolves false when the reader closes the popup. */
export async function signInWithGoogle(): Promise<boolean> {
  try {
    await signInWithPopup(getFirebaseAuth(), new GoogleAuthProvider());
    return true;
  } catch (error) {
    const code = (error as { code?: string })?.code;
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return false;
    throw error;
  }
}

export const signOut = (): Promise<void> => firebaseSignOut(getFirebaseAuth());
