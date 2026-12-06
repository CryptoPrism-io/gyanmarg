/** Phone behaviour for the Capacitor app. Loaded only when `isNative`, after the loader has closed. */
import { App } from '@capacitor/app';
import { Browser } from '@capacitor/browser';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';
import { nativePlatform } from './platform';

/** Light icons on a dark palette, dark icons on a light one. `data-theme` is set before first paint (index.html). */
function paintStatusBar() {
  const dark = document.documentElement.dataset.theme !== 'light';
  void StatusBar.setStyle({ style: dark ? Style.Dark : Style.Light }).catch(() => {});
}

/** Anything that leaves the app (share targets, links in lessons) opens in the system browser, not in the web view. */
function openOutside() {
  const external = (url: string) => /^https?:/i.test(url) && new URL(url).origin !== location.origin;
  document.addEventListener(
    'click',
    (event) => {
      const link = (event.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!link || event.defaultPrevented || !external(link.href)) return;
      event.preventDefault();
      void Browser.open({ url: link.href });
    },
    true,
  );
  const open = window.open.bind(window);
  window.open = (url, ...rest) => {
    const href = url ? String(url) : '';
    if (!external(href)) return open(url, ...rest);
    void Browser.open({ url: href });
    return null;
  };
}

export function startNative(): void {
  void SplashScreen.hide();
  paintStatusBar();
  new MutationObserver(paintStatusBar).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  openOutside();
  if (nativePlatform === 'android') {
    // Back closes an open sheet first (search, share, Aa and the account menu all close on Escape), then goes back
    // a screen, and leaves the app only from the Library.
    void App.addListener('backButton', ({ canGoBack }) => {
      if (document.querySelector('[role="dialog"], [data-testid="account-menu"]')) {
        (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      } else if (location.pathname === '/' || !canGoBack) void App.exitApp();
      else history.back();
    });
  }
}
