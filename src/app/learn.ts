import type { Rgb } from '../cube/colors';
import type { StatDetail, StatLogger } from '../stats/recorder';
import type { StatPhase, StatType } from '../stats/summary';
import { recognizeScan } from '../scan/recognize';
import { SOLVED, type Facelets } from '../cube/facelets';
import { applyMove, applyMoves, formatMoves, parseMoves, type Move, type Turns } from '../cube/moves';
import { randomScramble } from '../cube/scramble';
import { rotateCube } from '../cube/rotate';
import { stageGoal, STAGE_KIND, STAGES, type Stage, type StageReport } from '../cube/goals';
import { FACES } from '../cube/facelets';
import { moveToPhrase, rhymeOf } from '../guide/phrase';
import { buildSteps, GuideSession, type Step } from '../guide/session';
import { tr, trLearn, trScan, trTouch } from '../guide/phrases.tr';
import { colorNameOf, paletteNamer, pieceName, placeName, profileNamer, stageSummary, type ColorNamer } from '../guide/pieces';
import { LESSONS, lessonLabel, lessonTarget, STAGE_LABELS, type Lesson } from '../lessons/types';
import { LEVEL_LABELS, loadProgress, recordPass, type LessonProgress, type Level } from '../learn/progress';
import { ScanSession, type ScanOptions } from '../scan/session';
import { buildPalette, type Palette } from '../scan/verify';
import { blindMove, MoveWatcher } from './guided-moves';
import { nextStep, type StageStep } from '../solver/lbl';
import { isTextured, type CubeProfile } from '../profile/profile';
import type { FaceReading } from '../vision/read-face';

export interface LearnDeps {
  say(text: string): Promise<void>;
  ding(): void;
  tone(score: number | null): void;
  now(): number;
  /** Bir yüz okununca haber verir; `faces` o ana kadar okunan yüz sayısıdır. */
  captured?(faces: number): void;
  /** Kısa çözüm (Çöz modunun çözücüsü); "kalanını birlikte bitirelim" köprüsü bunu kullanır. */
  solve?(facelets: Facelets): Promise<Move[]>;
  /** Eşlikçi görünümü: küpün bilinen durumu her değiştiğinde çağrılır. */
  show?(cube: Facelets, palette: Palette): void;
  /** Denek kaydı (deney); yoksa kayıt tutulmaz. */
  log?: StatLogger;
}

export interface LearnOptions {
  scan?: ScanOptions;
  profile?: CubeProfile;
  storage?: Storage;
  /** Karıştırma için rastgelelik; testlerde sabitlenir. */
  random?: () => number;
}

type Mode =
  | 'welcome'
  | 'choose'
  | 'scan'
  | 'ready'
  | 'moves'
  | 'stage'
  | 'hint'
  | 'alone'
  | 'offered';

/** Bir aşama adımındaki tek eylem: ya topaç dönüşü ya hamle. */
interface StageAction {
  turn?: Turns;
  move?: Move;
  /** Eylemden önce söylenen ek cümle (parça açıklaması). */
  intro?: string;
}

const BASIC_MOVES: readonly Move[] = parseMoves('U R F D L B');

const NEXT_LEVEL: Record<Exclude<Level, 'alone'>, Level> = { together: 'hint', hint: 'alone' };

function inverseMove(move: Move): Move {
  return { face: move.face, turns: move.turns === 2 ? 2 : move.turns === 1 ? 3 : 1 };
}

const SEXY_SIX: readonly Move[] = Array.from({ length: 6 }, () => parseMoves("R U R' U'")).flat();

/**
 * Harfleri merkezlere göre yeniden adlandırır. Topaç dönüşlerinden sonra merkezler kendi yüz
 * harfini taşımaz; çözücü ise U merkezinin U harfi taşımasını bekler. Kareler yerinde kalır,
 * bu yüzden bulunan hamleler aynı tutuşta geçerlidir.
 */
function nameByCenters(cube: Facelets): Facelets {
  const names = new Map(FACES.map((face, index) => [cube[index * 9 + 4], face]));
  return [...cube].map((letter) => names.get(letter) ?? letter).join('');
}

