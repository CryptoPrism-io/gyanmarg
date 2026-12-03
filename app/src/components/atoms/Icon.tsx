import {
  BookOpen,
  Bookmark,
  Brain,
  Flame,
  Trophy,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Compass,
  LayoutGrid,
  Search,
  User,
  X,
  type LucideIcon,
} from 'lucide-react';

const icons = {
  arrow_forward_ios: ChevronRight,
  auto_stories: BookOpen,
  bookmark: Bookmark,
  chevron_left: ChevronLeft,
  chevron_right: ChevronRight,
  close: X,
  emoji_events: Trophy,
  expand_less: ChevronUp,
  explore: Compass,
  grid_view: LayoutGrid,
  local_fire_department: Flame,
  menu_book: BookOpen,
  person: User,
  psychology: Brain,
  search: Search,
} satisfies Record<string, LucideIcon>;

// Solid fill only reads well on closed silhouettes; the rest get a heavier stroke when filled.
const solidWhenFilled = new Set<IconName>(['bookmark', 'local_fire_department', 'emoji_events', 'person']);

export type IconName = keyof typeof icons;

interface IconProps {
  name: IconName;
  size?: number;
  filled?: boolean;
  className?: string;
  weight?: number;
  onClick?: (e: React.MouseEvent) => void;
}

export function Icon({ name, size = 20, filled = false, className = '', weight = 300, onClick }: IconProps) {
  const Glyph = icons[name];
  return (
    <Glyph
      size={size}
      strokeWidth={weight / 200 + (filled ? 0.5 : 0)}
      fill={filled && solidWhenFilled.has(name) ? 'currentColor' : 'none'}
      className={`select-none shrink-0 ${className}`}
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      aria-hidden={onClick ? undefined : true}
    />
  );
}

export default Icon;
