import type { ComponentType } from 'react';
import type { PathwayLesson } from '@/types';

export type CardType = 'overview' | 'content' | 'quote' | 'table' | 'takeaway' | 'action' | 'visualization';

/** One screen of a lesson. Layouts render these and nothing else, so a new reading mode never parses lesson text. */
export interface Card {
  id: string;
  type: CardType;
  lessonId: string;
  moduleId: string;
  /** The section heading, or '' for a card that continues the section above it. */
  title: string;
  /** Markdown for `content`, plain text for the other types. */
  content: string;
  /** A heading that had no text of its own and so leads into this card. */
  kicker?: string;
  image?: string;
  vizId?: string;
  quote?: { text: string; cite?: string };
  table?: { headers: string[]; rows: string[][] };
}

/** Where the reader goes after this lesson. */
export interface NextStop {
  kind: 'lesson' | 'level' | 'module' | 'library';
  to: string;
  /** Button text: "Next lesson", "Next level", "Next module", "Back to the Library". */
  label: string;
  /** The lesson, level or module that opens. */
  title: string;
}

export interface ReaderLayoutProps {
  lesson: PathwayLesson;
  cards: Card[];
  /** Call when the reader reaches the end. Safe to call more than once. */
  onComplete: () => void;
  next: NextStop;
}

export type ReaderLayout = ComponentType<ReaderLayoutProps>;
