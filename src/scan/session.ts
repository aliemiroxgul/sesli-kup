import type { Rgb } from '../cube/colors';
import { trScan } from '../guide/phrases.tr';
import type { FaceReading } from '../vision/read-face';
import { alignmentHint, closeness, type AlignmentOptions, type Hint } from './alignment';
import { facesMatch, FaceStabilizer, type StabilizerOptions } from './stabilizer';

export interface ScanDeps {
  say(text: string): Promise<void>;
  /** Yüz okununca çalan onay sesi. */
  ding(): void;
  /** Hizalama tonu: 0 uzak, 1 yerinde; null sessiz. */
  tone(score: number | null): void;
  /** Şu anki zaman (milisaniye). */
  now(): number;
}

export interface ScanOptions {
  alignment?: AlignmentOptions;
  stabilizer?: StabilizerOptions;
  /** Bir konuşma bittikten sonra yönlendirme için beklenen süre (milisaniye). */
  quietMs?: number;
  /** Aynı yönlendirme bu süreden önce yinelenmez (milisaniye). */
  repeatMs?: number;
  /**
   * Okunan yüz için sıradaki talimattan önce söylenecek söz (Ders 0: ortanın rengi).
   * Talimatla tek cümlede söylenir; ayrı söylenirse yeni cümle öncekini keser.
   */
  announce?(face: readonly Rgb[]): string;
}

export type ScanEvent = 'none' | 'captured' | 'complete';

const FACE_COUNT = 6;
type Guidance = Exclude<Hint, 'ok'> | 'duplicate';

/** Altı yüzün sesli yönlendirmeyle taranması (taslak bölüm 6.3). */
export class ScanSession {
  /** Okunan yüzler, tarama sırasıyla; her biri dokuz renk örneği. */
  readonly faces: Rgb[][] = [];
  private readonly stabilizer: FaceStabilizer;
  private readonly quietMs: number;
  private readonly repeatMs: number;
  private speaking = false;
  private speechTurn = 0;
  private quietSince = 0;
  private lastGuidance: Guidance | undefined;
  private lastGuidanceAt = 0;

  constructor(
    private readonly deps: ScanDeps,
    private readonly options: ScanOptions = {},
  ) {
    this.stabilizer = new FaceStabilizer(options.stabilizer);
    this.quietMs = options.quietMs ?? 2000;
    this.repeatMs = options.repeatMs ?? 5000;
  }

  get complete(): boolean {
    return this.faces.length >= FACE_COUNT;
  }

  /** Beklenen yüzün 1'den başlayan sırası. */
  get faceNumber(): number {
    return Math.min(this.faces.length + 1, FACE_COUNT);
  }

  /** Beklenen yüz için söylenen cümle. */
  prompt(): string {
    return trScan.faces[this.faceNumber - 1] ?? '';
  }

  start(intro = ''): Promise<void> {
    return this.speak(intro ? `${intro} ${this.prompt()}` : this.prompt());
  }

  repeat(): Promise<void> {
    return this.speak(this.prompt());
  }

  whereAmI(): Promise<void> {
    return this.speak(`${trScan.waiting(this.faceNumber)} ${this.prompt()}`);
  }

  /** Kameradan gelen her okuma buraya verilir. */
  handle(reading: FaceReading | null): ScanEvent {
    if (this.complete) return 'none';
    const hint = alignmentHint(reading, this.options.alignment);
    this.deps.tone(reading && !this.speaking ? closeness(reading, this.options.alignment) : null);

    if (!reading || hint !== 'ok') {
      this.stabilizer.reset();
      if (hint !== 'ok') this.guide(hint);
      return 'none';
    }

    const samples = this.stabilizer.push(reading.samples, this.deps.now());
    if (!samples) return 'none';
    if (this.faces.some((face) => facesMatch(face, samples))) {
      this.guide('duplicate');
      return 'none';
    }

    this.faces.push(samples);
    this.deps.ding();
    this.lastGuidance = undefined;
    if (this.complete) {
      this.deps.tone(null);
      return 'complete';
    }
    const lead = this.options.announce?.(samples);
    void this.speak(lead ? `${lead} ${this.prompt()}` : this.prompt());
    return 'captured';
  }

  /** Sözlü yönlendirme: konuşma sürerken ve hemen ardından susar, aynı sözü sık yinelemez. */
  private guide(guidance: Guidance): void {
    const now = this.deps.now();
    if (this.speaking || now - this.quietSince < this.quietMs) return;
    if (guidance === this.lastGuidance && now - this.lastGuidanceAt < this.repeatMs) return;
    const repeated = guidance === this.lastGuidance;
    this.lastGuidance = guidance;
    this.lastGuidanceAt = now;
    // Okunmuş yüz yeniden gösterildiyse ne yapılacağını da söyle.
    let text: string;
    if (guidance === 'duplicate') {
      text = `${trScan.hints.duplicate} ${this.prompt()}`;
    } else {
      // Aynı yön üst üste geldiyse cümleyi artır: "Biraz sola." → "Biraz daha sola."
      const again = (trScan.hintsMore as Partial<Record<string, string>>)[guidance];
      text = (repeated && again) ? again : trScan.hints[guidance];
    }
    void this.speak(text);
  }

  private async speak(text: string): Promise<void> {
    const turn = ++this.speechTurn;
    this.speaking = true;
    this.deps.tone(null);
    await this.deps.say(text);
    // Araya yeni bir konuşma girdiyse o bitene kadar konuşuyor sayılır.
    if (turn !== this.speechTurn) return;
    this.speaking = false;
    this.quietSince = this.deps.now();
  }
}
