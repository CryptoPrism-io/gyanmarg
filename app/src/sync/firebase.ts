import { Capacitor } from '@capacitor/core';
import { FirebaseAuthentication } from '@capacitor-firebase/authentication';
import { initializeApp, getApps } from 'firebase/app';
import {
  deleteUser,
  getAuth,
  GoogleAuthProvider,
  OAuthProvider,
  onAuthStateChanged,
  signInWithCredential,
  signInWithPopup,
  signOut as firebaseSignOut,
  type Auth,
} from 'firebase/auth';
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

/** Resolves false when the reader closes the popup or cancels native sign-in. */
export async function signInWithGoogle(): Promise<boolean> {
  if (Capacitor.isNativePlatform()) {
    const result = await FirebaseAuthentication.signInWithGoogle();
    const idToken = result.credential?.idToken;
    if (!idToken) return false;
    await signInWithCredential(getFirebaseAuth(), GoogleAuthProvider.credential(idToken));
    return true;
  }
  try {
    await signInWithPopup(getFirebaseAuth(), new GoogleAuthProvider());
    return true;
  } catch (error) {
    const code = (error as { code?: string })?.code;
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return false;
    throw error;
  }
}

export async function signInWithApple(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return false;
  const result = await FirebaseAuthentication.signInWithApple();
  const idToken = result.credential?.idToken;
  if (!idToken) return false;
  const provider = new OAuthProvider('apple.com');
  const credential = provider.credential({
    idToken,
    rawNonce: result.credential?.nonce,
  });
  await signInWithCredential(getFirebaseAuth(), credential);
  return true;
}

export async function signOut(): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    await FirebaseAuthentication.signOut().catch(() => {});
  }
  await firebaseSignOut(getFirebaseAuth());
}

export async function deleteFirebaseUser(): Promise<void> {
  const user = getFirebaseAuth().currentUser;
  if (user) await deleteUser(user);
  if (Capacitor.isNativePlatform()) {
    await FirebaseAuthentication.signOut().catch(() => {});
  }
}
