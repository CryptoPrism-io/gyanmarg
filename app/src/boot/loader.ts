// The boot loader: runs before React, inside the inline #app-loader from index.html.
// It rotates facts, drives the bar from real core-asset progress, and leaves once the core set
// is ready and React has put something in #root. No framework, no imports beyond the facts chunk.

export interface LoaderFact {
  kind: 'number' | 'fact' | 'quote';
  text: string;
  by?: string;
  moduleId: string | null;
}

export interface LoaderOptions {
  /** Facts about this module are shown first: the reader's last-read module. */
  preferModule?: string | null;
  /** First visits get a short minimum show time so the first fact can be read. Default: no SW controls the page yet. */
  firstVisit?: boolean;
  /** Test seam: where the facts come from. */
  facts?: () => Promise<LoaderFact[]>;
}

const ROTATE_MS = 3500;
const FADE_MS = 700;
const MIN_FIRST_VISIT_MS = 1200;
/** Past this, the loader leaves as soon as React has mounted, core or not. Never block on the network. */
const MAX_WAIT_MS = 6000;

/** The line under a fact: who said it, else the module it comes from, else the library itself. */
function attribution(fact: LoaderFact, titles: ReadonlyMap<string, string>): string {
  if (fact.by) return fact.by;
  const title = fact.moduleId ? titles.get(fact.moduleId) : undefined;
  return title ? `from ${title}` : 'the Polymind library';
}

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((r) => (resolve = r));
  return { promise, resolve };
}

const core = deferred();
const closed = deferred();
const state = { started: false, coreReady: false, mounted: false, closing: false, done: 0, total: 1 };
let shownAt = 0;
let minShowMs = 0;
let root: HTMLElement | null = null;
let rotateTimer: ReturnType<typeof setInterval> | undefined;
let capTimer: ReturnType<typeof setTimeout> | undefined;

const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const now = () => performance.now();

export function whenCoreReady(): Promise<void> {
  return core.promise;
}

/** Resolves once the loader is gone (or was never there). Background work waits on this. */
export function whenLoaderClosed(): Promise<void> {
  return closed.promise;
}

export function markCoreReady(): void {
  if (state.coreReady) return;
  state.coreReady = true;
  setCoreProgress(state.total, state.total);
  core.resolve();
  maybeClose();
}

/** Core-asset completion; the bar shows it. The shell itself counts as already loaded, since this code is running. */
export function setCoreProgress(done: number, total: number): void {
  state.done = done;
  state.total = Math.max(1, total);
  const fraction = 0.15 + 0.85 * Math.min(1, done / state.total);
  const bar = root?.querySelector<HTMLElement>('.loader-bar-track');
  bar?.style.setProperty('--p', fraction.toFixed(3));
  bar?.setAttribute('aria-valuenow', String(Math.round(fraction * 100)));
}

export function startLoader(options: LoaderOptions = {}): void {
  if (state.started) return;
  state.started = true;
  root = document.getElementById('app-loader');
  if (!root) {
    closed.resolve();
    return;
  }
  shownAt = now();
  const firstVisit = options.firstVisit ?? !navigator.serviceWorker?.controller;
  minShowMs = firstVisit ? MIN_FIRST_VISIT_MS : 0;
  setCoreProgress(0, 1);
  watchMount();
  capTimer = setTimeout(maybeClose, MAX_WAIT_MS);
  if (minShowMs) setTimeout(maybeClose, minShowMs);

  const load = options.facts ?? (() => import('@/data/loader-facts.generated.json').then((m) => m.default as LoaderFact[]));
  const titles = import('@/data/modules-meta').then((m) => new Map(m.modulesMeta.map((x) => [x.id, x.title]))).catch(() => new Map<string, string>());
  Promise.all([load(), titles])
    .then(([facts, names]) => rotate(order(facts, options.preferModule ?? null), names))
    .catch(() => {});
}

function watchMount() {
  const appRoot = document.getElementById('root');
  if (!appRoot) return;
  const check = () => {
    if (appRoot.children.length === 0) return false;
    state.mounted = true;
    maybeClose();
    return true;
  };
  if (check()) return;
  const observer = new MutationObserver(() => check() && observer.disconnect());
  observer.observe(appRoot, { childList: true });
}

function maybeClose() {
  if (state.closing || !state.mounted || !root) return;
  const elapsed = now() - shownAt;
  const capped = elapsed >= MAX_WAIT_MS;
  if (!capped && (!state.coreReady || elapsed < minShowMs)) return;
  state.closing = true;
  clearInterval(rotateTimer);
  clearTimeout(capTimer);
  const el = root;
  const finish = () => {
    el.remove();
    root = null;
    closed.resolve();
  };
  if (reducedMotion()) return finish();
  el.classList.add('loader-fade');
  setTimeout(finish, 500);
}

/** Starts at a random place so repeat visitors see something new; the preferred module's facts lead. */
function order(facts: LoaderFact[], preferModule: string | null): LoaderFact[] {
  if (facts.length === 0) return facts;
  const start = Math.floor(Math.random() * facts.length);
  const rotated = [...facts.slice(start), ...facts.slice(0, start)];
  if (!preferModule) return rotated;
  const lead = new Set(rotated.filter((f) => f.moduleId === preferModule).slice(0, 3));
  return [...lead, ...rotated.filter((f) => !lead.has(f))];
}

function slots(el: HTMLElement) {
  let box = el.querySelector<HTMLElement>('.loader-fact');
  if (!box) {
    box = document.createElement('figure');
    box.className = 'loader-fact';
    box.innerHTML = '<blockquote class="loader-fact-text"></blockquote><figcaption class="loader-fact-by"></figcaption>';
    (el.querySelector('.loader-mid') ?? el).appendChild(box);
  }
  return {
    box,
    text: box.querySelector<HTMLElement>('.loader-fact-text'),
    by: box.querySelector<HTMLElement>('.loader-fact-by'),
  };
}

function rotate(facts: LoaderFact[], titles: ReadonlyMap<string, string>) {
  if (!root || state.closing || facts.length === 0) return;
  const s = slots(root);
  let i = 0;
  const paint = () => {
    const f = facts[i % facts.length];
    i++;
    if (s.text) s.text.textContent = f.text;
    if (s.by) s.by.textContent = attribution(f, titles);
    s.box.dataset.kind = f.kind;
    s.box.classList.remove('is-out');
  };
  const next = () => {
    if (reducedMotion()) return paint();
    s.box.classList.add('is-out');
    setTimeout(paint, FADE_MS);
  };
  // The inline placeholder from index.html is on screen; fade it out into the first real fact.
  next();
  rotateTimer = setInterval(next, ROTATE_MS);
}
