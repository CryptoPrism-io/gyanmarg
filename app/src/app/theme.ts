// The palette lives on <html data-palette>, with <html data-theme> ('dark' | 'light') derived from it for plates.
// index.html sets both before first paint from the stored prefs; useThemeChoice keeps them, and the reading
// typography variables, in step afterwards. useTheme reads data-theme for anything that picks a picture by theme.
import { useEffect, useState, useSyncExternalStore } from 'react';
import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';
import { isLightPalette, type MotionChoice, type Palette, type ReaderPrefs, type ReadingFont, type Measure } from '@/state/migrate';
import { usePrefs } from '@/state/prefs';
import type { Theme } from '@/lib/plates';

/** Page background per palette, for the browser chrome. index.html repeats these values. */
export const PALETTE_BG: Record<Palette, string> = {
  sepia: '#F2EADB',
  cyanotype: '#E8EBF0',
  night: '#0F0D0B',
  'hc-dark': '#0B0A08',
  'hc-light': '#FBF8F2',
};

export const PALETTE_LABEL: Record<Palette, string> = {
  sepia: 'Sepia paper',
  cyanotype: 'Folio light',
  night: 'Night',
  'hc-dark': 'High contrast dark',
  'hc-light': 'High contrast light',
};

/** @deprecated Compat for Settings and the Aa sheet until feat/settings-v2 lands. Delete with that merge. */
export const THEME_LABEL = { light: 'Light', auto: 'Auto', dark: 'Dark' } as const;

export const themeOf = (p: Palette): Theme => (isLightPalette(p) ? 'light' : 'dark');

const FONT_STACK: Record<ReadingFont, string> = {
  newsreader: "'Newsreader', Charter, 'Iowan Old Style', Georgia, serif",
  lexend: "'Lexend', system-ui, sans-serif",
  atkinson: "'Atkinson Hyperlegible', system-ui, sans-serif",
};
/** Newsreader stops at 500, so its bold is 500; the others have a real 600 or 700. */
const STRONG_WEIGHT: Record<ReadingFont, number> = { newsreader: 500, lexend: 600, atkinson: 700 };
const MEASURE_CH: Record<Measure, number> = { narrow: 58, medium: 66, wide: 76 };

/** Night after sunset runs 19:00 to 06:00 local time. */
const isNightHour = (now: Date) => now.getHours() >= 19 || now.getHours() < 6;

/**
 * The header switch can turn Night off for the rest of an after-sunset evening without touching the setting.
 * It holds the time the override ends (the next 06:00), in memory only.
 */
let lightUntil = 0;
const overrideListeners = new Set<() => void>();
function setLightUntil(at: number) {
  lightUntil = at;
  overrideListeners.forEach((l) => l());
}
const nextMorning = (now: Date) => {
  const end = new Date(now);
  if (end.getHours() >= 6) end.setDate(end.getDate() + 1);
  end.setHours(6, 0, 0, 0);
  return end.getTime();
};

export function shownPalette(reader: Pick<ReaderPrefs, 'palette' | 'nightAfterSunset'>, now: Date): Palette {
  if (!reader.nightAfterSunset || !isLightPalette(reader.palette) || !isNightHour(now) || now.getTime() < lightUntil) return reader.palette;
  return 'night';
}

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)');
const reduces = (choice: MotionChoice) => (choice === 'system' ? prefersReducedMotion().matches : choice === 'on');

/** True when motion should be cut: the reader's choice, or the device's when the choice is 'system'. */
export const motionReduced = (): boolean => document.documentElement.dataset.motion === 'reduce';

function apply(reader: ReaderPrefs, palette: Palette) {
  const root = document.documentElement;
  root.dataset.palette = palette;
  root.dataset.theme = themeOf(palette);
  root.dataset.motion = reduces(reader.reduceMotion) ? 'reduce' : 'full';
  root.dataset.ruler = reader.ruler;
  root.dataset.keyTerms = reader.underlineKeyTerms ? 'underline' : 'plain';
  const vars: Record<string, string> = {
    '--r-font': FONT_STACK[reader.font],
    '--r-strong': String(STRONG_WEIGHT[reader.font]),
    '--reader-scale': String(reader.fontScale),
    '--r-lh': String(reader.lineHeight),
    '--r-ls': `${reader.letterSpacing}em`,
    '--r-measure': `${MEASURE_CH[reader.measure]}ch`,
  };
  for (const [k, v] of Object.entries(vars)) root.style.setProperty(k, v);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', PALETTE_BG[palette]);
  if (Capacitor.isNativePlatform()) {
    void StatusBar.setStyle({ style: themeOf(palette) === 'dark' ? Style.Dark : Style.Light }).catch(() => {});
    if (Capacitor.getPlatform() === 'android') {
      void StatusBar.setBackgroundColor({ color: PALETTE_BG[palette] }).catch(() => {});
    }
  }
}

/** Re-renders every minute and when the tab comes back, so Night after sunset starts and ends on time. */
function useClock(on: boolean): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    if (!on) return;
    const tick = () => setNow(new Date());
    const id = window.setInterval(tick, 60_000);
    const onVisible = () => document.visibilityState === 'visible' && tick();
    document.addEventListener('visibilitychange', onVisible);
    overrideListeners.add(tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
      overrideListeners.delete(tick);
    };
  }, [on]);
  return now;
}

/** Applies the reader's palette and reading settings to the page, following the device where they say 'system'. */
export function useThemeChoice(): void {
  const reader = usePrefs((s) => s.reader);
  const now = useClock(reader.nightAfterSunset);
  const palette = shownPalette(reader, now);
  useEffect(() => {
    apply(reader, palette);
    if (reader.reduceMotion !== 'system') return;
    const query = prefersReducedMotion();
    const onChange = () => apply(reader, palette);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, [reader, palette]);
}

const read = (): Theme => (document.documentElement.dataset.theme === 'light' ? 'light' : 'dark');
const subscribe = (onChange: () => void) => {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  return () => observer.disconnect();
};

export const useTheme = (): Theme => useSyncExternalStore(subscribe, read, () => 'dark');

const subscribeMotion = (onChange: () => void) => {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-motion'] });
  return () => observer.disconnect();
};
/** motionReduced() as state, for layouts that time or animate in script. */
export const useReducedMotion = (): boolean => useSyncExternalStore(subscribeMotion, motionReduced, () => false);

/** One-tap switch for the header: between the last light palette and Night. */
export function useThemeToggle(): { theme: Theme; toggle: () => void } {
  const theme = useTheme();
  const reader = usePrefs((s) => s.reader);
  const setReader = usePrefs((s) => s.setReader);
  const toggle = () => {
    if (theme === 'light') {
      setLightUntil(0);
      setReader({ palette: 'night' });
      return;
    }
    const now = new Date();
    // Night shown only because of the hour: keep the setting, lift it until morning.
    if (isLightPalette(reader.palette)) setLightUntil(nextMorning(now));
    else setReader({ palette: reader.lightPalette });
  };
  return { theme, toggle };
}
