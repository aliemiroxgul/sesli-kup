import { cleanName, type Account, type AccountStore } from '../account/accounts';
import { SolveApp } from '../app/solve';
import type { Facelets } from '../cube/facelets';
import type { Move } from '../cube/moves';
import {
  calibrationHint,
  spokenDuration,
  voice,
  voiceWording,
  type MediaProblem,
} from '../guide/phrases.voice';
import { closeness } from '../scan/alignment';
import type { Palette } from '../scan/verify';
import type { ListenProblem } from '../speech/listener';
import type { SpeechRate } from '../speech/speaker';
import { solveAttempts } from '../stats/analysis';
import type { StatLogger } from '../stats/recorder';
import type { StatEvent } from '../stats/summary';
import { Calibrator, SURFACE_COUNT } from '../surfaces/calibrator';
import { DEFAULT_SURFACES, nameCells, toCells } from '../surfaces/signature';
import type { FaceReading } from '../vision/read-face';
import { nameAfterOkay, parseCommand, parseYesNo, type Command } from './commands';

export type AssistantState = 'off' | 'name' | 'last' | 'near' | 'create' | 'home' | 'calibrate' | 'solve';

export interface AssistantDeps {
  /** Söyler; bitince ya da kesilince çözülür. */
  say(text: string): Promise<void>;
  setRate(rate: SpeechRate): void;
  /** Kamerayı açar; açılamazsa nedenini döner. Açıksa bir şey yapmaz. */
  openCamera(): Promise<MediaProblem | undefined>;
  closeCamera(): void;
  /** Ön ve arka kamera arasında geçer. */
  switchCamera(): Promise<'front' | 'back' | MediaProblem>;
  solve(facelets: Facelets): Promise<Move[]>;
  ding(): void;
  tone(score: number | null): void;
  now(): number;
  /** Kullanıcı şu an konuşuyor mu; asistan araya girmez. */
  hearing(): boolean;
  accounts: AccountStore;
  /** Hesaba girildi ya da çıkıldı; oturumun kaydedicilerini kurar. */
  openLog(account: Account): { assistant: StatLogger; solve: StatLogger };
  closeLog(): void;
  /** Kaydedilmiş olaylar; süre karşılaştırması için. */
  events(): StatEvent[];
  /** Ekrandaki durum değişti. */
  changed?(state: AssistantState, paused: boolean, account: Account | undefined): void;
  show?(cube: Facelets, palette: Palette): void;
  /** Yapay kullanıcı (deneme) için: bir yüz okundu. */
  captured?(faces: number): void;
  /** Sesli komut kullanılamıyor: ad yazma formu gösterilir. */
  typeName?(): void;
}

/** Yönlendirmeler arasında kullanıcının konuşabilmesi için bırakılan sessizlik. */
const QUIET_MS = 3500;
const REPEAT_MS = 8000;
/** "Yüzeyi oku" denince bundan eski okuma kullanılmaz. */
const FRESH_MS = 1200;
const CONFUSED_MS = 12000;

/**
 * Ana ekranın sesli asistanı. Girişten çözümün bitişine kadar bütün akış sesle yönetilir;
 * dokunuşlar aynı komutların karşılığıdır. Ekran, ses ve kamera `deps` ile verilir.
 */
export class Assistant {
  state: AssistantState = 'off';
  paused = false;
  private account: Account | undefined;
  /** Girişte onay bekleyen ad. */
  private candidate = '';
  private log: { assistant: StatLogger; solve: StatLogger } | undefined;
  private app: SolveApp | undefined;
  private calibrator: Calibrator | undefined;
  private last = '';
  /** Asistanın kendi cümleleri sürerken kameradan gelen yönlendirme araya girmez. */
  private talking = 0;
  private speech = 0;
  private quietSince = 0;
  private reading: { value: FaceReading; at: number } | undefined;
  private faceStartedAt = 0;
  private seenAnnounced = false;
  private hintAt = 0;
  private confusedAt = -Infinity;
  private solved = 0;
  private listenProblem: ListenProblem | undefined;

  constructor(private readonly deps: AssistantDeps) {}

  get currentAccount(): Account | undefined {
    return this.account;
  }

  // --- Konuşma ---------------------------------------------------------------------------

