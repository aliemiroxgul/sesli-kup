import type { StatEvent, SurfaceScore } from './summary';

// Analiz panelinin (/analiz) hesapları. Yalnızca olay listesine bakar; ekran ve depo bilmez.

/** Bir küp çözme denemesi. Süre, duraklatmalar çıkarılmış süredir. */
export interface Attempt {
  participant: string;
  session: string;
  start: number;
  durationMs: number;
  completed: boolean;
  correct: number;
  wrong: number;
  hints: number;
  repeats: number;
  rescans: number;
}

export interface Person {
  participant: string;
  sessions: number;
  attempts: number;
  completed: number;
  firstMs: number | null;
  lastMs: number | null;
  bestMs: number | null;
  averageMs: number | null;
  wrong: number;
  hints: number;
  lastSeen: number;
}

export interface StepStat {
  label: string;
  /** Adımın kaç kez yapıldığı. */
  count: number;
  averageMs: number | null;
  /** Yüzeyde yönlendirme, hamlede yanlış hamle sayısı. */
  troubles: number;
}

const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);
const average = (values: readonly number[]) => (values.length === 0 ? null : sum(values) / values.length);

function byTime(events: readonly StatEvent[]): StatEvent[] {
  return [...events].sort((a, b) => a.time - b.time);
}

/** Olayları oturumlara böler; her oturum kendi içinde zaman sırasındadır. */
function sessionsOf(events: readonly StatEvent[]): StatEvent[][] {
  const sessions = new Map<string, StatEvent[]>();
  for (const event of byTime(events)) {
    const key = `${event.participant}\u0000${event.session}`;
    const list = sessions.get(key);
    if (list) list.push(event);
    else sessions.set(key, [event]);
  }
  return [...sessions.values()];
}

/** Oturumun başından `event` anına kadar geçen, duraklatmaların sayılmadığı süre. */
function activeClock(session: readonly StatEvent[]): (event: StatEvent) => number {
  const clock = new Map<StatEvent, number>();
  let active = 0;
  let previous = session[0]?.time ?? 0;
  let paused = false;
  for (const event of session) {
    if (!paused) active += event.time - previous;
    previous = event.time;
    if (event.type === 'pause') paused = true;
    else if (event.type === 'resume') paused = false;
    clock.set(event, active);
  }
  return (event) => clock.get(event) ?? 0;
}

/** Bütün çözme denemeleri, başlama sırasıyla. */
export function solveAttempts(events: readonly StatEvent[]): Attempt[] {
  const attempts: Attempt[] = [];
  for (const session of sessionsOf(events)) {
    const clock = activeClock(session);
    let open: { attempt: Attempt; from: number } | undefined;
    for (const event of session) {
      if (event.type === 'solve-start') {
        const attempt: Attempt = {
          participant: event.participant, session: event.session, start: event.time,
          durationMs: 0, completed: false, correct: 0, wrong: 0, hints: 0, repeats: 0, rescans: 0,
        };
        attempts.push(attempt);
        open = { attempt, from: clock(event) };
        continue;
      }
      if (!open) continue;
      const { attempt, from } = open;
      attempt.durationMs = clock(event) - from;
      if (event.type === 'move-correct') attempt.correct++;
      else if (event.type === 'move-wrong') attempt.wrong++;
      else if (event.type === 'hint') attempt.hints++;
      else if (event.type === 'repeat') attempt.repeats++;
      else if (event.type === 'rescan') attempt.rescans++;
      else if (event.type === 'solve-complete') {
        attempt.completed = true;
        open = undefined;
      } else if (event.type === 'session-end') open = undefined;
    }
  }
  return attempts.sort((a, b) => a.start - b.start);
}

/** Kişi başına özet, ada göre sıralı. */
export function people(events: readonly StatEvent[]): Person[] {
  const attempts = solveAttempts(events);
  const names = [...new Set(events.map((event) => event.participant))];
  return names
    .map((participant) => {
      const own = events.filter((event) => event.participant === participant);
      const tries = attempts.filter((attempt) => attempt.participant === participant);
      const times = tries.filter((attempt) => attempt.completed).map((attempt) => attempt.durationMs);
      return {
        participant,
        sessions: new Set(own.map((event) => event.session)).size,
        attempts: tries.length,
        completed: times.length,
        firstMs: times[0] ?? null,
        lastMs: times[times.length - 1] ?? null,
        bestMs: times.length > 0 ? Math.min(...times) : null,
        averageMs: average(times),
        wrong: sum(tries.map((attempt) => attempt.wrong)),
        hints: sum(tries.map((attempt) => attempt.hints)),
        lastSeen: Math.max(...own.map((event) => event.time)),
      };
    })
    .sort((a, b) => a.participant.localeCompare(b.participant, 'tr'));
}

