/**
 * Whether this page runs inside the Capacitor app. The native bridge sets `window.Capacitor` before any script
 * runs, so this reads it without importing @capacitor/core into the entry chunk.
 */
type Bridge = { isNativePlatform?: () => boolean; getPlatform?: () => string };

const bridge = (window as { Capacitor?: Bridge }).Capacitor;

export const isNative = Boolean(bridge?.isNativePlatform?.());
export const nativePlatform: 'ios' | 'android' | null = isNative ? (bridge?.getPlatform?.() === 'ios' ? 'ios' : 'android') : null;

/** Apple requires its own sign-in beside Google's on iOS. Off until the Apple Developer account has it enabled. */
export const appleSignIn = nativePlatform === 'ios' && import.meta.env.VITE_APPLE_SIGNIN === '1';