  /** Asistanın kendi cümlesi: bitene kadar kamera yönlendirmesi susar. */
  private async speak(text: string): Promise<void> {
    this.talking++;
    try {
      await this.utter(text);
    } finally {
      this.talking--;
    }
  }

  private async utter(text: string): Promise<void> {
    const turn = ++this.speech;
    this.last = text;
    this.deps.tone(null);
    await this.deps.say(text);
    if (turn === this.speech) this.quietSince = this.deps.now();
  }

  private move(state: AssistantState): void {
    this.state = state;
    this.deps.changed?.(state, this.paused, this.account);
  }

  // --- Başlangıç ve giriş ----------------------------------------------------------------

  /** İlk dokunuş ya da "başla": karşılar, kamerayı açar, hesabı sorar. */
  async begin(): Promise<void> {
    if (this.state !== 'off') return;
    const last = this.deps.accounts.last();
    this.move(last ? 'last' : 'name');
    // Kamera ve mikrofon izni dokunuşun içinde istenmelidir; konuşma onu bekletmez.
    const camera = this.deps.openCamera();
    if (!last) await this.speak(`${voice.greeting} ${voice.permission}`);
    const problem = await camera;
    if (this.account || !this.asking) return;
    const lead = [last ? voice.greeting : '', problem ? voice.camera[problem] : ''].filter(Boolean).join(' ');
    await this.askAccount(lead);
  }

  /** Hesap soruluyor mu; bekleme sırasında çıkılmış olabilir. */
  private get asking(): boolean {
    return this.state === 'last' || this.state === 'name';
  }

  private askAccount(lead = ''): Promise<void> {
    const last = this.deps.accounts.last();
    if (this.listenProblem) this.deps.typeName?.();
    const question = this.listenProblem ? (last ? voice.formPick : voice.formName) : this.state === 'last' && last ? voice.askLast(last.name) : voice.askName;
    return this.speak(lead ? `${lead} ${question}` : question);
  }

  private async heardName(texts: readonly string[]): Promise<void> {
    const names = texts.map(cleanName).filter(Boolean);
    const first = names[0];
    if (!first) return this.speak(voice.askName);
    const matches = names.map((name) => this.deps.accounts.find(name));
    const exact = matches.find((match) => match?.exact);
    if (exact) return this.login(exact.account);
    const near = matches.find((match) => match !== undefined);
    if (near) {
      this.candidate = near.account.name;
      this.move('near');
      return this.speak(voice.askNear(near.account.name));
    }
    this.candidate = first;
    this.move('create');
    return this.speak(voice.askCreate(first));
  }

  /** Adı yazarak ya da listeden seçerek giriş (sesli komut yoksa). */
  async loginAs(name: string): Promise<void> {
    const clean = cleanName(name);
    if (!clean || this.account) return;
    const known = this.deps.accounts.find(clean);
    if (known?.exact) return this.login(known.account);
    return this.login(this.deps.accounts.create(clean), true);
  }

  private async login(account: Account, created = false): Promise<void> {
    this.account = account;
    this.deps.accounts.update(account.name, { lastAt: Date.now() });
    this.deps.setRate(account.rate);
    this.solved = 0;
    this.log = this.deps.openLog(account);
    this.log.assistant('session-start');
    this.move('home');
    const hello = created ? voice.created(account.name) : voice.welcomeBack(account.name);
    await this.speak(`${hello} ${this.menu()}`);
  }

  private menu(): string {
    if (this.listenProblem) return voice.menuTouch;
    return this.account?.surfaces ? voice.menu : voice.menuNew;
  }

  private facePrompt(number: number): string {
    return this.listenProblem ? voice.calibrateFaceTouch(number) : voice.calibrateFace(number);
  }

  // --- Duyulanlar --------------------------------------------------------------------------

  /** Mikrofondan gelen söz: olası metinler, en olası önce. */
  async hear(texts: readonly string[]): Promise<void> {
    const first = texts[0];
    if (!first) return;
    if (this.state === 'off') {
      if (texts.some((text) => parseCommand(text) === 'basla')) await this.begin();
      return;
    }
    if (!this.account) return this.hearLogin(texts);
    const okayName = this.state === 'calibrate' ? texts.map(nameAfterOkay).find(Boolean) : undefined;
    if (okayName) return this.run('tamam', 'voice', okayName);
    const command = texts.map(parseCommand).find((found) => found !== undefined);
    if (command) return this.run(command, 'voice');
    // Çevredeki konuşmalara sürekli yanıt verme.
    const now = this.deps.now();
    if (first.split(/\s+/).length > 4 || now - this.confusedAt < CONFUSED_MS || this.paused) return;
    this.confusedAt = now;
    await this.speak(voice.notUnderstood);
  }