/** Taramadaki altı yüzeyin her birinde geçen süre ve gereken yönlendirme sayısı. */
export function scanSteps(events: readonly StatEvent[]): StepStat[] {
  return [1, 2, 3, 4, 5, 6].map((step) => {
    const faces = events.filter((event) => event.type === 'scan-face' && event.step === step);
    return {
      label: `${step}. yüzey`,
      count: faces.length,
      averageMs: average(faces.map((event) => event.ms ?? 0)),
      troubles: events.filter((event) => event.type === 'scan-hint' && event.step === step).length,
    };
  });
}

const LAYERS: readonly (readonly [string, string])[] = [
  ['U', 'Üst sıra'], ['D', 'Alt sıra'], ['R', 'Sağ sıra'], ['L', 'Sol sıra'], ['F', 'Size bakan yüz'], ['B', 'Kameraya bakan yüz'],
];

/** Çözümde istenen hamlelerin katmanına göre süre ve yanlış sayısı. Yanlış, istenen hamleye yazılır. */
export function moveSteps(events: readonly StatEvent[]): StepStat[] {
  const stats = new Map(LAYERS.map(([letter]) => [letter, { times: [] as number[], wrong: 0 }]));
  for (const session of sessionsOf(events.filter((event) => event.mode !== 'learn'))) {
    const clock = activeClock(session);
    let from: number | undefined;
    let wrong = 0;
    for (const event of session) {
      if (event.type === 'recognized' || event.type === 'solve-start') {
        from = undefined;
        wrong = 0;
      } else if (event.type === 'move-wrong') wrong++;
      else if (event.type === 'move-correct') {
        const stat = stats.get(event.move?.charAt(0) ?? '');
        if (stat) {
          // İlk hamlenin süresi tutuşa dönüşü de içerir; ölçüye katılmaz.
          if (from !== undefined) stat.times.push(clock(event) - from);
          stat.wrong += wrong;
        }
        wrong = 0;
        from = clock(event);
      }
    }
  }
  return LAYERS.map(([letter, label]) => {
    const { times, wrong } = stats.get(letter)!;
    const count = events.filter((e) => e.mode !== 'learn' && e.type === 'move-correct' && e.move?.startsWith(letter)).length;
    return { label, count, averageMs: average(times), troubles: wrong };
  });
}

export interface Accuracy {
  ok: number;
  total: number;
  /** 0–1; ölçüm yoksa null. */
  ratio: number | null;
}

function accuracy(ok: number, total: number): Accuracy {
  return { ok, total, ratio: total === 0 ? null : ok / total };
}

function accuracyOf(events: readonly StatEvent[], type: StatEvent['type']): Accuracy {
  const own = events.filter((event) => event.type === type);
  return accuracy(sum(own.map((event) => event.ok ?? 0)), sum(own.map((event) => event.total ?? 0)));
}

export interface Recognition {
  /** Çözüm taramalarında tek tek karelerin doğru tanınma oranı. */
  scan: Accuracy;
  /** Tanıtmada, imzaya girmeyen okumaların doğru tanınma oranı. */
  calibration: Accuracy;
  /** İlk taramada geçerli bir küp okunan denemelerin oranı. */
  firstTry: Accuracy;
  surfaces: (SurfaceScore & { ratio: number })[];
}

export function recognition(events: readonly StatEvent[]): Recognition {
  const surfaces = new Map<string, SurfaceScore>();
  for (const event of events) {
    for (const { name, ok, total } of event.surfaces ?? []) {
      const known = surfaces.get(name) ?? { name, ok: 0, total: 0 };
      surfaces.set(name, { name, ok: known.ok + ok, total: known.total + total });
    }
  }
  const recognized = events.filter((event) => event.type === 'recognized').length;
  const rescans = events.filter((event) => event.type === 'rescan' && event.mode === 'solve').length;
  return {
    scan: accuracyOf(events, 'recognized'),
    calibration: accuracyOf(events, 'calibration-done'),
    firstTry: accuracy(recognized, recognized + rescans),
    surfaces: [...surfaces.values()].filter((s) => s.total > 0).map((s) => ({ ...s, ratio: s.ok / s.total })),
  };
}

export interface CommandCount {
  command: string;
  voice: number;
  touch: number;
}

/** Komutların kaç kez, sesle ya da dokunarak verildiği; çoktan aza. */
export function commandCounts(events: readonly StatEvent[]): CommandCount[] {
  const counts = new Map<string, CommandCount>();
  for (const event of events) {
    if (event.type !== 'command' || !event.command) continue;
    const entry = counts.get(event.command) ?? { command: event.command, voice: 0, touch: 0 };
    entry[event.input === 'touch' ? 'touch' : 'voice']++;
    counts.set(event.command, entry);
  }
  return [...counts.values()].sort((a, b) => b.voice + b.touch - a.voice - a.touch);
}
