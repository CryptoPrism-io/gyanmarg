/**
 * Invite links: what a share carries to the person who opens it. Links ride the static share pages
 * (`/s/<slug>/index.html`, scripts/gen-share-pages.mjs), which keep their per-module preview images and forward the
 * query string to the app's `/invite` route. The link holds only a first name the sharer allowed and a few numbers.
 *
 * Query keys: k kind, n name, d days, ls lessons, h hours, r rank, t tier, m module, l lesson, ref.
 */
import site from '../../scripts/site.json';
import { isReadable } from '@/lib/catalog';

/** Share pages must be public and crawlable, so links always point at the live site (scripts/site.json), never localhost. */
export const SITE: string = site.url.replace(/\/+$/, '');
const HOST = new URL(SITE).host;
/** The CloudFront address is too long to type, so cards print an address only once the site has its own domain. */
export const PRINTS_ADDRESS = !/\.cloudfront\.net$/i.test(HOST);

export type InviteKind = 'badge' | 'streak' | 'week' | 'league' | 'quote';
export interface InviteFacts { days?: number; lessons?: number; hours?: number; rank?: number; tier?: string; module?: string }
export interface Invite { kind: InviteKind; name: string | null; facts: InviteFacts; moduleId?: string; lessonId?: string; ref: string }

const KINDS: readonly InviteKind[] = ['badge', 'streak', 'week', 'league', 'quote'];
const NAME_MAX = 20;
const COUNT_MAX = 99_999;
const ID = /^[a-z0-9][a-z0-9-]{0,63}$/i;

const graphemes = (s: string): string[] => {
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) return [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(s)].map((g) => g.segment);
  return Array.from(s);
};

/** The first word of a name, at most 20 characters, with markup characters and control codes removed; null when nothing is left. */
export function firstName(raw: string | null | undefined): string | null {
  if (typeof raw !== 'string') return null;
  // eslint-disable-next-line no-control-regex
  const clean = raw.normalize('NFC').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069<>"'`&\\/]/g, ' ');
  const word = clean.trim().split(/\s+/u)[0] ?? '';
  const cut = graphemes(word).slice(0, NAME_MAX).join('');
  return cut || null;
}

/** A whole number from 1 up, or undefined: never NaN, zero, negative or absurd. */
function count(raw: string | null | undefined): number | undefined {
  if (!raw || !/^\d{1,9}(\.\d+)?$/.test(raw.trim())) return undefined;
  const n = Math.round(Number(raw));
  return n >= 1 && n <= COUNT_MAX ? n : undefined;
}