  private async hearLogin(texts: readonly string[]): Promise<void> {
    const first = texts[0] as string;
    const command = first.trim().split(/\s+/).length <= 2 ? parseCommand(first) : undefined;
    if (command === 'tekrar') return this.speak(this.last);
    if (command === 'yavas' || command === 'normal' || command === 'hizli') return this.changeRate(command);
    if (command === 'bitir') return this.end();
    if (command === 'yardim') return this.askAccount();

    const answer = texts.map(parseYesNo).find((found) => found !== undefined);
    if (this.state === 'last') {
      const last = this.deps.accounts.last();
      if (answer === 'yes' && last) return this.login(last);
      if (answer === 'no') {
        this.move('name');
        return this.speak(voice.askName);
      }
      return this.heardName(texts);
    }
    if (this.state === 'near' || this.state === 'create') {
      if (answer === 'no') {
        // Benzer hesap değilse, duyulan ad yeni biri olabilir: adı yeniden söylesin.
        this.move('name');
        return this.speak(voice.askName);
      }
      if (answer !== 'yes') return this.speak(voice.yesOrNo);
      const known = this.deps.accounts.find(this.candidate);
      return known?.exact ? this.login(known.account) : this.login(this.deps.accounts.create(this.candidate), true);
    }
    return this.heardName(texts);
  }

  /** Mikrofon kullanılamıyor: nedenini söyler, dokunuşla kullanım açılır. */
  async cannotListen(problem: ListenProblem): Promise<void> {
    this.listenProblem = problem;
    if (this.state === 'off') return;
    if (!this.account) {
      this.move('name');
      return this.askAccount(voice.microphone[problem]);
    }
    await this.speak(`${voice.microphone[problem]} ${voice.helpTouch}`);
  }

  // --- Dokunuşlar --------------------------------------------------------------------------

  async tap(): Promise<void> {
    if (this.state === 'off') return this.begin();
    if (!this.account) return this.askAccount();
    if (this.paused) return this.run('devam', 'touch');
    if (this.state === 'home') return this.run('basla', 'touch');
    if (this.state === 'calibrate') return this.run('tamam', 'touch');
    return this.run('tekrar', 'touch');
  }

  async doubleTap(): Promise<void> {
    if (this.state === 'off') return this.begin();
    if (!this.account) return this.askAccount();
    if (this.state === 'home') return this.run('yuzey-tanit', 'touch');
    return this.run('devam', 'touch');
  }

  async longPress(): Promise<void> {
    if (this.state === 'off') return this.begin();
    if (!this.account) return this.askAccount();
    return this.run(this.state === 'home' ? 'yardim' : 'ipucu', 'touch');
  }

  // --- Komutlar ----------------------------------------------------------------------------

  async run(command: Command, input: 'voice' | 'touch', name?: string): Promise<void> {
    if (!this.account) return;
    this.log?.assistant('command', { command, input });
    switch (command) {
      case 'yavas':
      case 'normal':
      case 'hizli':
        return this.changeRate(command);
      case 'bitir':
        return this.end();
      case 'hesap':
        return this.changeAccount();
      case 'kamera':
        return this.changeCamera();
      case 'yardim':
        return this.speak(`${voice.help} ${voice.helpTouch}`);
      case 'duraklat':
        return this.pause();
      case 'yuzey-tanit':
        this.unpause();
        return this.startCalibration();
      case 'basla':
        if (this.paused) return this.resume();
        if (this.state === 'solve' && this.app) {
          return this.app.phase === 'ready' ? this.app.doubleTap() : this.app.tap();
        }
        return this.startSolve();
      case 'devam':
      case 'tamam':
        if (this.paused) return this.resume();
        if (this.state === 'calibrate') return this.capture(name);
        if (this.state === 'solve') return this.app?.doubleTap();
        return this.speak(`${voice.notStarted} ${this.menu()}`);
      case 'tekrar':
        if (this.state === 'solve' && !this.paused && this.app) return this.app.tap();
        return this.speak(this.last);
      case 'ipucu':
        if (this.paused) return this.speak(voice.paused);
        if (this.state === 'solve') return this.app?.longPress();
        if (this.state === 'calibrate' && this.calibrator) {
          return this.speak(`${calibrationHint(this.calibrator.hint)} ${this.facePrompt(this.calibrator.number)}`);
        }
        return this.speak(this.menu());
      case 'yuzey-oku':
        return this.readSurface();
    }
  }

