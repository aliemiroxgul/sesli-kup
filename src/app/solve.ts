import { assembleScan } from '../cube/assemble';
import { classifyStickers } from '../cube/colors';
import { SOLVED, type Facelets } from '../cube/facelets';
import type { Move } from '../cube/moves';
import { tr, trScan } from '../guide/phrases.tr';
import { Walkthrough } from '../guide/walkthrough';
import { ScanSession, type ScanOptions } from '../scan/session';
import type { FaceReading } from '../vision/read-face';

export type SolvePhase = 'idle' | 'scan' | 'thinking' | 'ready' | 'solve' | 'done';

export interface SolveDeps {
  say(text: string): Promise<void>;
  solve(facelets: Facelets): Promise<Move[]>;
  ding(): void;
  tone(score: number | null): void;
  now(): number;
  /** Bir yüz okununca haber verir; `faces` o ana kadar okunan yüz sayısıdır. */
  captured?(faces: number): void;
}

/**
 * Çöz modu: küpü kamerayla tarar, çözümü hesaplar ve hamle hamle söyler.
 * Tek dokunuş tekrar söyler, çift dokunuş ilerletir, uzun basış yeri söyler.
 */
export class SolveApp {
  phase: SolvePhase = 'idle';
  private scan: ScanSession;
  private walkthrough: Walkthrough | undefined;

  constructor(
    private readonly deps: SolveDeps,
    private readonly options: ScanOptions = {},
  ) {
    this.scan = new ScanSession(deps, options);
  }

  async tap(): Promise<void> {
    if (this.phase === 'idle' || this.phase === 'done') return this.start(trScan.setup);
    if (this.phase === 'scan') return this.scan.repeat();
    if (this.phase === 'ready') return this.deps.say(trScan.returnHold);
    if (this.phase === 'solve') return this.walkthrough?.repeat();
  }

  async doubleTap(): Promise<void> {
    if (this.phase === 'idle' || this.phase === 'done') return this.start(trScan.setup);
    if (this.phase === 'scan') return this.scan.repeat();
    if (this.phase === 'ready') {
      this.phase = 'solve';
      return this.walkthrough?.begin(`${trScan.plan(this.walkthrough.total)} ${tr.controls}`);
    }
    if (this.phase === 'solve' && this.walkthrough && !(await this.walkthrough.next())) {
      this.phase = 'done';
      await this.deps.say(tr.done);
    }
  }

  async longPress(): Promise<void> {
    if (this.phase === 'scan') return this.scan.whereAmI();
    if (this.phase === 'thinking') return this.deps.say(tr.wait);
    if (this.phase === 'ready') return this.deps.say(trScan.returnHold);
    if (this.phase === 'solve') return this.walkthrough?.whereAmI();
    await this.deps.say(trScan.welcome);
  }

  /** Kameradan gelen her okuma buraya verilir. */
  frame(reading: FaceReading | null): void {
    if (this.phase !== 'scan') return;
    const event = this.scan.handle(reading);
    if (event === 'none') return;
    this.deps.captured?.(this.scan.faces.length);
    if (event === 'complete') void this.recognize();
  }

  private start(intro: string): Promise<void> {
    this.scan = new ScanSession(this.deps, this.options);
    this.walkthrough = undefined;
    this.phase = 'scan';
    return this.scan.start(intro);
  }

  /** Okunan altı yüzden küpü tanır ve çözümü hazırlar (taslak bölüm 6.4). */
  private async recognize(): Promise<void> {
    this.phase = 'thinking';
    const labels = classifyStickers(this.scan.faces.flat());
    const faces = this.scan.faces.map((_, face) => labels.slice(face * 9, face * 9 + 9));
    const result = assembleScan(faces);
    if (!result.ok) return this.start(trScan.rescan);
    if (result.facelets === SOLVED) {
      this.phase = 'done';
      return this.deps.say(trScan.alreadySolved);
    }

    let moves: Move[];
    try {
      moves = await this.deps.solve(result.facelets);
    } catch {
      return this.start(trScan.rescan);
    }
    this.walkthrough = new Walkthrough(moves, this.deps.say);
    this.phase = 'ready';
    await this.deps.say(`${trScan.recognized} ${trScan.returnHold}`);
  }
}
