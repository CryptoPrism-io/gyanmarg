import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Book, BookOpen, Flame, Moon, Search, Settings as SettingsIcon, Sun, User } from 'lucide-react';
import { useThemeToggle } from '../theme';
import { liveStreak } from '@/state/migrate';
import { usePrefs } from '@/state/prefs';
import { useProgress } from '@/state/progress';
import { useContinue, type ContinueTarget } from './useContinue';
import { AccountButton } from './Account';

/** The screens the top links and the phone tabs mark as current. Module pages belong to the Library. */
type Section = 'library' | 'you' | null;
const sectionOf = (pathname: string): Section => (pathname === '/' || /^\/m\/[^/]+\/?$/.test(pathname) ? 'library' : pathname === '/you' ? 'you' : null);
const current = (on: boolean) => (on ? ('page' as const) : undefined);

/** Streak and XP as the reader chose to show them, for the You link's label. */
function useStats() {
  const xp = useProgress((s) => s.xp);
  const streak = useProgress((s) => liveStreak(s.streak, new Date()));
  const showXp = usePrefs((s) => s.reader.showXp);
  const showStreak = usePrefs((s) => s.reader.showStreak);
  const days = showStreak && streak > 0 ? `${streak} ${streak === 1 ? 'day' : 'days'}` : null;
  const points = showXp ? `${xp.toLocaleString()} XP` : null;
  const text = [days, points].filter(Boolean).join(', ');
  return { streak: days ? streak : 0, text };
}

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

function ThemeButton() {
  const { theme, toggle } = useThemeToggle();
  const next = theme === 'dark' ? 'light' : 'dark';
  return (
    <button type="button" onClick={toggle} aria-label={`Switch to ${next} theme`} title={`Switch to ${next} theme`} className="icon-btn shrink-0" data-testid="theme-toggle">
      {theme === 'dark' ? <Sun size={19} strokeWidth={1.6} aria-hidden /> : <Moon size={19} strokeWidth={1.6} aria-hidden />}
    </button>
  );
}

/** Phone: wordmark, theme, settings. Desktop adds the Library and You links, search and Continue reading. */
export function TopBar({ onSearch }: { onSearch: () => void }) {
  const section = sectionOf(useLocation().pathname);
  const stats = useStats();
  const next = useContinue();
  return (
    <header className="sticky top-0 z-30 border-b border-rule bg-bg pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center gap-1 pl-5 pr-2 md:px-8">
        <Link to="/" className="wordmark mr-auto inline-flex min-h-11 items-center text-[21px] font-medium text-ink md:mr-5">
          Polymind
        </Link>
        <nav aria-label="Main" className="hidden items-center gap-0.5 md:flex">
          <Link to="/" aria-current={current(section === 'library')} className="nav-link">
            <Book size={18} strokeWidth={1.6} aria-hidden />
            Library
          </Link>
          <Link to="/you" aria-current={current(section === 'you')} data-testid="header-stats" className="nav-link tabular-nums">
            <User size={18} strokeWidth={1.6} aria-hidden />
            You
            {stats.text && (
              <span className="ml-1 inline-flex items-center gap-1 text-[13px] text-ink-2">
                <span className="sr-only">: </span>
                {stats.streak > 0 && <Flame size={14} className="text-accent" aria-hidden />}
                {stats.text}
              </span>
            )}
          </Link>
        </nav>
        <button
          type="button"
          onClick={onSearch}
          aria-keyshortcuts="Control+K Meta+K"
          className="ml-3 hidden min-h-11 w-56 items-center gap-2 rounded-lg border border-rule bg-surface px-3 font-sans text-[14px] text-ink-2 transition-colors hover:border-accent hover:text-ink md:inline-flex lg:w-72"
        >
          <Search size={17} strokeWidth={1.6} aria-hidden />
          <span className="flex-1 text-left">Search lessons</span>
          <kbd aria-hidden className="rounded border border-rule px-1.5 font-sans text-[12px]">{isMac ? '⌘K' : 'Ctrl K'}</kbd>
        </button>
        <span className="hidden flex-1 md:block" />
        {next.kind === 'lesson' && (
          <Link
            to={next.to}
            data-testid="nav-continue"
            aria-label={`Continue reading: ${next.lessonTitle}, ${next.moduleTitle}`}
            className="btn mr-2 hidden min-w-0 max-w-[200px] px-4 md:inline-flex lg:max-w-[320px]"
          >
            <BookOpen size={17} strokeWidth={1.8} aria-hidden className="shrink-0" />
            <span className="truncate">
              <span className="hidden lg:inline">Continue reading: </span>
              {next.lessonTitle}
            </span>
          </Link>
        )}
        <AccountButton />
        <ThemeButton />
        <Link to="/settings" aria-label="Settings" className="icon-btn shrink-0">
          <SettingsIcon size={19} strokeWidth={1.6} aria-hidden />
        </Link>
      </div>
    </header>
  );
}

/** Phone only: Library, Continue, Search, You along the bottom edge, clear of the home indicator. */
export function TabBar({ onSearch, searching }: { onSearch: () => void; searching: boolean }) {
  const section = sectionOf(useLocation().pathname);
  const stats = useStats();
  const next = useContinue();
  return (
    <nav aria-label="Tabs" data-testid="tab-bar" className="fixed inset-x-0 bottom-0 z-30 flex border-t border-rule bg-bg pb-[env(safe-area-inset-bottom)] md:hidden">
      <Link to="/" aria-current={current(section === 'library' && !searching)} className="tab">
        <Book size={21} strokeWidth={1.6} aria-hidden />
        <span>Library</span>
      </Link>
      <ContinueTab next={next} />
      <button type="button" onClick={onSearch} aria-expanded={searching} aria-haspopup="dialog" className="tab">
        <Search size={21} strokeWidth={1.6} aria-hidden />
        <span>Search</span>
      </button>
      <Link to="/you" aria-current={current(section === 'you' && !searching)} data-testid="tab-you" className="tab">
        <span className="relative">
          <User size={21} strokeWidth={1.6} aria-hidden />
          {stats.streak > 0 && (
            <span aria-hidden className="absolute -right-3 -top-1.5 inline-flex items-center text-[10.5px] font-semibold tabular-nums text-accent">
              <Flame size={11} />
              {stats.streak}
            </span>
          )}
        </span>
        <span>
          You
          {stats.text && <span className="sr-only">: {stats.text}</span>}
        </span>
      </Link>
    </nav>
  );
}

const HINT = 'Open any lesson and it waits here';

function ContinueTab({ next }: { next: ContinueTarget }) {
  const [hint, setHint] = useState(false);
  useEffect(() => {
    if (!hint) return;
    const id = setTimeout(() => setHint(false), 2500);
    return () => clearTimeout(id);
  }, [hint]);

  if (next.kind === 'lesson') {
    return (
      <Link to={next.to} aria-label={`Continue: ${next.lessonTitle}`} data-testid="tab-continue" className="tab tab-continue">
        <BookOpen size={21} strokeWidth={1.6} aria-hidden />
        <span>Continue</span>
      </Link>
    );
  }
  return (
    <div className="relative flex flex-1">
      <button type="button" aria-disabled="true" aria-describedby="continue-hint" data-testid="tab-continue" onClick={() => setHint(true)} className="tab">
        <BookOpen size={21} strokeWidth={1.6} aria-hidden />
        <span>Continue</span>
        <span id="continue-hint" className="sr-only">{HINT}</span>
      </button>
      <span role="status" data-testid="continue-hint" className={hint ? 'tab-hint' : 'sr-only'}>
        {hint ? HINT : ''}
      </span>
    </div>
  );
}
