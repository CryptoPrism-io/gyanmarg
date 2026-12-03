// Covers and level pictures, printed by scripts/gen-plates.mjs as brass-on-ink (dark) and cyanotype (light) plates.
export type Theme = 'dark' | 'light';
export type Urls = Record<string, string>;

export const byName = (urls: Urls): Urls =>
  Object.fromEntries(Object.entries(urls).map(([file, url]) => [file.slice(file.lastIndexOf('/') + 1, -'.webp'.length), url]));

const covers = byName(import.meta.glob('../assets/plates/*.webp', { eager: true, query: '?url', import: 'default' }) as Urls);

export const coverPlate = (moduleId: string, theme: Theme): string => covers[`${moduleId}-${theme}`] ?? covers[`personal-development-${theme}`];
