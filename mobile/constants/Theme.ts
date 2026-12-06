import { Platform } from 'react-native';

export type PolymindPaletteId = 'sepia' | 'cyanotype' | 'night' | 'hc-dark' | 'hc-light';

export interface FolioPalette {
  id: PolymindPaletteId;
  name: string;
  isDark: boolean;
  bg: string;
  surface: string;
  surface2: string;
  text: string;
  heading: string;
  text2: string;
  text3: string;
  rule: string;
  accent: string;
  accentInk: string;
  danger: string;
  // Backwards-compatible aliases for existing mobile components
  base: string;
  elevated: string;
  surfaceElevated: string;
  overlay: string;
  amber: string;
  amberSoft: string;
  accentBright: string;
  accentDim: string;
  textSecondary: string;
  textMuted: string;
  border: string;
  borderAccent: string;
  borderStrong: string;
  sage: string;
  success: string;
  lavender: string;
  sky: string;
  coralSoft: string;
}

function makePalette(
  id: PolymindPaletteId,
  name: string,
  isDark: boolean,
  p: {
    bg: string;
    surface: string;
    surface2: string;
    text: string;
    heading: string;
    text2: string;
    text3: string;
    rule: string;
    accent: string;
    accentInk: string;
    danger: string;
  }
): FolioPalette {
  return {
    id,
    name,
    isDark,
    ...p,
    base: p.bg,
    elevated: p.surface,
    surfaceElevated: p.surface2,
    overlay: p.surface2,
    amber: p.accent,
    amberSoft: isDark ? 'rgba(196, 134, 106, 0.16)' : 'rgba(37, 89, 79, 0.10)',
    accentBright: p.heading,
    accentDim: p.text3,
    textSecondary: p.text2,
    textMuted: p.text2,
    border: p.rule,
    borderAccent: p.accent,
    borderStrong: p.text3,
    sage: isDark ? '#98D3B9' : '#25594F',
    success: isDark ? '#98D3B9' : '#25594F',
    lavender: isDark ? '#CEC6FF' : '#2C5394',
    sky: isDark ? '#6EC6FF' : '#2C5394',
    coralSoft: isDark ? 'rgba(224, 135, 111, 0.14)' : 'rgba(163, 49, 28, 0.10)',
  };
}

export const FOLIO_PALETTES: Record<PolymindPaletteId, FolioPalette> = {
  sepia: makePalette('sepia', 'Sepia', false, {
    bg: '#F2EADB',
    surface: '#EAE1CF',
    surface2: '#E2D8C4',
    text: '#33281D',
    heading: '#7B2D22',
    text2: '#5F5040',
    text3: '#A39580',
    rule: '#D9CDB8',
    accent: '#25594F',
    accentInk: '#F2EADB',
    danger: '#A3311C',
  }),
  cyanotype: makePalette('cyanotype', 'Folio Light', false, {
    bg: '#E8EBF0',
    surface: '#E0E4EA',
    surface2: '#D9DEE5',
    text: '#151D2D',
    heading: '#7A3A1F',
    text2: '#4E596C',
    text3: '#828C9B',
    rule: '#C5CCD7',
    accent: '#2C5394',
    accentInk: '#E8EBF0',
    danger: '#A3311C',
  }),
  night: makePalette('night', 'Night', true, {
    bg: '#0F0D0B',
    surface: '#15120F',
    surface2: '#1A1714',
    text: '#B5A58C',
    heading: '#D3AC7C',
    text2: '#8A7B65',
    text3: '#5E5446',
    rule: '#2A241D',
    accent: '#C4866A',
    accentInk: '#0F0D0B',
    danger: '#E0876F',
  }),
  'hc-dark': makePalette('hc-dark', 'High contrast dark', true, {
    bg: '#0B0A08',
    surface: '#15130F',
    surface2: '#1F1C17',
    text: '#F5EFE4',
    heading: '#A9D8FF',
    text2: '#D3CBBC',
    text3: '#8C8474',
    rule: '#4A443A',
    accent: '#FFC870',
    accentInk: '#0B0A08',
    danger: '#FF9C85',
  }),
  'hc-light': makePalette('hc-light', 'High contrast light', false, {
    bg: '#FBF8F2',
    surface: '#F3EFE6',
    surface2: '#EBE6DB',
    text: '#14110D',
    heading: '#0B3A75',
    text2: '#38332B',
    text3: '#6E675B',
    rule: '#B9B1A3',
    accent: '#8A3600',
    accentInk: '#FBF8F2',
    danger: '#A10F0F',
  }),
};

export const PolymindTypography = {
  fontFamily: {
    serif: Platform.select({ ios: 'Georgia', android: 'serif', default: 'Georgia, serif' }),
    sans: Platform.select({ ios: 'System', android: 'sans-serif', default: 'system-ui, sans-serif' }),
    mono: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  size: {
    xs: 11,
    sm: 13,
    base: 15,
    lg: 17,
    xl: 20,
    '2xl': 24,
    '3xl': 30,
  },
} as const;

export const PolymindTheme = {
  colors: FOLIO_PALETTES.sepia,
  typography: PolymindTypography,
  spacing: {
    xs: 4,
    sm: 8,
    md: 16,
    lg: 24,
    xl: 32,
  },
  // Square/sharp Folio corners (style/square-corners)
  radius: {
    xs: 2,
    sm: 2,
    md: 4,
    lg: 4,
    xl: 6,
    full: 9999,
  },
} as const;

export const CLOTH_LIGHT = ['#A5D9DD', '#DDC2CF', '#DDD3BC', '#91AEDE', '#D1D3D6'] as const;
export const CLOTH_DARK = ['#5A2622', '#223D30', '#222C43', '#6E5121', '#2E2C29'] as const;
export const CLOTH_TEXT_LIGHT = '#121B2E';
export const CLOTH_TEXT_DARK = '#EDE4D1';

export function getClothColors(isDark: boolean) {
  return {
    bg: isDark ? CLOTH_DARK : CLOTH_LIGHT,
    text: isDark ? CLOTH_TEXT_DARK : CLOTH_TEXT_LIGHT,
  };
}

export function getPolymindColors(
  mode: 'dark' | 'light' = 'light',
  palette?: PolymindPaletteId
): FolioPalette {
  if (palette && FOLIO_PALETTES[palette]) {
    return FOLIO_PALETTES[palette];
  }
  return mode === 'dark' ? FOLIO_PALETTES.night : FOLIO_PALETTES.sepia;
}
