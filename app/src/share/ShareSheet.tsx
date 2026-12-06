import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Capacitor } from '@capacitor/core';
import { Share } from '@capacitor/share';
import { Download, Facebook, Instagram, Link2, MessageCircle, Share2, X } from 'lucide-react';
import { cardHtml, SIZES, type PlateMap } from './cards';
import { drawPng, loadPlates } from './draw';
import { analytics } from '@/lib/analytics';
import { defaultFormat, fileName, sharePage, shareText, sheetTitle } from './meta';
import type { ShareFormat, SharePayload } from './types';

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
function Preview({ payload, format, onCard }: { payload: SharePayload; format: ShareFormat; onCard: (html: string) => void }) {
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
  const html = useMemo(() => (ready ? cardHtml(payload, format, plates.map, date) : ''), [ready, payload, format, plates, date]);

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
  const [drawn, setDrawn] = useState<Partial<Record<ShareFormat, Drawn>>>({});
  const [note, setNote] = useState('');
  const [attempt, setAttempt] = useState(0);
  const panel = useRef<HTMLDivElement>(null);
  const [opener] = useState(() => document.activeElement as HTMLElement | null);
  const pending = useRef<Partial<Record<ShareFormat, Promise<File>>>>({});

  const link = sharePage(payload);
  const text = shareText(payload);
  const current = drawn[format];

  // Draw each format once, as soon as its card is ready, so sharing needs no wait inside the tap.
  const onCard = useCallback(
    (html: string) => {
      if (!html || pending.current[format]) return;
      setDrawn((d) => ({ ...d, [format]: { status: 'drawing' } }));
      const job = drawPng(html, format).then((blob) => new File([blob], fileName(payload, format), { type: 'image/png' }));
      pending.current[format] = job;
      job.then(
        (file) => setDrawn((d) => ({ ...d, [format]: { status: 'ready', file } })),
        (e) => {
          console.warn('share: the card did not draw', e);
          delete pending.current[format];
          setDrawn((d) => ({ ...d, [format]: { status: 'error' } }));
        },
      );
    },
    [format, payload],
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
    const ready = drawn[format];
    if (ready?.status === 'ready') return ready.file;
    const job = pending.current[format];
    if (!job) return null;
    setNote('Drawing the image…');
    return job.catch(() => null);
  };

  const shareNative = async (): Promise<void> => {
    try {
      await Share.share({
        title: sheetTitle[payload.kind],
        text,
        url: link,
        dialogTitle: sheetTitle[payload.kind],
      });
      setNote('');
    } catch (e) {
      if ((e as DOMException)?.name !== 'AbortError') setNote('Sharing did not work here. Save the image and post it yourself.');
    }
  };

  const shareFile = async (f: File): Promise<void> => {
    if (Capacitor.isNativePlatform() && !canShareFiles(f)) {
      return shareNative();
    }
    try {
      await navigator.share({ files: [f], text: `${text} ${link}` });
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

  const instagram = async () => {
    sent('instagram');
    const f = await file();
    if (f && canShareFiles(f)) return shareFile(f);
    return save('Saved. Instagram only takes pictures from its phone app: open Instagram on your phone and post this image from there.');
  };

  const whatsapp = async () => {
    sent('whatsapp');
    const f = await file();
    if (f && canShareFiles(f)) return shareFile(f);
    if (Capacitor.isNativePlatform()) return shareNative();
    window.open(`https://wa.me/?text=${encodeURIComponent(`${text} ${link}`)}`, '_blank', 'noopener');
  };

  const facebook = () => {
    sent('facebook');
    window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(link)}`, '_blank', 'noopener,width=640,height=560');
  };

  const more = async () => {
    sent('more');
    if (Capacitor.isNativePlatform()) {
      const f = await file();
      if (f && canShareFiles(f)) return shareFile(f);
      return shareNative();
    }
    const f = await file();
    if (f) await shareFile(f);
  };

  const copy = async () => {
    sent('copy');
    try {
      await navigator.clipboard.writeText(link);
      setNote('Link copied.');
    } catch {
      setNote(`Copy this link: ${link}`);
    }
  };

  const ready = current?.status === 'ready' ? current.file : null;
  const native = Capacitor.isNativePlatform() || (ready ? canShareFiles(ready) : false);
  const pick = (f: ShareFormat) => {
    setFormat(f);
    setNote('');
    if (drawn[f]?.status === 'error') {
      delete pending.current[f];
      setDrawn((d) => ({ ...d, [f]: undefined }));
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
          <Preview key={`${format}-${attempt}`} payload={payload} format={format} onCard={onCard} />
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

          <div className="mt-3 flex items-center justify-between gap-2 border-t border-rule pt-2">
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
