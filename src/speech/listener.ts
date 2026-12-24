/** Web Speech API ses tanımasının kullandığımız kısmı; TypeScript'in DOM türlerinde yoktur. */
export interface RecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onresult: ((event: RecognitionResultEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  start(): void;
  abort(): void;
}

export interface RecognitionResultEvent {
  resultIndex: number;
  results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }>;
}

/** Dinlemenin sürdürülemediği durumlar; kullanıcıya sesle söylenir. */
export type ListenProblem = 'unsupported' | 'denied' | 'no-microphone' | 'no-turkish' | 'offline';

export interface ListenerDeps {
  /** Tanıyıcıyı kurar; tarayıcı desteklemiyorsa undefined döner. */
  create(): RecognitionLike | undefined;
  /** Bir söz bitti: olası metinler, en olası önce. */
  heard(texts: string[]): void;
  problem(problem: ListenProblem): void;
  /** Mikrofon açıldı ya da kapandı. */
  state?(listening: boolean): void;
}

const FATAL: Record<string, ListenProblem> = {
  'not-allowed': 'denied',
  'service-not-allowed': 'denied',
  'audio-capture': 'no-microphone',
  'language-not-supported': 'no-turkish',
};
const RESTART_MS = 250;
const MAX_RESTART_MS = 4000;
/** Ağ hatası art arda bu kadar gelirse kullanıcıya söylenir. */
const OFFLINE_STRIKES = 3;
/** Söz başladı ama sonuç gelmedi: bu süreden sonra kullanıcı konuşuyor sayılmaz. */
const SPEAKING_MS = 4000;

/**
 * Sürekli dinleme. Telefon tarayıcıları her sözden sonra tanımayı kapatır; yeniden açılır.
 * Asistan konuşurken `hold` ile mikrofon kapanır: yoksa "başla deyin" cümlesini komut sanır.
 */
export class Listener {
  private recognition: RecognitionLike | undefined;
  private wanted = false;
  private held = 0;
  private active = false;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private networkErrors = 0;
  private delay = RESTART_MS;
  private hearingUntil = 0;

  constructor(private readonly deps: ListenerDeps) {}

  /** Kullanıcı şu an konuşuyor; asistan araya girmemeli. */
  get hearing(): boolean {
    return this.active && Date.now() < this.hearingUntil;
  }

  get running(): boolean {
    return this.wanted;
  }

  start(): void {
    if (this.wanted) return;
    this.recognition ??= this.setup();
    if (!this.recognition) return this.deps.problem('unsupported');
    this.wanted = true;
    this.networkErrors = 0;
    this.open();
  }

  stop(): void {
    this.wanted = false;
    this.close();
  }

  /** Asistan konuşmaya başladı. İç içe çağrılabilir. */
  hold(): void {
    this.held++;
    this.close();
  }

  /** Asistan sustu. */
  release(): void {
    this.held = Math.max(0, this.held - 1);
    this.open();
  }

  private close(): void {
    clearTimeout(this.timer);
    this.hearingUntil = 0;
    if (this.active) this.recognition?.abort();
  }

  private open(): void {
    if (!this.wanted || this.held > 0 || this.active || !this.recognition) return;
    clearTimeout(this.timer);
    try {
      this.recognition.start();
      this.active = true;
    } catch {
      // Önceki oturum henüz kapanmadı; birazdan yeniden denenir.
      this.timer = setTimeout(() => this.open(), RESTART_MS);
    }
  }

  private setup(): RecognitionLike | undefined {
    const recognition = this.deps.create();
    if (!recognition) return undefined;
    recognition.lang = 'tr-TR';
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.maxAlternatives = 4;
    recognition.onstart = () => this.deps.state?.(true);
    recognition.onresult = (event) => {
      this.networkErrors = 0;
      this.delay = RESTART_MS;
      const result = event.results[event.resultIndex];
      if (!result) return;
      if (!result.isFinal) {
        this.hearingUntil = Date.now() + SPEAKING_MS;
        return;
      }
      this.hearingUntil = 0;
      // Asistan bu sırada konuşmaya başladıysa duyulan kendi sesidir.
      if (this.held > 0 || !this.wanted) return;
      const texts = Array.from(result, (alternative) => alternative.transcript.trim()).filter(Boolean);
      if (texts.length > 0) this.deps.heard(texts);
    };
    recognition.onerror = ({ error }) => {
      const fatal = FATAL[error];
      if (fatal) {
        this.wanted = false;
        this.deps.problem(fatal);
      } else if (error === 'network') {
        this.delay = Math.min(MAX_RESTART_MS, this.delay * 2);
        if (++this.networkErrors === OFFLINE_STRIKES) this.deps.problem('offline');
      }
    };
    recognition.onend = () => {
      this.active = false;
      this.hearingUntil = 0;
      this.deps.state?.(false);
      if (!this.wanted || this.held > 0) return;
      clearTimeout(this.timer);
      this.timer = setTimeout(() => this.open(), this.delay);
    };
    return recognition;
  }
}

/** Tarayıcının ses tanıyıcısı (Chrome, Edge, Safari); yoksa undefined. */
export function browserRecognition(): RecognitionLike | undefined {
  const host = globalThis as unknown as Record<string, (new () => RecognitionLike) | undefined>;
  const Recognition = host.SpeechRecognition ?? host.webkitSpeechRecognition;
  return Recognition && new Recognition();
}