/**
 * Dersin karıştırması: önceki derslerin kurduğu kısmı bozmayan yapı taşları ve üst katman
 * çevirmeleriyle yalnızca bu dersin işini bozar (ana taslak 6.7: "çözülmüş kısma zarar vermeden").
 * Uygun karıştırma bulunamazsa undefined döner.
 */
export function lessonScramble(cube: Facelets, lesson: Lesson, random: () => number): Move[] | undefined {
  const blocks = lesson.scramble;
  const target = lessonTarget(lesson);
  if (!blocks || !target) return undefined;
  const before = STAGES[STAGES.indexOf(lesson.stages[0] as Stage) - 1];
  const keep = (state: Facelets) => (before ? stageGoal(before)(state).done : true);
  const pick = (count: number) => Math.min(count - 1, Math.floor(random() * count));
  for (let attempt = 0; attempt < 60; attempt++) {
    const moves: Move[] = [];
    const length = 2 + pick(2);
    for (let i = 0; i < length; i++) {
      const turns = pick(4);
      if (turns > 0) moves.push({ face: 'U', turns: turns as Turns });
      moves.push(...(blocks[pick(blocks.length)] as readonly Move[]));
    }
    // Son üst katman çevirmesi, alt aşamaların hedefini tutturacak biçimde seçilir.
    for (const turns of [0, 1, 2, 3]) {
      const candidate: Move[] = turns === 0 ? moves : [...moves, { face: 'U', turns: turns as Turns }];
      const after = applyMoves(cube, candidate);
      if (keep(after) && !stageGoal(target)(after).done) return candidate;
    }
  }
  return undefined;
}

/**
 * Öğren modu (Faz 6): ders seçimi, üç destek düzeyi, aşama denetimi ve ilerleme.
 * Çöz modu gibi bağımlılıkları dışarıdan alır; kameranın okumaları `frame` ile verilir.
 */
export class LearnApp {
  mode: Mode = 'welcome';
  /** Küpün şu anki durumu, ders tutuşuna göre. İlk taramaya kadar bilinmez. */
  private state: Facelets | undefined;
  private palette: Palette | undefined;

  private get cube(): Facelets | undefined {
    return this.state;
  }

  private set cube(cube: Facelets | undefined) {
    this.state = cube;
    if (cube !== undefined && this.palette) this.deps.show?.(cube, this.palette);
  }
  private readonly profile: CubeProfile;
  private readonly random: () => number;
  private progress: LessonProgress;
  private lesson: Lesson = LESSONS[0] as Lesson;
  private level: Level = 'together';
  private turn = 1;
  private failures = 0;
  private scan: ScanSession;
  private afterScan: ((cube: Facelets, palette: Palette) => Promise<void>) | undefined;
  private afterReady: (() => Promise<void>) | undefined;
  private readonly watcher: MoveWatcher;
  /** Sabit hamle dizisi (Ders 1, karıştırma). */
  private moves: GuideSession | undefined;
  private correction: Move | undefined;
  private afterMoves: (() => Promise<void>) | undefined;
  /** Guided aşama: şu anki adımın kalan eylemleri. */
  private stage: Stage = 'daisy';
  private stageQueue: StageAction[] = [];
  private lastSentence = '';
  private pointer = 0;
  /** Renk harfini ada çevirir; her taramadan sonra okunan renklerden yeniden kurulur. */
  private namer: ColorNamer;
  /** İpucu verildiği andaki ilerleme puanı; denetimde ilerleme olup olmadığı buna göre anlaşılır. */
  private hintScore = 0;
  /** Sabit hamle dizisinin hangi bölüm olduğu (denek kaydı için). */
  private movePhase: StatPhase = 'lesson';

  constructor(
    private readonly deps: LearnDeps,
    private readonly options: LearnOptions = {},
  ) {
    this.profile = options.profile ?? ({} as CubeProfile);
    this.namer = profileNamer(this.profile);
    this.random = options.random ?? Math.random;
    this.progress = loadProgress(options.storage ?? globalThis.localStorage);
    this.scan = new ScanSession(deps, options.scan);
    this.watcher = new MoveWatcher(() => deps.now());
  }

  /** Kullanıcının sıradaki dersi: geçmediği ilk ders. */
  get suggested(): Lesson {
    return LESSONS.find((lesson) => !this.progress.passed.includes(lesson.id)) ?? (LESSONS[LESSONS.length - 1] as Lesson);
  }

