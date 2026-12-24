import { SOLVED, type Facelets } from '../cube/facelets';
import type { StatLogger } from '../stats/recorder';
import { applyMove, formatMoves, type Move } from '../cube/moves';
import { tr, trScan, trTouch, type Phrases, type ScanPhrases, type TouchPhrases } from '../guide/phrases.tr';
import { paletteNamer } from '../guide/pieces';
import { isTextured, type CubeProfile } from '../profile/profile';
import { Walkthrough } from '../guide/walkthrough';
import { recognizeScan } from '../scan/recognize';
import { ScanSession, type ScanOptions } from '../scan/session';
import { buildPalette, buildTexturePalette, type Palette } from '../scan/verify';
import { matchCenters, nearestSurface, toCells, type SurfaceSignature } from '../surfaces/signature';
import type { CellTexture } from '../vision/texture';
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
  /** Küp çözüldü ve bitiş cümlesi söylendi. */
  finished?(): void;
}

export interface SolvePhrases {
  guide: Phrases;
  scan: ScanPhrases;
  touch: TouchPhrases;
}

export interface SolveOptions extends ScanOptions {
  /** Kipin cümleleri; verilmezse dokunuşla yönetilen kipinkiler. */
  wording?: SolvePhrases;
  /** Kullanıcının tanıttığı altı yüzey; varsa ayırt etme ve adlandırma bunlarla yapılır. */
  surfaces?: readonly SurfaceSignature[];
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
  /** Yüz harfinden kullanıcının verdiği yüzey adına; yalnızca tanıtılmış küpte. */
  private surfaceNames: Map<string, string> | undefined;
  private readonly words: SolvePhrases;
  private promptedAt = 0;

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
    private readonly options: SolveOptions = {},
    private readonly profile?: CubeProfile,
  ) {
    this.words = options.wording ?? { guide: tr, scan: trScan, touch: trTouch };
    this.scan = new ScanSession(deps, this.scanOptions());
    this.watcher = new MoveWatcher(() => deps.now());
  }

  private scanOptions(): ScanOptions {
    return {
      ...this.options,
      phrases: this.words.scan,
      guided: (hint, step) => this.deps.log?.('scan-hint', { hint, step }),
    };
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
    if (this.phase === 'scan' || this.phase === 'ready' || this.phase === 'solve') this.deps.log?.('hint');
    if (this.phase === 'scan') return this.scan.whereAmI();
    if (this.phase === 'thinking') return this.deps.say(this.words.guide.wait);
    if (this.phase === 'ready') return this.deps.say(this.holdSentence());
    if (this.phase === 'solve') {
      await this.walkthrough?.whereAmI();
      const check = this.touchCheck();
      if (check) await this.deps.say(check);
      return;
    }
    await this.deps.say(this.words.scan.welcome);
  }

  /** Kameradan gelen her okuma buraya verilir. */
  frame(reading: FaceReading | null): void {
    if (this.phase === 'scan') {
      const event = this.scan.handle(reading);
      if (event === 'none') return;
      const now = this.deps.now();
      this.deps.log?.('scan-face', { step: this.scan.faces.length, ms: Math.round(now - this.promptedAt) });
      this.promptedAt = now;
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
      void this.start(this.words.scan.rescan);
    }
  }

  /** Yeni çözüm denemesi: denek kaydına yazılır, tarama başlar. */
  private startAttempt(): Promise<void> {
    this.deps.log?.('solve-start');
    return this.start(this.words.scan.setup);
  }

  private start(intro: string): Promise<void> {
    this.scan = new ScanSession(this.deps, this.scanOptions());
    this.promptedAt = this.deps.now();
    this.walkthrough = undefined;
    this.watcher.reset();
    this.phase = 'scan';
    return this.scan.start(intro);
  }

  /** Okunan altı yüzden küpü tanır ve çözümü hazırlar (taslak bölüm 6.4). */
  private async recognize(): Promise<void> {
    this.phase = 'thinking';
    const samples = this.scan.faces.flat();
    const textures = this.scan.textures.every((face) => face !== undefined)
      ? (this.scan.textures as CellTexture[][]).flat()
      : undefined;
    const cells = textures && toCells(samples, textures);
    const centers = cells?.filter((_, index) => index % 9 === 4);
    const known = centers && matchCenters(centers, this.options.surfaces ?? []);
    const recognized = recognizeScan(
      this.scan.faces,
      undefined,
      textures && { textures, ...(known ? { signatures: known } : {}) },
    );
    if (!recognized) {
      this.deps.log?.('rescan');
      return this.start(this.words.scan.rescan);
    }
    const { labels, result } = recognized;
    this.cube = result.facelets;
    this.palette = buildPalette(samples, labels, result.faces);
    this.watcher.texturePalette = textures && buildTexturePalette(textures, labels, result.faces);
    this.surfaceNames = known && new Map(known.map((surface, scan) => [result.faces[scan] as string, surface.name]));
    if (cells && centers) {
      // Tanıma doğruluğu: her kare tek başına en yakın yüzeye verilir ve geçerli küpün
      // gerektirdiği yüzeyle karşılaştırılır. Ortalar referanstır, sayılmaz.
      const references = known ?? centers.map((center, scan) => ({ name: `${scan + 1}. yüzey`, ...center }));
      const surfaces = references.map(({ name }) => ({ name, ok: 0, total: 0 }));
      cells.forEach((cell, index) => {
        const surface = surfaces[labels[index] as number];
        if (index % 9 === 4 || !surface) return;
        surface.total++;
        if (nearestSurface(cell, references)?.index === labels[index]) surface.ok++;
      });
      this.deps.log?.('recognized', {
        ok: surfaces.reduce((sum, s) => sum + s.ok, 0),
        total: surfaces.reduce((sum, s) => sum + s.total, 0),
        surfaces,
      });
    }
    this.deps.show?.(this.cube, this.palette);
    if (this.cube === SOLVED) {
      this.phase = 'done';
      return this.deps.say(this.words.scan.alreadySolved);
    }
    if (!(await this.plan())) return;
    this.phase = 'ready';
    await this.deps.say(`${this.words.scan.recognized} ${this.holdSentence()}`);
  }

  /** Şu anki durumdan çözümü hesaplar. Hesaplanamazsa taramayı baştan başlatır ve false döner. */
  private async plan(): Promise<boolean> {
    try {
      const moves = await this.deps.solve(this.cube);
      this.walkthrough = new Walkthrough(moves, this.deps.say, (move) => this.blindNote(move), this.words.guide);
      return true;
    } catch {
      await this.start(this.words.scan.rescan);
      return false;
    }
  }

  /** Dokulu küpte üst ve sana bakan ortanın doku adları; standart küpte undefined. */
  private centers(): [string, string] | undefined {
    const top = this.surfaceNames?.get(this.cube[4] as string);
    const front = this.surfaceNames?.get(this.cube[22] as string);
    if (top && front) return [top, front];
    if (!this.profile || !this.palette || !isTextured(this.profile)) return undefined;
    const name = paletteNamer(this.profile, this.palette);
    return [name(this.cube[4] as string), name(this.cube[22] as string)];
  }

  /** Taramadan sonra tutuşa dönüş; dokulu küpte tutuş dokuyla da söylenir (taslak 7.8). */
  private holdSentence(): string {
    const centers = this.centers();
    const { scan, touch } = this.words;
    return centers ? `${scan.returnHold} ${touch.hold(...centers)}` : scan.returnHold;
  }

  private touchCheck(): string | undefined {
    const centers = this.centers();
    return centers ? this.words.touch.check(...centers) : undefined;
  }

  /** Bitiş; dokulu küpte kullanıcı sonucu kendisi doğrular. */
  private doneSentence(): string {
    const { guide, touch } = this.words;
    return this.centers() ? `${guide.done} ${touch.finish}` : guide.done;
  }

  /** Hamle kameraya bakan yüzü değiştirmiyorsa kamera göremez; kullanıcıya dokunmasını söyler. */
  private blindNote(move: Move): string {
    return blindMove(this.cube, move) ? this.words.scan.cannotSee : '';
  }

  private async begin(): Promise<void> {
    if (!this.walkthrough) return;
    this.phase = 'solve';
    this.watcher.forgive();
    this.deps.ding();
    await this.walkthrough.begin(`${this.words.scan.plan(this.walkthrough.total)} ${this.words.scan.showAfter}`);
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
    return this.finish();
  }

  private async finish(): Promise<void> {
    this.phase = 'done';
    await this.deps.say(this.doneSentence());
    this.deps.finished?.();
  }

  /** Beklenmeyen bir hamle görüldü: gerçek durumu benimser ve çözümü oradan yeniden hesaplar. */
  private async reroute(cube: Facelets): Promise<void> {
    this.cube = cube;
    this.watcher.reset();
    if (cube === SOLVED) {
      this.deps.log?.('solve-complete');
      return this.finish();
    }
    this.phase = 'thinking';
    if (!(await this.plan())) return;
    this.phase = 'solve';
    await this.walkthrough?.begin(this.words.scan.adjusted);
  }
}
