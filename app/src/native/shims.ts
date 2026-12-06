/**
 * Web APIs an app web view lacks, backed by native plugins so the rest of the app keeps calling the web API.
 * Android's web view has no speech synthesis and no share sheet. Installed before React renders; each plugin
 * downloads only on first use.
 */
import { isNative } from './platform';

type ShareInput = { title?: string; text?: string; url?: string; files?: File[] };

const base64 = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });

function shimShare() {
  if (typeof navigator.share === 'function') return;
  navigator.canShare = () => true;
  navigator.share = async (data: ShareInput = {}) => {
    const [{ Share }, { Filesystem, Directory }] = await Promise.all([import('@capacitor/share'), import('@capacitor/filesystem')]);
    const files = await Promise.all(
      (data.files ?? []).map(async (file) => (await Filesystem.writeFile({ path: file.name, data: await base64(file), directory: Directory.Cache })).uri),
    );
    try {
      await Share.share({ title: data.title, text: data.text, url: data.url, ...(files.length ? { files } : {}) });
    } catch (error) {
      // The web API reports a dismissed sheet as AbortError; callers treat anything else as a failure.
      if (/cancel/i.test(error instanceof Error ? error.message : String(error))) throw new DOMException('Share canceled', 'AbortError');
      throw error;
    }
  };
}

type Voice = { name: string; lang: string; default: boolean; localService: boolean; voiceURI: string };

function shimSpeech() {
  if ('speechSynthesis' in window) return;
  // A plugin object answers any property, `then` included, so a promise must never resolve to one directly.
  const plugin = () => import('@capacitor-community/text-to-speech').then((m) => ({ tts: m.TextToSpeech }));
  // The phone's engine is still starting when the app opens and lists no voices for a while. Until it does, one
  // stand-in voice means "whatever the phone speaks with", so Listen can play at once and never says no voice exists.
  const DEVICE: Voice = { name: 'Device voice', lang: 'en-US', default: true, localService: true, voiceURI: 'device' };
  let voices: Voice[] = [DEVICE];
  // The web API lets a caller cancel and speak in one breath. The native engine drops the new sentence if its
  // stop arrives late, and a stopped sentence may never report back, so calls go out one at a time: each speak
  // waits for the stop before it, and a cancel releases the sentence it interrupts.
  let turn = 0;
  let queue: Promise<void> = Promise.resolve();
  let stopping: Promise<void> = Promise.resolve();
  let release: (() => void) | null = null;

  class Utterance {
    rate = 1;
    lang = 'en-US';
    voice: Voice | null = null;
    onend: (() => void) | null = null;
    onerror: ((event: { error: string }) => void) | null = null;
    text: string;
    constructor(text = '') {
      this.text = text;
    }
  }

  const synth = Object.assign(new EventTarget(), {
    getVoices: () => voices,
    speak(u: Utterance) {
      const mine = ++turn;
      queue = queue.then(async () => {
        await stopping;
        if (mine !== turn) return u.onerror?.({ error: 'interrupted' });
        const index = u.voice && u.voice !== DEVICE ? voices.indexOf(u.voice) : -1;
        try {
          const { tts } = await plugin();
          if (mine !== turn) return u.onerror?.({ error: 'interrupted' });
          const spoken = tts.speak({ text: u.text, lang: u.lang, rate: u.rate, ...(index >= 0 ? { voice: index } : {}) });
          await Promise.race([spoken, new Promise<void>((resolve) => (release = resolve))]);
          spoken.catch(() => {});
          if (mine === turn) u.onend?.();
          else u.onerror?.({ error: 'interrupted' });
        } catch {
          u.onerror?.({ error: mine === turn ? 'synthesis-failed' : 'interrupted' });
        } finally {
          release = null;
        }
      });
    },
    cancel() {
      turn++;
      if (!release) return;
      release();
      stopping = plugin().then(({ tts }) => tts.stop()).catch(() => {});
    },
  });

  Object.assign(window, { speechSynthesis: synth, SpeechSynthesisUtterance: Utterance });
  const loadVoices = (attempt = 0) =>
    void plugin()
      .then(({ tts }) => tts.getSupportedVoices())
      .then((result) => result.voices, () => [])
      .then((found) => {
        if (found.length === 0) {
          if (attempt < 6) setTimeout(() => loadVoices(attempt + 1), 1000 * 2 ** attempt);
          return;
        }
        voices = found.map((v) => ({ name: v.name, lang: v.lang, default: v.default, localService: v.localService, voiceURI: v.voiceURI }));
        synth.dispatchEvent(new Event('voiceschanged'));
      });
  loadVoices();
}

export function installNativeShims(): void {
  if (!isNative) return;
  shimShare();
  shimSpeech();
  void import('./storage').then((m) => m.keepNativeCopy());
}
