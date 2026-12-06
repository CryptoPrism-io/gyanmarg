/**
 * Visit counting, off until a provider is configured at build time with VITE_ANALYTICS:
 *   plausible:<script url>|<site domain>   e.g. plausible:https://plausible.io/js/script.manual.js|polymind.app
 *   goatcounter:<count url>               e.g. goatcounter:https://polymind.goatcounter.com/count
 * Unset, nothing loads and nothing is sent. Both providers are cookieless. The provider script loads only after
 * the first page view, never in the entry path.
 *
 * Every event carries `ref`: the first ?ref= (or utm_source) this browser arrived with, kept so a reader who came
 * from a channel is still credited when they return. `return_day` fires once on each later day a reader comes back,
 * with the days since their first visit. Invites (share/invite.ts) send `invite_opened {kind}` on landing and
 * `invite_lesson_finished {kind}` when the lesson the invite opened is finished.
 */
type Props = Record<string, string | number | boolean>;

declare global {
  interface Window {
    plausible?: ((event: string, options?: { props?: Props; u?: string }) => void) & { q?: unknown[] };
    goatcounter?: { count?: (o: { path: string; title?: string; event?: boolean }) => void; no_onload?: boolean };
  }
}

const CONFIG = (import.meta.env.VITE_ANALYTICS as string | undefined)?.trim() || '';
const REF_KEY = 'gyanmarg-ref';
const SEEN_KEY = 'gyanmarg-visits';

const store = {
  get: (k: string): string | null => {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set: (k: string, v: string): void => {
    try {
      localStorage.setItem(k, v);
    } catch {
      /* private mode: counting still works, only first-touch credit is lost */
    }
  },
};

const localDay = (d = new Date()): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** The channel this browser first came from. A ref in the current URL is recorded only if none is stored yet. */
function firstRef(): string {
  const params = new URLSearchParams(window.location.search);
  const here = (params.get('ref') || params.get('utm_source') || '').slice(0, 40).replace(/[^\w.-]/g, '');
  const stored = store.get(REF_KEY);
  if (stored) return stored;
  if (here) store.set(REF_KEY, here);
  return here || 'direct';
}

let loaded: Promise<void> | null = null;
function load(): Promise<void> {
  if (loaded) return loaded;
  const [provider, rest = ''] = CONFIG.split(/:(.*)/s);
  const script = document.createElement('script');
  script.async = true;
  if (provider === 'plausible') {
    const [src, domain] = rest.split('|');
    window.plausible = window.plausible || Object.assign((...a: unknown[]) => void (window.plausible!.q = window.plausible!.q || []).push(a), {});
    script.src = src;
    script.dataset.domain = domain;
  } else if (provider === 'goatcounter') {
    window.goatcounter = { no_onload: true };
    script.src = 'https://gc.zgo.at/count.js';
    script.dataset.goatcounter = rest;
  } else {
    return (loaded = Promise.resolve());
  }
  loaded = new Promise((resolve) => {
    script.onload = script.onerror = () => resolve();
    document.head.appendChild(script);
  });
  return loaded;
}

function send(name: string, props: Props, path?: string): void {
  if (!CONFIG) return;
  const all = { ...props, ref: firstRef() };
  void load().then(() => {
    if (window.plausible) {
      window.plausible(name, { props: all, ...(path ? { u: window.location.origin + path } : {}) });
    } else if (window.goatcounter?.count) {
      const page = name === 'pageview';
      window.goatcounter.count({
        path: page ? path! : `${name}/${Object.entries(all).map(([k, v]) => `${k}=${v}`).join('&')}`,
        title: page ? document.title : name,
        event: !page,
      });
    }
  });
}

/** Once per local day after the first visit, fires return_day with the days since that first visit. */
function noteVisit(): void {
  const today = localDay();
  const [first, last] = (store.get(SEEN_KEY) || '').split('|');
  if (!first) {
    store.set(SEEN_KEY, `${today}|${today}`);
    return;
  }
  if (last === today) return;
  store.set(SEEN_KEY, `${first}|${today}`);
  const days = Math.round((new Date(today).getTime() - new Date(first).getTime()) / 86_400_000);
  send('return_day', { days_since_first: days });
}

let lastPath = '';
function page(pathname: string): void {
  if (!CONFIG || pathname === lastPath) return;
  if (!lastPath) noteVisit();
  lastPath = pathname;
  send('pageview', {}, pathname);
}

function track(name: string, props: Props = {}): void {
  send(name, props);
}

export const analytics = { page, track, enabled: Boolean(CONFIG) };
