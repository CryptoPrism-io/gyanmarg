// Picks the voice Listen reads with. Browsers default to whatever the OS names first (on a Mac in India, the compact
// "Rishi"), and offer joke voices next to real ones, so the app ranks them itself and remembers the reader's choice.
import { useEffect, useState } from 'react';

const STORE_KEY = 'polymind-voice';

// macOS novelty voices: never offered.
const NOVELTY = new Set([
  'Albert', 'Bad News', 'Bahh', 'Bells', 'Boing', 'Bubbles', 'Cellos', 'Fred', 'Good News', 'Jester', 'Junior',
  'Kathy', 'Organ', 'Ralph', 'Superstar', 'Trinoids', 'Whisper', 'Wobble', 'Zarvox',
]);
// Older compact voices that read flatly; kept as a last resort.
const COMPACT = /^(Rishi|Eddy|Flo|Reed|Rocko|Sandy|Shelley|Grandma|Grandpa)\b/;
const WARM = /^(Samantha|Daniel|Karen|Moira|Tessa|Ava|Allison|Susan|Tom|Serena|Kate|Oliver|Arthur|Martha|Catherine|Gordon|Aaron|Nicky|Evan|Zoe|Joelle|Noelle|Nathan)\b/;

function score(v: SpeechSynthesisVoice): number {
  if (!v.lang.toLowerCase().startsWith('en') || NOVELTY.has(v.name)) return -1;
  let s = 0;
  if (/natural|neural/i.test(v.name)) s += 60; // Edge's online neural voices
  if (/premium|enhanced/i.test(v.name)) s += 50; // downloaded Siri-quality voices on Apple devices
  if (/^Google /.test(v.name)) s += 40; // Chrome's network voices
  if (WARM.test(v.name)) s += 30;
  if (COMPACT.test(v.name)) s -= 20;
  if (/en-(US|GB)/i.test(v.lang)) s += 5;
  return s;
}

/** English voices fit for narration, best first. */
export function rankedVoices(): SpeechSynthesisVoice[] {
  if (typeof speechSynthesis === 'undefined') return [];
  return speechSynthesis
    .getVoices()
    .map((v) => ({ v, s: score(v) }))
    .filter((x) => x.s >= 0)
    .sort((a, b) => b.s - a.s || a.v.name.localeCompare(b.v.name))
    .map((x) => x.v);
}

function stored(): string | null {
  try {
    return localStorage.getItem(STORE_KEY);
  } catch {
    return null;
  }
}

/** The ranked voices, the one in use, and a setter that remembers the choice. Re-reads when the browser loads voices late. */
export function useVoice(): { voices: SpeechSynthesisVoice[]; voice: SpeechSynthesisVoice | null; choose: (name: string) => void } {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>(rankedVoices);
  const [name, setName] = useState<string | null>(stored);
  useEffect(() => {
    if (typeof speechSynthesis === 'undefined') return;
    const load = () => setVoices(rankedVoices());
    speechSynthesis.addEventListener('voiceschanged', load);
    return () => speechSynthesis.removeEventListener('voiceschanged', load);
  }, []);
  const voice = voices.find((v) => v.name === name) ?? voices[0] ?? null;
  const choose = (next: string) => {
    setName(next);
    try {
      localStorage.setItem(STORE_KEY, next);
    } catch {
      /* private mode: the choice lasts this visit */
    }
  };
  return { voices, voice, choose };
}
