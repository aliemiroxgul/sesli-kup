import type { StatEvent, StatType } from './summary';

// Denek kaydı (deney için). Yalnızca `?denek=KOD` ile açılan cihazda tutulur; kod bir kez verilince
// saklanır, `?denek=` (boş) ile kayıt durur. Olaylar bu cihazın tarayıcı deposunda kalır, hiçbir
// yere gönderilmez; istatistik sayfasından (?istatistik) dosya olarak indirilir.

const EVENTS_KEY = 'denek-istatistik';
const PARTICIPANT_KEY = 'denek-kodu';
const MAX_CODE = 32;

/** Olayla birlikte yazılan ayrıntılar. */
export type StatDetail = Partial<Omit<StatEvent, 'time' | 'participant' | 'session' | 'mode' | 'cube' | 'type'>>;

export type StatLogger = (type: StatType, detail?: StatDetail) => void;

function storageOf(storage: Storage | undefined): Storage | undefined {
  try {
    return storage ?? globalThis.localStorage;
  } catch {
    return undefined;
  }
}

/** Kaydın sahibini seçer (hesaba giriş); undefined kaydı durdurur. */
export function setParticipant(name: string | undefined, storage?: Storage): void {
  try {
    if (name) storageOf(storage)?.setItem(PARTICIPANT_KEY, name);
    else storageOf(storage)?.removeItem(PARTICIPANT_KEY);
  } catch {
    // Saklanamazsa öteki kipler kayıt tutmaz; asistan kendi kaydını yine tutar.
  }
}

/** Adresteki `denek` kodunu saklar; boş kod kaydı durdurur. Kod yoksa hiçbir şey değişmez. */
export function rememberParticipant(params: URLSearchParams, storage?: Storage): void {
  const store = storageOf(storage);
  if (!store || !params.has('denek')) return;
  const code = (params.get('denek') ?? '').trim().slice(0, MAX_CODE);
  try {
    if (code) store.setItem(PARTICIPANT_KEY, code);
    else store.removeItem(PARTICIPANT_KEY);
  } catch {
    // Kod saklanamazsa kayıt tutulmaz.
  }
}

/** Kaydı tutulan deneğin kodu; yoksa undefined. */
export function currentParticipant(storage?: Storage): string | undefined {
  try {
    return storageOf(storage)?.getItem(PARTICIPANT_KEY) || undefined;
  } catch {
    return undefined;
  }
}

/** Kayıtlı bütün olaylar; okunamazsa boş liste. */
export function loadEvents(storage?: Storage): StatEvent[] {
  try {
    const raw = storageOf(storage)?.getItem(EVENTS_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? (parsed as StatEvent[]) : [];
  } catch {
    return [];
  }
}

export function clearEvents(storage?: Storage): void {
  try {
    storageOf(storage)?.removeItem(EVENTS_KEY);
  } catch {
    // Silinemezse kayıt kalır.
  }
}

export function newSession(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export interface LoggerOptions {
  mode: StatEvent['mode'];
  /** Küp profilinin adı: "standart", "dokulu". */
  cube: string;
  storage?: Storage;
  now?: () => number;
  session?: string;
  /** Kaydın sahibi; verilmezse bu cihazda seçili denek kodu. */
  participant?: string;
}

/**
 * Bu oturumun kaydedicisi. Denek kodu yoksa undefined döner: kayıt tutulmaz.
 * Yazma hata verirse (depo dolu, gizli sekme) olay atlanır; uygulama çalışmaya devam eder.
 */
export function createLogger(options: LoggerOptions): StatLogger | undefined {
  const participant = options.participant ?? currentParticipant(options.storage);
  if (!participant) return undefined;
  const session = options.session ?? newSession();
  const now = options.now ?? Date.now;
  return (type, detail = {}) => {
    const event: StatEvent = { time: now(), participant, session, mode: options.mode, cube: options.cube, type };
    for (const [key, value] of Object.entries(detail)) {
      if (value !== undefined) (event as unknown as Record<string, unknown>)[key] = value;
    }
    try {
      const store = storageOf(options.storage);
      if (!store) return;
      store.setItem(EVENTS_KEY, JSON.stringify([...loadEvents(store), event]));
    } catch {
      // Olay yazılamazsa atlanır.
    }
  };
}