  /** Beklenen topaç dönüşü (testlerde yapay kullanıcı için). */
  get pendingTurn(): Turns | undefined {
    return this.stageQueue[0]?.turn;
  }

  async tap(): Promise<void> {
    if (this.mode === 'welcome') return this.beginLesson(this.suggested);
    if (this.mode === 'choose') return this.beginLesson(LESSONS[this.pointer] as Lesson);
    if (this.mode === 'scan' || this.mode === 'ready' || this.mode === 'moves' || this.mode === 'stage') this.log('repeat');
    if (this.mode === 'scan') return this.scan.repeat();
    if (this.mode === 'ready') return this.say(this.holdSentence());
    if (this.mode === 'moves') return this.repeatMove();
    if (this.mode === 'stage') return this.repeatAction();
    if (this.mode === 'offered') {
      this.level = 'together';
      return this.runStageFlow();
    }
    return this.deps.say(this.lastSentence || trScan.welcome);
  }

  async doubleTap(): Promise<void> {
    if (this.mode === 'welcome') {
      this.mode = 'choose';
      this.pointer = 0;
      return this.say(this.chooseSentence());
    }
    if (this.mode === 'choose') {
      this.pointer = (this.pointer + 1) % LESSONS.length;
      return this.say(this.chooseSentence());
    }
    if (this.mode === 'moves') {
      const expected = this.correction ?? this.moves?.current()?.move;
      if (expected) return this.confirmMove(expected);
      return;
    }
    if (this.mode === 'stage') return this.confirmAction();
    if (this.mode === 'hint' || this.mode === 'alone') return this.audit();
    if (this.mode === 'offered') return this.runStageFlow();
  }

  async longPress(): Promise<void> {
    if (this.mode === 'scan') return this.scan.whereAmI();
    if (this.mode === 'moves') {
      const session = this.moves;
      const step = session?.current();
      if (session && step) return this.say(`${tr.whereAmI(session.stepNumber, session.total)} ${step.text}`);
      return;
    }
    if (this.mode === 'alone' || this.mode === 'hint' || this.mode === 'stage') this.log('hint');
    if (this.mode === 'alone') return this.speakHint();
    if (this.mode === 'hint' || this.mode === 'stage') return this.say(this.whereSentence());
    if (this.mode === 'welcome' && this.canBridge()) return this.bridge();
    return this.say(trLearn.suggest(lessonLabel(this.suggested)));
  }

  /** Kameradan gelen her okuma buraya verilir. */
  frame(reading: FaceReading | null): void {
    if (this.mode === 'scan') {
      const event = this.scan.handle(reading);
      if (event === 'none') return;
      this.deps.captured?.(this.scan.faces.length);
      if (event === 'complete') void this.finishScan();
      return;
    }
    if (this.mode === 'ready') {
      if (!this.palette || this.cube === undefined) return this.watcher.clear();
      const samples = this.watcher.settle(reading);
      if (!samples) return;
      if (this.watcher.sees(samples, this.cube, this.palette)) {
        this.watcher.clear();
        const next = this.afterReady;
        this.afterReady = undefined;
        if (next) void next();
      }
      return;
    }
    if (this.mode !== 'moves' && this.mode !== 'stage') {
      this.watcher.clear();
      return;
    }
    if (!this.palette || this.cube === undefined) return this.watcher.clear();
    const samples = this.watcher.settle(reading);
    if (!samples) return;
    this.judgeGuided(samples);
  }

  private judgeGuided(samples: readonly Rgb[]): void {
    if (this.mode === 'stage' && this.stageQueue[0]?.turn !== undefined) {
      const turn = this.stageQueue[0]?.turn as Turns;
      const after = rotateCube(this.cube as Facelets, 'y', turn);
      if (this.watcher.sees(samples, after, this.palette as Palette)) void this.confirmAction();
      return;
    }
    const expected = this.mode === 'moves'
      ? (this.correction ?? this.moves?.current()?.move)
      : this.stageQueue[0]?.move;
    if (!expected) return;
    const event = this.watcher.judge(samples, this.cube as Facelets, expected, this.palette as Palette);
    if (event.kind === 'done') void this.confirmMove(expected);
    else if (event.kind === 'other') void this.onOtherMove(event.move);
    else if (event.kind === 'lost') void this.rescanGuided();
  }

