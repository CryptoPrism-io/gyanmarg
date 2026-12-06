import { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';

/**
 * "Add Polymind to your home screen": one quiet line on the end card. The `beforeinstallprompt` event is caught by
 * the inline script in index.html (window.deferredInstallPrompt, window.triggerPWAInstall), which runs before any
 * module, so this file only reads what it kept. Never shown when the app already runs installed.
 */

interface InstallWindow {
  deferredInstallPrompt?: unknown;
  triggerPWAInstall?: () => Promise<{ success: boolean; reason: string }>;
}

export const INSTALL_DISMISSED_KEY = 'gyanmarg-install-dismissed';
const SNOOZE_MS = 14 * 86_400_000;

const standalone = (): boolean =>
  window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

/** iPhone and iPad Safari, where installing goes through the Share menu (iPadOS reports itself as a Mac with touch). */
const isIosSafari = (): boolean => {
  const ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  return ios && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
};

/** "installed" for good, or the time "Not now" was pressed. */
function snoozed(): boolean {
  try {
    const v = localStorage.getItem(INSTALL_DISMISSED_KEY);
    if (!v) return false;
    if (v === 'installed') return true;
    const at = Number(v);
    return Number.isFinite(at) && Date.now() - at < SNOOZE_MS;
  } catch {
    return false;
  }
}

function remember(value: string) {
  try {
    localStorage.setItem(INSTALL_DISMISSED_KEY, value);
  } catch {
    // Private mode or storage off: the line just comes back next time.
  }
}

export function InstallLine() {
  const w = window as Window & InstallWindow;
  const [hidden, setHidden] = useState(() => Capacitor.isNativePlatform() || standalone() || snoozed());
  const [canPrompt, setCanPrompt] = useState(() => !!w.deferredInstallPrompt);

  useEffect(() => {
    const ready = () => setCanPrompt(!!w.deferredInstallPrompt);
    const installed = () => {
      remember('installed');
      setHidden(true);
    };
    window.addEventListener('pwainstallready', ready);
    window.addEventListener('pwainstalled', installed);
    return () => {
      window.removeEventListener('pwainstallready', ready);
      window.removeEventListener('pwainstalled', installed);
    };
  }, [w]);

  if (hidden) return null;

  const notNow = () => {
    remember(String(Date.now()));
    setHidden(true);
  };
  const install = async () => {
    const result = await w.triggerPWAInstall?.();
    if (result?.success) {
      remember('installed');
      setHidden(true);
    } else {
      setCanPrompt(!!w.deferredInstallPrompt);
    }
  };

  const link = 'min-h-11 px-1 font-medium text-ink underline decoration-accent underline-offset-4';
  return (
    <div data-testid="install-line" className="mt-4 flex flex-wrap items-center justify-center gap-x-3 border-t border-rule pt-3 text-center font-sans text-[14px] text-ink-2">
      {canPrompt ? (
        <button type="button" data-testid="install-add" onClick={install} className={link}>
          Add Polymind to your home screen
        </button>
      ) : (
        <span data-testid="install-how" className="py-2">
          Add Polymind to your home screen:{' '}
          {isIosSafari() ? 'tap Share, then Add to Home Screen.' : 'in your browser menu, choose Install or Add to Home screen.'}
        </span>
      )}
      <button type="button" data-testid="install-not-now" onClick={notNow} className="min-h-11 px-1 text-ink-2 underline decoration-rule underline-offset-4 hover:decoration-accent">
        Not now
      </button>
    </div>
  );
}
