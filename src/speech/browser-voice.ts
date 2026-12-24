import { RATE_VALUE, Speaker, type SpeechRate } from './speaker';
import { Voice, type Clip } from './voice';
import type { WorkerRequest, WorkerResponse } from './ahenk.worker';

/**
 * Tarayıcıda Ahenk Cep sesi: ses paketi (public/voice), arka plandaki model (ahenk.worker.ts)
 * ve yedek olarak cihazın konuşma motoru. Model ilk açılışta indirilir (yaklaşık 17 MB);
 * inene dek pakette olmayan cümleler cihazın sesiyle söylenir.
 */
export function createBrowserVoice(rate: () => SpeechRate = () => 'normal'): Voice {
  const fallback = new Speaker(window.speechSynthesis, (text) => new SpeechSynthesisUtterance(text));
  let context: AudioContext | undefined;
  const audio = () => (context ??= new AudioContext());

  const base = new URL('./', document.baseURI);
  let index: Promise<Record<string, string>> | undefined;
  const packIndex = () =>
    (index ??= fetch(new URL('voice/index.json', base))
      .then((response): Promise<Record<string, string>> | Record<string, string> =>
        response.ok ? response.json() : {},
      )
      .catch((): Record<string, string> => ({})));

  // Model arka planda yüklenir; hazır olana dek synthesize undefined döner.
  let ready = false;
  let nextId = 1;
  const pending = new Map<number, (clip: Clip | undefined) => void>();
  const worker = new Worker(new URL('./ahenk.worker.ts', import.meta.url), { type: 'module' });
  worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
    const message = event.data;
    if (message.type === 'ready') {
      ready = true;
      return;
    }
    if (message.type === 'error') {
      if (message.id === undefined) console.warn('Ahenk Cep yüklenemedi:', message.message);
      pending.get(message.id ?? -1)?.(undefined);
      pending.delete(message.id ?? -1);
      return;
    }
    const resolve = pending.get(message.id);
    pending.delete(message.id);
    if (!resolve) return;
    const buffer = audio().createBuffer(1, message.audio.length, message.sampleRate);
    buffer.copyToChannel(message.audio as Float32Array<ArrayBuffer>, 0);
    resolve(buffer);
  };
  worker.onerror = () => console.warn('Ahenk Cep worker açılamadı.');
  const init: WorkerRequest = { type: 'init', base: new URL('models/ahenk-cep/', base).href };
  worker.postMessage(init);

  let source: AudioBufferSourceNode | undefined;

  return new Voice({
    async packed(sentence) {
      const file = (await packIndex())[sentence];
      if (!file) return undefined;
      try {
        const response = await fetch(new URL(`voice/${file}`, base));
        if (!response.ok) return undefined;
        return await audio().decodeAudioData(await response.arrayBuffer());
      } catch {
        return undefined;
      }
    },
    synthesize(sentence) {
      if (!ready) return Promise.resolve(undefined);
      const id = nextId++;
      return new Promise((resolve) => {
        pending.set(id, resolve);
        const request: WorkerRequest = { type: 'say', id, text: sentence };
        worker.postMessage(request);
      });
    },
    play(clip) {
      const ctx = audio();
      void ctx.resume();
      return new Promise((resolve) => {
        const node = ctx.createBufferSource();
        node.buffer = clip as AudioBuffer;
        node.playbackRate.value = RATE_VALUE[rate()];
        node.connect(ctx.destination);
        node.onended = () => resolve();
        source = node;
        node.start();
      });
    },
    stop() {
      try {
        source?.stop();
      } catch {
        // Zaten durmuş.
      }
      source = undefined;
    },
    pause: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
    fallback: {
      say: (text) => {
        fallback.rate = rate();
        return fallback.say(text);
      },
      cancel: () => fallback.cancel(),
      unlock: () => {
        // Tarayıcılar sesi ancak bir dokunuş içinde açar.
        void audio().resume();
        fallback.unlock();
      },
    },
  });
}