  // ── Ders akışı ────────────────────────────────────────────────────────────

  private async beginLesson(lesson: Lesson): Promise<void> {
    this.lesson = lesson;
    this.turn = 1;
    this.level = 'together';
    this.failures = 0;
    this.mode = 'welcome';
    this.log('lesson-start');
    const moves = (lesson.algorithms ?? []).map((algorithm) => trLearn.newMove(algorithm.name, rhymeOf(algorithm.moves)));
    const intro = [`${lessonLabel(lesson)}. ${lesson.goal}`, ...moves].join(' ');
    // Ders 0 küpü taramayı gerektirir; model bilinmiyorsa önce tarama yapılır.
    if (lesson.id === 0 || this.cube === undefined || this.palette === undefined) {
      this.afterScan = () => this.afterLessonScan(lesson);
      return this.startScan(lesson.id === 1 ? `${intro} ${trLearn.movesIntro}` : intro);
    }
    await this.deps.say(intro);
    if (lesson.id === 1) return this.startMoves(BASIC_MOVES, '', () => this.sexyPart());
    return this.prepTurn();
  }

  /** Dersin ilk taraması bittiğinde işlenen yere geçilir. */
  private afterLessonScan(lesson: Lesson): Promise<void> {
    if (lesson.id === 0) return this.finishLesson0();
    if (lesson.id === 1) return this.ready(() => this.startMoves(BASIC_MOVES, '', () => this.sexyPart()));
    return this.ready(() => this.prepTurn());
  }

  /**
   * Taramadan sonra küp ders tutuşuna dönene dek bekler (Çöz modundaki gibi):
   * yatırılmış küpün görünüşü yanlış hamle sanılır.
   */
  private async ready(continuation: () => Promise<void>): Promise<void> {
    this.mode = 'ready';
    this.afterReady = continuation;
    await this.say(this.holdSentence());
  }

  /** Ders 0 sonu: parça türleri anlatılır ve ders geçilir. */
  private async finishLesson0(): Promise<void> {
    // Son yüzün rengi tarama içinde söylenmez (ardından talimat gelmez); burada söylenir.
    const center = this.scan.faces[this.scan.faces.length - 1]?.[4];
    const lead = center ? `${this.faceCenter(center)} ` : '';
    await this.say(`${lead}${this.textured() ? trTouch.pieceTypes : trLearn.pieceTypes}`);
    await this.completeLesson();
  }

  private async completeLesson(): Promise<void> {
    this.log('lesson-complete');
    this.progress = recordPass(this.progress, this.lesson.id, 'alone', this.options.storage ?? globalThis.localStorage);
    this.mode = 'welcome';
    await this.say(`${trLearn.lessonDone(lessonLabel(this.lesson))} ${trLearn.badge}`);
    const bridge = this.canBridge() ? ` ${trLearn.bridgeOffer}` : '';
    await this.say(`${trLearn.suggest(lessonLabel(this.suggested))}${bridge}`);
  }

  /** Köprü kurulabilir mi: küp biliniyor, çözülmemiş ve çözücü var. */
  private canBridge(): boolean {
    return this.deps.solve !== undefined && this.cube !== undefined && nameByCenters(this.cube) !== SOLVED;
  }

  /**
   * "Kalanını birlikte bitirelim" (ana taslak 6.7): küp o anki durumdan kısa çözümle bitirilir.
   * Her oturum çözülmüş bir küple biter; çocuk ilk derslerde kalsa bile.
   */
  private async bridge(): Promise<void> {
    if (!this.deps.solve || this.cube === undefined) return;
    let moves: Move[];
    try {
      moves = await this.deps.solve(nameByCenters(this.cube));
    } catch {
      return this.startScan(trScan.rescan);
    }
    const finish = async () => {
      this.mode = 'welcome';
      this.deps.ding();
      const touch = this.textured() ? ` ${trTouch.finish}` : '';
      await this.say(`${trLearn.bridgeDone}${touch} ${trLearn.suggest(lessonLabel(this.suggested))}`);
    };
    this.log('bridge-start');
    return this.ready(() => this.startMoves(moves, trLearn.bridgeIntro(moves.length), finish, 'bridge'));
  }

