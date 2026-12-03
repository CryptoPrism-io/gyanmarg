// The theme lives on <html data-theme>. index.html sets it before first paint from the stored choice;
// useThemeChoice keeps it in step afterwards, and useTheme reads it for anything that picks a picture by theme.
import { useEffect, useSyncExternalStore } from 'react';
import type { ThemeChoice } from '@/state/migrate';
import { usePrefs } from '@/state/prefs';
import type { Theme } from '@/lib/plates';

/** Browser chrome colour per theme: the page background. index.html repeats these two values. */
const THEME_COLOR: Record<Theme, string> = { dark: '#17140F', light: '#E8EBF0' };

const prefersLight = () => window.matchMedia('(prefers-color-scheme: light)');
const resolve = (choice: ThemeChoice): Theme => (choice === 'auto' ? (prefersLight().matches ? 'light' : 'dark') : choice);

function apply(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLOR[theme]);
}

/** Applies the reader's choice, and on Auto follows the device when it switches. */
export function useThemeChoice(): void {
  const choice = usePrefs((s) => s.reader.theme);
  useEffect(() => {
    apply(resolve(choice));
    if (choice !== 'auto') return;
    const query = prefersLight();
    const onChange = () => apply(resolve('auto'));
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, [choice]);
}

const read = (): Theme => (document.documentElement.dataset.theme === 'light' ? 'light' : 'dark');
const subscribe = (onChange: () => void) => {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  return () => observer.disconnect();
};

export const useTheme = (): Theme => useSyncExternalStore(subscribe, read, () => 'dark');

export const THEME_LABEL: Record<ThemeChoice, string> = { light: 'Light', auto: 'Auto', dark: 'Dark' };

/** One-tap switch for the header: flips what is on screen now, so Auto becomes the opposite fixed theme. */
export function useThemeToggle(): { theme: Theme; toggle: () => void } {
  const theme = useTheme();
  const setReader = usePrefs((s) => s.setReader);
  return { theme, toggle: () => setReader({ theme: theme === 'dark' ? 'light' : 'dark' }) };
}