  private async changeRate(command: 'yavas' | 'normal' | 'hizli'): Promise<void> {
    const rate: SpeechRate = command === 'yavas' ? 'slow' : command === 'hizli' ? 'fast' : 'normal';
    this.deps.setRate(rate);
    if (this.account) {
      this.account = { ...this.account, rate };
      this.deps.accounts.update(this.account.name, { rate });
    }
    const last = this.last;
    await this.speak(`${{ slow: voice.slow, normal: voice.normal, fast: voice.fast }[rate]} ${last}`);
    // "Yavaş okuyorum" bir daha tekrarlanmasın.
    if (this.last.endsWith(last)) this.last = last;
  }

  private async pause(): Promise<void> {
    if (!this.paused) {
      this.paused = true;
      this.log?.assistant('pause');
      this.move(this.state);
    }
    await this.speak(voice.paused);
  }

  private unpause(): boolean {
    if (!this.paused) return false;
    this.paused = false;
    this.log?.assistant('resume');
    this.move(this.state);
    return true;
  }

  private async resume(): Promise<void> {
    if (!this.unpause()) return;
    if (this.state === 'solve' && this.app) {
      await this.speak(voice.resumed);
      return this.app.tap();
    }
    if (this.state === 'calibrate' && this.calibrator) {
      return this.speak(`${voice.resumed} ${this.facePrompt(this.calibrator.number)}`);
    }
    return this.speak(`${voice.resumed} ${this.menu()}`);
  }

  private async changeCamera(): Promise<void> {
    const result = await this.deps.switchCamera();
    await this.speak(result === 'front' ? voice.cameraFront : result === 'back' ? voice.cameraBack : voice.camera[result]);
  }

  private leave(): void {
    this.app = undefined;
    this.calibrator = undefined;
    this.unpause();
    this.deps.tone(null);
  }

  private closeSession(): void {
    this.leave();
    this.log?.assistant('session-end');
    this.log = undefined;
    this.account = undefined;
    this.deps.closeLog();
  }

  /** "Bitir": oturumu kapatır, kamerayı bırakır. */
  async end(): Promise<void> {
    const text = this.account ? voice.goodbye(this.account.name, this.solved) : voice.goodbyeAnonymous;
    this.closeSession();
    this.deps.closeCamera();
    this.move('off');
    await this.speak(text);
  }

  private async changeAccount(): Promise<void> {
    this.closeSession();
    this.move('name');
    await this.askAccount();
  }

  // --- Yüzey tanıtma -----------------------------------------------------------------------

  private async ensureCamera(): Promise<boolean> {
    const problem = await this.deps.openCamera();
    if (!problem) return true;
    this.move('home');
    await this.speak(voice.camera[problem]);
    return false;
  }

  private async startCalibration(): Promise<void> {
    this.leave();
    if (!(await this.ensureCamera())) return;
    this.calibrator = new Calibrator();
    this.move('calibrate');
    this.log?.assistant('calibration-start');
    this.expectFace();
    await this.speak(`${voice.calibrateIntro} ${this.facePrompt(1)}`);
  }

  private expectFace(): void {
    this.faceStartedAt = this.deps.now();
    this.seenAnnounced = false;
  }

  private calibrate(reading: FaceReading | null, now: number): void {
    const calibrator = this.calibrator;
    if (!calibrator) return;
    calibrator.push(reading, now);
    if (this.talking > 0) return;
    this.deps.tone(reading ? closeness(reading) : null);
    if (now - this.quietSince < QUIET_MS) return;
    if (calibrator.hint === 'ok') {
      if (this.seenAnnounced) return;
      this.seenAnnounced = true;
      void this.speak(voice.calibrateSeen);
    } else if (now - this.hintAt > REPEAT_MS) {
      this.hintAt = now;
      this.seenAnnounced = false;
      void this.speak(calibrationHint(calibrator.hint));
    }
  }