  /** Tur başı hazırlığı: destek düzeyi söylenir, küp karıştırılır (tasarım bölüm 4). */
  private async prepTurn(): Promise<void> {
    this.stage = this.lesson.stages[0] as Stage;
    await this.say(trLearn.levelIntro[this.level]);
    const goal = this.finalGoal();
    if (this.cube !== undefined && (this.cube === SOLVED || goal.done)) {
      const moves = lessonScramble(this.cube, this.lesson, this.random) ?? randomScramble(6, this.random);
      // Karıştırma hamleleri model'e burada uygulanmaz: startMoves her onayda
      // uygular; burada önceden uygulamak modeli çift karıştırır.
      return this.startMoves(moves, trLearn.scrambleIntro, () => this.runStageFlow(), 'scramble');
    }
    return this.runStageFlow();
  }

  /**
   * Dersin sıradaki aşaması. Önceki derslerin kurduğu kısım bozuksa önce o aşama seçilir
   * (birlikte kurulur); sonra dersin kendi aşamaları sırayla gelir.
   */
  private nextStage(): Stage {
    const cube = this.cube as Facelets;
    const stages = this.lesson.stages;
    const target = lessonTarget(this.lesson) as Stage;
    const upto = STAGES.slice(0, STAGES.indexOf(target) + 1);
    // Köşe çevirirken alt katlar geçici olarak bozuk görünür; birlikte yaparken başlanmış
    // çevirme bitene dek aşamada kalınır.
    if (this.level === 'together' && this.stage === 'topTwist' && stages.includes('topTwist')) return 'topTwist';
    if (!stageGoal('cross')(cube).done) {
      // Başlanmış papatyada kal (birlikte yap). İpucuyla ve kendin yap düzeylerinde kullanıcı
      // hamleleri kendisi yapar; nerede olduğu yalnızca küpten anlaşılır. Artıya inmiş bir kenar
      // varsa papatya geride kalmıştır: papatyaya dönmek yerindeki kenarı geri söktürür.
      if (this.level === 'together' && this.stage === 'daisy' && !stageGoal('daisy')(cube).done) return 'daisy';
      return stageGoal('cross')(cube).placed.length > 0 || stageGoal('daisy')(cube).done ? 'cross' : 'daisy';
    }
    return upto.find((stage) => stage !== 'daisy' && !stageGoal(stage)(cube).done) ?? target;
  }

  /** Şu anki aşamayı destek düzeyine göre yürütür. */
  private async runStageFlow(): Promise<void> {
    if (this.cube === undefined) return this.startScan(trScan.rescan);
    if (this.finalGoal().done) return this.audit();
    const stage = this.nextStage();
    if (stageGoal(stage)(this.cube).done) return this.audit();
    this.stage = stage;
    // Karıştırma önceki derslerin kısmını bozduysa önce o birlikte kurulur (tasarım bölüm 4).
    if (!this.lesson.stages.includes(stage) && this.level !== 'together') {
      await this.say(trLearn.rebuildStage(STAGE_LABELS[stage === 'daisy' ? 'cross' : stage]));
      return this.startStageGuided();
    }
    if (this.level === 'together') return this.startStageGuided();
    if (this.level === 'hint') return this.startHint();
    this.mode = 'alone';
    this.lastSentence = trLearn.touchWhenDone;
  }

  private async startStageGuided(): Promise<void> {
    this.mode = 'stage';
    const step = nextStep(this.cube as Facelets, this.stage);
    if (!step) return this.audit();
    this.queueStep(step);
    return this.speakNextAction();
  }

  private queueStep(step: StageStep): void {
    this.stageQueue = [];
    if (step.turn !== undefined) {
      this.stageQueue.push({ turn: step.turn });
    }
    step.moves.forEach((move, index) => {
      this.stageQueue.push({
        move,
        ...(index === 0 ? { intro: trLearn.pieceIntro(pieceName(this.namer, step.piece, step.kind)) } : {}),
      });
    });
  }

