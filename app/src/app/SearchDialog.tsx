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
  const row = 'row-link flex min-h-[52px] flex-col justify-center px-4 py-2 focus-visible:bg-surface-2';

  return (
    <div role="dialog" aria-modal="true" aria-label="Search" className="fixed inset-0 z-50 flex items-start justify-center px-3 pt-[calc(0.75rem+env(safe-area-inset-top))] md:pt-[12vh]">
      <button type="button" aria-label="Close search" tabIndex={-1} onClick={close} className="absolute inset-0 cursor-default bg-black/70" />
      <div className="relative flex max-h-[80dvh] w-full max-w-xl flex-col overflow-hidden border border-rule bg-surface">
        <div className="flex items-center gap-2 border-b border-rule pl-4 pr-1.5">
          <Search size={18} className="shrink-0 text-ink-2" aria-hidden />
          <input
            ref={input}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={total ? `Search ${total.toLocaleString()} lessons` : 'Search lessons and modules'}
            aria-label="Search lessons and modules"
            autoComplete="off"
            spellCheck={false}
            className="h-14 min-w-0 flex-1 bg-transparent text-[17px] text-ink outline-none placeholder:text-ink-2"
          />
          <button type="button" aria-label="Close search" onClick={close} className="icon-btn">
            <X size={18} aria-hidden />
          </button>
        </div>
        <div className="overflow-y-auto">
          {!typed ? (
            <p className="px-4 py-6 text-sm text-ink-2">Type a topic, a lesson title or a module name.</p>
          ) : modules.length + lessons.length === 0 ? (
            <p className="px-4 py-6 text-sm text-ink-2">Nothing matches &ldquo;{query.trim()}&rdquo;. Try a shorter word.</p>
          ) : (
            <ul className="py-1.5">
              {modules.map((m) => (
                <li key={m.id}>
                  <Link to={modulePath(m.id)} onClick={close} className={row}>
                    <span className="row-title truncate text-[17px] text-ink">{m.title}</span>
                    <span className="truncate text-sm italic text-ink-2">Module, {m.subtitle}</span>
                  </Link>
                </li>
              ))}
              {lessons.map((r) => (
                <li key={`${r.moduleId}/${r.lessonId}`}>
                  <Link to={lessonPath(r.moduleId, r.lessonId)} onClick={close} className={row}>
                    <span className="row-title truncate text-[16px] text-ink">{r.lessonTitle}</span>
                    <span className="truncate text-sm italic text-ink-2">{r.moduleName}, {r.levelName}</span>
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
