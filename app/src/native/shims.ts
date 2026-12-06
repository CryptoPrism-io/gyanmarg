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
  let voices: Voice[] = [];
  let turn = 0;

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
      const index = u.voice ? voices.indexOf(u.voice) : -1;
      void plugin()
        .then(({ tts }) => tts.speak({ text: u.text, lang: u.lang, rate: u.rate, ...(index >= 0 ? { voice: index } : {}) }))
        .then(
          () => mine === turn && u.onend?.(),
          () => u.onerror?.({ error: mine === turn ? 'synthesis-failed' : 'interrupted' }),
        );
    },
    cancel() {
      turn++;
      void plugin().then(({ tts }) => tts.stop()).catch(() => {});
    },
  });

  Object.assign(window, { speechSynthesis: synth, SpeechSynthesisUtterance: Utterance });
  void plugin()
    .then(({ tts }) => tts.getSupportedVoices())
    .then((result) => {
      voices = result.voices.map((v) => ({ name: v.name, lang: v.lang, default: v.default, localService: v.localService, voiceURI: v.voiceURI }));
      synth.dispatchEvent(new Event('voiceschanged'));
    })
    .catch(() => {});
}

export function installNativeShims(): void {
  if (!isNative) return;
  shimShare();
  shimSpeech();
  void import('./storage').then((m) => m.keepNativeCopy());
}