  private async speakNextAction(): Promise<void> {
    const action = this.stageQueue[0];
    if (!action) return;
    const body = action.turn !== undefined ? trLearn.spin[action.turn] : moveToPhrase(action.move as Move);
    const text = action.intro ? `${action.intro} ${body}` : body;
    const suffix = action.move !== undefined && this.blindMove(action.move) ? ` ${trScan.cannotSee}` : '';
    await this.say(`${text}${suffix}`);
  }

  private blindMove(move: Move): boolean {
    if (this.cube === undefined) return false;
    return blindMove(this.cube, move);
  }

  /** Guided aşamada onaylanan eylem uygulanır; adım bitince sıradaki hesaplanır. */
  private async confirmAction(): Promise<void> {
    const action = this.stageQueue.shift();
    if (action === undefined || this.cube === undefined) return;
    if (action.move !== undefined) this.log('move-correct', { move: formatMoves([action.move]), phase: 'lesson' });
    this.cube = action.turn !== undefined
      ? rotateCube(this.cube, 'y', action.turn)
      : applyMove(this.cube, action.move as Move);
    this.deps.ding();
    this.watcher.reset();
    if (this.stageQueue.length > 0) return this.speakNextAction();
    const step = nextStep(this.cube, this.stage);
    if (!step) return this.stageDone();
    this.queueStep(step);
    return this.speakNextAction();
  }

  /** Guided aşama bitti: dersin sıradaki aşamasına ya da denetime geçilir. */
  private async stageDone(): Promise<void> {
    if (this.cube === undefined) return this.audit();
    // Turun hedefi (ders 2'de artı) tamamlandıysa denetime geçilir; bozulan
    // papatyaya geri dönmek akışı döngüye sokar.
    if (this.finalGoal().done) return this.audit();
    const next = this.nextStage();
    this.stage = next;
    if (this.level === 'together') return this.startStageGuided();
    if (this.level === 'hint') return this.startHint();
    this.mode = 'alone';
  }

  private async startHint(): Promise<void> {
    this.mode = 'hint';
    const step = nextStep(this.cube as Facelets, this.stage);
    if (!step) return this.stageDone();
    this.hintScore = this.score();
    const text = `${pieceName(this.namer, step.piece, step.kind)} ${placeName(step.place)}.`;
    this.lastSentence = `${text} ${trLearn.touchWhenDone}`;
    return this.say(this.lastSentence);
  }

  private speakHint(): Promise<void> {
    return this.say(this.lastSentence || trLearn.hintHow);
  }

  /** Yanlış hamle görüldüğünde: birlikte yap düzeyinde yeniden hizalanır, Ders 1'de geri alınır. */
  private async onOtherMove(move: Move): Promise<void> {
    this.watcher.reset();
    this.log('move-wrong', { move: formatMoves([move]), phase: this.mode === 'stage' ? 'lesson' : this.movePhase });
    if (this.mode === 'stage') {
      this.cube = applyMove(this.cube as Facelets, move);
      this.deps.ding();
      await this.say(trScan.adjusted);
      const step = nextStep(this.cube as Facelets, this.stage);
      if (!step) return this.stageDone();
      this.queueStep(step);
      return this.speakNextAction();
    }
    const back = inverseMove(move);
    this.correction = back;
    await this.say(`${trLearn.moveRepeat} ${moveToPhrase(back)}`);
    if (!this.blindMove(back)) return;
    await this.say(trScan.cannotSee);
  }

  /** Sabit hamle dizisini söyler ve izler. */
  private async startMoves(
    moves: readonly Move[],
    intro: string,
    onDone: () => Promise<void>,
    phase: StatPhase = 'lesson',
  ): Promise<void> {
    this.mode = 'moves';
    this.movePhase = phase;
    this.correction = undefined;
    this.moves = new GuideSession(buildSteps(moves));
    this.afterMoves = onDone;
    const first = this.moves.current();
    if (!first) return onDone();
    const suffix = this.blindMove(first.move) ? ` ${trScan.cannotSee}` : '';
    await this.say(`${intro ? `${intro} ` : ''}${first.text}${suffix}`);
  }

  private async repeatMove(): Promise<void> {
    const step = this.moves?.current();
    if (!step) return;
    const expected = this.correction ?? step.move;
    const text = this.correction ? moveToPhrase(expected) : step.text;
    const suffix = this.blindMove(expected) ? ` ${trScan.cannotSee}` : '';
    await this.say(`${text}${suffix}`);
  }

