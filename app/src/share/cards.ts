/**
 * Share cards as plain HTML strings at their real pixel size, drawn like a printed bookplate: a fixed palette,
 * a double rule with corner diamonds, paper grain, and the module's own plate.
 * Pure and import-free on purpose: the app renders these through html-to-image, and scripts/gen-share-pages.mjs
 * renders the same markup with Playwright for the static link previews.
 * Cards keep their own palettes whatever the reader's palette is, so the hexes here are the Folio tokens'
 * values from src/index.css (Night, Sepia, Folio cyanotype), copied rather than read.
 * With an invite, every card also prints its way in: a QR code of the invite link on a paper label, the
 * printed address when there is one, and one line on how small the start is.
 */
import qrcode from 'qrcode-generator';
import type { BadgeShare, LeagueShare, QuoteShare, ShareFormat, SharePayload, WeekShare } from './types';

/** The generic "Read with me" link card; only the static share pages draw it. */
export interface ReadCard {
  kind: 'read';
  modules: number;
  lessons: number;
}

export type CardSubject = SharePayload | ReadCard;

/**
 * The way in a card prints. `url` becomes the QR code; `address` (a short typed address, set only once the site
 * has its own domain) is printed under it; `name` is the sharer's first name for the gap line, or null for
 * "A Polymind reader"; `startMinutes` is the length of the lesson the link opens (3 when not given).
 */
export interface CardInvite {
  url: string;
  address?: string;
  name: string | null;
  startMinutes?: number;
}

/** Plates as data URLs, by `${moduleId}-${theme}`. */
export type PlateMap = Record<string, string>;

export const SIZES: Record<ShareFormat, { width: number; height: number }> = {
  story: { width: 1080, height: 1920 },
  post: { width: 1080, height: 1080 },
  link: { width: 1200, height: 630 },
};

interface Palette {
  bg: string;
  surface: string;
  text: string;
  head: string;
  text2: string;
  text3: string;
  rule: string;
  accent: string;
  dark: boolean;
}

const NIGHT: Palette = { bg: '#0F0D0B', surface: '#1A1714', text: '#B5A58C', head: '#D3AC7C', text2: '#8A7B65', text3: '#5E5446', rule: '#2A241D', accent: '#C4866A', dark: true };
const SEPIA: Palette = { bg: '#F2EADB', surface: '#EAE1CF', text: '#33281D', head: '#7B2D22', text2: '#5F5040', text3: '#A39580', rule: '#D9CDB8', accent: '#25594F', dark: false };
const CYAN: Palette = { bg: '#E8EBF0', surface: '#E0E4EA', text: '#151D2D', head: '#7A3A1F', text2: '#4E596C', text3: '#828C9B', rule: '#C5CCD7', accent: '#2C5394', dark: false };

const SERIF = "'Newsreader', Charter, 'Iowan Old Style', Georgia, serif";
const SANS = "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";

/** The read generic card uses these plates, one shelf from each part of the library. */
export const READ_PLATES = ['stoicism', 'psychology', 'ai-ml', 'ancient-empires', 'physics-engineering', 'bhagavad-gita'];

const paletteOf = (s: CardSubject, f: ShareFormat): Palette => {
  if (f === 'link') return SEPIA;
  if (s.kind === 'week') return SEPIA;
  if (s.kind === 'quote') return CYAN;
  return NIGHT;
};

/** Which plates a card draws, so the caller can load them as data URLs first. */
export function platesFor(s: CardSubject, f: ShareFormat): { moduleId: string; theme: 'dark' | 'light' }[] {
  const theme = paletteOf(s, f).dark ? 'dark' : 'light';
  if (s.kind === 'read') return READ_PLATES.map((moduleId) => ({ moduleId, theme: 'light' }));
  if ((s.kind === 'badge' || s.kind === 'quote') && s.moduleId) return [{ moduleId: s.moduleId, theme }];
  return [];
}

// ---------------------------------------------------------------- helpers

const esc = (v: string | number): string =>
  String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** Inline style from an object; numbers become px except for unitless properties. */
const UNITLESS = new Set(['opacity', 'z-index', 'line-height', 'font-weight', 'flex', 'flex-grow', 'flex-shrink', 'order']);
const st = (o: Record<string, string | number | undefined>): string =>
  Object.entries(o)
    .filter(([, v]) => v !== undefined)
    .map(([k, v]) => `${k}:${typeof v === 'number' && !UNITLESS.has(k) ? `${v}px` : v}`)
    .join(';')
    .replace(/"/g, '&quot;');

const el = (tag: string, style: Record<string, string | number | undefined>, inner = '', attrs = ''): string =>
  `<${tag}${attrs ? ` ${attrs}` : ''} style="${st(style)}">${inner}</${tag}>`;

const alpha = (hex: string, a: number): string => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};

/** `a` moved towards `b` by `t`, as a hex colour. */
const mix = (a: string, b: string, t: number): string => {
  const x = parseInt(a.slice(1), 16);
  const y = parseInt(b.slice(1), 16);
  const ch = (sh: number) => Math.round(((x >> sh) & 255) * (1 - t) + ((y >> sh) & 255) * t);
  return `#${((ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).padStart(6, '0')}`;
};

