import { useState, type CSSProperties, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { usePathway } from '@/hooks/usePathway';
import { usePrefs } from '@/state/prefs';
import { useProgress } from '@/state/progress';
import { liveStreak } from '@/state/migrate';
import { READER_MODE_INFO } from '@/state/modes';
import { BODY_PX, FONT_INFO, MEASURE_INFO, PALETTE_INFO } from './looks';

const MODULE = 'stoicism';
const LESSON = 'stoic-001';

/** `**bold**` as key terms; the rest as text. Enough for the opening paragraphs of a real lesson. */
function inline(text: string, keyTerm: CSSProperties): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/).map((part, i) =>
    part.startsWith('**') ? <strong key={i} style={keyTerm}>{part.slice(2, -2)}</strong> : part);
}

/** The opening of a real lesson, painted with the current palette, font, size, spacing, width and ruler. */
export function Preview() {
  const r = usePrefs((s) => s.reader);
  const streak = useProgress((s) => liveStreak(s.streak, new Date()));
  const pathway = usePathway(MODULE);
  const [open, setOpen] = useState(false);
  const lesson = pathway.levels?.flatMap((l) => l.lessons).find((l) => l.id === LESSON);
  const paragraphs = lesson ? lesson.content.mainContent.split(/\n{2,}/).filter((p) => !p.startsWith('#')).slice(0, 3) : [];
  const sw = PALETTE_INFO[r.palette].swatch;
  const keyTerm: CSSProperties = { color: sw.head, fontWeight: 600, textDecoration: r.underlineKeyTerms ? `underline ${sw.accent} 1px` : 'none', textUnderlineOffset: '0.2em' };
  const scaled = (n: number) => `${(n * r.fontScale).toFixed(1)}px`;
  const stats = [r.showXp && lesson ? `+${lesson.xpReward} XP` : null, r.showStreak ? `${streak}-day streak` : null].filter(Boolean).join(' · ');

  return (
    <aside aria-label="Preview" className="lg:sticky lg:top-6">
      <button type="button" aria-expanded={open} aria-controls="settings-preview" onClick={() => setOpen(!open)}
        className="flex min-h-11 w-full items-center justify-between font-sans text-sm text-ink-2 lg:hidden">
        {open ? 'Hide preview' : 'Show preview'} <ChevronDown size={16} aria-hidden className={open ? 'rotate-180' : ''} />
      </button>
      <div id="settings-preview" data-testid="settings-preview" data-palette={r.palette}
        className={`${open ? 'block' : 'hidden'} overflow-hidden rounded-md border lg:block`} style={{ background: sw.bg, color: sw.body, borderColor: sw.rule }}>
        <div className="flex items-center justify-between gap-2 border-b px-4 py-2 font-sans text-[12px]" style={{ borderColor: sw.rule, color: sw.soft }}>
          <span>Preview · {READER_MODE_INFO[r.mode].name}</span>
          <span>{PALETTE_INFO[r.palette].name} · {FONT_INFO[r.font].name}</span>
        </div>
        <div tabIndex={0} role="region" aria-label="Lesson preview" className="relative max-h-[38vh] overflow-y-auto focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--pm-accent)] px-5 py-6 lg:max-h-[calc(100dvh-10rem)]">
          <div style={{ fontFamily: FONT_INFO[r.font].stack, fontSize: scaled(BODY_PX), lineHeight: r.lineHeight, letterSpacing: `${r.letterSpacing}em`, maxWidth: `${MEASURE_INFO[r.measure].ch}ch` }} className="mx-auto">
            <p className="mb-2 font-sans text-[12px]" style={{ color: sw.accent }}>Stoicism · Lesson 1</p>
            <h2 className="mb-3 font-medium" style={{ color: sw.head, fontSize: scaled(24), lineHeight: 1.25 }}>{lesson?.title ?? 'Loading the lesson…'}</h2>
            {lesson && <p className="mb-4 italic" style={{ color: sw.soft }}>{lesson.content.overview}</p>}
            {paragraphs.map((p, i) => {
              const current = i === 0;
              const dimmed = r.ruler === 'focus' && !current;
              const band = r.ruler === 'line' && current;
              return (
                <p key={i} className="relative mb-4" data-current={current || undefined} style={{ opacity: dimmed ? 0.45 : 1 }}>
                  {band && (
                    <span aria-hidden data-testid="preview-ruler" className="pointer-events-none absolute -inset-x-1.5 top-0 border-y"
                      style={{ height: `${r.lineHeight}em`, background: `color-mix(in srgb, ${sw.accent} 12%, transparent)`, borderColor: `color-mix(in srgb, ${sw.accent} 45%, transparent)` }} />
                  )}
                  {inline(p, keyTerm)}
                </p>
              );
            })}
            {(stats || r.quizzes) && (
              <p className="border-t pt-3 font-sans text-[13px]" style={{ borderColor: sw.rule, color: sw.soft }}>
                {r.quizzes && 'A quick check comes before the end. '}{stats}
              </p>
            )}
          </div>
        </div>
      </div>
    </aside>
  );
}