  private async repeatAction(): Promise<void> {
    const action = this.stageQueue[0];
    if (!action) return;
    if (action.move !== undefined) {
      const suffix = this.blindMove(action.move) ? ` ${trScan.cannotSee}` : '';
      await this.say(`${moveToPhrase(action.move)}${suffix}`);
      return;
    }
    await this.say(action.turn !== undefined ? trLearn.spin[action.turn] : '');
  }

  /** Onaylanan hamle uygulanır; Ders 1'de düzeltme önce uygulanır. */
  private async confirmMove(expected: Move): Promise<void> {
    if (this.cube === undefined) return;
    if (this.correction) {
      this.log('correction', { move: formatMoves([this.correction]), phase: this.movePhase });
      this.cube = applyMove(this.cube, this.correction);
      this.correction = undefined;
      this.deps.ding();
      this.watcher.reset();
      return this.repeatMove();
    }
    if (this.mode === 'stage') return this.confirmAction();
    this.log('move-correct', { move: formatMoves([expected]), phase: this.movePhase });
    this.cube = applyMove(this.cube, expected);
    this.deps.ding();
    this.watcher.reset();
    const next = this.moves?.advance();
    if (!next) {
      const done = this.afterMoves;
      this.moves = undefined;
      this.afterMoves = undefined;
      if (done) return done();
      return;
    }
    const suffix = this.blindMove(next.move) ? ` ${trScan.cannotSee}` : '';
    await this.say(`${next.text}${suffix}`);
  }

  /** Ders 1: altı hamleden sonra sağ dörtlü bölümüne geçilir. */
  private async sexyPart(): Promise<void> {
    await this.say(trLearn.sexyIntro);
    return this.startMoves(SEXY_SIX, trLearn.sexySix, () => this.completeLesson());
  }

  // ── Denetim ──────────────────────────────────────────────────────────────

  /** Denetim: küp yeniden taranır ve aşama hedefi sınanır (tasarım bölüm 5). */
  private async audit(): Promise<void> {
    this.mode = 'scan';
    this.scan = new ScanSession(this.deps, this.options.scan);
    this.afterScan = (cube, palette) => this.auditResult(cube, palette);
    return this.scan.start(trLearn.auditStart);
  }

  private async auditResult(cube: Facelets, palette: Palette): Promise<void> {
    this.cube = cube;
    this.palette = palette;
    const goal = this.finalGoal();
    if (goal.done) {
      this.log('audit-pass');
      return this.ready(() => this.turnPassed());
    }
    // İpucuyla yap: her ipucundan sonra denetim yapılır. Parça ilerlediyse bu bir
    // başarısızlık değildir; sıradaki ipucuna geçilir.
    if (this.level === 'hint' && this.score() > this.hintScore) {
      this.log('audit-progress');
      await this.say(trLearn.hintProgress);
      return this.ready(() => this.runStageFlow());
    }
    this.failures++;
    this.log('audit-fail');
    const stage = this.nextStage();
    const kind = STAGE_KIND[stage];
    let text = trLearn.auditFail(stageSummary(this.namer, goal, kind, STAGE_LABELS[stage]));
    if (this.failures >= 3) {
      this.log('offer-together');
      text = `${text} ${trLearn.offerTogether}`;
      await this.say(text);
      return this.ready(() => {
        this.mode = 'offered';
        return Promise.resolve();
      });
    }
    await this.say(text);
    return this.ready(() => this.runStageFlow());
  }

  private async turnPassed(): Promise<void> {
    this.deps.ding();
    this.failures = 0;
    const finalStage = lessonTarget(this.lesson) as Stage;
    if (this.level === 'alone') return this.completeLesson();
    this.level = NEXT_LEVEL[this.level as Exclude<Level, 'alone'>];
    this.log('level-up');
    this.turn++;
    await this.say(trLearn.auditPass(STAGE_LABELS[finalStage]));
    return this.prepTurn();
  }

  /** Dersin geçme koşulu: son aşamasının hedefi (ders 2'de artı, ders 3'te bütün ilk kat…). */
  private finalGoal(): StageReport {
    return stageGoal(lessonTarget(this.lesson) as Stage)(this.cube as Facelets);
  }

