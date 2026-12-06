// What goes with a card when it leaves the app: the share page it links to, the message, and the sheet's words.
import { STARTER, isReadable, lessonSummary, moduleById } from '@/lib/catalog';
import { SITE, inviteUrl, printedAddress, type Invite, type InviteFacts } from './invite';
import type { ShareFormat, SharePayload } from './types';

/** The live site, from scripts/site.json (the same value gen-share-pages.mjs and gen-seo.mjs read). */
export { SITE };

/** The static page (scripts/gen-share-pages.mjs) whose og:image previews this share. */
export function sharePage(p: SharePayload): string {
  const slug = p.kind === 'badge' && p.moduleId && isReadable(p.moduleId) ? `finished-${p.moduleId}` : 'read';
  // S3 behind CloudFront has no directory index, so the file is named.
  return `${SITE}/s/${slug}/index.html`;
}

const ordinal = (n: number): string => {
  const t = n % 100;
  if (t >= 11 && t <= 13) return `${n}th`;
  return `${n}${['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;
};

/** The words sent with the image or link. */
export function shareText(p: SharePayload): string {
  switch (p.kind) {
    case 'badge': {
      const title = p.moduleId ? moduleById.get(p.moduleId)?.title : undefined;
      return title ? `I finished ${title} on Polymind.` : `I earned the ${p.name} badge on Polymind.`;
    }
    case 'week':
      return `My week of reading on Polymind: ${p.lessons} ${p.lessons === 1 ? 'lesson' : 'lessons'}, ${p.minutes} minutes, a ${p.streak}-day streak.`;
    case 'quote':
      return `“${p.text.replace(/\s+/g, ' ').trim()}”${p.author ? ` (${p.author})` : ''}, from Polymind.`;
    case 'league':
      return `I placed ${ordinal(p.rank)} in the ${p.tierName} league on Polymind this week.`;
  }
}

export const sheetTitle: Record<SharePayload['kind'], string> = {
  badge: 'Share your badge',
  week: 'Share your week',
  quote: 'Share this quote',
  league: 'Share your place',
};

export const defaultFormat = (p: SharePayload): ShareFormat => (p.kind === 'quote' || p.kind === 'league' ? 'post' : 'story');

export const fileName = (p: SharePayload, f: ShareFormat): string => `polymind-${p.kind === 'badge' ? p.badgeId : p.kind}-${f}.png`;

/** A badge fact's number, e.g. "1,234" → 1234; undefined when it is not a number. */
const factNumber = (facts: { value: string; label: string }[], label: RegExp): number | undefined => {
  const f = facts.find((x) => label.test(x.label.trim()));
  const n = f ? Number(f.value.replace(/[,\s]/g, '')) : NaN;
  return Number.isFinite(n) && n > 0 ? n : undefined;
};

/**
 * The invite a share carries, from the payload's own numbers only. `target` is where it is sent (whatsapp,
 * facebook, instagram, more, save, copy, or qr for the code printed on the card) and becomes `ref=share-<kind>-<target>`.
 * A quote links to its lesson when it has one; the quote of the day (no lesson) goes to the starter through /s/read/.
 */
export function inviteFor(p: SharePayload, name: string | null, target: string): Invite {
  const base = { name, ref: '' };
  let invite: Omit<Invite, 'ref'>;
  switch (p.kind) {
    case 'badge': {
      const streak = p.streakDays && p.streakDays > 0 ? p.streakDays : undefined;
      const facts: InviteFacts = {
        days: streak ?? factNumber(p.facts, /^day streak$/i),
        lessons: factNumber(p.facts, /^lessons?$/i),
        hours: factNumber(p.facts, /^hours?$/i),
      };
      invite = { ...base, kind: streak ? 'streak' : 'badge', facts, ...(p.moduleId && isReadable(p.moduleId) && { moduleId: p.moduleId }) };
      break;
    }
    case 'week':
      invite = { ...base, kind: 'week', facts: { days: p.streak || undefined, lessons: p.lessons || undefined, hours: p.minutes >= 60 ? Math.round(p.minutes / 60) : undefined } };
      break;
    case 'league':
      invite = { ...base, kind: 'league', facts: { rank: p.rank, tier: p.tierName } };
      break;
    case 'quote':
      invite = { ...base, kind: 'quote', facts: {}, ...(p.lessonId && p.moduleId && isReadable(p.moduleId) && { moduleId: p.moduleId, lessonId: p.lessonId }) };
      break;
  }
  return { ...invite, ref: `share-${invite.kind}-${target}` };
}

/**
 * What the card prints as its way in: the invite link behind the QR code (`ref=share-<kind>-qr`), the short
 * address once the site has its own domain, and the name shown on the card (null when the sharer hid it).
 * Passed to `cardHtml` as its invite argument.
 */
export function cardInvite(payload: SharePayload, name: string | null): { url: string; address?: string; name: string | null; startMinutes?: number } {
  const address = printedAddress(name);
  // A cliffhanger opens its own lesson; every other card opens the starter lesson. Minutes come from the titles index.
  const opens = payload.kind === 'quote' && payload.moduleId && payload.lessonId ? lessonSummary(payload.moduleId, payload.lessonId) : null;
  const startMinutes = (opens ?? lessonSummary(STARTER.moduleId, STARTER.lessonId))?.minutes;
  return { url: inviteUrl(inviteFor(payload, name, 'qr')), ...(address && { address }), name, ...(startMinutes && { startMinutes }) };
}
