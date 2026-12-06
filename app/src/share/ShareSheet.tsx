import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Download, Facebook, Instagram, Link2, MessageCircle, Share2, X } from 'lucide-react';
import { cardHtml, SIZES, type PlateMap } from './cards';
import { drawPng, loadPlates } from './draw';
import { analytics } from '@/lib/analytics';
import { hookFor } from '@/lib/hooks';
import { usePrefs } from '@/state/prefs';
import { useSession } from '@/sync/session';
import { firstName, inviteUrl } from './invite';
import { cardInvite, defaultFormat, fileName, inviteFor, shareText, sheetTitle } from './meta';
import type { ShareFormat, SharePayload } from './types';

declare global {
  interface Window {
    /** Test seam for the smoke: hooks by lesson id, standing in for the generated hook files. */
    __shareHooks?: Record<string, string>;
  }
}

/** The lesson's reviewed hook for a quote that came from a lesson, or null. */
function useHook(payload: SharePayload): string | null {
  const moduleId = payload.kind === 'quote' && payload.lessonId ? payload.moduleId : undefined;
  const lessonId = payload.kind === 'quote' && payload.moduleId ? payload.lessonId : undefined;
  const [hook, setHook] = useState<string | null>(() => (lessonId && window.__shareHooks?.[lessonId]) || null);
  useEffect(() => {
    if (!moduleId || !lessonId || hook) return;
    let live = true;
    hookFor(moduleId, lessonId).then((h) => live && setHook(h), () => {});
    return () => {
      live = false;
    };
  }, [moduleId, lessonId, hook]);
  return hook;
}

const FORMATS: { id: ShareFormat; label: string; note: string }[] = [
  { id: 'story', label: 'Story', note: '1080 × 1920' },
  { id: 'post', label: 'Post', note: '1080 × 1080' },
  { id: 'link', label: 'Link', note: '1200 × 630' },
];

type Drawn = { status: 'drawing' } | { status: 'ready'; file: File } | { status: 'error' };

const canShareFiles = (file: File): boolean => {
  try {
    return typeof navigator.share === 'function' && navigator.canShare?.({ files: [file] }) === true;
  } catch {
    return false;
  }
};