  /**
   * İlerleme puanı: dersin her aşamasında yerindeki parça, aşamanın sırası kadar puandır.
   * Ders 2'de papatyadaki kenar 1, artıdaki kenar 2 puan eder (kenar önce papatyaya çıkar,
   * sonra artıya iner); tek aşamalı derslerde yerindeki her parça 1 puandır.
   */
  private score(): number {
    const cube = this.cube as Facelets;
    return this.lesson.stages.reduce((sum, stage, index) => sum + (index + 1) * stageGoal(stage)(cube).placed.length, 0);
  }

  private whereSentence(): string {
    const goal = this.finalGoal();
    const kind = STAGE_KIND[this.nextStage()];
    const where = trLearn.whereAmI(
      lessonLabel(this.lesson),
      LEVEL_LABELS[this.level],
      goal.placed.length,
      kind === 'edge' ? 'kenar' : 'köşe',
    );
    if (!this.textured() || this.cube === undefined) return where;
    return `${where} ${trTouch.check(this.namer(this.cube[4] as string), this.namer(this.cube[22] as string))}`;
  }

  // ── Tarama ───────────────────────────────────────────────────────────────

  private async startScan(intro: string): Promise<void> {
    this.mode = 'scan';
    // Ders 0: her yüzün orta rengi, sıradaki talimatla aynı cümlede söylenir.
    const options: ScanOptions | undefined = this.lesson.id === 0
      ? { ...this.options.scan, announce: (face) => (face[4] ? this.faceCenter(face[4]) : '') }
      : this.options.scan;
    this.scan = new ScanSession(this.deps, options);
    return this.scan.start(intro);
  }

  /** Guided çalışırken kamera şaşarsa küp baştan taranır ve kaldığı yerden devam eder. */
  private async rescanGuided(): Promise<void> {
    this.log('rescan');
    this.watcher.forgive();
    const stage = this.stage;
    const level = this.level;
    this.afterScan = async (cube, palette) => {
      this.cube = cube;
      this.palette = palette;
      this.level = level;
      this.stage = stage;
      await this.ready(async () => {
        await this.say(trScan.recognized);
        if (this.mode === 'moves') return this.repeatMove();
        return this.runStageFlow();
      });
    };
    await this.startScan(trScan.rescan);
  }

  /** Okunan altı yüzden küpü tanır ve bekleyen işleme geçer. */
  private async finishScan(): Promise<void> {
    const samples = this.scan.faces.flat();
    const recognized = recognizeScan(this.scan.faces);
    if (!recognized) {
      this.log('rescan');
      return this.startScan(trScan.rescan);
    }
    const { labels, result } = recognized;
    this.cube = result.facelets;
    this.palette = buildPalette(samples, labels, result.faces);
    this.deps.show?.(this.cube, this.palette);
    this.namer = paletteNamer(this.profile, this.palette);
    const after = this.afterScan;
    this.afterScan = undefined;
    if (!after) return;
    return after(this.cube, this.palette as Palette);
  }

  private textured(): boolean {
    return isTextured(this.profile);
  }

  /** Ders 0: ortanın adı; dokulu küpte doku tanıtım turu (taslak 7.8). */
  private faceCenter(sample: Rgb): string {
    const name = colorNameOf(this.profile, sample);
    return this.textured() ? trTouch.faceCenter(name) : trLearn.faceCenter(name);
  }

  /** Tutuşa dönüş; dokulu küpte tutuş ortaların dokusuyla da söylenir. */
  private holdSentence(): string {
    if (!this.textured() || this.cube === undefined) return trScan.returnHold;
    return `${trScan.returnHold} ${trTouch.hold(this.namer(this.cube[4] as string), this.namer(this.cube[22] as string))}`;
  }

  private chooseSentence(): string {
    const lesson = LESSONS[this.pointer] as Lesson;
    return trLearn.chooseLesson(lessonLabel(lesson), this.pointer + 1, LESSONS.length);
  }

  /** Denek kaydına ders ve düzeyle birlikte yazar. */
  private log(type: StatType, detail: StatDetail = {}): void {
    this.deps.log?.(type, { lesson: this.lesson.id, level: this.level, ...detail });
  }

  private async say(text: string): Promise<void> {
    this.lastSentence = text;
    return this.deps.say(text);
  }
}
