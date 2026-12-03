import { useState, useCallback, useMemo } from 'react';
import type { PathwayLesson } from '@/types';
import { getVizForLevel } from '@/data/vizLevelMap';
import { splitIntoCards } from '@/lib/lessonCards';

export type CardType = 'overview' | 'content' | 'takeaway' | 'action' | 'visualization';

export interface CardContent {
  id: string;
  type: CardType;
  title: string;
  content: string;
  xpReward: number;
  icon?: string;
  vizId?: string;
}

interface UseCardStackProps {
  lesson: PathwayLesson;
  onXPEarned?: (amount: number) => void;
  isLastLessonInLevel?: boolean;
}

interface UseCardStackReturn {
  cards: CardContent[];
  currentIndex: number;
  totalXP: number;
  swipeCard: (direction: 'left' | 'right') => number;
  undoSwipe: () => void;
  isComplete: boolean;
  progress: number;
}

// Parse lesson content into digestible cards
function parseContentToCards(lesson: PathwayLesson, isLastLessonInLevel = false): CardContent[] {
  const cards: CardContent[] = [];
  let cardIndex = 0;

  // 1. Overview card (always first)
  cards.push({
    id: `${lesson.id}-overview-${cardIndex++}`,
    type: 'overview',
    title: lesson.title,
    content: lesson.content.overview,
    xpReward: 2,
    icon: 'BookOpen',
  });

  // 2. Split main content by headers or 2-3 paragraphs
  const sections = splitIntoCards(lesson.content.mainContent);
  const fallbackTitles = ['The Basics', 'Going Deeper', 'Key Details', 'The Big Picture', 'Putting It Together', 'What Matters', 'In Practice', 'The Takeaway'];
  sections.forEach((section, i) => {
    if (!section.body.trim()) return;

    cards.push({
      id: `${lesson.id}-content-${cardIndex++}`,
      type: 'content',
      title: section.header || fallbackTitles[i % fallbackTitles.length],
      content: section.body,
      xpReward: 2,
    });
  });

  // 3. Key takeaway
  cards.push({
    id: `${lesson.id}-takeaway-${cardIndex++}`,
    type: 'takeaway',
    title: 'Key Takeaway',
    content: lesson.content.keyTakeaway,
    xpReward: 3,
    icon: 'Target',
  });

  // 4. Action item (only on last lesson of a level)
  if (lesson.content.actionItem && isLastLessonInLevel) {
    cards.push({
      id: `${lesson.id}-action-${cardIndex++}`,
      type: 'action',
      title: 'Try This',
      content: lesson.content.actionItem,
      xpReward: 2,
      icon: 'Zap',
    });
  }

  // 5. Visualization card — if this is a viz-reward lesson (ID contains '-viz-')
  if (lesson.id.includes('-viz-')) {
    // Extract level ID: e.g. 'stoic-viz-level2' → 'stoic-level2'
    const levelId = lesson.id.replace('-viz-', '-');
    const vizInfo = getVizForLevel(levelId);
    if (vizInfo) {
      cards.push({
        id: `${lesson.id}-viz-${cardIndex++}`,
        type: 'visualization',
        title: 'Interactive Visualization',
        content: 'Explore this concept with an interactive visualization',
        xpReward: 10,
        vizId: vizInfo.vizId,
      });
    }
  }

  return cards;
}

export function useCardStack({ lesson, onXPEarned, isLastLessonInLevel = false }: UseCardStackProps): UseCardStackReturn {
  const cards = useMemo(() => parseContentToCards(lesson, isLastLessonInLevel), [lesson, isLastLessonInLevel]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [totalXP, setTotalXP] = useState(0);
  const [history, setHistory] = useState<number[]>([]);

  const swipeCard = useCallback(
    (direction: 'left' | 'right'): number => {
      if (currentIndex >= cards.length) return 0;

      let xpEarned = 0;
      const card = cards[currentIndex];

      if (direction === 'right') {
        xpEarned = card.xpReward;

        setTotalXP(prev => prev + xpEarned);
        onXPEarned?.(xpEarned);
      }

      // Save to history for undo
      setHistory(prev => [...prev, currentIndex]);

      // Advance to next card
      setCurrentIndex(prev => prev + 1);

      return xpEarned;
    },
    [cards, currentIndex, onXPEarned]
  );

  const undoSwipe = useCallback(() => {
    if (history.length === 0) return;

    const lastIndex = history[history.length - 1];
    setHistory(prev => prev.slice(0, -1));
    setCurrentIndex(lastIndex);

    // Note: We don't subtract XP on undo to prevent gaming
  }, [history]);

  const isComplete = currentIndex >= cards.length;
  const progress = cards.length > 0 ? (currentIndex / cards.length) * 100 : 0;

  return {
    cards,
    currentIndex,
    totalXP,
    swipeCard,
    undoSwipe,
    isComplete,
    progress,
  };
}

export default useCardStack;
