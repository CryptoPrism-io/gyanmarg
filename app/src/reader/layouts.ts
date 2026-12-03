import { lazy } from 'react';
import type { ReaderMode } from '@/state/migrate';
import { ReelStack } from './ReelStack';
import type { ReaderLayout } from './types';

/** Reels is the default and ships with the reader; every other mode is its own chunk, fetched when chosen. */
export const READER_LAYOUTS: Record<ReaderMode, ReaderLayout> = {
  reels: ReelStack,
  pages: lazy(() => import('./PageStack')),
  article: lazy(() => import('./Article')),
  feed: lazy(() => import('./Feed')),
  stories: lazy(() => import('./Stories')),
  focus: lazy(() => import('./Focus')),
  listen: lazy(() => import('./Listen')),
  speed: lazy(() => import('./SpeedRead')),
};

export const READER_MODE_LABELS: Record<ReaderMode, { name: string; hint: string }> = {
  reels: { name: 'Reels', hint: 'One card per screen. Swipe up or scroll.' },
  pages: { name: 'Book pages', hint: 'Turn pages sideways, like a paperback.' },
  article: { name: 'One long article', hint: 'Read top to bottom. The next lesson flows in below.' },
  feed: { name: 'Endless feed', hint: 'Short posts from this module and related ones. Tap one to read its lesson.' },
  stories: { name: 'Stories', hint: 'Tap right to go on, left to go back, or let it play.' },
  focus: { name: 'Focus', hint: 'One thought at a time in large type. Tap for the next.' },
  listen: { name: 'Listen', hint: 'Read aloud, with each sentence highlighted.' },
  speed: { name: 'Speed read', hint: 'Words flash in one spot. Set the speed.' },
};
