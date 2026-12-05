// What goes with a card when it leaves the app: the share page it links to, the message, and the sheet's words.
import { isReadable, moduleById } from '@/lib/catalog';
import type { ShareFormat, SharePayload } from './types';

/** Share pages must be public and crawlable, so links always point at the live site, never localhost. */
export const SITE = 'https://d38xyhaonwcjz3.cloudfront.net';

/** The static page (scripts/gen-share-pages.mjs) whose og:image previews this share. */
export function sharePage(p: SharePayload): string {
  const slug = p.kind === 'badge' && p.moduleId && isReadable(p.moduleId) && p.badgeId === `finished-${p.moduleId}` ? `finished-${p.moduleId}` : 'read';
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
      return title && p.badgeId === `finished-${p.moduleId}` ? `I finished ${title} on Polymind.` : `I earned the ${p.name} badge on Polymind.`;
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
