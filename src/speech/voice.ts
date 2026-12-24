import { splitSentences } from './sentences';

/** Çalınabilir ses: AudioBuffer ya da testlerde sahte bir nesne. */
export type Clip = unknown;

export interface VoiceDeps {
  /** Ses paketindeki hazır cümle; pakette yoksa undefined. */
  packed(sentence: string): Promise<Clip | undefined>;
  /** Cümleyi modelle seslendirir; model hazır değilse ya da hata verirse undefined. */
  synthesize(sentence: string): Promise<Clip | undefined>;
  /** Sesi çalar; bitince ya da durdurulunca çözülür. */
  play(clip: Clip): Promise<void>;
  stop(): void;
  /** Cümleler arası kısa sessizlik. */
  pause(ms: number): Promise<void>;
  /** Yedek: cihazın kendi konuşma motoru. */
  fallback: { say(text: string): Promise<void>; unlock(): void; cancel(): void };
}

// Ahenk Cep'in kendi cümle arası duraklaması (front-native.js SENTENCE_PAUSE).
const SENTENCE_GAP_MS = 250;

/**
 * Ahenk Cep sesiyle konuşur (Faz 8: hazır ses paketi). Cümle önce ses paketinde aranır,
 * yoksa telefondaki modelle üretilir; ikisi de olmazsa cihazın kendi sesiyle söylenir.
 * Yeni cümle, süren cümleyi keser (eski Speaker gibi).
 */
export class Voice {
  private turn = 0;
  /** Üretilen sesler: aynı cümle ikinci kez üretilmez. */
  private readonly made = new Map<string, Promise<Clip | undefined>>();

  constructor(private readonly deps: VoiceDeps, private readonly memory = 200) {}

  unlock(): void {
    this.deps.fallback.unlock();
  }

  /** Cümleyi söyler; bitince ya da yeni bir cümleyle kesilince çözülür. */
  async say(text: string): Promise<void> {
    const turn = ++this.turn;
    this.deps.stop();
    this.deps.fallback.cancel();
    const sentences = splitSentences(text);
    // Hepsi hemen istenir: ilk cümle çalarken sonrakiler hazırlanır.
    const clips = sentences.map((sentence) => this.clip(sentence));
    for (let i = 0; i < sentences.length; i++) {
      const clip = await clips[i];
      if (turn !== this.turn) return;
      if (clip === undefined) {
        // Ses yok: kalanı cihazın sesiyle söylenir.
        await this.deps.fallback.say(sentences.slice(i).join(' '));
        return;
      }
      if (i > 0) await this.deps.pause(SENTENCE_GAP_MS);
      if (turn !== this.turn) return;
      await this.deps.play(clip);
      if (turn !== this.turn) return;
    }
  }

  private clip(sentence: string): Promise<Clip | undefined> {
    const known = this.made.get(sentence);
    if (known) return known;
    const made = this.deps.packed(sentence).then((clip) => clip ?? this.deps.synthesize(sentence));
    // Başarısız üretim saklanmaz: model sonradan hazır olabilir.
    made.then((clip) => {
      if (clip === undefined) this.made.delete(sentence);
    });
    this.made.set(sentence, made);
    if (this.made.size > this.memory) this.made.delete(this.made.keys().next().value as string);
    return made;
  }
}
