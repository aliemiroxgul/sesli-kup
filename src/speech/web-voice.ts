import { Speaker, type SpeechRate } from './speaker';

/** Türkçe ses yoksa devreye giren yedek (uygulamanın kendi ses paketi ve modeli). */
export interface BackupVoice {
  say(text: string): Promise<void>;
  unlock(): void;
}

// Bazı tarayıcılar (Chrome) konuşma bitince haber vermeyebilir; cümle bu süreden uzun süremez.
const WATCHDOG_BASE_MS = 2500;
const WATCHDOG_PER_LETTER_MS = 130;

/** Cümlelere böler; sıra sayısındaki nokta ("1. yüzey") cümle sonu değildir. */
export function spokenSentences(text: string): string[] {
  return text
    .split(/(?<=[^\d\s][.!?])\s+/u)
    .map((sentence) => sentence.trim())
    .filter(Boolean);
}

/**
 * Asistanın sesi: Web Speech API ile Türkçe konuşur. Cümle cümle söyler, çünkü Chrome uzun
 * metinleri yarıda keser. Yeni konuşma, süren konuşmayı keser.
 */
export class WebVoice {
  private readonly speaker: Speaker | undefined;
  private backup: BackupVoice | undefined;
  private turn = 0;
  /** Süren cümleyi beklemeyi bırakır; tarayıcı kesilen cümleyi bildirmeyebilir. */
  private interrupt: () => void = () => {};

  constructor(
    synth: SpeechSynthesis | undefined,
    createUtterance: (text: string) => SpeechSynthesisUtterance,
    private readonly createBackup: () => BackupVoice,
  ) {
    this.speaker = synth && new Speaker(synth, createUtterance);
    this.voicesKnown = () => (synth?.getVoices().length ?? 0) > 0;
    // Chrome sesleri sonradan yükler; ilk istek yüklemeyi başlatır.
    synth?.getVoices();
  }

  private readonly voicesKnown: () => boolean;

  set rate(rate: SpeechRate) {
    if (this.speaker) this.speaker.rate = rate;
  }

  set onBlocked(handler: () => void) {
    if (this.speaker) this.speaker.onBlocked = handler;
  }

  /** İlk dokunuşun içinde çağrılır; tarayıcılar sesi ancak o zaman açar. */
  unlock(): void {
    this.speaker?.unlock();
    if (this.needsBackup()) this.ensureBackup().unlock();
  }

  stop(): void {
    this.turn++;
    this.interrupt();
    this.speaker?.cancel();
    void this.backup?.say('');
  }

  async say(text: string): Promise<void> {
    const turn = ++this.turn;
    this.interrupt();
    if (this.needsBackup()) return this.ensureBackup().say(text);
    for (const sentence of spokenSentences(text)) {
      if (turn !== this.turn) return;
      let timer: ReturnType<typeof setTimeout> | undefined;
      const limit = new Promise<void>((resolve) => {
        this.interrupt = resolve;
        timer = setTimeout(resolve, WATCHDOG_BASE_MS + sentence.length * WATCHDOG_PER_LETTER_MS);
      });
      await Promise.race([this.speaker!.say(sentence), limit]);
      clearTimeout(timer);
    }
  }

  /** Ses listesi geldi ve içinde Türkçe yoksa cihaz Türkçe konuşamaz. */
  private needsBackup(): boolean {
    return !this.speaker || (this.voicesKnown() && !this.speaker.hasVoice());
  }

  private ensureBackup(): BackupVoice {
    return (this.backup ??= this.createBackup());
  }
}
