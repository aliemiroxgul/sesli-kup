export type SpeechRate = 'slow' | 'normal' | 'fast';

export const RATE_VALUE: Record<SpeechRate, number> = { slow: 0.8, normal: 1, fast: 1.35 };

/** Tarayıcının konuşma motorunu sarar. Yeni cümle, süren cümleyi keser. */
export class Speaker {
  rate: SpeechRate = 'normal';
  /** Süren cümle; Chrome, başvurusu kalmayan cümlenin bitiş olayını yollamıyor. */
  private current: SpeechSynthesisUtterance | undefined;

  /** Tarayıcı, sayfaya hiç dokunulmadan konuşmaya izin vermedi. */
  onBlocked: (() => void) | undefined;

  constructor(
    private readonly synth: SpeechSynthesis,
    private readonly createUtterance: (text: string) => SpeechSynthesisUtterance,
    private readonly language = 'tr-TR',
  ) {}

  private findVoice(): SpeechSynthesisVoice | undefined {
    const prefix = this.language.slice(0, 2).toLowerCase();
    return this.synth.getVoices().find((voice) => voice.lang.toLowerCase().startsWith(prefix));
  }

  hasVoice(): boolean {
    return this.findVoice() !== undefined;
  }

  /** Bazı tarayıcılar ilk konuşmayı doğrudan bir dokunuş içinde ister. İlk dokunuşta çağrılır. */
  unlock(): void {
    this.synth.speak(this.createUtterance(''));
  }

  /** Süren konuşmayı keser. */
  cancel(): void {
    this.synth.cancel();
  }

  /** Cümleyi söyler; konuşma bitince, kesilince veya hata verince çözülür. */
  say(text: string): Promise<void> {
    this.synth.cancel();
    return new Promise((resolve) => {
      const utterance = this.createUtterance(text);
      utterance.lang = this.language;
      utterance.rate = RATE_VALUE[this.rate];
      const voice = this.findVoice();
      if (voice) utterance.voice = voice;
      utterance.onend = () => resolve();
      utterance.onerror = (event) => {
        if (event?.error === 'not-allowed') this.onBlocked?.();
        resolve();
      };
      this.current = utterance;
      this.synth.speak(this.current);
    });
  }
}
