import type { Measure, Palette, ReaderFont, ReaderMode, ReaderPrefs } from '@/state/migrate';
import { usePrefs } from '@/state/prefs';
import { isLightPalette } from '@/state/migrate';

/** The four colour roles of each palette plus its page and rule, as reading.html picked them. Swatches and the preview paint with these. */
export interface Swatch { bg: string; body: string; head: string; accent: string; soft: string; rule: string }

export const PALETTE_INFO: Record<Palette, { name: string; swatch: Swatch }> = {
  sepia: { name: 'Sepia', swatch: { bg: '#F2EADB', body: '#33281D', head: '#7B2D22', accent: '#25594F', soft: '#5F5040', rule: '#D9CDB8' } },
  cyanotype: { name: 'Folio Light', swatch: { bg: '#E8EBF0', body: '#151D2D', head: '#7A3A1F', accent: '#2C5394', soft: '#4E596C', rule: '#C5CCD7' } },
  night: { name: 'Night', swatch: { bg: '#0F0D0B', body: '#B5A58C', head: '#D3AC7C', accent: '#C4866A', soft: '#8A7B65', rule: '#2A241D' } },
  'hc-dark': { name: 'High contrast dark', swatch: { bg: '#0B0A08', body: '#F5EFE4', head: '#A9D8FF', accent: '#FFC870', soft: '#D3CBBC', rule: '#4A443A' } },
  'hc-light': { name: 'High contrast light', swatch: { bg: '#FBF8F2', body: '#14110D', head: '#0B3A75', accent: '#8A3600', soft: '#38332B', rule: '#B9B1A3' } },
};

export const FONT_INFO: Record<ReaderFont, { name: string; stack: string }> = {
  newsreader: { name: 'Newsreader', stack: "'Newsreader', Georgia, serif" },
  lexend: { name: 'Lexend', stack: "'Lexend', system-ui, sans-serif" },
  atkinson: { name: 'Atkinson', stack: "'Atkinson Hyperlegible', system-ui, sans-serif" },
};

export const MEASURE_INFO: Record<Measure, { name: string; ch: number }> = {
  narrow: { name: 'Narrow', ch: 58 },
  medium: { name: 'Medium', ch: 66 },
  wide: { name: 'Wide', ch: 76 },
};

export const MODE_GLYPH: Record<ReaderMode, string> = {
  reels: '▮', pages: '▯▯', article: '≡', feed: '▤', stories: '—', focus: '◉', listen: '♪', speed: '»', twice: '»≡',
};

/** 19px reading body at scale 1. */
export const BODY_PX = 19;

export const percent = (scale: number) => `${Math.round(scale * 100)}%`;
export const spacingLabel = (em: number) => (em === 0 ? 'Normal' : `+${Math.round(em * 100) / 100}em`);

/**
 * Every Settings and Aa change goes through here. While src/app/theme.ts still reads `theme`, a palette
 * change also sets it, so the app repaints; drop this once the palette theme script is merged.
 */
export function changeReader(patch: Partial<ReaderPrefs>): void {
  const theme = patch.palette ? { theme: isLightPalette(patch.palette) ? 'light' as const : 'dark' as const } : {};
  usePrefs.getState().setReader({ ...patch, ...theme });
}
