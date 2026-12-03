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
