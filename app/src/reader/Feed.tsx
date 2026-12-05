import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { DrawsOn } from '@/components/BookTitles';
import { feedQueue, lessonPath, moduleById, type FeedStop } from '@/lib/catalog';
import { usePrefs } from '@/state/prefs';
import { useProgress } from '@/state/progress';
import { loadLesson, type LoadedLesson } from './lessonSource';
import { Markdown, parseInline } from './Markdown';
import { QuizCard } from './QuizCard';
import type { Card, ReaderLayoutProps } from './types';

const PAGE = 3;

function PostBody({ card }: { card: Card }) {
  switch (card.type) {
    case 'quiz': return card.quiz ? <QuizCard quiz={card.quiz} /> : null;
    case 'visualization': return <p className="text-ink-2">An interactive card. Open the lesson to try it.</p>;
    case 'quote':
      return (
        <blockquote className="text-[calc(1.25rem*var(--reader-scale))] italic leading-snug text-ink">
          {parseInline(card.quote?.text ?? card.content)}
          {card.quote?.cite && <footer className="mt-2 text-sm not-italic text-ink-2">{parseInline(card.quote.cite)}</footer>}
        </blockquote>
      );
    case 'overview':
    case 'takeaway':
    case 'action':
      return <p className="r-text text-ink">{card.content}</p>;
    default:
      return (
        <div className="reader-prose r-text text-ink">
          <Markdown content={card.content} />
        </div>
      );
  }
}

const label = (card: Card) => (card.type === 'takeaway' ? 'Key takeaway' : card.type === 'action' ? 'Try this' : card.title || card.kicker);

/** One card as a short post. Tapping it opens the lesson at that card. */
function Post({ entry, card, index }: { entry: LoadedLesson; card: Card; index: number }) {
  const navigate = useNavigate();
  const to = `${lessonPath(entry.moduleId, entry.lesson.id)}?card=${index}`;
  const interactive = card.type === 'quiz';
  const heading = card.type === 'overview' ? entry.lesson.title : label(card);
  return (
    <article
      onClick={(e) => {
        if (interactive || (e.target as HTMLElement).closest('a, button, input, table')) return;
        navigate(to);
      }}
      className={`border-b border-rule px-6 py-6 md:px-0 ${interactive ? '' : 'cursor-pointer'}`}
    >
      <p className="mb-2 flex items-center justify-between gap-3 text-xs text-ink-2">
        <span className="truncate">{moduleById.get(entry.moduleId)?.title} · {entry.lesson.title}</span>
        <Link to={to} aria-label={`Open ${entry.lesson.title} at this card`} className="-my-3 grid h-11 w-11 shrink-0 place-items-center rounded-full hover:text-ink">
          <ArrowUpRight size={16} aria-hidden />
        </Link>
      </p>
      {heading && !interactive && (
        <h3 className={`mb-2 font-medium leading-snug text-head ${card.type === 'overview' ? 'text-[1.625rem]' : 'text-[1.25rem]'}`}>{parseInline(heading)}</h3>
      )}
      {card.type === 'overview' && <DrawsOn moduleId={entry.moduleId} lessonId={entry.lesson.id} className="mb-3 text-[15px]" />}
      <PostBody card={card} />
    </article>
  );
}

/**
 * Endless feed: every card as a post, lesson after lesson, from this module and the modules around it.
 * Scrolling past a lesson's last post counts the lesson as read.
 */
export default function Feed({ moduleId, lesson, cards, onComplete }: ReaderLayoutProps) {
  const quizzes = usePrefs((s) => s.reader.quizzes);
  const [more, setMore] = useState<LoadedLesson[]>([]);
  const entries = useMemo(() => [{ moduleId, lesson, cards }, ...more], [moduleId, lesson, cards, more]);
  const [loading, setLoading] = useState(false);
  const [exhausted, setExhausted] = useState(false);
  const queue = useRef<Generator<FeedStop> | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const busy = useRef(false);

  const loadMore = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    setLoading(true);
    if (!queue.current) {
      queue.current = feedQueue(moduleId, lesson.id, new Set(useProgress.getState().completed));
      queue.current.next();
    }
    const stops: FeedStop[] = [];
    for (let k = 0; k < PAGE; k++) {
      const step = queue.current.next();
      if (step.done) break;
      stops.push(step.value);
    }
    const loaded = await Promise.all(stops.map((s) => loadLesson(s.moduleId, s.lessonId, quizzes).catch(() => null)));
    setMore((list) => [...list, ...loaded.filter((l): l is LoadedLesson => l !== null)]);
    if (stops.length < PAGE) setExhausted(true);
    setLoading(false);
    busy.current = false;
  }, [moduleId, lesson.id, quizzes]);

  useEffect(() => {
    if (!scroller.current || !bottom.current || exhausted) return;
    const observer = new IntersectionObserver((seen) => seen.some((e) => e.isIntersecting) && void loadMore(), { root: scroller.current, rootMargin: '0px 0px 1500px 0px' });
    observer.observe(bottom.current);
    return () => observer.disconnect();
  }, [loadMore, exhausted, entries.length]);

  const finished = useRef(new Set<string>());
  useEffect(() => {
    if (!scroller.current) return;
    const observer = new IntersectionObserver(
      (seen) => {
        for (const e of seen) {
          const id = (e.target as HTMLElement).dataset.lessonEnd!;
          if (!e.isIntersecting || finished.current.has(id)) continue;
          finished.current.add(id);
          if (id === lesson.id) onComplete();
          else {
            const done = entries.find((x) => x.lesson.id === id);
            if (done) useProgress.getState().completeLesson(id, done.lesson.xpReward);
          }
        }
      },
      // A fast fling can carry the 1px end marker past the screen between two frames, so everything above the screen counts as read.
      { root: scroller.current, rootMargin: '1000000px 0px 0px 0px' },
    );
    scroller.current.querySelectorAll('[data-lesson-end]').forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [entries, lesson.id, onComplete]);

  return (
    <div ref={scroller} className="h-full overflow-y-auto overscroll-contain" data-testid="feed">
      <div className="r-col mx-auto w-full pb-24 pt-14">
        <p className="px-6 pb-2 text-sm text-accent md:px-0">For you · from {moduleById.get(moduleId)?.title} and related modules</p>
        {entries.map((entry) => (
          <section key={entry.lesson.id} data-lesson={entry.lesson.id} aria-label={entry.lesson.title}>
            {entry.cards.map((card, i) => (
              <Post key={card.id} entry={entry} card={card} index={i} />
            ))}
            <div data-lesson-end={entry.lesson.id} className="h-px" />
          </section>
        ))}
        <div ref={bottom} className="px-6 py-10 text-center text-sm text-ink-2" aria-live="polite">
          {exhausted ? (
            <Link to="/" className="underline underline-offset-4">You have read everything here. Back to the Library</Link>
          ) : loading ? (
            'Loading more…'
          ) : null}
        </div>
      </div>
    </div>
  );
}
