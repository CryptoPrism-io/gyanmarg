import { useState } from 'react';

type Zone = 'control' | 'no-control';

interface Item {
  text: string;
  category: Zone;
}

const items: Item[] = [
  { text: 'Your thoughts', category: 'control' },
  { text: 'Your reactions', category: 'control' },
  { text: 'Your effort', category: 'control' },
  { text: 'Your values', category: 'control' },
  { text: "Other people's opinions", category: 'no-control' },
  { text: 'The weather', category: 'no-control' },
  { text: 'The past', category: 'no-control' },
  { text: 'The economy', category: 'no-control' },
  { text: 'Traffic', category: 'no-control' },
  { text: 'Your goals', category: 'control' },
];

const ZONE_NAME: Record<Zone, string> = { control: 'Up to you', 'no-control': 'Not up to you' };

/** Sort ten things into what is up to you and what is not, then check. */
export function StoicDichotomy() {
  const [selected, setSelected] = useState<string | null>(null);
  const [placed, setPlaced] = useState<Record<string, Zone>>({});
  const [checked, setChecked] = useState(false);
  const unsorted = items.filter((i) => !placed[i.text]);
  const score = items.filter((i) => placed[i.text] === i.category).length;

  const place = (zone: Zone) => {
    if (!selected) return;
    setPlaced((p) => ({ ...p, [selected]: zone }));
    setSelected(null);
  };
  const reset = () => {
    setPlaced({});
    setChecked(false);
    setSelected(null);
  };

  const chip = 'min-h-11 rounded-full border px-3 font-sans text-[14px] transition-colors';

  return (
    <div className="w-full max-w-lg border-t border-rule pt-5">
      <h3 className="text-[22px] font-medium text-ink">The dichotomy of control</h3>
      <blockquote className="mt-2 italic text-ink-2">
        &ldquo;Make the best use of what is in your power, and take the rest as it happens.&rdquo;
        <cite className="mt-1 block not-italic">Epictetus</cite>
      </blockquote>

      <div className="mt-5 grid grid-cols-2 gap-6">
        {(['control', 'no-control'] as const).map((zone) => (
          <section key={zone} aria-label={ZONE_NAME[zone]} className="min-h-[9rem] border-t border-accent pt-2">
            <h4 className="italic text-accent">{ZONE_NAME[zone]}</h4>
            <ul className="mt-1">
              {items
                .filter((i) => placed[i.text] === zone)
                .map((i) => (
                  <li key={i.text} className="border-b border-rule py-1.5 text-[15px] text-ink">
                    {i.text}
                    {checked && <span className="ml-2 font-sans text-[13px] text-ink-2">{i.category === zone ? 'right' : 'not quite'}</span>}
                  </li>
                ))}
            </ul>
          </section>
        ))}
      </div>

      {unsorted.length > 0 ? (
        <div className="mt-5">
          <p className="mb-2 italic text-ink-2">Pick one, then say whose it is.</p>
          <div className="flex flex-wrap gap-1.5">
            {unsorted.map((i) => (
              <button
                key={i.text}
                type="button"
                aria-pressed={selected === i.text}
                onClick={() => setSelected(i.text)}
                className={`${chip} ${selected === i.text ? 'border-accent bg-surface-2 text-ink' : 'border-rule text-ink-2 hover:border-accent hover:text-ink'}`}
              >
                {i.text}
              </button>
            ))}
          </div>
          <div className="mt-4 flex gap-2">
            <button type="button" className="btn" disabled={!selected} onClick={() => place('control')}>Up to me</button>
            <button type="button" className="btn btn-ghost" disabled={!selected} onClick={() => place('no-control')}>Not up to me</button>
          </div>
        </div>
      ) : checked ? (
        <div className="mt-5">
          <p className="text-[18px] text-ink">
            {score} of {items.length} in the right place.
          </p>
          <p className="mt-2 text-ink-2">Up to you: your thoughts, values, goals, reactions and effort. The rest you meet as it comes.</p>
          <button type="button" className="btn btn-ghost mt-4" onClick={reset}>Try again</button>
        </div>
      ) : (
        <button type="button" className="btn mt-5" onClick={() => setChecked(true)}>Check my answers</button>
      )}

      <p className="mt-6 border-t border-rule pt-3 italic text-ink-2">
        &ldquo;You have power over your mind, not outside events. Realize this, and you will find strength.&rdquo; Marcus Aurelius
      </p>
    </div>
  );
}

export default StoicDichotomy;