const word = (raw: string | null | undefined, max: number): string | undefined => {
  const s = (raw ?? '').replace(/[^\p{L}\p{N} .-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, max);
  return s || undefined;
};

const id = (raw: string | null | undefined): string | undefined => (raw && ID.test(raw) ? raw : undefined);

const cleanRef = (raw: string | null | undefined): string => (raw ?? '').slice(0, 40).replace(/[^\w.-]/g, '') || 'share';

/** The share page a link goes through: the module's "finished" page when it has a readable module, else the generic one. */
const slugOf = (i: Invite): string => (i.moduleId && isReadable(i.moduleId) ? `finished-${i.moduleId}` : 'read');

/** The absolute link: `<site>/s/<slug>/index.html?k=…` (S3 behind CloudFront has no directory index, so the file is named). */
export function inviteUrl(i: Invite): string {
  const q = new URLSearchParams();
  q.set('k', i.kind);
  const name = firstName(i.name);
  if (name) q.set('n', name);
  const put = (key: string, v: number | undefined) => {
    const n = v === undefined ? undefined : count(String(v));
    if (n) q.set(key, String(n));
  };
  const { days, lessons, hours, rank, tier } = i.facts;
  put('d', days);
  put('ls', lessons);
  put('h', hours);
  put('r', rank);
  const t = word(tier, 24);
  if (t) q.set('t', t);
  const m = id(i.moduleId ?? i.facts.module);
  if (m) q.set('m', m);
  const l = id(i.lessonId);
  if (l) q.set('l', l);
  q.set('ref', cleanRef(i.ref));
  return `${SITE}/s/${slugOf(i)}/index.html?${q.toString()}`;
}

/** Reads an invite from a query string. Null when it names no kind, sharer or lesson (an old share link). */
export function parseInvite(search: string): Invite | null {
  const q = new URLSearchParams(search);
  const k = q.get('k');
  if (!k && !q.get('n') && !q.get('l')) return null;
  const lessonId = id(q.get('l'));
  const kind = KINDS.find((x) => x === k) ?? (lessonId ? 'quote' : 'badge');
  const moduleId = id(q.get('m'));
  const facts: InviteFacts = {};
  const days = count(q.get('d'));
  const lessons = count(q.get('ls'));
  const hours = count(q.get('h'));
  const rank = count(q.get('r'));
  const tier = word(q.get('t'), 24);
  if (days) facts.days = days;
  if (lessons) facts.lessons = lessons;
  if (hours) facts.hours = hours;
  if (rank) facts.rank = rank;
  if (tier) facts.tier = tier;
  if (moduleId) facts.module = moduleId;
  return {
    kind,
    name: firstName(q.get('n')),
    facts,
    ...(moduleId && { moduleId }),
    ...(lessonId && { lessonId }),
    ref: cleanRef(q.get('ref')),
  };
}

const ordinal = (n: number): string => {
  const t = n % 100;
  if (t >= 11 && t <= 13) return `${n}th`;
  return `${n}${['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;
};

const plural = (n: number, one: string): string => `${n.toLocaleString('en-US')} ${one}${n === 1 ? '' : 's'}`;

/**
 * The banner line. Leads with the sharer's own numbers (streak days, then lessons, then hours, then a league place);
 * a newcomer also gets the small start, a returning reader does not. With no usable number it only says who sent it.
 * A quote invite with a lesson is a cliffhanger: the answer is in the lesson it opens.
 */
export function gapLine(i: Invite, returning: boolean): string {
  const name = firstName(i.name);
  if (i.kind === 'quote' && i.lessonId) return `${name ?? 'Someone'} sent you this idea. The answer is a few cards in.`;
  if (i.kind !== 'quote') {
    const who = name ?? 'A Polymind reader';
    const { days, lessons, hours, rank, tier } = i.facts;
    const lead = days ? [plural(days, 'day'), 'Day 1 starts now.'] : lessons ? [plural(lessons, 'lesson'), 'Lesson 1 starts now.'] : hours ? [plural(hours, 'hour'), 'Lesson 1 starts now.'] : null;
    if (lead) return returning ? `${who} is ${lead[0]} ahead.` : `${who} is ${lead[0]} ahead. ${lead[1]}`;
    if (rank && tier) return returning ? `${who} placed ${ordinal(rank)} in the ${tier} league.` : `${who} placed ${ordinal(rank)} in the ${tier} league. Lesson 1 starts now.`;
  }
  return `${name ?? 'Someone'} sent you this lesson.`;
}

/** The printed address for a card: `<domain>/r/<name>` once the site has its own domain, else nothing. */
export function printedAddress(name: string | null): string | undefined {
  if (!PRINTS_ADDRESS) return undefined;
  const n = firstName(name);
  return n ? `${HOST}/r/${encodeURIComponent(n.toLowerCase())}` : HOST;
}

/** The invite a tab landed with, kept for the tab so the banner survives a reload until it is dismissed. */
export interface Landing { invite: Invite; moduleId: string; lessonId: string; returning: boolean }

const LANDING_KEY = 'gyanmarg-invite';
/** Where the landing lives when sessionStorage is blocked. */
let memo: Landing | null = null;

export function setLanding(l: Landing): void {
  try {
    sessionStorage.setItem(LANDING_KEY, JSON.stringify(l));
  } catch {
    /* private mode: the banner shows for this page view only */
    memo = l;
  }
}

/** The landing for this lesson, if the tab arrived on it through an invite and has not dismissed the banner. */
export function landingFor(lessonId: string): Landing | null {
  let l: Landing | null = memo;
  try {
    const raw = sessionStorage.getItem(LANDING_KEY);
    if (raw) l = JSON.parse(raw) as Landing;
  } catch {
    /* unreadable: treat as none */
  }
  return l && l.lessonId === lessonId && l.invite && typeof l.invite.kind === 'string' ? l : null;
}

export function clearLanding(): void {
  memo = null;
  try {
    sessionStorage.removeItem(LANDING_KEY);
  } catch {
    /* nothing stored */
  }
}
