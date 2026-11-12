import { assembleScan } from '../cube/assemble';
import { classifyStickers } from '../cube/colors';
import { SOLVED, type Facelets } from '../cube/facelets';
import { applyMove, type Move } from '../cube/moves';
import { tr, trScan } from '../guide/phrases.tr';
import { Walkthrough } from '../guide/walkthrough';
import { ScanSession, type ScanOptions } from '../scan/session';
import { FaceStabilizer } from '../scan/stabilizer';
import { buildPalette, cameraView, judgeMove, viewCost, type Palette } from '../scan/verify';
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

// Kameranın gördüğü yüz bu kadar yakınsa beklenen yüz sayılır.
const MATCH_COST = 20;
// Açıklanamayan yüz art arda bu kadar görülürse küp baştan taranır.
const MAX_STRIKES = 4;

/**
 * Çöz modu: küpü kamerayla tarar, çözümü hesaplar ve hamle hamle söyler.
 *
 * Çözüm sırasında kamera her hamleden sonra küpe bakar (taslak bölüm 6.5): beklenen hamleyi
 * görünce kendisi ilerler; başka bir hamle görürse çözümü o durumdan yeniden hesaplar
 * (bölüm 7.6). Kameradan görülemeyen hamlelerde çift dokunuş beklenir.
 * Tek dokunuş tekrar söyler, çift dokunuş ilerletir, uzun basış yeri söyler.
 */
export class SolveApp {
  phase: SolvePhase = 'idle';
  private scan: ScanSession;
  private walkthrough: Walkthrough | undefined;
  /** Küpün şu anki durumu, kullanıcının tutuşuna göre. */
  private cube: Facelets = SOLVED;
  private palette: Palette | undefined;
  private readonly watcher = new FaceStabilizer();
  private strikes = 0;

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
    if (this.phase === 'ready') return this.begin();
    if (this.phase === 'solve') return this.advance();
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
    if (this.phase === 'scan') {
      const event = this.scan.handle(reading);
      if (event === 'none') return;
      this.deps.captured?.(this.scan.faces.length);
      if (event === 'complete') void this.recognize();
      return;
    }
    if (this.phase !== 'ready' && this.phase !== 'solve') return;
    if (!reading) return this.watcher.reset();
    const samples = this.watcher.push(reading.samples, this.deps.now());
    if (!samples || !this.palette) return;

    if (this.phase === 'ready') {
      // Küp geri yatırılıp beklenen yüz kameraya gelince çözüm kendiliğinden başlar.
      if (viewCost(samples, cameraView(this.cube), this.palette) <= MATCH_COST) void this.begin();
      return;
    }

    const move = this.walkthrough?.move;
    if (!move) return;
    const verdict = judgeMove(this.cube, move, samples, this.palette, MATCH_COST);
    if (verdict.kind === 'waiting') {
      this.strikes = 0;
    } else if (verdict.kind === 'done') {
      void this.advance();
    } else if (verdict.kind === 'other') {
      void this.reroute(applyMove(this.cube, verdict.move));
    } else if (++this.strikes >= MAX_STRIKES) {
      void this.start(trScan.rescan);
    }
  }

  private start(intro: string): Promise<void> {
    this.scan = new ScanSession(this.deps, this.options);
    this.walkthrough = undefined;
    this.watcher.reset();
    this.strikes = 0;
    this.phase = 'scan';
    return this.scan.start(intro);
  }

  /** Okunan altı yüzden küpü tanır ve çözümü hazırlar (taslak bölüm 6.4). */
  private async recognize(): Promise<void> {
    this.phase = 'thinking';
    const samples = this.scan.faces.flat();
    const labels = classifyStickers(samples);
    const faces = this.scan.faces.map((_, face) => labels.slice(face * 9, face * 9 + 9));
    const result = assembleScan(faces);
    if (!result.ok) return this.start(trScan.rescan);
    this.cube = result.facelets;
    this.palette = buildPalette(samples, labels, result.faces);
    if (this.cube === SOLVED) {
      this.phase = 'done';
      return this.deps.say(trScan.alreadySolved);
    }
    if (!(await this.plan())) return;
    this.phase = 'ready';
    await this.deps.say(`${trScan.recognized} ${trScan.returnHold}`);
  }

  /** Şu anki durumdan çözümü hesaplar. Hesaplanamazsa taramayı baştan başlatır ve false döner. */
  private async plan(): Promise<boolean> {
    try {
      const moves = await this.deps.solve(this.cube);
      this.walkthrough = new Walkthrough(moves, this.deps.say, (move) => this.blindNote(move));
      return true;
    } catch {
      await this.start(trScan.rescan);
      return false;
    }
  }

  /** Hamle kameraya bakan yüzü değiştirmiyorsa kamera göremez; kullanıcıya dokunmasını söyler. */
  private blindNote(move: Move): string {
    return cameraView(applyMove(this.cube, move)) === cameraView(this.cube) ? trScan.cannotSee : '';
  }

  private async begin(): Promise<void> {
    if (!this.walkthrough) return;
    this.phase = 'solve';
    this.strikes = 0;
    this.deps.ding();
    await this.walkthrough.begin(`${trScan.plan(this.walkthrough.total)} ${trScan.showAfter}`);
  }

  /** Şu anki hamle yapılmış sayılır; sıradakine geçer. */
  private async advance(): Promise<void> {
    const move = this.walkthrough?.move;
    if (!this.walkthrough || !move) return;
    this.cube = applyMove(this.cube, move);
    this.strikes = 0;
    this.watcher.reset();
    this.deps.ding();
    if (await this.walkthrough.next()) return;
    this.phase = 'done';
    await this.deps.say(tr.done);
  }

  /** Beklenmeyen bir hamle görüldü: gerçek durumu benimser ve çözümü oradan yeniden hesaplar. */
  private async reroute(cube: Facelets): Promise<void> {
    this.cube = cube;
    this.strikes = 0;
    this.watcher.reset();
    if (cube === SOLVED) {
      this.phase = 'done';
      return this.deps.say(tr.done);
    }
    this.phase = 'thinking';
    if (!(await this.plan())) return;
    this.phase = 'solve';
    await this.walkthrough?.begin(trScan.adjusted);
  }
}
