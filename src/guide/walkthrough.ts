import type { Move } from '../cube/moves';
import { tr, type Phrases } from './phrases.tr';
import { buildSteps, GuideSession, type Step } from './session';

/** Bir çözümü hamle hamle söyler; ilerlemeyi de bildirir (taslak bölüm 6.5). */
export class Walkthrough {
  private readonly session: GuideSession;

  constructor(
    moves: readonly Move[],
    private readonly say: (text: string) => Promise<void>,
    /** Her hamle cümlesinin sonuna eklenecek söz; yoksa boş metin. */
    private readonly suffix: (move: Move) => string = () => '',
    private readonly phrases: Phrases = tr,
  ) {
    this.session = new GuideSession(buildSteps(moves, phrases));
  }

  get total(): number {
    return this.session.total;
  }

  /** Şu an söylenen hamle. */
  get move(): Move | undefined {
    return this.session.current()?.move;
  }

  private text(step: Step): string {
    const extra = this.suffix(step.move);
    return extra ? `${step.text} ${extra}` : step.text;
  }

  /** Giriş cümlesini ve ilk hamleyi söyler. */
  begin(intro: string): Promise<void> {
    const first = this.session.current();
    return this.say(first ? `${intro} ${this.text(first)}` : intro);
  }

  /** Şu anki hamleyi yeniden söyler. */
  async repeat(): Promise<void> {
    const step = this.session.current();
    if (step) await this.say(this.text(step));
  }

  /** Hamle numarasını ve hamleyi söyler. */
  async whereAmI(): Promise<void> {
    const step = this.session.current();
    if (step) await this.say(`${this.phrases.whereAmI(this.session.stepNumber, this.session.total)} ${this.text(step)}`);
  }

  /** Sıradaki hamleye geçip onu söyler. Hamle kalmadıysa hiçbir şey söylemez ve false döner. */
  async next(): Promise<boolean> {
    const step = this.session.advance();
    if (!step) return false;
    const note = this.progressNote();
    await this.say(note ? `${note} ${this.text(step)}` : this.text(step));
    return true;
  }

  private progressNote(): string {
    const completed = this.session.stepNumber - 1;
    const total = this.session.total;
    if (completed === Math.ceil(total / 2)) return this.phrases.halfway;
    if (completed % 5 === 0) return this.phrases.remaining(total - completed);
    return '';
  }
}
