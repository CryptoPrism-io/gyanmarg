/**
 * Sign-in inside the Capacitor app. Google refuses its popup in a web view, so the phone's own account sheet
 * returns an ID token and Firebase signs in with it. Web sign-in (`firebase.ts`) is untouched.
 */
import { SocialLogin } from '@capgo/capacitor-social-login';
import { GoogleAuthProvider, OAuthProvider, signInWithCredential, type Auth } from 'firebase/auth';
import { nativePlatform } from '@/native/platform';

export type SignInProvider = 'google' | 'apple';

const env = import.meta.env;
let ready: Promise<void> | null = null;

const init = () =>
  (ready ??= SocialLogin.initialize({
    google: { webClientId: env.VITE_GOOGLE_WEB_CLIENT_ID, iOSClientId: env.VITE_GOOGLE_IOS_CLIENT_ID, mode: 'online' },
    // The Android plugin refuses an apple block without a client ID, so only iOS declares it.
    ...(nativePlatform === 'ios' ? { apple: {} } : {}),
  }));

const hex = (bytes: Uint8Array) => [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');

/** Resolves false when the reader closes the sheet. */
export async function signInNative(auth: Auth, provider: SignInProvider): Promise<boolean> {
  if (provider === 'google' && !env.VITE_GOOGLE_WEB_CLIENT_ID) throw new Error('Google sign-in is not set up in this build');
  await init();
  try {
    if (provider === 'apple') {
      // Apple signs the SHA-256 of the nonce into the token; Firebase checks it against the raw value.
      const rawNonce = hex(crypto.getRandomValues(new Uint8Array(16)));
      const nonce = hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(rawNonce))));
      const { result } = await SocialLogin.login({ provider: 'apple', options: { scopes: ['email', 'name'], nonce } });
      if (!result.idToken) throw new Error('Apple did not return a sign-in token');
      await signInWithCredential(auth, new OAuthProvider('apple.com').credential({ idToken: result.idToken, rawNonce }));
      return true;
    }
    const { result } = await SocialLogin.login({ provider: 'google', options: { scopes: ['email', 'profile'] } });
    if (result.responseType !== 'online' || !result.idToken) throw new Error('Google did not return a sign-in token');
    await signInWithCredential(auth, GoogleAuthProvider.credential(result.idToken));
    return true;
  } catch (error) {
    if (/cancel/i.test(error instanceof Error ? error.message : String(error))) return false;
    throw error;
  }
}

/** Never rejects: Firebase sign-out follows whatever happens here. */
export async function signOutNative(): Promise<void> {
  await init()
    .then(() => Promise.allSettled([SocialLogin.logout({ provider: 'google' }), ...(nativePlatform === 'ios' ? [SocialLogin.logout({ provider: 'apple' })] : [])]))
    .catch(() => {});
}