function download(file: File) {
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** The card at its real size, scaled down to fit the box it sits in. `onCard` gets the card's markup once its plates are in. */
function Preview({ payload, format, invite, onCard }: { payload: SharePayload; format: ShareFormat; invite: ReturnType<typeof cardInvite>; onCard: (html: string) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [plates, setPlates] = useState<{ key: string; map: PlateMap } | null>(null);
  const [scale, setScale] = useState(0.2);
  const [date] = useState(() => new Date());
  const key = `${format}`;
  const { width, height } = SIZES[format];

  useEffect(() => {
    let live = true;
    loadPlates(payload, format).then((map) => live && setPlates({ key, map }));
    return () => {
      live = false;
    };
  }, [payload, format, key]);

  const ready = plates?.key === key;
  const html = useMemo(() => (ready ? cardHtml(payload, format, plates.map, date, invite) : ''), [ready, payload, format, plates, date, invite]);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => setScale(Math.min(el.clientWidth / width, el.clientHeight / height));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [width, height]);

  useEffect(() => {
    onCard(html);
  }, [html, onCard]);

  return (
    <div ref={box} className="relative flex h-full w-full items-center justify-center overflow-hidden">
      <div
        data-testid="share-preview"
        data-ready={html ? 'true' : 'false'}
        data-invite-url={invite.url}
        data-invite-name={invite.name ?? ''}
        data-tease={payload.kind === 'quote' && payload.hook ? 'true' : 'false'}
        role="img"
        aria-label={`${FORMATS.find((f) => f.id === format)!.label} image preview`}
        className="relative shrink-0 overflow-hidden border border-rule bg-surface-2"
        style={{ width: Math.floor(width * scale), height: Math.floor(height * scale) }}
      >
        <div aria-hidden style={{ width, height, transform: `scale(${scale})`, transformOrigin: '0 0' }} dangerouslySetInnerHTML={{ __html: html }} />
      </div>
    </div>
  );
}

function Action({ icon, label, onClick, testId, disabled }: { icon: ReactNode; label: string; onClick: () => void; testId: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      data-testid={testId}
      onClick={onClick}
      disabled={disabled}
      className="flex min-h-[76px] flex-col items-center justify-center gap-1.5 border border-rule bg-bg px-1 font-sans text-[12.5px] text-ink transition-colors hover:border-accent hover:text-head focus-visible:border-accent disabled:opacity-50"
    >
      <span aria-hidden className="text-head">{icon}</span>
      {label}
    </button>
  );
}

/** The one share sheet: pick a format, see the card, then send it on. Esc closes; focus stays inside and goes back on close. */
export default function ShareSheet({ payload, onClose }: { payload: SharePayload; onClose: () => void }) {
  const [format, setFormat] = useState<ShareFormat>(() => defaultFormat(payload));
  const storedName = usePrefs((s) => s.name);
  const shareName = usePrefs((s) => s.shareName);
  const setName = usePrefs((s) => s.setName);
  const setShareName = usePrefs((s) => s.setShareName);
  const { user } = useSession();
  // First word of the reader's name, else of the Google display name; null when hidden or unknown.
  const known = firstName(storedName) ?? firstName(user?.displayName);
  const name = shareName ? known : null;
  const asking = shareName && !known;
  const hook = useHook(payload);
  const [tease, setTease] = useState(true);
  const card = useMemo<SharePayload>(() => {
    if (payload.kind !== 'quote') return payload;
    const rest = { ...payload };
    delete rest.hook;
    return hook && tease ? { ...rest, hook } : rest;
  }, [payload, hook, tease]);
  const invite = useMemo(() => cardInvite(card, name), [card, name]);
  // The image depends on the format, the name on the card and Tease or Full, so each combination is drawn once.
  const look = `${name ?? ''}|${card.kind === 'quote' && card.hook ? 'tease' : 'full'}`;
  const variant = `${format}|${look}`;
  const [drawn, setDrawn] = useState<Partial<Record<string, Drawn>>>({});
  const [note, setNote] = useState('');
  const [attempt, setAttempt] = useState(0);
  const panel = useRef<HTMLDivElement>(null);
  const [opener] = useState(() => document.activeElement as HTMLElement | null);
  const pending = useRef<Partial<Record<string, Promise<File>>>>({});

  /** The invite link for one way of sending: `ref=share-<kind>-<target>`. */
  const linkFor = (target: string): string => inviteUrl(inviteFor(card, name, target));
  const text = shareText(payload);
  const current = drawn[variant];

  // Draw each format once, as soon as its card is ready, so sharing needs no wait inside the tap.
  const onCard = useCallback(
    (html: string) => {
      if (!html || pending.current[variant]) return;
      setDrawn((d) => ({ ...d, [variant]: { status: 'drawing' } }));
      const job = drawPng(html, format).then((blob) => new File([blob], fileName(payload, format), { type: 'image/png' }));
      pending.current[variant] = job;
      job.then(
        (file) => setDrawn((d) => ({ ...d, [variant]: { status: 'ready', file } })),
        (e) => {
          console.warn('share: the card did not draw', e);
          delete pending.current[variant];
          setDrawn((d) => ({ ...d, [variant]: { status: 'error' } }));
        },
      );
    },
    [format, payload, variant],
  );

  useEffect(() => {
    const root = document.documentElement;
    const overflow = root.style.overflow;
    root.style.overflow = 'hidden';
    panel.current?.querySelector<HTMLElement>('[data-autofocus]')?.focus();
    return () => {
      root.style.overflow = overflow;
      if (opener?.isConnected) opener.focus();
    };
  }, [opener]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key !== 'Tab' || !panel.current) return;
      const items = [...panel.current.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])')];
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (!panel.current.contains(document.activeElement)) {
        e.preventDefault();
        first.focus();
      } else if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const file = async (): Promise<File | null> => {
    const ready = drawn[variant];
    if (ready?.status === 'ready') return ready.file;
    const job = pending.current[variant];
    if (!job) return null;
    setNote('Drawing the image…');
    return job.catch(() => null);
  };

  const shareFile = async (f: File, target: string): Promise<void> => {
    try {
      await navigator.share({ files: [f], text: `${text} ${linkFor(target)}` });
      setNote('');
    } catch (e) {
      if ((e as DOMException)?.name !== 'AbortError') setNote('Sharing did not work here. Save the image and post it yourself.');
    }
  };

  const save = async (hint?: string) => {
    const f = await file();
    if (!f) return setNote('The image did not draw. Pick the format again to retry.');
    download(f);
    setNote(hint ?? `Saved ${f.name}.`);
  };

  const sent = (target: string) => analytics.track('share_sent', { kind: payload.kind, format, target });
  const changeName = (on: boolean) => {
    setShareName(on);
    setNote('');
  };
  const [draftName, setDraftName] = useState('');
  const saveName = (e: FormEvent) => {
    e.preventDefault();
    const first = firstName(draftName);
    if (first) setName(first);
  };

  const instagram = async () => {
    sent('instagram');
    const f = await file();
    if (f && canShareFiles(f)) return shareFile(f, 'instagram');
    return save('Saved. Instagram only takes pictures from its phone app: open Instagram on your phone and post this image from there.');
  };

  const whatsapp = async () => {
    sent('whatsapp');
    const f = await file();
    if (f && canShareFiles(f)) return shareFile(f, 'whatsapp');
    window.open(`https://wa.me/?text=${encodeURIComponent(`${text} ${linkFor('whatsapp')}`)}`, '_blank', 'noopener');
  };

  const facebook = () => {
    sent('facebook');
    window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(linkFor('facebook'))}`, '_blank', 'noopener,width=640,height=560');
  };

  const more = async () => {
    sent('more');
    const f = await file();
    if (f) await shareFile(f, 'more');
  };

  const copy = async () => {
    sent('copy');
    const link = linkFor('copy');
    try {
      await navigator.clipboard.writeText(link);
      setNote('Link copied.');
    } catch {
      setNote(`Copy this link: ${link}`);
    }
  };

  const ready = current?.status === 'ready' ? current.file : null;
  const native = ready ? canShareFiles(ready) : false;
  const pick = (f: ShareFormat) => {
    setFormat(f);
    setNote('');
    const key = `${f}|${look}`;
    if (drawn[key]?.status === 'error') {
      delete pending.current[key];
      setDrawn((d) => ({ ...d, [key]: undefined }));
      setAttempt((n) => n + 1);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center md:items-center md:p-6">
      <button type="button" aria-label="Close sharing" tabIndex={-1} onClick={onClose} className="absolute inset-0 cursor-default bg-black/60" />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-title"
        data-testid="share-sheet"
        className="relative flex max-h-[94dvh] w-full flex-col overflow-y-auto border-t border-rule bg-surface pb-[env(safe-area-inset-bottom)] md:max-w-[880px] md:flex-row md:border"
      >
        <div className="h-[44dvh] min-h-[220px] shrink-0 bg-surface-2 p-4 md:h-auto md:min-h-[560px] md:w-[46%] md:p-6">
          <Preview key={`${variant}-${attempt}`} payload={card} format={format} invite={invite} onCard={onCard} />
        </div>
        <div className="flex min-w-0 flex-1 flex-col p-4 md:p-6">
          <div className="flex items-start justify-between gap-3">
            <h2 id="share-title" className="text-[22px] font-medium leading-tight text-head">
              {sheetTitle[payload.kind]}
            </h2>
            <button type="button" data-testid="share-close" aria-label="Close" onClick={onClose} className="icon-btn -mr-2 -mt-2">
              <X size={18} aria-hidden />
            </button>
          </div>

          {hook && (
            <div role="radiogroup" aria-label="What the card shows" data-testid="share-tease" className="mt-4 grid grid-cols-2 border border-rule">
              {([['tease', 'Tease it', 'A question the lesson answers'], ['full', 'Full quote', 'The whole idea']] as const).map(([id, label, note], i) => {
                const on = (id === 'tease') === tease;
                return (
                  <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    data-testid={`share-tease-${id}`}
                    onClick={() => setTease(id === 'tease')}
                    className={`flex min-h-12 flex-col items-center justify-center px-2 py-1.5 ${i ? 'border-l border-rule' : ''} ${on ? 'bg-bg text-head' : 'text-ink-2 hover:text-ink'}`}
                  >
                    <span className={`text-[16px] ${on ? 'font-medium underline decoration-accent decoration-2 underline-offset-[6px]' : ''}`}>{label}</span>
                    <span className="font-sans text-[11.5px] text-ink-2">{note}</span>
                  </button>
                );
              })}
            </div>
          )}

          <div role="radiogroup" aria-label="Image format" className="mt-4 grid grid-cols-3 border border-rule">
            {FORMATS.map((f, i) => (
              <button
                key={f.id}
                type="button"
                role="radio"
                aria-checked={format === f.id}
                data-testid={`share-format-${f.id}`}
                data-autofocus={format === f.id ? '' : undefined}
                onClick={() => pick(f.id)}
                className={`flex min-h-12 flex-col items-center justify-center px-2 py-1.5 ${i ? 'border-l border-rule' : ''} ${format === f.id ? 'bg-bg text-head' : 'text-ink-2 hover:text-ink'}`}
              >
                <span className={`text-[16px] ${format === f.id ? 'font-medium underline decoration-accent decoration-2 underline-offset-[6px]' : ''}`}>{f.label}</span>
                <span className="font-sans text-[11.5px] tabular-nums text-ink-2">{f.note}</span>
              </button>
            ))}
          </div>

          <div className="mt-4 grid grid-cols-4 gap-2">
            <Action testId="share-instagram" icon={<Instagram size={22} strokeWidth={1.6} />} label="Instagram" onClick={instagram} />
            <Action testId="share-whatsapp" icon={<MessageCircle size={22} strokeWidth={1.6} />} label="WhatsApp" onClick={whatsapp} />
            <Action testId="share-facebook" icon={<Facebook size={22} strokeWidth={1.6} />} label="Facebook" onClick={facebook} />
            <Action testId="share-save" icon={<Download size={22} strokeWidth={1.6} />} label="Save image" onClick={() => { sent('save'); void save(); }} disabled={current?.status === 'error'} />
          </div>

          {asking ? (
            <form data-testid="share-name-ask" onSubmit={saveName} className="mt-3 border-t border-rule pt-3">
              <label htmlFor="share-first-name" className="block text-[15px] text-ink">
                Your first name goes in the link, so whoever opens it knows who sent it.
              </label>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <input
                  id="share-first-name"
                  data-testid="share-name-input"
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  autoComplete="given-name"
                  maxLength={40}
                  placeholder="First name"
                  className="min-h-11 min-w-0 flex-1 border border-rule bg-bg px-3 text-[16px] text-ink placeholder:text-ink-2 focus-visible:border-accent"
                />
                <button type="submit" data-testid="share-name-save" className="btn min-h-11" disabled={!firstName(draftName)}>
                  Save
                </button>
                <button type="button" data-testid="share-name-skip" onClick={() => changeName(false)} className="min-h-11 px-2 font-sans text-[14px] text-ink-2 underline decoration-rule underline-offset-4 hover:text-ink">
                  Leave it out
                </button>
              </div>
            </form>
          ) : (
            <div className="mt-3 flex items-center justify-between gap-3 border-t border-rule pt-2">
              <p data-testid="share-name-line" className="m-0 text-[15px] text-ink-2">
                {name ? 'Your first name is in this link.' : 'No name in this link.'}
              </p>
              <button
                type="button"
                role="switch"
                aria-checked={shareName}
                aria-label="Show my name"
                data-testid="share-name-switch"
                onClick={() => changeName(!shareName)}
                className="group -mr-1 flex min-h-11 shrink-0 items-center gap-2 font-sans text-[13px] text-ink"
              >
                Show my name
                <span className={`relative h-6 w-11 border transition-colors duration-150 ${shareName ? 'border-accent bg-accent' : 'border-ink-3 bg-surface-2 group-hover:border-accent'}`}>
                  <span className={`absolute left-0.5 top-[1px] h-5 w-5 transition-transform duration-200 ease-folio ${shareName ? 'translate-x-5 bg-accent-ink' : 'translate-x-0 bg-ink-2'}`} />
                </span>
              </button>
            </div>
          )}

          <div className="mt-2 flex items-center justify-between gap-2 border-t border-rule pt-2">
            <button type="button" data-testid="share-copy" onClick={copy} className="inline-flex min-h-11 items-center gap-2 font-sans text-[14px] text-ink hover:text-head">
              <Link2 size={16} aria-hidden /> Copy link
            </button>
            {native && (
              <button type="button" data-testid="share-more" onClick={more} className="inline-flex min-h-11 items-center gap-2 font-sans text-[14px] text-ink hover:text-head">
                <Share2 size={16} aria-hidden /> More…
              </button>
            )}
          </div>

          <p data-testid="share-status" aria-live="polite" className="mt-2 min-h-[2.75rem] text-[15px] italic leading-snug text-ink-2">
            {note || (current?.status === 'error' ? 'The image did not draw. Pick the format again to retry.' : current?.status === 'ready' ? '' : 'Drawing the image…')}
          </p>
        </div>
      </div>
    </div>
  );
}
