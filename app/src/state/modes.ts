export const READER_MODES = ['reels', 'pages', 'article', 'feed', 'stories', 'focus', 'listen', 'speed', 'twice'] as const;
export type ReaderMode = (typeof READER_MODES)[number];
