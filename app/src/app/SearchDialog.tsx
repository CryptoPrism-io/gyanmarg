import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, X } from 'lucide-react';
import { useSearch } from '@/hooks/useSearch';
import { lessonPath, modulePath } from '@/lib/catalog';

export function SearchDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [query, setQuery] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const { modules, lessons, total } = useSearch(open, query);

  useEffect(() => {
    if (!open) return;
    input.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const close = () => {
    setQuery('');
    onClose();
  };
  const typed = query.trim().length >= 2;
  const row = 'flex min-h-[52px] flex-col justify-center px-4 py-2 hover:bg-white/[0.05] focus-visible:bg-white/[0.05]';

  return (
    <div role="dialog" aria-modal="true" aria-label="Search" className="fixed inset-0 z-50 flex items-start justify-center px-3 pt-3 md:pt-[12vh]">
      <button type="button" aria-label="Close search" tabIndex={-1} onClick={close} className="absolute inset-0 cursor-default bg-black/70" />
      <div className="relative flex max-h-[80dvh] w-full max-w-xl flex-col overflow-hidden rounded-lg border border-white/10 bg-elevated shadow-2xl">
        <div className="flex items-center gap-2 border-b border-white/[0.08] pl-4 pr-1.5">
          <Search size={18} className="shrink-0 text-[var(--color-text-muted)]" aria-hidden />
          <input
            ref={input}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={total ? `Search ${total.toLocaleString()} lessons` : 'Search lessons and modules'}
            aria-label="Search lessons and modules"
            autoComplete="off"
            spellCheck={false}
            className="h-14 min-w-0 flex-1 bg-transparent text-base text-text-primary outline-none placeholder:text-[var(--color-text-muted)]"
          />
          <button type="button" aria-label="Close search" onClick={close} className="grid h-11 w-11 place-items-center rounded-full text-[var(--color-text-muted)] hover:bg-white/[0.06]">
            <X size={18} aria-hidden />
          </button>
        </div>
        <div className="overflow-y-auto">
          {!typed ? (
            <p className="px-4 py-6 text-sm text-[var(--color-text-muted)]">Type a topic, a lesson title or a module name.</p>
          ) : modules.length + lessons.length === 0 ? (
            <p className="px-4 py-6 text-sm text-[var(--color-text-muted)]">Nothing matches &ldquo;{query.trim()}&rdquo;. Try a shorter word.</p>
          ) : (
            <ul className="py-1.5">
              {modules.map((m) => (
                <li key={m.id}>
                  <Link to={modulePath(m.id)} onClick={close} className={row}>
                    <span className="truncate font-serif text-[17px] text-text-primary">{m.title}</span>
                    <span className="truncate text-xs text-[var(--color-text-muted)]">Module, {m.subtitle}</span>
                  </Link>
                </li>
              ))}
              {lessons.map((r) => (
                <li key={`${r.moduleId}/${r.lessonId}`}>
                  <Link to={lessonPath(r.moduleId, r.lessonId)} onClick={close} className={row}>
                    <span className="truncate text-[15px] text-text-primary">{r.lessonTitle}</span>
                    <span className="truncate text-xs text-[var(--color-text-muted)]">{r.moduleName}, {r.levelName}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
