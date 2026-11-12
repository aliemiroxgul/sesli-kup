import { SOLVED, type Facelets } from '../cube/facelets';
import { applyMoves, type Move } from '../cube/moves';
import { tr } from '../guide/phrases.tr';
import { buildSteps, GuideSession } from '../guide/session';

export type DemoPhase = 'idle' | 'scramble' | 'thinking' | 'solve' | 'done';

export interface DemoDeps {
  say(text: string): Promise<void>;
  solve(facelets: Facelets): Promise<Move[]>;
  scramble(): Move[];
}

/**
 * Kamerasız demo: çözülmüş küpü sesle karıştırtır, sonra sesle çözdürür.
 * Tek dokunuş tekrar söyler, çift dokunuş sıradaki hamleye geçer, uzun basış yeri söyler.
 */
export class Demo {
  phase: DemoPhase = 'idle';
  private session = new GuideSession([]);
  private solution: Promise<Move[]> = Promise.resolve([]);
  private solutionSettled = true;

  constructor(private readonly deps: DemoDeps) {}

  async tap(): Promise<void> {
    if (this.phase === 'idle' || this.phase === 'done') return this.start();
    const step = this.session.current();
    if (step) await this.deps.say(step.text);
  }

  async doubleTap(): Promise<void> {
    if (this.phase === 'idle' || this.phase === 'done') return this.start();
    if (this.phase === 'scramble') return this.nextScrambleStep();
    if (this.phase === 'solve') return this.nextSolveStep();
  }

  async longPress(): Promise<void> {
    if (this.phase === 'thinking') return this.deps.say(tr.wait);
    const step = this.session.current();
    if (!step) return this.deps.say(tr.idle);
    await this.deps.say(`${tr.whereAmI(this.session.stepNumber, this.session.total)} ${step.text}`);
  }

  private async start(): Promise<void> {
    const moves = this.deps.scramble();
    this.solutionSettled = false;
    this.solution = this.deps.solve(applyMoves(SOLVED, moves));
    const settle = () => {
      this.solutionSettled = true;
    };
    this.solution.then(settle, settle);
    this.session = new GuideSession(buildSteps(moves));
    const first = this.session.current();
    if (!first) return this.beginSolve();
    this.phase = 'scramble';
    await this.deps.say(`${tr.hold} ${tr.scrambleIntro} ${tr.controls} ${first.text}`);
  }

  private async nextScrambleStep(): Promise<void> {
    const step = this.session.advance();
    if (step) return this.deps.say(step.text);
    await this.beginSolve();
  }

  private async beginSolve(): Promise<void> {
    this.phase = 'thinking';
    this.session = new GuideSession([]);
    if (!this.solutionSettled) void this.deps.say(tr.wait);
    let moves: Move[];
    try {
      moves = await this.solution;
    } catch {
      this.phase = 'idle';
      await this.deps.say(tr.error);
      return;
    }
    this.session = new GuideSession(buildSteps(moves));
    const first = this.session.current();
    if (!first) {
      this.phase = 'done';
      await this.deps.say(tr.done);
      return;
    }
    this.phase = 'solve';
    await this.deps.say(`${tr.solveIntro(this.session.total)} ${first.text}`);
  }

  private async nextSolveStep(): Promise<void> {
    const step = this.session.advance();
    if (!step) {
      this.phase = 'done';
      await this.deps.say(tr.done);
      return;
    }
    const note = this.progressNote();
    await this.deps.say(note ? `${note} ${step.text}` : step.text);
  }

  private progressNote(): string {
    const completed = this.session.stepNumber - 1;
    const total = this.session.total;
    if (completed === Math.ceil(total / 2)) return tr.halfway;
    if (completed % 5 === 0) return tr.remaining(total - completed);
    return '';
  }
}
