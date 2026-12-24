// Denek istatistikleri: olay türleri ve özet hesabı. Rapor betiği (scripts/rapor.mjs) bu dosyayı
// Node'da doğrudan çalıştırır; bu yüzden dosya çalışma anında hiçbir şey içe aktarmaz.

/** Destek düzeyi: birlikte yap, ipucuyla yap, kendin yap. */
export type StatLevel = 'together' | 'hint' | 'alone';

/** Hamlenin hangi bölümde yapıldığı: dersin kendisi, tur başı karıştırma, ders sonrası köprü. */
export type StatPhase = 'lesson' | 'scramble' | 'bridge';

export type StatType =
  | 'lesson-start'
  | 'lesson-complete'
  | 'move-correct'
  | 'move-wrong'
  | 'correction'
  | 'repeat'
  | 'hint'
  | 'rescan'
  | 'audit-pass'
  | 'audit-progress'
  | 'audit-fail'
  | 'offer-together'
  | 'level-up'
  | 'bridge-start'
  | 'solve-start'
  | 'solve-complete'
  // Sesli asistanın kaydettikleri
  | 'session-start'
  | 'session-end'
  | 'command'
  | 'pause'
  | 'resume'
  | 'scan-face'
  | 'scan-hint'
  | 'recognized'
  | 'calibration-start'
  | 'calibration-face'
  | 'calibration-done';

/** Bir yüzeyin kaç karesinin doğru tanındığı. */
export interface SurfaceScore {
  name: string;
  ok: number;
  total: number;
}

/** Kaydedilen tek olay. `time` Date.now() değeridir. */
export interface StatEvent {
  time: number;
  participant: string;
  session: string;
  mode: 'learn' | 'solve' | 'assistant';
  cube: string;
  type: StatType;
  lesson?: number;
  level?: StatLevel;
  move?: string;
  phase?: StatPhase;
  /** Taranan ya da tanıtılan yüzeyin sırası (1–6). */
  step?: number;
  /** Adımın süresi (milisaniye). */
  ms?: number;
  /** Hizalama yönlendirmesi: "closer", "dark"… */
  hint?: string;
  /** Sesli komutun adı ve nasıl verildiği. */
  command?: string;
  input?: 'voice' | 'touch';
  /** Doğru tanınan ve toplam kare sayısı. */
  ok?: number;
  total?: number;
  surfaces?: SurfaceScore[];
}

export type Verdict = 'öğrendi' | 'kısmen' | 'zorlandı' | 'bitiremedi';

/** Bir deneğin bir dersteki bütün denemelerinin özeti. */
export interface LessonStats {
  participant: string;
  cube: string;
  lesson: number;
  attempts: number;
  completed: boolean;
  durationMs: number;
  correct: number;
  wrong: number;
  corrections: number;
  /** Doğru / (doğru + yanlış); hamle yoksa null. */
  accuracy: number | null;
  repeats: number;
  hints: number;
  rescans: number;
  auditPass: number;
  auditFail: number;
  offeredTogether: number;
  maxLevel: StatLevel;
  verdict: Verdict;
  firstAccuracy: number | null;
  lastAccuracy: number | null;
  firstDurationMs: number;
  lastDurationMs: number;
}

/** Bir deneğin Çöz modundaki bütün denemelerinin özeti. */
export interface SolveStats {
  participant: string;
  cube: string;
  attempts: number;
  completed: number;
  durationMs: number;
  correct: number;
  wrong: number;
  accuracy: number | null;
  repeats: number;
  hints: number;
  rescans: number;
}

export interface Summary {
  lessons: LessonStats[];
  solves: SolveStats[];
}

const LEVEL_ORDER: readonly StatLevel[] = ['together', 'hint', 'alone'];

interface Attempt {
  participant: string;
  cube: string;
  lesson: number;
  events: StatEvent[];
}

function count(events: readonly StatEvent[], type: StatType): number {
  return events.filter((event) => event.type === type).length;
}

/** Köprü hamleleri dersin ölçümü değildir; ders ve karıştırma hamleleri sayılır. */
function moveCounts(events: readonly StatEvent[]): { correct: number; wrong: number } {
  const counted = events.filter((event) => event.phase !== 'bridge');
  return { correct: count(counted, 'move-correct'), wrong: count(counted, 'move-wrong') };
}

function ratio(correct: number, wrong: number): number | null {
  return correct + wrong === 0 ? null : correct / (correct + wrong);
}

