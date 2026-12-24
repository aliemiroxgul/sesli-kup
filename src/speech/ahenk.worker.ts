import * as ort from 'onnxruntime-web/wasm';
import wasmUrl from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url';
import { CepEngine, type CepManifest } from './ahenk/engine.js';
import { prepare } from './ahenk/front-native.js';

/**
 * Ahenk Cep'i arka planda çalıştırır: dört ONNX dosyasını yükler, istenen cümleyi sese çevirir.
 * Ana iş parçacığındaki dokunma, kamera ve ses takılmaz. Dosyalar uygulamayla gelir
 * (public/models/ahenk-cep); service worker onları önbelleğe alır, sonra internet gerekmez.
 *
 * Gelen: {type: 'init', base} · {type: 'say', id, text}
 * Giden: {type: 'ready'} · {type: 'audio', id, audio, sampleRate} · {type: 'error', id?, message}
 */

export type WorkerRequest = { type: 'init'; base: string } | { type: 'say'; id: number; text: string };
export type WorkerResponse =
  | { type: 'ready' }
  | { type: 'audio'; id: number; audio: Float32Array; sampleRate: number }
  | { type: 'error'; id?: number; message: string };

// Kalite ile hız arasında: 16 adım modelin varsayılanı; telefonda 8 adım belirgin biçimde hızlıdır.
const STEPS = 12;

let engine: CepEngine | undefined;
const post = (message: WorkerResponse, transfer: Transferable[] = []) => self.postMessage(message, { transfer });

async function init(base: string): Promise<void> {
  // Çapraz köken yalıtımı olmadan WebAssembly tek iş parçacığında çalışır.
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.wasmPaths = { wasm: wasmUrl };
  const manifest = (await (await fetch(`${base}ahenk-cep.json`)).json()) as CepManifest;
  const sessions: Record<string, ort.InferenceSession> = {};
  for (const graph of ['text', 'cond', 'step', 'decoder']) {
    const file = manifest.files[graph]?.f16?.file;
    const response = await fetch(`${base}${file}`);
    if (!response.ok) throw new Error(`${file}: HTTP ${response.status}`);
    sessions[graph] = await ort.InferenceSession.create(new Uint8Array(await response.arrayBuffer()));
  }
  engine = new CepEngine(ort, sessions, manifest, (text, speed) => prepare(text, speed, manifest.vocab));
  // Isınma: ilk cümle derleme bedelini ödemesin.
  await engine.say('Merhaba.', { steps: 2 });
}

self.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const request = event.data;
  if (request.type === 'init') {
    try {
      await init(request.base);
      post({ type: 'ready' });
    } catch (error) {
      post({ type: 'error', message: String((error as Error)?.message ?? error) });
    }
    return;
  }
  if (!engine) {
    post({ type: 'error', id: request.id, message: 'model not ready' });
    return;
  }
  try {
    const { audio, sampleRate } = await engine.say(request.text, { steps: STEPS, seed: 0 });
    post({ type: 'audio', id: request.id, audio, sampleRate }, [audio.buffer]);
  } catch (error) {
    post({ type: 'error', id: request.id, message: String((error as Error)?.message ?? error) });
  }
};
