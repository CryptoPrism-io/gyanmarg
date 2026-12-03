import { DEFAULT_READER, isLightPalette, type Palette, type ReaderPrefs } from './migrate';

export type PresetId = 'default' | 'calm' | 'speed' | 'low-vision' | 'night' | 'dyslexia';

export interface Preset {
  id: PresetId;
  name: string;
  why: string;
  /** The fields one tap sets. Takes the current prefs because Low vision keeps a dark room dark. */
  fields: (current: ReaderPrefs) => Partial<ReaderPrefs>;
}

/** A palette change, plus the remembered light palette when the new one is light. */
export const withPalette = (palette: Palette): Partial<ReaderPrefs> =>
  isLightPalette(palette) ? { palette, lightPalette: palette } : { palette };

/** What Polymind default resets: everything a preset can set. Quiz checks, XP and streak stay the reader's own. */
const DEFAULT_KEYS = [
  'mode', 'palette', 'lightPalette', 'nightAfterSunset', 'font', 'fontScale', 'lineHeight', 'letterSpacing', 'measure',
  'ruler', 'underlineKeyTerms', 'reduceMotion', 'celebrations', 'autoNext', 'endless', 'wpm', 'reviewSeconds',
] as const satisfies readonly (keyof ReaderPrefs)[];

const isDark = (p: Palette) => !isLightPalette(p);

export const PRESETS: readonly Preset[] = [
  {
    id: 'calm',
    name: 'Calm reader',
    why: 'One long article on warm Sepia in Newsreader. No ruler, motion or celebrations.',
    fields: () => ({
      mode: 'article', ...withPalette('sepia'), font: 'newsreader', fontScale: 1.1, lineHeight: 1.7, measure: 'medium',
      letterSpacing: 0, ruler: 'off', reduceMotion: 'on', celebrations: false, autoNext: true, endless: true,
    }),
  },
  {
    id: 'speed',
    name: 'Speed reader',
    why: 'Read twice at 400 words a minute, Lexend at 115%, narrow tall lines.',
    fields: () => ({
      mode: 'twice', wpm: 400, ...withPalette('sepia'), font: 'lexend', fontScale: 1.15, lineHeight: 1.95, measure: 'narrow',
      letterSpacing: 0.04, ruler: 'line', reduceMotion: 'off',
    }),
  },
  {
    id: 'low-vision',
    name: 'Low vision',
    why: 'High contrast, Atkinson Hyperlegible at 135%, focus ruler, key terms underlined.',
    fields: (current) => ({
      ...withPalette(isDark(current.palette) ? 'hc-dark' : 'hc-light'), font: 'atkinson', fontScale: 1.35, lineHeight: 1.9,
      measure: 'narrow', letterSpacing: 0.03, ruler: 'focus', underlineKeyTerms: true,
    }),
  },
  {
    id: 'night',
    name: 'Night reading',
    why: 'The Night palette, on by itself after sunset. Slightly larger text, no motion.',
    fields: () => ({ palette: 'night', nightAfterSunset: true, fontScale: 1.05, reduceMotion: 'on' }),
  },
  {
    id: 'dyslexia',
    name: 'Dyslexia-friendly',
    why: 'Lexend with wider letters, tall lines, a narrow column and a line ruler.',
    fields: () => ({ font: 'lexend', letterSpacing: 0.05, lineHeight: 2, measure: 'narrow', ruler: 'line', ...withPalette('sepia') }),
  },
  {
    id: 'default',
    name: 'Polymind default',
    why: 'How Polymind ships: Sepia, Lexend at 19px, line ruler.',
    fields: () => Object.fromEntries(DEFAULT_KEYS.map((k) => [k, DEFAULT_READER[k]])),
  },
];

const same = (a: unknown, b: unknown) => (typeof a === 'number' && typeof b === 'number' ? Math.abs(a - b) < 1e-6 : a === b);

/** The preset every one of whose fields the current prefs hold, or null for Custom. */
export function matchPreset(reader: ReaderPrefs): Preset | null {
  return PRESETS.find((p) => Object.entries(p.fields(reader)).every(([k, v]) => same(reader[k as keyof ReaderPrefs], v))) ?? null;
}
