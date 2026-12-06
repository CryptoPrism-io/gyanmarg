import { useState } from 'react';
import { X } from 'lucide-react';
import { clearLanding, gapLine, landingFor } from '@/share/invite';

/**
 * One line above the lesson for a reader who arrived through an invite: who sent it and how far ahead they are.
 * It sits in the flow above the cards, so it never covers lesson text, and closes for good with one tap.
 * Keyed by lesson in the reader, so it reads the landing once per lesson.
 */
export function InviteBanner({ lessonId }: { lessonId: string }) {
  const [landing] = useState(() => landingFor(lessonId));
  const [open, setOpen] = useState(true);
  if (!landing || !open) return null;
  return (
    <div data-testid="invite-banner" role="status" className="flex shrink-0 items-center gap-2 border-b border-rule bg-surface pl-4 pr-1 md:pl-6 md:pr-3">
      <p data-testid="invite-banner-text" className="min-w-0 flex-1 py-2 text-[15.5px] italic leading-snug text-ink">
        {gapLine(landing.invite, landing.returning)}
      </p>
      <button
        type="button"
        data-testid="invite-dismiss"
        aria-label="Dismiss"
        onClick={() => {
          clearLanding();
          setOpen(false);
        }}
        className="icon-btn shrink-0"
      >
        <X size={18} strokeWidth={1.6} aria-hidden />
      </button>
    </div>
  );
}
