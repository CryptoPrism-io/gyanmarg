import { Link } from 'react-router-dom';
import { lessonPath } from '@/lib/catalog';
import { useInsights } from '@/lib/insights/useInsights';
import { moduleTitle } from '@/lib/insights/lessons';

const fmt = (n: number) => n.toLocaleString('en-US');

/** The You screen's data, laid out plainly. Its visual design lands separately; this keeps the route and data honest. */
export function You() {
  const x = useInsights();
  return (
    <main className="mx-auto max-w-2xl px-5 py-10 text-text-primary">
      <h1 className="font-serif text-3xl">Your reading</h1>

      <section aria-labelledby="you-reading" className="mt-8">
        <h2 id="you-reading" className="text-xl">Reading</h2>
        <dl data-testid="you-totals" className="mt-3 grid grid-cols-2 gap-1 text-sm">
          <dt>Lessons read</dt><dd>{fmt(x.totals.lessons)}</dd>
          <dt>Minutes read</dt><dd>{fmt(x.totals.minutes)}</dd>
          <dt>Words read, about</dt><dd>{fmt(x.totals.words)}</dd>
          <dt>Current streak</dt><dd>{x.streak.current} days</dd>
          <dt>Longest streak</dt><dd>{x.streak.longest} days</dd>
          <dt>Pace</dt><dd>{x.wpm === null ? 'Not enough yet' : `${x.wpm} words a minute`}</dd>
        </dl>
        <ul className="mt-3 text-sm">
          {x.topModules.map((m) => <li key={m.id}>{moduleTitle(m.id)}: {m.lessons} lessons</li>)}
        </ul>
      </section>

      <section aria-labelledby="you-remember" className="mt-8">
        <h2 id="you-remember" className="text-xl">To remember</h2>
        <ol data-testid="you-review" className="mt-3 text-sm">
          {x.review.map((n) => (
            <li key={n.lessonId}>
              <b>{n.title}</b> ({n.moduleTitle}): {n.takeaway ?? (x.reviewLoading ? 'Loading' : '')}
            </li>
          ))}
        </ol>
        {x.notes.map((g) => (
          <div key={g.moduleId} data-testid="you-notes" className="mt-4 text-sm">
            <h3 className="font-medium">{g.title}</h3>
            {g.status === 'error' ? (
              <button type="button" onClick={x.retryNotes}>Notes did not load. Try again</button>
            ) : (
              <dl>{g.notes.map((n) => [<dt key={`t${n.lessonId}`}>{n.title}</dt>, <dd key={`d${n.lessonId}`}>{n.takeaway ?? 'Loading'}</dd>])}</dl>
            )}
          </div>
        ))}
      </section>

      <section aria-labelledby="you-path" className="mt-8">
        <h2 id="you-path" className="text-xl">Your path</h2>
        <p data-testid="you-balance" className="mt-3 text-sm">{x.path.balance.state}. {x.path.balance.evidence.join(' ')}</p>
        <ul className="mt-3 text-sm">
          {x.path.picks.map((p) => (
            <li key={p.lessonId} data-testid="you-pick">
              {p.kind}: <Link to={lessonPath(p.moduleId, p.lessonId)}>{p.title}</Link>. {p.reason}
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
