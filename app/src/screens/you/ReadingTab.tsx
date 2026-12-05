import { useState } from 'react';
import { Share2 } from 'lucide-react';
import { useTheme } from '@/app/theme';
import { openShare } from '@/share/open';
import { useProgress } from '@/state/progress';
import { moduleTitle } from '@/lib/insights/lessons';
import { TYPICAL_WPM } from '@/lib/insights/reading';
import { coverPlate } from '@/lib/plates';
import { READER_MODE_INFO } from '@/state/modes';
import { BooksRead } from './BooksRead';
import { Bars, Empty, Heading, Ledger, type TabProps } from './parts';

const TIME_LABEL = { morning: 'Morning', afternoon: 'Afternoon', evening: 'Evening', night: 'Night' } as const;
const CELL = ['border border-rule bg-surface-2', 'bg-accent/40', 'bg-accent/70', 'bg-accent'] as const;
const fmt = (n: number) => n.toLocaleString('en-US');
const days = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`;

function Calendar({ x }: TabProps) {
  const read = x.calendar.flat().filter((d) => d.minutes > 0).length;
  return (
    <figure className="m-0">
      <div
        role="img"
        data-testid="you-calendar"
        aria-label={`Reading calendar for the last twelve weeks: ${days(read)} with reading.`}
        className="grid grid-flow-col grid-cols-12 grid-rows-7 gap-[3px]"
      >
        {x.calendar.flat().map((d) => (
          <span key={d.day} title={d.minutes ? `${d.day}: ${d.minutes} min` : d.day} className={`aspect-square ${d.future ? 'invisible' : CELL[d.level]}`} />
        ))}
      </div>
      <figcaption className="mt-2 flex justify-between font-sans text-[12.5px] text-ink-2">
        <span>12 weeks ago</span>
        <span>Today</span>
      </figcaption>
    </figure>
  );
}

/** Weekly pace as a thin line; weeks without self-paced reading leave a gap. */
function PaceLine({ x }: TabProps) {
  const pts = x.speedTrend.map((p, i) => ({ i, wpm: p.wpm }));
  const known = pts.filter((p) => p.wpm !== null).map((p) => p.wpm!);
  if (known.length < 4) return null;
  const lo = Math.min(...known, TYPICAL_WPM) * 0.9;
  const hi = Math.max(...known, TYPICAL_WPM) * 1.1;
  const y = (v: number) => 40 - ((v - lo) / (hi - lo)) * 40;
  const runs: string[] = [];
  let run: string[] = [];
  for (const p of pts) {
    if (p.wpm === null) {
      if (run.length) runs.push(run.join(' '));
      run = [];
    } else run.push(`${(p.i / 11) * 220},${y(p.wpm).toFixed(1)}`);
  }
  if (run.length) runs.push(run.join(' '));
  return (
    <figure className="m-0 mt-4 max-w-[22rem]">
      <svg viewBox="-4 -4 228 48" className="h-12 w-full overflow-visible" role="img" aria-label={`Words a minute by week, from ${known[0]} to ${known[known.length - 1]}.`}>
        <line x1="0" x2="220" y1={y(TYPICAL_WPM)} y2={y(TYPICAL_WPM)} className="stroke-rule" strokeDasharray="2 3" />
        {runs.map((r) => (
          <polyline key={r} points={r} fill="none" className="stroke-accent" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
        ))}
      </svg>
      <figcaption className="mt-1 font-sans text-[12.5px] text-ink-2">Words a minute by week. The dashes mark a typical reader.</figcaption>
    </figure>
  );
}

/** "Share your week": shown once this week has a visit; the card is drawn from the log when tapped. */
function ShareWeek({ x }: TabProps) {
  const log = useProgress((s) => s.readingLog);
  // Not `disabled` while the week is worked out: a disabled button drops focus, and the sheet returns focus here.
  const [busy, setBusy] = useState(false);
  const [now] = useState(() => new Date());
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7));
  const thisWeek = log.sessions.some((s) => new Date(s.startedAt) >= monday);
  if (!thisWeek) return null;
  const share = async () => {
    setBusy(true);
    try {
      const { buildWeekShare } = await import('@/share/week');
      const q = x.saved.quotes[0];
      openShare(await buildWeekShare({ log, streak: x.streak.current, quote: q ? { text: q.content, author: q.title || moduleTitle(q.moduleId) } : undefined }));
    } finally {
      setBusy(false);
    }
  };
  return (
    <button type="button" data-testid="you-share-week" onClick={busy ? undefined : share} aria-busy={busy} className="btn btn-ghost mt-5 gap-2">
      <Share2 size={16} aria-hidden /> Share your week
    </button>
  );
}

export function ReadingTab({ x }: TabProps) {
  const theme = useTheme();
  const { totals, streak } = x;
  if (totals.lessons === 0 && totals.sessions === 0) {
    return (
      <Empty title="Nothing read yet." start={x.path.picks[0]}>
        Finish your first lesson and your reading shows up here: lessons, minutes, your streak and when you like to read.
      </Empty>
    );
  }
  const modes = x.modes.filter((m) => m.sessions > 0);
  const rate = x.completionRate;
  return (
    <>
      <Ledger
        testId="you-totals"
        rows={[
          ['Lessons read', fmt(totals.lessons)],
          ['Minutes read', fmt(totals.minutes)],
          ['Words read, about', fmt(totals.words)],
          ['Days active', fmt(totals.daysActive)],
          ['Current streak', days(streak.current)],
          ['Longest streak', days(streak.longest)],
        ]}
      />
      {totals.sessions === 0 && (
        <p className="mt-4 text-[15px] italic text-ink-2">Minutes, words and days count from the next lesson you open.</p>
      )}
      <ShareWeek x={x} />

      <Heading note="darker is longer">Twelve weeks</Heading>
      <Calendar x={x} />

      {totals.sessions > 0 && (
        <>
          <Heading note="lessons opened">When you read</Heading>
          <Bars unit="lessons" rows={x.timeOfDay.map((t) => ({ label: TIME_LABEL[t.key], value: t.sessions }))} />
        </>
      )}

      {x.topModules.length > 0 && (
        <>
          <Heading>Most read</Heading>
          <ul className="m-0 list-none p-0" data-testid="you-top-modules">
            {x.topModules.map((m) => (
              <li key={m.id} className="grid grid-cols-[34px_minmax(0,1fr)_auto] items-center gap-3 border-b border-rule py-2 text-[16px]">
                <span className="plate w-[34px]">
                  <img src={coverPlate(m.id, theme)} alt="" width={34} height={42} loading="lazy" decoding="async" />
                </span>
                <span className="truncate text-ink">{moduleTitle(m.id)}</span>
                <span className="italic tabular-nums text-ink-2">{m.lessons === 1 ? '1 lesson' : `${m.lessons} lessons`}</span>
              </li>
            ))}
          </ul>
          {x.topCategories.length > 0 && (
            <p className="mt-3 text-[15px] italic leading-relaxed text-ink-2">
              Shelves: {x.topCategories.map((c) => `${c.id} (${c.lessons})`).join(', ')}.
            </p>
          )}
        </>
      )}

      <BooksRead />

      {modes.length > 0 && (
        <>
          <Heading note="lessons per mode">How you read</Heading>
          <Bars unit="lessons" rows={modes.map((m) => ({ label: READER_MODE_INFO[m.key].name, value: m.sessions }))} />
        </>
      )}

      {(x.wpm !== null || rate !== null) && (
        <>
          <Heading>Pace</Heading>
          <Ledger
            testId="you-pace"
            rows={[
              ...(x.wpm !== null ? [['Words a minute', fmt(x.wpm)] as [string, string]] : []),
              ...(rate !== null ? [['Lessons finished of those opened', `${Math.round(rate * 100)}%`] as [string, string]] : []),
            ]}
          />
          <PaceLine x={x} />
          {x.wpm !== null && (
            <p className="mt-2 text-[15px] italic text-ink-2">
              A typical reader manages about {TYPICAL_WPM}. Listen, Speed read and Read twice set their own pace, so they are left out.
            </p>
          )}
        </>
      )}
    </>
  );
}
