import { SOLVED, type Facelets } from '../cube/facelets';
import type { StatLogger } from '../stats/recorder';
import { applyMove, formatMoves, type Move } from '../cube/moves';
import { tr, trScan, trTouch } from '../guide/phrases.tr';
import { paletteNamer } from '../guide/pieces';
import { isTextured, type CubeProfile } from '../profile/profile';
import { Walkthrough } from '../guide/walkthrough';
import { recognizeScan } from '../scan/recognize';
import { ScanSession, type ScanOptions } from '../scan/session';
import { buildPalette, type Palette } from '../scan/verify';
import { blindMove, MoveWatcher } from './guided-moves';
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
  /** Eşlikçi görünümü: küpün bilinen durumu her değiştiğinde çağrılır. */
  show?(cube: Facelets, palette: Palette): void;
  /** Denek kaydı (deney); yoksa kayıt tutulmaz. */
  log?: StatLogger;
}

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
  private state: Facelets = SOLVED;
  private palette: Palette | undefined;

  private get cube(): Facelets {
    return this.state;
  }

  private set cube(cube: Facelets) {
    this.state = cube;
    if (this.palette) this.deps.show?.(cube, this.palette);
  }
  private readonly watcher: MoveWatcher;

  constructor(
    private readonly deps: SolveDeps,
    private readonly options: ScanOptions = {},
    private readonly profile?: CubeProfile,
  ) {
    this.scan = new ScanSession(deps, options);
    this.watcher = new MoveWatcher(() => deps.now());
  }

  async tap(): Promise<void> {
    if (this.phase === 'idle' || this.phase === 'done') return this.startAttempt();
    if (this.phase === 'scan' || this.phase === 'ready' || this.phase === 'solve') this.deps.log?.('repeat');
    if (this.phase === 'scan') return this.scan.repeat();
    if (this.phase === 'ready') return this.deps.say(this.holdSentence());
    if (this.phase === 'solve') return this.walkthrough?.repeat();
  }

  async doubleTap(): Promise<void> {
    if (this.phase === 'idle' || this.phase === 'done') return this.startAttempt();
    if (this.phase === 'scan') return this.scan.repeat();
    if (this.phase === 'ready') return this.begin();
    if (this.phase === 'solve') return this.advance();
  }

  async longPress(): Promise<void> {
    if (this.phase === 'scan') return this.scan.whereAmI();
    if (this.phase === 'thinking') return this.deps.say(tr.wait);
    if (this.phase === 'ready') return this.deps.say(this.holdSentence());
    if (this.phase === 'solve') {
      this.deps.log?.('hint');
      await this.walkthrough?.whereAmI();
      const check = this.touchCheck();
      if (check) await this.deps.say(check);
      return;
    }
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
    const samples = this.watcher.settle(reading);
    if (!samples || !this.palette) return;

    if (this.phase === 'ready') {
      // Küp geri yatırılıp beklenen yüz kameraya gelince çözüm kendiliğinden başlar.
      if (this.watcher.sees(samples, this.cube, this.palette)) void this.begin();
      return;
    }

    const move = this.walkthrough?.move;
    if (!move) return;
    const event = this.watcher.judge(samples, this.cube, move, this.palette);
    if (event.kind === 'done') void this.advance();
    else if (event.kind === 'other') {
      this.deps.log?.('move-wrong', { move: formatMoves([event.move]) });
      void this.reroute(applyMove(this.cube, event.move));
    } else if (event.kind === 'lost') {
      this.deps.log?.('rescan');
      void this.start(trScan.rescan);
    }
  }

  /** Yeni çözüm denemesi: denek kaydına yazılır, tarama başlar. */
  private startAttempt(): Promise<void> {
    this.deps.log?.('solve-start');
    return this.start(trScan.setup);
  }

  private start(intro: string): Promise<void> {
    this.scan = new ScanSession(this.deps, this.options);
    this.walkthrough = undefined;
    this.watcher.reset();
    this.phase = 'scan';
    return this.scan.start(intro);
  }

  /** Okunan altı yüzden küpü tanır ve çözümü hazırlar (taslak bölüm 6.4). */
  private async recognize(): Promise<void> {
    this.phase = 'thinking';
    const samples = this.scan.faces.flat();
    const recognized = recognizeScan(this.scan.faces);
    if (!recognized) {
      this.deps.log?.('rescan');
      return this.start(trScan.rescan);
    }
    const { labels, result } = recognized;
    this.cube = result.facelets;
    this.palette = buildPalette(samples, labels, result.faces);
    this.deps.show?.(this.cube, this.palette);
    if (this.cube === SOLVED) {
      this.phase = 'done';
      return this.deps.say(trScan.alreadySolved);
    }
    if (!(await this.plan())) return;
    this.phase = 'ready';
    await this.deps.say(`${trScan.recognized} ${this.holdSentence()}`);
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

  /** Dokulu küpte üst ve sana bakan ortanın doku adları; standart küpte undefined. */
  private centers(): [string, string] | undefined {
    if (!this.profile || !this.palette || !isTextured(this.profile)) return undefined;
    const name = paletteNamer(this.profile, this.palette);
    return [name(this.cube[4] as string), name(this.cube[22] as string)];
  }

  /** Taramadan sonra tutuşa dönüş; dokulu küpte tutuş dokuyla da söylenir (taslak 7.8). */
  private holdSentence(): string {
    const centers = this.centers();
    return centers ? `${trScan.returnHold} ${trTouch.hold(...centers)}` : trScan.returnHold;
  }

  private touchCheck(): string | undefined {
    const centers = this.centers();
    return centers ? trTouch.check(...centers) : undefined;
  }

  /** Bitiş; dokulu küpte kullanıcı sonucu kendisi doğrular. */
  private doneSentence(): string {
    return this.centers() ? `${tr.done} ${trTouch.finish}` : tr.done;
  }

  /** Hamle kameraya bakan yüzü değiştirmiyorsa kamera göremez; kullanıcıya dokunmasını söyler. */
  private blindNote(move: Move): string {
    return blindMove(this.cube, move) ? trScan.cannotSee : '';
  }

  private async begin(): Promise<void> {
    if (!this.walkthrough) return;
    this.phase = 'solve';
    this.watcher.forgive();
    this.deps.ding();
    await this.walkthrough.begin(`${trScan.plan(this.walkthrough.total)} ${trScan.showAfter}`);
  }

  /** Şu anki hamle yapılmış sayılır; sıradakine geçer. */
  private async advance(): Promise<void> {
    const move = this.walkthrough?.move;
    if (!this.walkthrough || !move) return;
    this.deps.log?.('move-correct', { move: formatMoves([move]) });
    this.cube = applyMove(this.cube, move);
    this.watcher.reset();
    this.deps.ding();
    if (await this.walkthrough.next()) return;
    this.deps.log?.('solve-complete');
    this.phase = 'done';
    await this.deps.say(this.doneSentence());
  }

  /** Beklenmeyen bir hamle görüldü: gerçek durumu benimser ve çözümü oradan yeniden hesaplar. */
  private async reroute(cube: Facelets): Promise<void> {
    this.cube = cube;
    this.watcher.reset();
    if (cube === SOLVED) {
      this.deps.log?.('solve-complete');
      this.phase = 'done';
      return this.deps.say(this.doneSentence());
    }
    this.phase = 'thinking';
    if (!(await this.plan())) return;
    this.phase = 'solve';
    await this.walkthrough?.begin(trScan.adjusted);
  }
}
