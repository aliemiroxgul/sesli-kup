export type SpeechRate = 'slow' | 'normal' | 'fast';

const RATE_VALUE: Record<SpeechRate, number> = { slow: 0.8, normal: 1, fast: 1.2 };

/** Tarayıcının konuşma motorunu sarar. Yeni cümle, süren cümleyi keser. */
export class Speaker {
  rate: SpeechRate = 'normal';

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
      utterance.onerror = () => resolve();
      this.synth.speak(utterance);
    });
  }
}