/** Plain text from a saved card: no markdown marks, one space between words, cut at a sentence when long. */
export function plainQuote(text: string, max: number): string {
  const plain = text
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[*_`#>]+/g, '')
    .replace(/^\s*[-+]\s+/gm, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^["“”]+|["“”]+$/g, '');
  if (plain.length <= max) return plain;
  const cut = plain.slice(0, max);
  const stop = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('? '), cut.lastIndexOf('! '));
  if (stop > max * 0.55) return cut.slice(0, stop + 1);
  return `${cut.slice(0, cut.lastIndexOf(' ')).replace(/[,;:.\s]+$/, '')}…`;
}

const ordinal = (n: number): string => {
  const t = n % 100;
  if (t >= 11 && t <= 13) return `${n}th`;
  return `${n}${['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;
};

const WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export const fmtMinutes = (m: number): string => (m < 60 ? `${m}m` : `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`.replace(/ 00m$/, ''));

// Paper grain: fractal noise, grey with a little alpha, laid over the card. Base64, because html-to-image
// rewrites every url(...) it finds in a style, including the filter reference inside a plain-text SVG.
const GRAIN = (dark: boolean) =>
  `url("data:image/svg+xml;base64,${btoa(
    `<svg xmlns='http://www.w3.org/2000/svg' width='240' height='240'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='3' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 ${dark ? '.85' : '.32'} 0 0 0 0 ${dark ? '.75' : '.26'} 0 0 0 0 ${dark ? '.6' : '.2'} 0 0 0 ${dark ? '.11' : '.14'} 0'/></filter><rect width='240' height='240' filter='url(#n)'/></svg>`,
  )}")`;

const diamond = (size: number, color: string, extra: Record<string, string | number> = {}) =>
  el('span', { display: 'block', width: size, height: size, background: color, transform: 'rotate(45deg)', flex: 'none', ...extra });

/** The frame every card prints inside: an outer rule, a thinner inner rule, and a diamond at each inner corner. */
function frame(p: Palette, w: number, h: number, inset: number, gap: number): string {
  const outer = el('div', { position: 'absolute', left: inset, top: inset, width: w - inset * 2, height: h - inset * 2, border: `2px solid ${alpha(p.head, p.dark ? 0.42 : 0.5)}`, 'box-sizing': 'border-box' });
  const i2 = inset + gap;
  const inner = el('div', { position: 'absolute', left: i2, top: i2, width: w - i2 * 2, height: h - i2 * 2, border: `1px solid ${alpha(p.head, p.dark ? 0.3 : 0.35)}`, 'box-sizing': 'border-box' });
  const d = Math.round(gap * 0.9);
  const corners = [
    [i2, i2],
    [w - i2, i2],
    [i2, h - i2],
    [w - i2, h - i2],
  ]
    .map(([x, y]) => diamond(d, p.dark ? p.head : p.head, { position: 'absolute', left: x - d / 2, top: y - d / 2, opacity: 0.85 }))
    .join('');
  return outer + inner + corners;
}

function ground(p: Palette, w: number, h: number): string {
  const light = p.dark
    ? `radial-gradient(115% 70% at 50% 32%, #1F1A15 0%, ${p.bg} 72%)`
    : `radial-gradient(120% 85% at 50% 40%, ${alpha('#FFFFFF', 0.38)} 0%, ${alpha('#FFFFFF', 0)} 60%), radial-gradient(150% 120% at 50% 50%, ${alpha(p.bg, 0)} 55%, ${alpha(p.text3, 0.22)} 100%)`;
  return el('div', { position: 'absolute', left: 0, top: 0, width: w, height: h, background: light });
}

const grain = (p: Palette, w: number, h: number) =>
  el('div', { position: 'absolute', left: 0, top: 0, width: w, height: h, 'background-image': GRAIN(p.dark), 'background-size': '240px 240px', 'pointer-events': 'none' });

/** "—— Polymind ——" with the tagline under it, centred or flush left. */
function wordmark(p: Palette, size: number, align: 'center' | 'left', tagline = true): string {
  const rule = (wd: number) => el('span', { display: 'block', width: wd, height: 0, 'border-top': `1px solid ${alpha(p.head, 0.55)}` });
  const row = el(
    'div',
    { display: 'flex', 'align-items': 'center', gap: Math.round(size * 0.45), 'justify-content': align === 'center' ? 'center' : 'flex-start' },
    (align === 'center' ? rule(size * 1.9) : '') +
      diamond(Math.round(size * 0.2), p.head) +
      el('span', { 'font-family': SERIF, 'font-style': 'italic', 'font-size': size, color: p.head, 'line-height': 1 }, 'Polymind') +
      diamond(Math.round(size * 0.2), p.head) +
      rule(size * 1.9),
  );
  const tag = tagline
    ? el('div', { 'font-family': SANS, 'font-size': Math.round(size * 0.5), color: p.text2, 'margin-top': Math.round(size * 0.42), 'text-align': align, 'letter-spacing': 0 }, 'Big ideas, one short lesson at a time')
    : '';
  return el('div', {}, row + tag);
}

const kicker = (p: Palette, text: string, size: number, align: 'center' | 'left' = 'center', color = p.head) =>
  el(
    'div',
    { display: 'flex', 'align-items': 'center', gap: Math.round(size * 0.5), 'justify-content': align === 'center' ? 'center' : 'flex-start', 'font-family': SERIF, 'font-style': 'italic', 'font-size': size, color, 'line-height': 1.1 },
    (align === 'center' ? diamond(Math.round(size * 0.22), color, { opacity: 0.8 }) : '') + el('span', {}, esc(text)) + (align === 'center' ? diamond(Math.round(size * 0.22), color, { opacity: 0.8 }) : ''),
  );

/** An engraved guilloche band: wavy rings phase-shifted around a centre, like a banknote or a bookplate border. */
function rosette(size: number, color: string, opacity: number): string {
  const c = size / 2;
  const lines: string[] = [];
  const N = 14;
  for (let k = 0; k < N; k++) {
    const pts: string[] = [];
    for (let i = 0; i <= 720; i++) {
      const t = (i / 720) * Math.PI * 2;
      const r = c * (0.74 + 0.16 * Math.sin(18 * t + (k * 2 * Math.PI) / N) * Math.cos(3 * t));
      pts.push(`${(c + r * Math.cos(t)).toFixed(1)},${(c + r * Math.sin(t)).toFixed(1)}`);
    }
    lines.push(`<polyline points="${pts.join(' ')}"/>`);
  }
  return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" style="position:absolute;left:0;top:0"><g fill="none" stroke="${color}" stroke-width="1" opacity="${opacity}">${lines.join('')}<circle cx="${c}" cy="${c}" r="${c * 0.5}" stroke-width="1.5"/><circle cx="${c}" cy="${c}" r="${c * 0.47}"/></g></svg>`;
}

/**
 * The seal: a diamond square behind two rings, a line of italic around the ring, a dotted ring, and the
 * module's plate (or an engraved rosette with the badge's number) in the middle.
 */
function seal(p: Palette, size: number, ringText: string, inner: string): string {
  const c = size / 2;
  const ring = c * 0.86;
  const fs = Math.max(18, Math.round(size * 0.034));
  const circ = 2 * Math.PI * ring;
  const unit = `${ringText}  ·  `;
  const fit = Math.max(1, Math.floor(circ / (unit.length * fs * 0.43)));
  const line = unit.repeat(fit);
  const ticks = Array.from({ length: 72 }, (_, i) => {
    const a = (i / 72) * Math.PI * 2;
    const r1 = c * 0.955;
    const r2 = c * (i % 6 === 0 ? 0.92 : 0.94);
    return `<line x1="${(c + r1 * Math.cos(a)).toFixed(1)}" y1="${(c + r1 * Math.sin(a)).toFixed(1)}" x2="${(c + r2 * Math.cos(a)).toFixed(1)}" y2="${(c + r2 * Math.sin(a)).toFixed(1)}"/>`;
  }).join('');
  const sq = size * 0.7;
  const svg = `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" style="position:absolute;left:0;top:0;overflow:visible">
<defs><path id="ring" d="M ${c} ${c - ring} a ${ring} ${ring} 0 1 1 -0.01 0"/></defs>
<g fill="none" stroke="${p.head}">
<rect x="${c - sq / 2}" y="${c - sq / 2}" width="${sq}" height="${sq}" transform="rotate(45 ${c} ${c})" stroke-opacity=".38" stroke-width="1.5"/>
<rect x="${c - sq / 2 + 10}" y="${c - sq / 2 + 10}" width="${sq - 20}" height="${sq - 20}" transform="rotate(45 ${c} ${c})" stroke-opacity=".22" stroke-width="1"/>
<circle cx="${c}" cy="${c}" r="${c * 0.985}" stroke-opacity=".85" stroke-width="2"/>
<circle cx="${c}" cy="${c}" r="${c * 0.9}" stroke-opacity=".5" stroke-width="1"/>
<g stroke-opacity=".55" stroke-width="1.2">${ticks}</g>
<circle cx="${c}" cy="${c}" r="${c * 0.79}" stroke-opacity=".6" stroke-width="1.5"/>
<circle cx="${c}" cy="${c}" r="${c * 0.765}" stroke-opacity=".45" stroke-width="2" stroke-dasharray="2 7"/>
</g>
<text font-family="${SERIF.replace(/"/g, "'")}" font-style="italic" font-size="${fs}" fill="${p.head}" fill-opacity=".9"><textPath href="#ring" textLength="${(circ * 0.995).toFixed(1)}" lengthAdjust="spacing">${esc(line)}</textPath></text>
</svg>`;
  const hole = c * 0.74 * 2;
  const centre = el('div', { position: 'absolute', left: c - hole / 2, top: c - hole / 2, width: hole, height: hole, 'border-radius': '50%', overflow: 'hidden', background: p.dark ? p.bg : p.surface }, inner);
  return el('div', { position: 'relative', width: size, height: size, flex: 'none' }, svg + centre);
}

/** A plate as printed ink: on paper it multiplies, so the plate's own white takes the card's paper colour. */
const plateImg = (src: string, p: Palette, extra: Record<string, string | number> = {}) =>
  `<img src="${src}" alt="" style="${st({ display: 'block', width: '100%', height: '100%', 'object-fit': 'cover', 'mix-blend-mode': p.dark ? 'normal' : 'multiply', ...extra })}">`;

function sealFor(p: Palette, s: BadgeShare, size: number, plates: PlateMap, date: Date): string {
  const plate = s.moduleId ? plates[`${s.moduleId}-${p.dark ? 'dark' : 'light'}`] : undefined;
  const ring = Number.isNaN(date.getTime()) ? `${s.name}  ·  Polymind` : `${s.name}  ·  Polymind  ·  ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
  if (plate) return seal(p, size, ring, plateImg(plate, p, { 'object-position': '50% 42%' }));
  const hole = size * 0.74;
  const first = s.facts[0];
  const disc = hole * 0.46;
  const centre =
    rosette(hole, p.head, 0.34) +
    el('div', { position: 'absolute', left: (hole - disc) / 2, top: (hole - disc) / 2, width: disc, height: disc, 'border-radius': '50%', background: p.dark ? p.bg : p.surface }) +
    el(
      'div',
      { position: 'absolute', left: 0, top: 0, width: hole, height: hole, display: 'flex', 'flex-direction': 'column', 'align-items': 'center', 'justify-content': 'center', 'text-align': 'center' },
      first
        ? el('div', { 'font-family': SERIF, 'font-size': Math.round(hole * (first.value.length > 3 ? 0.13 : first.value.length > 2 ? 0.17 : 0.22)), 'font-weight': 500, color: p.head, 'line-height': 1, 'font-variant-numeric': 'lining-nums' }, esc(first.value)) +
            el('div', { 'font-family': SERIF, 'font-style': 'italic', 'font-size': Math.round(hole * 0.052), color: p.text, 'margin-top': Math.round(hole * 0.02), 'max-width': disc * 0.86, 'line-height': 1.15 }, esc(first.label))
        : diamond(Math.round(hole * 0.12), p.head),
    );
  return seal(p, size, ring, centre);
}

/** Up to three numbers in columns, split by hairlines. */
function facts(p: Palette, list: { value: string; label: string }[], valueSize: number, labelSize: number, color = p.head): string {
  if (!list.length) return '';
  return el(
    'div',
    { display: 'flex', 'justify-content': 'center', 'border-top': `1px solid ${alpha(p.head, 0.35)}`, 'padding-top': Math.round(valueSize * 0.55) },
    list
      .slice(0, 3)
      .map((f, i) =>
        el(
          'div',
          { flex: 1, 'text-align': 'center', 'border-left': i ? `1px solid ${alpha(p.head, 0.22)}` : undefined },
          el('div', { 'font-family': SERIF, 'font-size': valueSize, 'font-weight': 500, color, 'line-height': 1, 'font-variant-numeric': 'lining-nums tabular-nums' }, esc(f.value)) +
            el('div', { 'font-family': SANS, 'font-size': labelSize, color: p.text2, 'margin-top': Math.round(labelSize * 0.55) }, esc(f.label)),
        ),
      )
      .join(''),
  );
}

/** Facts as one italic line, "80 lessons · 11 days", for cards with no room for columns. */
const factLine = (p: Palette, list: { value: string; label: string }[], size: number, align: 'center' | 'left' = 'center'): string =>
  list.length
    ? el(
        'div',
        { 'font-family': SERIF, 'font-size': size, color: p.text, 'text-align': align, 'font-variant-numeric': 'lining-nums' },
        list.slice(0, 3).map((f) => `<span style="color:${p.head};font-weight:500">${esc(f.value)}</span> <span style="font-style:italic">${esc(f.label)}</span>`).join(`<span style="color:${p.text3}">&nbsp;&nbsp;·&nbsp;&nbsp;</span>`),
      )
    : '';

const titleSize = (text: string, base: number) => (text.length > 30 ? base * 0.68 : text.length > 20 ? base * 0.82 : base);

// ---------------------------------------------------------------- the cards

function badgeCard(s: BadgeShare, f: Exclude<ShareFormat, 'link'>, p: Palette, plates: PlateMap, date: Date): string {
  const story = f === 'story';
  const sealSize = story ? 760 : 500;
  const t = titleSize(s.name, story ? 108 : 74);
  return el(
    'div',
    { position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, display: 'flex', 'flex-direction': 'column', 'align-items': 'center', padding: story ? '178px 120px 150px' : '92px 110px 88px', 'box-sizing': 'border-box', 'text-align': 'center' },
    kicker(p, 'Badge earned', story ? 44 : 32) +
      el('div', { 'margin-top': story ? 84 : 34 }, sealFor(p, s, sealSize, plates, date)) +
      el('div', { 'font-family': SERIF, 'font-size': Math.round(t), color: p.head, 'line-height': 1.04, 'margin-top': story ? 92 : 36, 'max-width': story ? 840 : 860 }, esc(s.name)) +
      el('div', { 'font-family': SERIF, 'font-style': 'italic', 'font-size': story ? 42 : 30, color: p.text, 'line-height': 1.3, 'margin-top': story ? 26 : 14, 'max-width': story ? 760 : 820, 'text-wrap': 'balance' }, esc(plainQuote(s.description, story ? 120 : 80))) +
      el('div', { flex: 1 }) +
      (story ? el('div', { width: '100%' }, facts(p, s.facts, 82, 30)) : factLine(p, s.facts, 28)) +
      el('div', { 'margin-top': story ? 84 : 26 }, wordmark(p, story ? 44 : 30, 'center', story)),
  );
}

function weekTitle(s: WeekShare): [string, string] {
  const days = s.xpByDay.filter((x) => x > 0).length;
  if (days === 7) return ['Seven days,', 'one habit.'];
  if (days >= 2) return [`${WORDS[days]} days,`, 'one habit.'];
  return ['A week of reading,', 'one page at a time.'];
}

function weekChart(p: Palette, s: WeekShare, w: number, h: number, scale: number, today: number): string {
  const max = Math.max(1, ...s.xpByDay);
  const gap = Math.round(w * 0.035);
  const barW = (w - gap * 6) / 7;
  const labelH = Math.round(54 * scale);
  const valueH = Math.round(40 * scale);
  const plotH = h - labelH - valueH;
  const bars = s.xpByDay
    .map((xp, i) => {
      const bh = xp > 0 ? Math.max(Math.round(plotH * 0.04), Math.round((xp / max) * plotH)) : 0;
      const x = i * (barW + gap);
      const color = i === today ? p.head : p.accent;
      const value = xp > 0 ? el('div', { position: 'absolute', left: x, width: barW, top: valueH + plotH - bh - Math.round(34 * scale), 'text-align': 'center', 'font-family': SANS, 'font-size': Math.round(22 * scale), color: p.text2, 'font-variant-numeric': 'tabular-nums' }, esc(xp)) : '';
      const bar = xp > 0
        ? el('div', { position: 'absolute', left: x, width: barW, top: valueH + plotH - bh, height: bh, background: color }, el('div', { position: 'absolute', left: 0, right: 0, top: 0, height: Math.max(2, Math.round(4 * scale)), background: alpha('#FFFFFF', 0.18) }))
        : diamond(Math.round(10 * scale), p.text3, { position: 'absolute', left: x + barW / 2 - 5 * scale, top: valueH + plotH - 16 * scale });
      const day = el('div', { position: 'absolute', left: x, width: barW, top: valueH + plotH + Math.round(14 * scale), 'text-align': 'center', 'font-family': SERIF, 'font-style': 'italic', 'font-size': Math.round(34 * scale), color: i === today ? p.head : p.text2 }, 'MTWTFSS'[i]);
      return value + bar + day;
    })
    .join('');
  const base = el('div', { position: 'absolute', left: -8, right: -8, top: valueH + plotH, height: 0, 'border-top': `2px solid ${alpha(p.text, 0.55)}` });
  const guides = [0.5, 1]
    .map((g) => el('div', { position: 'absolute', left: 0, right: 0, top: valueH + plotH - plotH * g, height: 0, 'border-top': `1px dashed ${alpha(p.text3, 0.5)}` }))
    .join('');
  return el('div', { position: 'relative', width: w, height: h }, guides + bars + base);
}

function weekNumbers(p: Palette, s: WeekShare, vs: number, ls: number): string {
  const list = [
    { value: String(s.lessons), label: s.lessons === 1 ? 'lesson' : 'lessons' },
    { value: fmtMinutes(s.minutes), label: 'reading' },
    { value: String(s.streak), label: s.streak === 1 ? 'day streak' : 'day streak' },
  ];
  return el(
    'div',
    { display: 'flex', 'border-top': `1px solid ${alpha(p.head, 0.4)}`, 'border-bottom': `1px solid ${alpha(p.head, 0.4)}`, padding: `${Math.round(vs * 0.42)}px 0` },
    list
      .map((f, i) =>
        el(
          'div',
          { flex: i === 1 ? 1.5 : 1, 'padding-left': i ? Math.round(vs * 0.36) : 0, 'border-left': i ? `1px solid ${alpha(p.head, 0.25)}` : undefined },
          el('div', { 'font-family': SERIF, 'font-size': vs, 'font-weight': 500, color: p.text, 'line-height': 1, 'white-space': 'nowrap', 'font-variant-numeric': 'lining-nums' }, esc(f.value)) +
            el('div', { 'font-family': SANS, 'font-size': ls, color: p.text2, 'margin-top': Math.round(ls * 0.5) }, esc(f.label)),
        ),
      )
      .join(''),
  );
}

function weekCard(s: WeekShare, f: Exclude<ShareFormat, 'link'>, p: Palette, date: Date): string {
  const story = f === 'story';
  const [a, b] = weekTitle(s);
  const total = s.xpByDay.reduce((n, x) => n + x, 0);
  const today = (date.getDay() + 6) % 7;
  const pad = story ? 112 : 96;
  const inner = (story ? 1080 : 1080) - pad * 2;
  const quote = story && s.quote
    ? el(
        'div',
        { 'border-left': `4px solid ${p.head}`, 'padding-left': 36, 'margin-top': 40 },
        el('div', { 'font-family': SERIF, 'font-style': 'italic', 'font-size': 44, color: p.text, 'line-height': 1.32 }, `“${esc(plainQuote(s.quote.text, 150))}”`) +
          el('div', { 'font-family': SANS, 'font-size': 28, color: p.text2, 'margin-top': 18 }, esc(s.quote.author)),
      )
    : '';
  return el(
    'div',
    { position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, display: 'flex', 'flex-direction': 'column', padding: story ? `168px ${pad}px 150px` : `88px ${pad}px 82px`, 'box-sizing': 'border-box' },
    kicker(p, s.label, story ? 40 : 30, 'left', p.accent) +
      el('div', { 'font-family': SERIF, 'font-size': story ? 124 : 80, color: p.head, 'line-height': 1.0, 'margin-top': story ? 30 : 16 }, `${esc(a)}${story ? '<br>' : ' '}<span style="font-style:italic;color:${p.accent}">${esc(b)}</span>`) +
      el('div', { 'margin-top': story ? 80 : 38 }, weekNumbers(p, s, story ? 92 : 62, story ? 30 : 24)) +
      el('div', { 'margin-top': story ? 84 : 36 }, weekChart(p, s, inner, story ? 440 : 380, story ? 1 : 0.8, today)) +
      el('div', { 'font-family': SERIF, 'font-style': 'italic', 'font-size': story ? 34 : 26, color: p.text2, 'margin-top': story ? 26 : 8 }, total > 0 ? `${esc(total.toLocaleString('en-US'))} XP this week, from lessons finished` : 'XP counts from the lessons you finish') +
      el('div', { flex: 1 }) +
      quote +
      el('div', { 'margin-top': story ? 80 : 0 }, wordmark(p, story ? 44 : 30, 'center', story)),
  );
}

const quoteSize = (len: number, story: boolean) => {
  const steps = story ? [[60, 100], [110, 88], [170, 76], [240, 64], [9999, 54]] : [[60, 76], [110, 64], [170, 54], [240, 46], [9999, 40]];
  return steps.find(([n]) => len <= n)![1];
};

/** The full quote. `foot` (the way in, on an invite) takes the wordmark's place. */
function quoteCard(s: QuoteShare, f: Exclude<ShareFormat, 'link'>, p: Palette, plates: PlateMap, foot?: string): string {
  const story = f === 'story';
  const text = plainQuote(s.text, story ? 320 : 260);
  const plate = s.moduleId ? plates[`${s.moduleId}-light`] : undefined;
  const pw = story ? 820 : 640;
  const fade = 'radial-gradient(118% 100% at 88% 6%, #000 30%, rgba(0,0,0,.55) 52%, transparent 74%)';
  const art = plate
    ? el(
        'div',
        { position: 'absolute', right: story ? -40 : -30, top: story ? -30 : -40, width: pw, height: pw * 1.25, opacity: 0.95, '-webkit-mask-image': fade, 'mask-image': fade },
        plateImg(plate, p),
      )
    : '';
  const by = [s.author, s.source].filter(Boolean) as string[];
  const attribution = by.length
    ? el(
        'div',
        { display: 'flex', 'align-items': 'center', gap: 22, 'margin-top': story ? 64 : 40 },
        el('span', { display: 'block', width: story ? 72 : 56, height: 0, 'border-top': `2px solid ${p.head}` }) +
          el(
            'div',
            {},
            (s.author ? el('div', { 'font-family': SERIF, 'font-size': story ? 42 : 34, 'font-weight': 500, color: p.text }, esc(s.author)) : '') +
              (s.source ? el('div', { 'font-family': SERIF, 'font-style': 'italic', 'font-size': story ? 34 : 27, color: p.text2, 'margin-top': 6 }, esc(s.source)) : ''),
          ),
      )
    : '';
  return (
    art +
    el(
      'div',
      { position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, display: 'flex', 'flex-direction': 'column', padding: story ? '170px 120px 150px' : '96px 104px 84px', 'box-sizing': 'border-box' },
      el('div', { flex: story ? 2.6 : 1 }) +
        el('div', { 'font-family': SERIF, 'font-size': story ? 300 : 230, color: p.head, 'line-height': 0.7, height: story ? 150 : 112, 'margin-left': -10 }, '“') +
        el('div', { 'font-family': SERIF, 'font-size': quoteSize(text.length, story), color: p.text, 'line-height': 1.2, 'margin-top': story ? 30 : 18, 'max-width': story ? 860 : 860, 'text-wrap': 'pretty' }, esc(text)) +
        attribution +
        el('div', { flex: 1 }) +
        (foot ? el('div', { 'margin-top': story ? 60 : 28 }, foot) : el('div', { 'margin-top': story ? 60 : 24 }, wordmark(p, story ? 44 : 30, story ? 'center' : 'left', story))),
    )
  );
}

function podium(p: Palette, s: LeagueShare, w: number, h: number, scale: number): string {
  const order = [1, 0, 2].filter((i) => s.podium[i]);
  const heights = [1, 0.76, 0.58];
  const gap = Math.round(22 * scale);
  const colW = (w - gap * 2) / 3;
  const cols = order
    .map((i, k) => {
      const m = s.podium[i];
      const ch = Math.round(h * heights[i] * 0.84);
      const x = (s.podium.length < 3 ? (3 - s.podium.length) * (colW + gap) / 2 : 0) + k * (colW + gap);
      const me = m.you;
      const label = el(
        'div',
        // Anchored to the column's top, with its own line height, so the page's stylesheet can't push it behind the column.
        { position: 'absolute', left: x, width: colW, bottom: ch + 12 + Math.round(14 * scale), 'text-align': 'center', 'line-height': 1.2 },
        (me ? el('div', { 'font-family': SERIF, 'font-style': 'italic', 'font-size': Math.round(28 * scale), color: p.accent, 'margin-bottom': Math.round(4 * scale) }, 'you') : el('div', { height: Math.round(36 * scale) })) +
          el('div', { 'font-family': SERIF, 'font-size': Math.round(38 * scale), color: me ? p.head : p.text, 'white-space': 'nowrap', overflow: 'hidden', 'text-overflow': 'ellipsis' }, esc(m.name)) +
          el('div', { 'font-family': SANS, 'font-size': Math.round(24 * scale), color: p.text2, 'margin-top': Math.round(4 * scale), 'font-variant-numeric': 'tabular-nums' }, `${esc(m.xp.toLocaleString('en-US'))} XP`),
      );
      const block = el(
        'div',
        {
          position: 'absolute', left: x, width: colW, top: h - ch, height: ch, 'box-sizing': 'border-box',
          border: `${me ? 3 : 1.5}px solid ${me ? p.head : alpha(p.head, 0.45)}`, 'border-bottom': '0',
          background: p.dark ? `linear-gradient(${me ? '#2C231A' : '#1D1915'}, ${p.bg})` : `linear-gradient(${alpha(p.head, me ? 0.12 : 0.05)}, ${alpha(p.head, 0)})`,
          'text-align': 'center', 'padding-top': Math.round(26 * scale),
        },
        el('div', { 'font-family': SERIF, 'font-size': Math.round(140 * scale), color: me ? p.head : alpha(p.head, 0.8), 'line-height': 1, 'font-variant-numeric': 'lining-nums' }, String(i + 1)) +
          el('div', { margin: `${Math.round(18 * scale)}px auto 0`, width: Math.round(46 * scale), height: 0, 'border-top': `1px solid ${alpha(p.head, 0.5)}` }),
      );
      return label + block;
    })
    .join('');
  const plinth =
    el('div', { position: 'absolute', left: -Math.round(30 * scale), right: -Math.round(30 * scale), top: h, height: 0, 'border-top': `3px solid ${alpha(p.head, 0.7)}` }) +
    el('div', { position: 'absolute', left: -Math.round(50 * scale), right: -Math.round(50 * scale), top: h + Math.round(10 * scale), height: 0, 'border-top': `1px solid ${alpha(p.head, 0.4)}` });
  return el('div', { position: 'relative', width: w, height: h + 12 }, cols + plinth);
}

function leagueCard(s: LeagueShare, f: Exclude<ShareFormat, 'link'>, p: Palette): string {
  const story = f === 'story';
  const onPodium = s.podium.some((m) => m.you);
  return el(
    'div',
    { position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, display: 'flex', 'flex-direction': 'column', 'align-items': 'center', padding: story ? '190px 130px 150px' : '92px 120px 84px', 'box-sizing': 'border-box', 'text-align': 'center' },
    kicker(p, `${s.tierName} league · this week`, story ? 42 : 32) +
      el('div', { 'font-family': SERIF, 'font-size': story ? 132 : 92, color: p.head, 'line-height': 1, 'margin-top': story ? 48 : 26 }, `I placed ${esc(ordinal(s.rank))}`) +
      (onPodium ? '' : el('div', { 'font-family': SERIF, 'font-style': 'italic', 'font-size': story ? 40 : 30, color: p.text, 'margin-top': story ? 26 : 14 }, 'The top three this week')) +
      el('div', { flex: 1 }) +
      podium(p, s, story ? 800 : 760, story ? 1080 : 480, story ? 1.15 : 0.9) +
      el('div', { 'margin-top': story ? 110 : 52 }, wordmark(p, story ? 44 : 30, 'center', story)),
  );
}

// ---------------------------------------------------------------- the 1.91:1 link card

interface LinkText {
  kick: string;
  title: string;
  line?: string;
  italicTitle?: boolean;
  facts?: { value: string; label: string }[];
}

function linkText(s: CardSubject): LinkText {
  switch (s.kind) {
    case 'badge':
      return { kick: 'Badge earned', title: s.name, line: plainQuote(s.description, 90), facts: s.facts };
    case 'week':
      return { kick: s.label, title: `${s.lessons} ${s.lessons === 1 ? 'lesson' : 'lessons'}, ${fmtMinutes(s.minutes)} of reading`, line: `A ${s.streak}-day streak on Polymind.` };
    case 'quote':
      return { kick: s.source ? `From ${s.source}` : 'A line worth keeping', title: `“${plainQuote(s.text, 150)}”`, line: s.author, italicTitle: true };
    case 'league':
      return { kick: `${s.tierName} league · this week`, title: `I placed ${ordinal(s.rank)}`, line: 'A weekly reading league on Polymind.' };
    case 'read':
      return { kick: 'Big ideas, one short lesson at a time', title: 'Read with me on Polymind', line: `${s.modules} modules, ${s.lessons.toLocaleString('en-US')} short lessons. Free to read.` };
  }
}

function linkArt(s: CardSubject, p: Palette, w: number, h: number, plates: PlateMap, date: Date): string {
  const box = (inner: string, bg = p.surface) => el('div', { position: 'relative', width: w, height: h, overflow: 'hidden', background: bg, border: `1px solid ${alpha(p.head, 0.4)}`, 'box-sizing': 'border-box' }, inner);
  if (s.kind === 'read') {
    const g = 8;
    const cw = (w - 2 - g * 4) / 3;
    const chh = (h - 2 - g * 3) / 2;
    return box(
      READ_PLATES.map((id, i) => el('div', { position: 'absolute', left: g + (i % 3) * (cw + g), top: g + Math.floor(i / 3) * (chh + g), width: cw, height: chh, overflow: 'hidden' }, plates[`${id}-light`] ? plateImg(plates[`${id}-light`], p) : '')).join(''),
    );
  }
  if (s.kind === 'badge') {
    const size = Math.min(w, h) - 36;
    return box(el('div', { position: 'absolute', left: (w - size) / 2, top: (h - size) / 2 }, sealFor(p, s, size, plates, date)), p.bg);
  }
  if (s.kind === 'quote') {
    const plate = s.moduleId ? plates[`${s.moduleId}-light`] : undefined;
    if (plate) return box(plateImg(plate, p));
    return box(el('div', { position: 'absolute', left: 0, right: 0, top: h * 0.18, 'text-align': 'center', 'font-family': SERIF, 'font-size': h * 0.7, color: alpha(p.head, 0.8), 'line-height': 0.8 }, '“'), p.bg);
  }
  if (s.kind === 'week') {
    return box(el('div', { position: 'absolute', left: 34, top: 40 }, weekChart(p, s, w - 68, h - 70, 0.62, (date.getDay() + 6) % 7)), p.bg);
  }
  return box(el('div', { position: 'absolute', left: 56, top: 64 }, podium(p, s, w - 112, h - 104, 0.62)), p.bg);
}

function linkCard(s: CardSubject, p: Palette, plates: PlateMap, date: Date): string {
  const { width: W, height: H } = SIZES.link;
  const t = linkText(s);
  const artW = 468;
  const artH = 506;
  const tSize = t.italicTitle ? (t.title.length > 110 ? 34 : t.title.length > 70 ? 40 : 48) : t.title.length > 34 ? 52 : 62;
  const left = el(
    'div',
    { position: 'absolute', left: 84, top: 78, width: W - artW - 84 - 62 - 54, bottom: 70, display: 'flex', 'flex-direction': 'column' },
    kicker(p, t.kick, 28, 'left', p.accent) +
      el('div', { 'font-family': SERIF, 'font-style': t.italicTitle ? 'italic' : 'normal', 'font-size': tSize, color: t.italicTitle ? p.text : p.head, 'line-height': 1.08, 'margin-top': 22, 'text-wrap': 'pretty' }, esc(t.title)) +
      (t.line ? el('div', { 'font-family': t.italicTitle ? SANS : SERIF, 'font-size': t.italicTitle ? 24 : 27, color: p.text2, 'line-height': 1.35, 'margin-top': 18 }, esc(t.line)) : '') +
      el('div', { flex: 1 }) +
      (t.facts?.length ? el('div', { 'margin-bottom': 34 }, factLine(p, t.facts, 30, 'left')) : '') +
      wordmark(p, 30, 'left', false),
  );
  const art = el('div', { position: 'absolute', left: W - artW - 62, top: (H - artH) / 2 }, linkArt(s, p, artW, artH, plates, date));
  return left + art;
}

// ---------------------------------------------------------------- the way in (invite cards)

/** The sharer as the gap line names them: the first word only, at most 20 characters; null reads as "A Polymind reader". */
const firstName = (name: string | null): string | null => {
  const word = (name ?? '').trim().split(/\s+/)[0] ?? '';
  return word ? [...word].slice(0, 20).join('') : null;
};

const count = (n: number, one: string, many: string) => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;
const STREAK_LABEL = /^days? (streak|in a row)$/;

const factNumber = (list: { value: string; label: string }[], test: RegExp): number | undefined => {
  const hit = list.find((f) => test.test(f.label));
  const n = hit ? Number(hit.value.replace(/[,\s]/g, '')) : NaN;
  return Number.isFinite(n) && n > 0 ? n : undefined;
};

/** Time as the gap states it: whole hours from two hours up, else minutes. */
const timeAhead = (minutes: number): string => (minutes >= 120 ? count(Math.floor(minutes / 60), 'hour', 'hours') : count(minutes, 'minute', 'minutes'));

/**
 * How far ahead the sharer is, from their own numbers only: streak days first, then lessons, then reading time
 * (and XP for a league card, which carries nothing else). Null when the card has no number to measure by.
 */
export function gapAhead(s: CardSubject): string | null {
  switch (s.kind) {
    case 'badge': {
      const days = s.streakDays && s.streakDays > 0 ? s.streakDays : factNumber(s.facts, STREAK_LABEL);
      if (days) return count(days, 'day', 'days');
      const lessons = factNumber(s.facts, /^lessons?$/);
      if (lessons) return count(lessons, 'lesson', 'lessons');
      const minutes = factNumber(s.facts, /^minutes?$/);
      return minutes ? timeAhead(minutes) : null;
    }
    case 'week':
      if (s.streak >= 2) return count(s.streak, 'day', 'days');
      if (s.lessons > 0) return count(s.lessons, 'lesson', 'lessons');
      return s.minutes > 0 ? timeAhead(s.minutes) : null;
    case 'league': {
      const xp = s.podium.find((m) => m.you)?.xp;
      return xp && xp > 0 ? `${xp.toLocaleString('en-US')} XP` : null;
    }
    default:
      return null;
  }
}

/** "Asha is 30 days ahead." with the name and the number in the heading ink; nothing when there is no number. */
function gapLine(p: Palette, s: CardSubject, name: string | null, size: number, align: 'center' | 'left' = 'center'): string {
  const ahead = gapAhead(s);
  if (!ahead) return '';
  const who = firstName(name);
  const lead = who ? `<span style="color:${p.head};font-style:normal">${esc(who)}</span>` : 'A Polymind reader';
  return el(
    'div',
    { 'font-family': SERIF, 'font-style': 'italic', 'font-size': size, color: p.text, 'line-height': 1.2, 'text-align': align, 'text-wrap': 'balance', 'font-variant-numeric': 'lining-nums' },
    `${lead} is <span style="color:${p.head};font-style:normal">${esc(ahead)}</span> ahead.`,
    'data-gap=""',
  );
}

/** A centred ornament: hairline, diamond, hairline. */
const ornament = (p: Palette, width: number, d: number) => {
  const line = el('span', { display: 'block', width, height: 0, 'border-top': `1px solid ${alpha(p.head, 0.5)}` });
  return el('div', { display: 'flex', 'align-items': 'center', 'justify-content': 'center', gap: Math.round(d * 1.4) }, line + diamond(d, p.head, { opacity: 0.85 }) + line);
};

/** The link as bytes, one character each, so non-ASCII letters encode as UTF-8 in the QR's byte mode. */
const utf8 = (s: string): string => String.fromCharCode(...new TextEncoder().encode(s));

/**
 * The QR code as a pasted-in paper label: ink modules on paper with a quiet zone of four modules, a hairline edge
 * and a second rule just outside it, like the frame. Dark cards get a brass label, so the code stays dark on light.
 */
function qrLabel(p: Palette, url: string, size: number): string {
  const qr = qrcode(0, 'M');
  qr.addData(utf8(url), 'Byte');
  qr.make();
  const n = qr.getModuleCount();
  const cells = n + 8;
  let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c + 4} ${r + 4}h1v1h-1z`;
  const paper = p.dark ? p.head : mix(p.bg, '#FFFFFF', 0.6);
  const ink = p.dark ? p.bg : p.text;
  const svg = `<svg data-qr="" width="${size}" height="${size}" viewBox="0 0 ${cells} ${cells}" shape-rendering="crispEdges" style="display:block"><rect width="${cells}" height="${cells}" fill="${paper}"/><path d="${d}" fill="${ink}"/></svg>`;
  const ring = Math.max(5, Math.round(size * 0.035));
  return el(
    'div',
    // Sized as a border box on purpose: the app's stylesheet makes every box border-box, the static pages' does not.
    { position: 'relative', flex: 'none', width: size + ring * 2 + 2, height: size + ring * 2 + 2, padding: ring, border: `1px solid ${alpha(p.head, p.dark ? 0.45 : 0.5)}`, 'box-sizing': 'border-box' },
    el('div', { width: size, height: size, outline: `1px solid ${alpha(p.head, p.dark ? 0.6 : 0.4)}` }, svg),
  );
}

/**
 * The band at the foot of an invite card: the start line, the printed address (or a hint to scan) and the wordmark
 * on the left, the QR label in the bottom corner.
 */
function wayIn(p: Palette, inv: CardInvite, lead: string, scale: number): string {
  const qrSize = Math.round(232 * scale);
  const address = inv.address?.trim();
  const words = el(
    'div',
    { flex: 1, 'min-width': 0, display: 'flex', 'flex-direction': 'column', 'min-height': qrSize + Math.round(scale * 12) },
    el('div', { 'font-family': SERIF, 'font-size': Math.round(50 * scale), color: p.head, 'line-height': 1.12, 'text-wrap': 'balance' }, lead, 'data-start=""') +
      (address
        ? el('div', { 'font-family': SERIF, 'font-style': 'italic', 'font-size': Math.round(36 * scale), color: p.accent, 'margin-top': Math.round(14 * scale), 'white-space': 'nowrap', overflow: 'hidden', 'text-overflow': 'ellipsis' }, esc(address), 'data-address=""')
        : el('div', { 'font-family': SANS, 'font-size': Math.round(26 * scale), color: p.text2, 'margin-top': Math.round(16 * scale) }, 'Scan the code to open the lesson')) +
      el('div', { flex: 1, 'min-height': Math.round(24 * scale) }) +
      wordmark(p, Math.round(36 * scale), 'left', false),
  );
  return el(
    'div',
    { display: 'flex', 'align-items': 'flex-end', gap: Math.round(44 * scale), 'border-top': `1px solid ${alpha(p.head, 0.35)}`, 'padding-top': Math.round(40 * scale), width: '100%', 'box-sizing': 'border-box', 'text-align': 'left' },
    words + qrLabel(p, inv.url, qrSize),
    'data-way-in=""',
  );
}

const minutesOf = (inv: CardInvite): number => (inv.startMinutes && inv.startMinutes > 0 ? Math.round(inv.startMinutes) : 3);
const startLine = (inv: CardInvite) => `Start yours in ${minutesOf(inv)}&nbsp;minutes.`;
const answerLine = (p: Palette, inv: CardInvite) => `The answer: <span style="color:${p.accent};font-style:italic">${minutesOf(inv)}&nbsp;minutes</span> on Polymind`;
const readLine = (s: QuoteShare, inv: CardInvite) => (s.lessonId ? `Read the lesson in ${minutesOf(inv)}&nbsp;minutes.` : `Start reading in ${minutesOf(inv)}&nbsp;minutes.`);

/** The win, as the card's headline. */
function winOf(s: BadgeShare | WeekShare | LeagueShare): string {
  if (s.kind === 'badge') return s.streakDays && s.streakDays > 0 ? `${count(s.streakDays, 'day', 'days')} in a row.` : `${s.name.replace(/[.!]+$/, '')}.`;
  if (s.kind === 'league') return `${ordinal(s.rank)} in ${s.tierName} league.`;
  const days = s.xpByDay.filter((x) => x > 0).length;
  return days > 0 ? `${count(days, 'day', 'days')}, ${count(s.lessons, 'lesson', 'lessons')}.` : `${count(s.lessons, 'lesson', 'lessons')} this week.`;
}

const win = (p: Palette, text: string, size: number, extra: Record<string, string | number> = {}) =>
  el('div', { 'font-family': SERIF, 'font-size': Math.round(size), color: p.head, 'line-height': 1.04, 'text-wrap': 'balance', 'font-variant-numeric': 'lining-nums', ...extra }, esc(text), 'data-win=""');

/** The win on two lines for a story: the first part roman, the rest in italic accent, as the week card's title was. */
function winTwoLines(p: Palette, text: string, at: number, size: number, second: number, extra: Record<string, string | number> = {}): string {
  const a = text.slice(0, at).trimEnd();
  const b = text.slice(at).trimStart();
  return el(
    'div',
    { 'font-family': SERIF, 'font-size': Math.round(size), color: p.head, 'line-height': 1, 'font-variant-numeric': 'lining-nums', ...extra },
    `${esc(a)} <span style="display:block;font-style:italic;color:${p.accent};font-size:${Math.round(second)}px;line-height:1.1">${esc(b)}</span>`,
    'data-win=""',
  );
}

/** The numbers under the win; a streak card leaves out the streak it already leads with. */
const badgeProof = (s: BadgeShare) => (s.streakDays ? s.facts.filter((x) => !STREAK_LABEL.test(x.label)) : s.facts);

function badgeBrag(s: BadgeShare, f: Exclude<ShareFormat, 'link'>, p: Palette, plates: PlateMap, date: Date, inv: CardInvite): string {
  const story = f === 'story';
  const text = winOf(s);
  return el(
    'div',
    { position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, display: 'flex', 'flex-direction': 'column', 'align-items': 'center', padding: story ? '150px 116px 124px' : '84px 96px 76px', 'box-sizing': 'border-box', 'text-align': 'center' },
    kicker(p, 'Badge earned', story ? 40 : 28) +
      el('div', { 'margin-top': story ? 60 : 26 }, sealFor(p, s, story ? 640 : 340, plates, date)) +
      win(p, text, titleSize(text, story ? 118 : 70), { 'margin-top': story ? 64 : 26, 'max-width': story ? 860 : 880 }) +
      el('div', { 'margin-top': story ? 26 : 12 }, factLine(p, badgeProof(s), story ? 36 : 26)) +
      el('div', { flex: 1 }) +
      el('div', { 'margin-bottom': story ? 30 : 16 }, ornament(p, story ? 70 : 46, story ? 12 : 9)) +
      gapLine(p, s, inv.name, story ? 60 : 40) +
      el('div', { flex: 1 }) +
      wayIn(p, inv, startLine(inv), story ? 1 : 0.72),
  );
}

function weekBrag(s: WeekShare, f: Exclude<ShareFormat, 'link'>, p: Palette, date: Date, inv: CardInvite): string {
  const story = f === 'story';
  const pad = story ? 112 : 92;
  const total = s.xpByDay.reduce((n, x) => n + x, 0);
  const proof = [
    { value: fmtMinutes(s.minutes), label: 'reading' },
    ...(total > 0 ? [{ value: total.toLocaleString('en-US'), label: 'XP' }] : []),
    ...(s.streak > 0 ? [{ value: String(s.streak), label: 'day streak' }] : []),
  ];
  return el(
    'div',
    { position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, display: 'flex', 'flex-direction': 'column', padding: story ? `150px ${pad}px 124px` : `80px ${pad}px 76px`, 'box-sizing': 'border-box' },
    kicker(p, s.label, story ? 40 : 28, 'left', p.accent) +
      (story && winOf(s).includes(', ') ? winTwoLines(p, winOf(s), winOf(s).indexOf(', ') + 1, 132, 112, { 'margin-top': 30 }) : win(p, winOf(s), story ? 128 : 74, { 'margin-top': story ? 30 : 14 })) +
      el('div', { 'margin-top': story ? 26 : 10 }, factLine(p, proof, story ? 36 : 26, 'left')) +
      el('div', { 'margin-top': story ? 70 : 26 }, weekChart(p, s, 1080 - pad * 2, story ? 640 : 290, story ? 1 : 0.62, (date.getDay() + 6) % 7)) +
      el('div', { flex: 1 }) +
      gapLine(p, s, inv.name, story ? 60 : 38, 'left') +
      el('div', { height: story ? 56 : 26 }) +
      wayIn(p, inv, startLine(inv), story ? 1 : 0.72),
  );
}

function leagueBrag(s: LeagueShare, f: Exclude<ShareFormat, 'link'>, p: Palette, inv: CardInvite): string {
  const story = f === 'story';
  return el(
    'div',
    { position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, display: 'flex', 'flex-direction': 'column', 'align-items': 'center', padding: story ? '150px 116px 124px' : '80px 96px 76px', 'box-sizing': 'border-box', 'text-align': 'center' },
    kicker(p, 'A weekly reading league', story ? 40 : 28) +
      (story ? winTwoLines(p, winOf(s), ordinal(s.rank).length, 200, 84, { 'margin-top': 36 }) : win(p, winOf(s), 72, { 'margin-top': 16, 'max-width': 880 })) +
      el('div', { flex: 1 }) +
      podium(p, s, story ? 760 : 660, story ? 600 : 330, story ? 1.05 : 0.7) +
      el('div', { height: story ? 70 : 26 }) +
      gapLine(p, s, inv.name, story ? 60 : 38) +
      el('div', { flex: 1 }) +
      wayIn(p, inv, startLine(inv), story ? 1 : 0.72),
  );
}

const HOOK_KICK = 'A question worth a few minutes';

/** A cliffhanger: the hook big, where it comes from small, then how long the answer takes and the way in. */
function hookCard(s: QuoteShare, hookText: string, f: Exclude<ShareFormat, 'link'>, p: Palette, plates: PlateMap, inv: CardInvite | undefined): string {
  const story = f === 'story';
  const hook = plainQuote(hookText, 180);
  const plate = s.moduleId ? plates[`${s.moduleId}-light`] : undefined;
  const pw = story ? 760 : 560;
  const fade = 'radial-gradient(118% 100% at 88% 6%, #000 30%, rgba(0,0,0,.5) 50%, transparent 72%)';
  const art = plate ? el('div', { position: 'absolute', right: story ? -40 : -30, top: story ? -30 : -40, width: pw, height: pw * 1.25, opacity: 0.9, '-webkit-mask-image': fade, 'mask-image': fade }, plateImg(plate, p)) : '';
  const size = (story ? [[50, 104], [90, 92], [130, 80], [9999, 68]] : [[50, 72], [90, 62], [130, 54], [9999, 46]]).find(([n]) => hook.length <= n)![1];
  const from = [s.source, s.author].filter(Boolean) as string[];
  const context = from.length
    ? el(
        'div',
        { display: 'flex', 'align-items': 'center', gap: 22, 'margin-top': story ? 56 : 30 },
        el('span', { display: 'block', width: story ? 72 : 52, height: 0, 'border-top': `2px solid ${p.head}`, flex: 'none' }) +
          el('div', { 'font-family': SERIF, 'font-style': 'italic', 'font-size': story ? 38 : 28, color: p.text2, 'line-height': 1.25 }, `From ${esc(from.join(', '))}`),
        'data-context=""',
      )
    : '';
  const foot = inv
    ? wayIn(p, inv, answerLine(p, inv), story ? 1 : 0.72)
    : el('div', { 'font-family': SERIF, 'font-size': story ? 50 : 36, color: p.head, 'margin-bottom': story ? 40 : 20 }, `The answer is on <span style="color:${p.accent};font-style:italic">Polymind</span>`, 'data-start=""') + wordmark(p, story ? 44 : 30, 'left', false);
  return (
    art +
    el(
      'div',
      { position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, display: 'flex', 'flex-direction': 'column', padding: story ? '150px 116px 124px' : '84px 96px 76px', 'box-sizing': 'border-box' },
      el('div', { flex: story ? 2.2 : 1.2 }) +
        kicker(p, HOOK_KICK, story ? 38 : 28, 'left', p.accent) +
        el('div', { 'font-family': SERIF, 'font-size': size, color: p.text, 'line-height': 1.16, 'margin-top': story ? 40 : 22, 'max-width': 860, 'text-wrap': 'pretty' }, esc(hook), 'data-hook=""') +
        context +
        el('div', { flex: 1, 'min-height': story ? 60 : 24 }) +
        foot,
    )
  );
}

/** The 1.91:1 card with an invite: the words on the left, the gap and a small way in at their foot, the art on the right. */
function linkInvite(s: SharePayload, p: Palette, plates: PlateMap, date: Date, inv: CardInvite): string {
  const { width: W, height: H } = SIZES.link;
  const artW = 440;
  const artH = 506;
  let head: string;
  let lead: string;
  if (s.kind === 'quote' && s.hook) {
    const hook = plainQuote(s.hook, 140);
    head =
      kicker(p, HOOK_KICK, 26, 'left', p.accent) +
      el('div', { 'font-family': SERIF, 'font-size': hook.length > 90 ? 36 : 44, color: p.text, 'line-height': 1.12, 'margin-top': 16, 'text-wrap': 'pretty' }, esc(hook), 'data-hook=""') +
      (s.source ? el('div', { 'font-family': SERIF, 'font-style': 'italic', 'font-size': 24, color: p.text2, 'margin-top': 12 }, `From ${esc(s.source)}`, 'data-context=""') : '');
    lead = answerLine(p, inv);
  } else if (s.kind === 'quote') {
    const t = `“${plainQuote(s.text, 120)}”`;
    head =
      kicker(p, s.source ? `From ${s.source}` : 'A line worth keeping', 26, 'left', p.accent) +
      el('div', { 'font-family': SERIF, 'font-style': 'italic', 'font-size': t.length > 90 ? 34 : 40, color: p.text, 'line-height': 1.12, 'margin-top': 16, 'text-wrap': 'pretty' }, esc(t)) +
      (s.author ? el('div', { 'font-family': SANS, 'font-size': 22, color: p.text2, 'margin-top': 10 }, esc(s.author)) : '');
    lead = readLine(s, inv);
  } else {
    const t = winOf(s);
    const proof = s.kind === 'badge' ? badgeProof(s) : s.kind === 'week' ? [{ value: fmtMinutes(s.minutes), label: 'reading' }] : [];
    head =
      kicker(p, s.kind === 'badge' ? 'Badge earned' : s.kind === 'week' ? s.label : 'A weekly reading league', 26, 'left', p.accent) +
      win(p, t, t.length > 26 ? 50 : 60, { 'margin-top': 14 }) +
      (proof.length ? el('div', { 'margin-top': 12 }, factLine(p, proof, 25, 'left')) : '') +
      el('div', { 'margin-top': 22 }, gapLine(p, s, inv.name, 36, 'left'));
    lead = startLine(inv);
  }
  const left = el(
    'div',
    { position: 'absolute', left: 76, top: 64, width: W - artW - 76 - 56 - 48, bottom: 54, display: 'flex', 'flex-direction': 'column' },
    head + el('div', { flex: 1, 'min-height': 14 }) + wayIn(p, inv, lead, 0.5),
  );
  const art = el('div', { position: 'absolute', left: W - artW - 56, top: (H - artH) / 2 }, linkArt(s, p, artW, artH, plates, date));
  return left + art;
}

// ---------------------------------------------------------------- entry

/**
 * The whole card as one absolutely sized element. `date` stamps the seal and marks today on the week chart;
 * an invalid date (the static share pages) leaves the seal undated.
 * With `invite`, badge, week and league cards become brag-and-gap cards (the win, the proof, how far ahead the
 * sharer is, how small the start is) and every card prints its way in. A quote with a `hook` is a cliffhanger.
 */
export function cardHtml(s: CardSubject, f: ShareFormat, plates: PlateMap, date: Date = new Date(), invite?: CardInvite): string {
  const { width: W, height: H } = SIZES[f];
  const p = paletteOf(s, f);
  const hook = s.kind === 'quote' ? s.hook?.trim() : undefined;
  let body: string;
  if (s.kind === 'read') body = linkCard(s, p, plates, date);
  else if (f === 'link') body = invite ? linkInvite(s, p, plates, date, invite) : linkCard(s, p, plates, date);
  else if (s.kind === 'quote') body = hook ? hookCard(s, hook, f, p, plates, invite) : quoteCard(s, f, p, plates, invite && wayIn(p, invite, readLine(s, invite), f === 'story' ? 1 : 0.72));
  else if (!invite) body = s.kind === 'badge' ? badgeCard(s, f, p, plates, date) : s.kind === 'week' ? weekCard(s, f, p, date) : leagueCard(s, f, p);
  else if (s.kind === 'badge') body = badgeBrag(s, f, p, plates, date, invite);
  else if (s.kind === 'week') body = weekBrag(s, f, p, date, invite);
  else body = leagueBrag(s, f, p, invite);
  const inset = f === 'story' ? 52 : f === 'post' ? 40 : 26;
  const gap = f === 'story' ? 16 : f === 'post' ? 13 : 10;
  return el(
    'div',
    { position: 'relative', width: W, height: H, overflow: 'hidden', background: p.bg, color: p.text, 'font-family': SERIF, 'font-weight': 400, '-webkit-font-smoothing': 'antialiased', 'text-rendering': 'geometricPrecision', 'font-kerning': 'normal', 'letter-spacing': 0, 'text-align': 'left' },
    ground(p, W, H) + body + frame(p, W, H, inset, gap) + grain(p, W, H),
    'data-share-card="" lang="en"',
  );
}
