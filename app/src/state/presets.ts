import { DEFAULT_READER, isLightPalette, type Palette, type ReaderPrefs } from './migrate';

export type PresetId = 'default' | 'calm' | 'speed' | 'low-vision' | 'night' | 'dyslexia';

export interface Preset {
  id: PresetId;
  label: string;
  description: string;
  /** The fields the preset sets, given the reader's current settings (Low vision keeps a dark reader dark). */
  fields: (reader: ReaderPrefs) => Partial<ReaderPrefs>;
}

export const PRESETS: readonly Preset[] = [
  {
    id: 'default',
    label: 'Polymind default',
    description: 'Sepia paper, Lexend at 19px, nothing over the page.',
    fields: () => ({
      palette: DEFAULT_READER.palette,
      nightAfterSunset: DEFAULT_READER.nightAfterSunset,
      font: DEFAULT_READER.font,
      fontScale: DEFAULT_READER.fontScale,
      lineHeight: DEFAULT_READER.lineHeight,
      letterSpacing: DEFAULT_READER.letterSpacing,
      measure: DEFAULT_READER.measure,
      ruler: DEFAULT_READER.ruler,
      underlineKeyTerms: DEFAULT_READER.underlineKeyTerms,
      reduceMotion: DEFAULT_READER.reduceMotion,
    }),
  },
  {
    id: 'calm',
    label: 'Calm reader',
    description: 'One long article in a serif, nothing moving.',
    fields: () => ({
      mode: 'article', palette: 'sepia', font: 'newsreader', fontScale: 1.1, lineHeight: 1.7, measure: 'medium',
      letterSpacing: 0, ruler: 'off', reduceMotion: 'on', celebrations: false, autoNext: true, endless: true,
    }),
  },
  {
    id: 'speed',
    label: 'Speed reader',
    description: 'Read twice at 400 words a minute, narrow and airy.',
    fields: () => ({
      mode: 'twice', wpm: 400, palette: 'sepia', font: 'lexend', fontScale: 1.15, lineHeight: 1.95, measure: 'narrow',
      letterSpacing: 0.04, ruler: 'line', reduceMotion: 'off',
    }),
  },
  {
    id: 'low-vision',
    label: 'Low vision',
    description: 'High contrast, Atkinson Hyperlegible, large type, a focus line.',
    fields: (reader) => ({
      palette: isLightPalette(reader.palette) ? 'hc-light' : 'hc-dark', font: 'atkinson', fontScale: 1.35, lineHeight: 1.9,
      measure: 'narrow', letterSpacing: 0.03, ruler: 'focus', underlineKeyTerms: true,
    }),
  },
  {
    id: 'night',
    label: 'Night reading',
    description: 'Dim warm text, Night after sunset, nothing moving.',
    fields: () => ({ palette: 'night', nightAfterSunset: true, fontScale: 1.05, reduceMotion: 'on' }),
  },
  {
    id: 'dyslexia',
    label: 'Dyslexia-friendly',
    description: 'Lexend, wide letter and line spacing, short lines.',
    fields: () => ({ font: 'lexend', letterSpacing: 0.05, lineHeight: 2, measure: 'narrow', ruler: 'line', palette: 'sepia' }),
  },
];

const equal = (a: unknown, b: unknown) => (typeof a === 'number' && typeof b === 'number' ? Math.abs(a - b) < 1e-6 : a === b);

/** The first preset whose every field matches the reader's settings, or null for "Custom". */
export function matchPreset(reader: ReaderPrefs): Preset | null {
  return PRESETS.find((p) => Object.entries(p.fields(reader)).every(([k, v]) => equal(reader[k as keyof ReaderPrefs], v))) ?? null;
}

/** A palette change, plus the remembered light palette when the new one is light. */
export const withPalette = (palette: Palette): Partial<ReaderPrefs> =>
  isLightPalette(palette) ? { palette, lightPalette: palette } : { palette };
