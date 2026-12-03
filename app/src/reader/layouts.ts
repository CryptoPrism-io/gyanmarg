import type { ReaderMode } from '@/state/migrate';
import { ReelStack } from './ReelStack';
import type { ReaderLayout } from './types';

/**
 * One layout per reading mode. A mode not built yet renders as reels, so a choice saved by a newer
 * version still opens a lesson here. Building a mode means replacing its entry and adding it to IMPLEMENTED_MODES.
 */
export const READER_LAYOUTS: Record<ReaderMode, ReaderLayout> = {
  reels: ReelStack,
  pages: ReelStack,
  article: ReelStack,
  feed: ReelStack,
  stories: ReelStack,
  focus: ReelStack,
  listen: ReelStack,
  speed: ReelStack,
};

export const IMPLEMENTED_MODES: readonly ReaderMode[] = ['reels'];

export const READER_MODE_LABELS: Record<ReaderMode, { name: string; hint: string }> = {
  reels: { name: 'Reels', hint: 'One card per screen. Swipe up or scroll.' },
  pages: { name: 'Book pages', hint: 'Turn pages left and right.' },
  article: { name: 'One long article', hint: 'The whole lesson on one page.' },
  feed: { name: 'Endless feed', hint: 'Lessons run on in one stream.' },
  stories: { name: 'Stories', hint: 'Tap through, like stories.' },
  focus: { name: 'Focus', hint: 'One paragraph at a time.' },
  listen: { name: 'Listen', hint: 'Read aloud.' },
  speed: { name: 'Speed read', hint: 'One word at a time.' },
};
