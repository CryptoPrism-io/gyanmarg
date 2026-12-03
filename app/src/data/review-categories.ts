/**
 * Review categories, one per available module that has lessons.
 * Built from modules-meta.ts and the content-free pathway index, so no lesson text loads.
 */

import { modulesMeta } from './modules-meta';
import { pathwayIndex } from './pathway-index.generated';

function lessonIdsOf(moduleId: string): string[] {
  return (pathwayIndex[moduleId] ?? []).flatMap(level => level.lessons.map(lesson => lesson.id));
}

export interface ReviewCategory {
  id: string;
  name: string;
  icon: string;
  color: string;
  pathwayIds: string[];
  xpPerCard: number;
  description: string;
}

const iconToEmoji: Record<string, string> = {
  brain: '🧠', cpu: '🤖', 'trending-up': '💰', 'message-square': '🤝',
  zap: '🥋', link: '🔗', lightbulb: '🎯', code: '🐍',
  home: '🏠', network: '🎓', dna: '🧬', heart: '❤️',
  'book-open': '📖', compass: '🧭', shield: '🛡️', target: '🎯',
  star: '⭐', flame: '🔥', globe: '🌍', microscope: '🔬',
  music: '🎵', pen: '✍️', camera: '📸', 'book-copy': '📚',
  palette: '🎨', users: '👥', scale: '⚖️', trophy: '🏆',
  telescope: '🔭', atom: '⚛️', leaf: '🌿', mountain: '🏔️',
  rocket: '🚀', sparkles: '✨', swords: '⚔️', scroll: '📜',
  crown: '👑', puzzle: '🧩', building: '🏛️', dollar: '💲',
  'chart-line': '📈', lock: '🔒', earth: '🌎', layers: '📊',
  feather: '🪶', gamepad: '🎮', hexagon: '⬡', infinity: '♾️',
  key: '🔑', lotus: '🪷', om: '🕉️', sun: '☀️',
  wand: '🪄', wrench: '🔧', activity: '💪', grid: '📐',
};

const colorToReviewColor: Record<string, string> = {
  orange: 'golden', blue: 'electric', emerald: 'sage', purple: 'lavender',
  amber: 'golden', cyan: 'electric', rose: 'coral', green: 'sage',
  teal: 'sage', indigo: 'lavender', red: 'coral', yellow: 'golden',
  pink: 'coral', violet: 'lavender', lime: 'sage', sky: 'electric',
  slate: 'lavender', zinc: 'lavender', fuchsia: 'coral', stone: 'golden',
};

export const reviewCategories: ReviewCategory[] = modulesMeta
  .filter(mod => mod.isAvailable && lessonIdsOf(mod.id).length > 0)
  .map(mod => {
    const lessonIds = lessonIdsOf(mod.id);

    const matchSet = new Set<string>();
    matchSet.add(mod.id);
    for (const lessonId of lessonIds) {
      const match = lessonId.match(/^(.+?)-\d+$/);
      if (match) matchSet.add(match[1]);
    }

    return {
      id: mod.id,
      name: mod.title,
      icon: iconToEmoji[mod.icon] || '📚',
      color: colorToReviewColor[mod.color] || 'lavender',
      pathwayIds: Array.from(matchSet),
      xpPerCard: 20,
      description: mod.subtitle,
    };
  });

export function getCategoryById(id: string): ReviewCategory | undefined {
  return reviewCategories.find(c => c.id === id);
}

export function getCategoryForPathwayId(pathwayId: string): ReviewCategory | undefined {
  if (!pathwayId) return undefined;
  return reviewCategories.find(cat => cat.pathwayIds.includes(pathwayId));
}
