// Turns a card on the page into a PNG. Fonts and plates are embedded as data URLs first, so the image never
// depends on the network, and nothing is drawn before the faces are loaded and the plates decoded.
import { toBlob } from 'html-to-image';
import { coverPlate } from '@/lib/plates';
import newsreaderRoman from '@/assets/fonts/newsreader-latin-400-500.woff2?url';
import newsreaderItalic from '@/assets/fonts/newsreader-latin-italic-400.woff2?url';
import { cardHtml, platesFor, SIZES, type CardSubject, type PlateMap } from './cards';
import type { ShareFormat } from './types';

const asDataUrl = async (url: string): Promise<string> => {
  if (url.startsWith('data:')) return url;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  const blob = await res.blob();
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
};

const cache = new Map<string, Promise<string>>();
const once = (url: string): Promise<string> => {
  let hit = cache.get(url);
  if (!hit) {
    hit = asDataUrl(url);
    hit.catch(() => cache.delete(url));
    cache.set(url, hit);
  }
  return hit;
};

/** The plates a card needs, as data URLs. A plate that fails to load is left out, and the card draws without it. */
export async function loadPlates(s: CardSubject, f: ShareFormat): Promise<PlateMap> {
  const entries = await Promise.all(
    platesFor(s, f).map(async ({ moduleId, theme }) => [`${moduleId}-${theme}`, await once(coverPlate(moduleId, theme)).catch(() => '')] as const),
  );
  return Object.fromEntries(entries.filter(([, v]) => v));
}

let fontCss: Promise<string> | null = null;
/** Only Newsreader, embedded; html-to-image would otherwise inline every face on the page. */
const embedFonts = (): Promise<string> =>
  (fontCss ??= Promise.all([once(newsreaderRoman), once(newsreaderItalic)]).then(
    ([roman, italic]) =>
      `@font-face{font-family:'Newsreader';font-style:normal;font-weight:400 500;src:url(${roman}) format('woff2')}` +
      `@font-face{font-family:'Newsreader';font-style:italic;font-weight:400;src:url(${italic}) format('woff2')}`,
  )).catch((e) => {
    fontCss = null;
    throw e;
  });

async function settle(node: HTMLElement): Promise<void> {
  await Promise.all([document.fonts.load("400 40px 'Newsreader'"), document.fonts.load("500 40px 'Newsreader'"), document.fonts.load("italic 400 40px 'Newsreader'")]).catch(() => {});
  await document.fonts.ready;
  await Promise.all([...node.querySelectorAll('img')].map((img) => (img.complete && img.naturalWidth ? img.decode().catch(() => {}) : new Promise((r) => { img.onload = img.onerror = r; }).then(() => img.decode().catch(() => {})))));
}

// WebKit sometimes paints a foreignObject's images on the second draw only, so it draws twice there.
const webkit = typeof navigator !== 'undefined' && /AppleWebKit/.test(navigator.userAgent) && !/Chrome|Chromium|Edg/.test(navigator.userAgent);

/**
 * A card's markup (from cardHtml) as a PNG. It is drawn from its own copy, off screen at full size, so the
 * preview can change format or close mid-draw without the drawing losing its styles.
 */
export async function drawPng(html: string, f: ShareFormat): Promise<Blob> {
  const { width, height } = SIZES[f];
  const host = document.createElement('div');
  host.setAttribute('aria-hidden', 'true');
  host.style.cssText = `position:fixed;left:-${width + 200}px;top:0;width:${width}px;height:${height}px;pointer-events:none;z-index:-1;overflow:hidden`;
  host.innerHTML = html;
  document.body.append(host);
  try {
    const node = host.firstElementChild as HTMLElement;
    await settle(node);
    const fontEmbedCSS = await embedFonts();
    const options = { width, height, canvasWidth: width, canvasHeight: height, pixelRatio: 1, skipAutoScale: true, cacheBust: false, fontEmbedCSS, type: 'image/png' };
    if (webkit) await toBlob(node, options).catch(() => null);
    const blob = await toBlob(node, options);
    if (!blob) throw new Error('the card did not draw');
    return blob;
  } finally {
    host.remove();
  }
}

// Test seam: scripts/smoke-routes.cjs (--cards) sets window.__shareTest = true before the app loads, and then draws
// any card through this same path. Nothing changes for a reader, who never sets it.
if (typeof window !== 'undefined' && (window as { __shareTest?: unknown }).__shareTest === true) {
  (window as { __shareTest?: unknown }).__shareTest = { cardHtml, drawPng, loadPlates };
}
