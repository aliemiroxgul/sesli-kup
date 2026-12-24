// Ahenk Cep örnekleme döngüsünün (engine.js) kullanılan kısmının türleri.
export interface CepManifest {
  sample_rate: number;
  vocab: string[];
  files: Record<string, Record<string, { file: string; bytes: number; sha256: string }>>;
  [key: string]: unknown;
}

export interface CepResult {
  audio: Float32Array;
  sampleRate: number;
  spoken: string;
}

export class CepEngine {
  constructor(ort: unknown, sessions: Record<string, unknown>, manifest: CepManifest, prepare: (text: string, speed: number) => unknown);
  say(text: string, options?: { style?: string; steps?: number; cfg?: number; speed?: number; seed?: number }): Promise<CepResult>;
}