function duration(events: readonly StatEvent[]): number {
  if (events.length === 0) return 0;
  return (events[events.length - 1] as StatEvent).time - (events[0] as StatEvent).time;
}

/** Olayları denek + oturum sırasına göre denemelere böler; her ders başlangıcı yeni denemedir. */
function lessonAttempts(events: readonly StatEvent[]): Attempt[] {
  const attempts: Attempt[] = [];
  const open = new Map<string, Attempt>();
  for (const event of events) {
    if (event.mode !== 'learn') continue;
    const key = `${event.participant}\u0000${event.session}`;
    if (event.type === 'lesson-start' && event.lesson !== undefined) {
      const attempt = { participant: event.participant, cube: event.cube, lesson: event.lesson, events: [event] };
      attempts.push(attempt);
      open.set(key, attempt);
      continue;
    }
    open.get(key)?.events.push(event);
  }
  return attempts;
}

function verdictOf(completed: boolean, offered: number, fails: number, maxLevel: StatLevel): Verdict {
  if (completed) return 'öğrendi';
  if (offered > 0 || fails >= 3) return 'zorlandı';
  if (maxLevel !== 'together') return 'kısmen';
  return 'bitiremedi';
}

function summarizeLesson(attempts: readonly Attempt[]): LessonStats {
  const first = attempts[0] as Attempt;
  const last = attempts[attempts.length - 1] as Attempt;
  const all = attempts.flatMap((attempt) => attempt.events);
  const { correct, wrong } = moveCounts(all);
  const firstMoves = moveCounts(first.events);
  const lastMoves = moveCounts(last.events);
  const levels = all.map((event) => event.level).filter((level): level is StatLevel => level !== undefined);
  const maxLevel = LEVEL_ORDER[Math.max(0, ...levels.map((level) => LEVEL_ORDER.indexOf(level)))] as StatLevel;
  const completed = count(all, 'lesson-complete') > 0;
  const offeredTogether = count(all, 'offer-together');
  const auditFail = count(all, 'audit-fail');
  return {
    participant: first.participant,
    cube: first.cube,
    lesson: first.lesson,
    attempts: attempts.length,
    completed,
    durationMs: attempts.reduce((sum, attempt) => sum + duration(attempt.events), 0),
    correct,
    wrong,
    corrections: count(all, 'correction'),
    accuracy: ratio(correct, wrong),
    repeats: count(all, 'repeat'),
    hints: count(all, 'hint'),
    rescans: count(all, 'rescan'),
    auditPass: count(all, 'audit-pass'),
    auditFail,
    offeredTogether,
    maxLevel,
    verdict: verdictOf(completed, offeredTogether, auditFail, maxLevel),
    firstAccuracy: ratio(firstMoves.correct, firstMoves.wrong),
    lastAccuracy: ratio(lastMoves.correct, lastMoves.wrong),
    firstDurationMs: duration(first.events),
    lastDurationMs: duration(last.events),
  };
}

function summarizeSolves(events: readonly StatEvent[]): SolveStats[] {
  const byParticipant = new Map<string, StatEvent[]>();
  for (const event of events) {
    if (event.mode !== 'solve') continue;
    const list = byParticipant.get(event.participant) ?? [];
    list.push(event);
    byParticipant.set(event.participant, list);
  }
  return [...byParticipant.values()].map((list) => {
    const sessions = new Map<string, StatEvent[]>();
    for (const event of list) sessions.set(event.session, [...(sessions.get(event.session) ?? []), event]);
    const { correct, wrong } = moveCounts(list);
    const first = list[0] as StatEvent;
    return {
      participant: first.participant,
      cube: first.cube,
      attempts: count(list, 'solve-start'),
      completed: count(list, 'solve-complete'),
      durationMs: [...sessions.values()].reduce((sum, session) => sum + duration(session), 0),
      correct,
      wrong,
      accuracy: ratio(correct, wrong),
      repeats: count(list, 'repeat'),
      hints: count(list, 'hint'),
      rescans: count(list, 'rescan'),
    };
  });
}

