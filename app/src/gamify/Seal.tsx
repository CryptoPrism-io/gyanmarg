import { useTheme } from '@/app/theme';
import { coverPlate } from '@/lib/plates';
import type { Badge } from './achievements';

const SIZE = { xs: 'h-8 w-8 p-[2px]', sm: 'h-12 w-12 p-[3px]', md: 'h-[76px] w-[76px] p-[3px]' } as const;
const ICON = { xs: 15, sm: 20, md: 30 } as const;

/** A square seal: a double rule around the badge's icon, or around the module's cover plate. */
export function Seal({ badge, earned, size = 'md' }: { badge: Badge; earned: boolean; size?: keyof typeof SIZE }) {
  const theme = useTheme();
  const Icon = badge.icon === 'plate' ? null : badge.icon;
  return (
    <span aria-hidden className={`grid shrink-0 place-items-center border ${SIZE[size]} ${earned ? 'border-accent' : 'border-rule'}`}>
      <span className={`grid h-full w-full place-items-center overflow-hidden border ${earned ? 'border-accent/50 bg-surface' : 'border-rule bg-surface-2'}`}>
        {badge.moduleId ? (
          <img
            src={coverPlate(badge.moduleId, theme)}
            alt=""
            loading="lazy"
            decoding="async"
            className={`h-full w-full object-cover ${earned ? '' : 'opacity-35 grayscale'}`}
          />
        ) : (
          Icon && <Icon size={ICON[size]} strokeWidth={1.4} className={earned ? 'text-accent' : 'text-ink-3'} />
        )}
      </span>
    </span>
  );
}
