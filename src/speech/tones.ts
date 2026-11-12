const LOW_PITCH = 220;
const HIGH_PITCH = 880;
const TONE_VOLUME = 0.04;
const DING_VOLUME = 0.25;

/** Hizalama tonunun inceliği: küp yerine yaklaştıkça ton incelir (taslak bölüm 6.3). */
export function alignmentPitch(score: number): number {
  const clamped = Math.max(0, Math.min(1, score));
  return LOW_PITCH + (HIGH_PITCH - LOW_PITCH) * clamped;
}

/** Uyarı sesleri. Web Audio ile üretilir; ses dosyası gerekmez (taslak bölüm 7.7). */
export class Tones {
  private context: AudioContext | undefined;
  private toneGain: GainNode | undefined;
  private toneOscillator: OscillatorNode | undefined;

  constructor(private readonly createContext: () => AudioContext) {}

  /** Tarayıcılar sesi ilk dokunuşta açar. İlk dokunuşta çağrılır. */
  unlock(): void {
    const context = this.ensureContext();
    if (context.state === 'suspended') void context.resume();
  }

  /** Onay sesi: kısa, yükselen iki nota. */
  ding(): void {
    const context = this.ensureContext();
    const start = context.currentTime;
    [880, 1320].forEach((pitch, index) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      const at = start + index * 0.09;
      oscillator.frequency.value = pitch;
      gain.gain.setValueAtTime(DING_VOLUME, at);
      gain.gain.exponentialRampToValueAtTime(0.001, at + 0.25);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start(at);
      oscillator.stop(at + 0.25);
    });
  }

  /** Hizalama tonu: 0 uzak (kalın), 1 yerinde (ince); null sessiz. */
  align(score: number | null): void {
    const context = this.ensureContext();
    if (!this.toneGain || !this.toneOscillator) {
      this.toneOscillator = context.createOscillator();
      this.toneGain = context.createGain();
      this.toneGain.gain.value = 0;
      this.toneOscillator.connect(this.toneGain);
      this.toneGain.connect(context.destination);
      this.toneOscillator.start();
    }
    const now = context.currentTime;
    this.toneGain.gain.setTargetAtTime(score === null ? 0 : TONE_VOLUME, now, 0.05);
    if (score !== null) this.toneOscillator.frequency.setTargetAtTime(alignmentPitch(score), now, 0.05);
  }

  private ensureContext(): AudioContext {
    this.context ??= this.createContext();
    return this.context;
  }
}
