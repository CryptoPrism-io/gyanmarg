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
  twice: lazy(() => import('./ReadTwice')),
};

/** A reading setting only some modes use; the quick settings sheet shows it for those modes. */
export type PacedSetting = 'wpm' | 'reviewSeconds';

export const READER_MODE_INFO: Record<ReaderMode, { name: string; hint: string; uses: readonly PacedSetting[] }> = {
  reels: { name: 'Reels', hint: 'One card per screen. Swipe up or scroll.', uses: [] },
  pages: { name: 'Book pages', hint: 'Turn pages sideways, like a paperback.', uses: [] },
  article: { name: 'One long article', hint: 'Read top to bottom. The next lesson flows in below.', uses: [] },
  feed: { name: 'Endless feed', hint: 'Short posts from this module and related ones. Tap one to read its lesson.', uses: [] },
  stories: { name: 'Stories', hint: 'Tap right to go on, left to go back, or let it play.', uses: [] },
  focus: { name: 'Focus', hint: 'One thought at a time in large type. Tap for the next.', uses: [] },
  listen: { name: 'Listen', hint: 'Read aloud, with each sentence highlighted.', uses: [] },
  speed: { name: 'Speed read', hint: 'Words flash in one spot. Set the speed.', uses: ['wpm'] },
  twice: { name: 'Read twice', hint: 'Each card flashes by word by word, then stays up a few seconds to read again.', uses: ['wpm', 'reviewSeconds'] },
};
