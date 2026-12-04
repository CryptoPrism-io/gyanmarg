/** Colours are the Folio tokens in src/index.css. `<alpha-value>` mixes a token with transparent, so `bg-ink/[0.06]` works on a hex token. */
const token = (name) => `color-mix(in srgb, var(--pm-${name}) calc(<alpha-value> * 100%), transparent)`;

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    // Square corners everywhere: every rounded-* utility, pills and circles included, resolves to 0.
    borderRadius: { none: '0', sm: '0', DEFAULT: '0', md: '0', lg: '0', xl: '0', '2xl': '0', '3xl': '0', full: '0' },
    extend: {
      fontFamily: {
        serif: ['var(--pm-serif)'],
        sans: ['var(--pm-ui)'],
      },
      colors: {
        bg: token('bg'),
        surface: token('surface'),
        'surface-2': token('surface-2'),
        ink: token('text'),
        head: token('heading'),
        'ink-2': token('text-2'),
        'ink-3': token('text-3'),
        rule: token('rule'),
        accent: token('accent'),
        'accent-ink': token('accent-ink'),
        danger: token('danger'),
        'cloth-text': token('cloth-text'),
      },
      transitionTimingFunction: {
        folio: 'cubic-bezier(0.16, 1, 0.3, 1)',
      },
    },
  },
  plugins: [],
};