  private async capture(name?: string): Promise<void> {
    const calibrator = this.calibrator;
    if (!calibrator || !this.account) return;
    const now = this.deps.now();
    const result = calibrator.capture(now, name);
    if (result.kind === 'unseen') return this.speak(`${voice.calibrateUnseen} ${calibrationHint(result.hint)}`);
    if (result.kind === 'duplicate') return this.speak(voice.calibrateDuplicate(result.of));

    this.deps.ding();
    this.log?.assistant('calibration-face', { step: result.number, ms: Math.round(now - this.faceStartedAt) });
    this.expectFace();
    const saved = voice.calibrateSaved(result.number, result.signature.name);
    if (result.number < SURFACE_COUNT) return this.speak(`${saved} ${this.facePrompt(result.number + 1)}`);

    const report = calibrator.report();
    this.log?.assistant('calibration-done', { ok: report.correct, total: report.total });
    this.account = { ...this.account, surfaces: report.surfaces };
    this.deps.accounts.update(this.account.name, { surfaces: report.surfaces });
    this.leave();
    this.move('home');
    const percent = Math.round((100 * report.correct) / Math.max(1, report.total));
    const warning = report.confusable ? ` ${voice.calibrateConfusable(...report.confusable)}` : '';
    return this.speak(`${saved} ${voice.calibrateDone(percent)}${warning} ${this.menu()}`);
  }

  /** "Yüzeyi oku": kameradaki yüzün dokuz karesini adlarıyla söyler. */
  private async readSurface(): Promise<void> {
    const seen = this.reading;
    if (!seen?.value.textures || this.deps.now() - seen.at > FRESH_MS) {
      return this.speak(`${voice.readUnseen} ${voiceWording.scan.hints.lost}`);
    }
    const names = nameCells(
      toCells(seen.value.samples, seen.value.textures),
      this.account?.surfaces ?? DEFAULT_SURFACES,
    ).map((name) => name ?? voice.readUnknown);
    if (new Set(names).size === 1) return this.speak(voice.readWhole(names[0] as string));
    return this.speak(voice.readRows([names.slice(0, 3), names.slice(3, 6), names.slice(6, 9)]));
  }

  // --- Çözüm ---------------------------------------------------------------------------------

  private async startSolve(): Promise<void> {
    this.leave();
    if (!(await this.ensureCamera())) return;
    const app: SolveApp = new SolveApp(
      {
        // Bırakılmış bir çözüm (yeniden başlandı, çıkıldı) artık konuşamaz.
        say: async (text) => {
          if (this.app === app) await this.utter(text);
        },
        solve: this.deps.solve,
        ding: () => this.deps.ding(),
        tone: (score) => {
          if (this.app === app) this.deps.tone(score);
        },
        now: this.deps.now,
        show: this.deps.show,
        captured: this.deps.captured,
        log: (type, detail) => {
          if (this.app === app) this.log?.solve(type, detail);
        },
        finished: () => {
          if (this.app === app) void this.finishSolve();
        },
      },
      {
        wording: voiceWording,
        quietMs: QUIET_MS,
        repeatMs: REPEAT_MS,
        surfaces: this.account?.surfaces ?? DEFAULT_SURFACES,
      },
    );
    this.app = app;
    this.move('solve');
    await app.tap();
  }

  private async finishSolve(): Promise<void> {
    const name = this.account?.name;
    this.leave();
    this.move('home');
    this.solved++;
    const times = solveAttempts(this.deps.events().filter((event) => event.participant === name))
      .filter((attempt) => attempt.completed)
      .map((attempt) => attempt.durationMs);
    const now = times[times.length - 1];
    const first = times[0];
    const parts = [];
    if (now !== undefined) parts.push(voice.solvedIn(spokenDuration(now)));
    if (now !== undefined && first !== undefined && first - now >= 1000) parts.push(voice.faster(spokenDuration(first - now)));
    await this.speak([...parts, voice.again].join(' '));
  }

  // --- Kamera ----------------------------------------------------------------------------------

  /** Kameradan gelen her okuma. */
  frame(reading: FaceReading | null): void {
    const now = this.deps.now();
    if (reading) this.reading = { value: reading, at: now };
    if (this.paused || this.deps.hearing()) return this.deps.tone(null);
    if (this.state === 'calibrate') return this.calibrate(reading, now);
    if (this.state === 'solve' && this.talking === 0) this.app?.frame(reading);
  }
}
