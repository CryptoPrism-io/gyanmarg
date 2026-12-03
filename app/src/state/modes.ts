export const READER_MODES = ['reels', 'pages', 'article', 'feed', 'stories', 'focus', 'listen', 'speed', 'twice'] as const;
export type ReaderMode = (typeof READER_MODES)[number];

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