/** Olaylardan denek ve ders başına özet çıkarır. Olaylar zaman sırasında olmalıdır. */
export function summarize(events: readonly StatEvent[]): Summary {
  const sorted = [...events].sort((a, b) => a.time - b.time);
  const groups = new Map<string, Attempt[]>();
  for (const attempt of lessonAttempts(sorted)) {
    const key = `${attempt.participant}\u0000${attempt.lesson}`;
    groups.set(key, [...(groups.get(key) ?? []), attempt]);
  }
  const lessons = [...groups.values()]
    .map(summarizeLesson)
    .sort((a, b) => a.participant.localeCompare(b.participant) || a.lesson - b.lesson);
  return { lessons, solves: summarizeSolves(sorted) };
}

function csvCell(value: unknown): string {
  const text = value === undefined || value === null ? '' : String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** Satırları CSV'ye çevirir (Excel ve LibreOffice açar). */
export function toCsv(header: readonly string[], rows: readonly (readonly unknown[])[]): string {
  return [header, ...rows].map((row) => row.map(csvCell).join(',')).join('\n') + '\n';
}

/** Ham olayları CSV'ye çevirir: her olay bir satır. */
export function eventsToCsv(events: readonly StatEvent[]): string {
  return toCsv(
    ['zaman', 'denek', 'oturum', 'mod', 'kup', 'olay', 'ders', 'duzey', 'hamle', 'asama'],
    events.map((event) => [
      new Date(event.time).toISOString(),
      event.participant,
      event.session,
      event.mode,
      event.cube,
      event.type,
      event.lesson,
      event.level,
      event.move,
      event.phase,
    ]),
  );
}

/** Rapor ve istatistik sayfası için Türkçe adlar. */
export const LEVEL_NAMES: Record<StatLevel, string> = {
  together: 'birlikte yap',
  hint: 'ipucuyla yap',
  alone: 'kendin yap',
};

export const LESSON_TITLES: Record<number, string> = {
  0: 'Küpü tanı',
  1: 'Hamleler',
  2: 'İlk artı',
  3: 'İlk kat',
  4: 'Orta kat',
  5: 'Son yüzde artı',
  6: 'Son katın kenarları',
  7: 'Son katın köşeleri ve bitiş',
};

/** 0.75 → "%75"; değer yoksa "—". */
export function percent(value: number | null): string {
  return value === null ? '—' : `%${Math.round(value * 100)}`;
}

/** Milisaniyeyi "3 dk 05 sn" biçiminde yazar. */
export function minutes(ms: number): string {
  const total = Math.round(ms / 1000);
  return `${Math.floor(total / 60)} dk ${String(total % 60).padStart(2, '0')} sn`;
}

/** Ders özeti satırları: CSV raporu ve istatistik sayfası aynı sütunları kullanır. */
export const LESSON_COLUMNS = [
  'denek', 'küp', 'ders', 'deneme', 'tamamladı', 'karar', 'en yüksek düzey', 'süre', 'doğru hamle', 'yanlış hamle',
  'doğruluk', 'ilk deneme doğruluk', 'son deneme doğruluk', 'ilk deneme süre', 'son deneme süre', 'düzeltme',
  'tekrar', 'ipucu', 'tarama tekrarı', 'denetim geçti', 'denetim kaldı', 'birlikte önerildi',
] as const;

export function lessonRow(stats: LessonStats): string[] {
  return [
    stats.participant, stats.cube, `${stats.lesson} ${LESSON_TITLES[stats.lesson] ?? ''}`.trim(), String(stats.attempts),
    stats.completed ? 'evet' : 'hayır', stats.verdict, LEVEL_NAMES[stats.maxLevel], minutes(stats.durationMs),
    String(stats.correct), String(stats.wrong), percent(stats.accuracy), percent(stats.firstAccuracy),
    percent(stats.lastAccuracy), minutes(stats.firstDurationMs), minutes(stats.lastDurationMs), String(stats.corrections),
    String(stats.repeats), String(stats.hints), String(stats.rescans), String(stats.auditPass), String(stats.auditFail),
    String(stats.offeredTogether),
  ];
}

export const SOLVE_COLUMNS = [
  'denek', 'küp', 'çözüm denemesi', 'tamamlanan', 'süre', 'doğru hamle', 'yanlış hamle', 'doğruluk', 'tekrar', 'ipucu',
  'tarama tekrarı',
] as const;

export function solveRow(stats: SolveStats): string[] {
  return [
    stats.participant, stats.cube, String(stats.attempts), String(stats.completed), minutes(stats.durationMs),
    String(stats.correct), String(stats.wrong), percent(stats.accuracy), String(stats.repeats), String(stats.hints),
    String(stats.rescans),
  ];
}
