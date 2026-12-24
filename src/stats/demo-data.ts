import { seededRandom } from '../testing/seeded-random';
import type { StatEvent, SurfaceScore } from './summary';

// Jüri sunumu için örnek kayıtlar. Gerçek kayıtlardan ayrı bir anahtarda durur, onlarla hiç
// karışmaz ve panelde, CSV'de ve yazdırılan raporda "DEMO VERİSİ" diye işaretlenir.

const DEMO_KEY = 'sesli-kup-demo-olaylar';
const DAY = 86_400_000;

const SURFACES: readonly (readonly [string, number])[] = [
  ['düz beyaz', 0.99], ['emojili sarı', 0.95], ['tüylü pembe', 0.98],
  ['zımparalı gri', 0.97], ['simli yeşil', 0.94], ['süngerli mavi', 0.98],
];
/** İlk çözüm süresi ve ulaşılan süre (dakika), oturum sayısı. */
const PROFILES = [
  { name: 'Demo A', first: 19, settled: 8, sessions: 7 },
  { name: 'Demo B', first: 34, settled: 17, sessions: 6 },
  { name: 'Demo C', first: 26, settled: 11, sessions: 6 },
  { name: 'Demo D', first: 23, settled: 13, sessions: 5 },
  { name: 'Demo E', first: 38, settled: 21, sessions: 5 },
  { name: 'Demo F', first: 21, settled: 9, sessions: 7 },
];
/** Çözücü size bakan yüzü hiç çevirtmez (bkz. solver/solve.ts); demo da istemez. */
const LETTERS = ['U', 'U', 'R', 'R', 'L', 'L', 'D', 'B'];
/** Katmanın göreli zorluğu: arka yüz ve alt sıra dokunarak zor bulunur. */
const HARDNESS: Record<string, number> = { U: 0.8, R: 0.85, L: 1.05, D: 1.3, B: 1.6 };
/** Taramada her yüzeyin göreli süresi: küpü devirmek yana çevirmekten zordur. */
const SCAN_HARDNESS = [1.5, 0.8, 0.8, 0.85, 1.4, 1.7];
const HINTS = ['lost', 'closer', 'farther', 'left', 'right', 'level'];
const COMMANDS: readonly (readonly [string, number])[] = [
  ['tamam', 7], ['tekrar', 5], ['ipucu', 3.2], ['devam', 2.4], ['yavas', 0.7], ['hizli', 0.5], ['duraklat', 0.5], ['yuzey-oku', 0.8], ['yardim', 0.4],
];

/** `now` anından geriye üç haftalık, her çağrıda aynı örnek kayıt. */
export function demoEvents(now: number): StatEvent[] {
  const random = seededRandom(2026);
  const vary = (spread: number) => 1 + (random() * 2 - 1) * spread;
  const chance = (p: number) => random() < p;
  const events: StatEvent[] = [];

  PROFILES.forEach((person, index) => {
    for (let session = 0; session < person.sessions; session++) {
      const progress = 1 - Math.exp(-session / 1.8);
      const minutes = (person.first + (person.settled - person.first) * progress) * vary(session === 0 ? 0 : 0.12);
      // Zorlanma, ilk oturumdan son oturuma azalır.
      const struggle = 1 - 0.7 * progress;
      const day = Math.round(21 - ((session + 0.5) * 20) / person.sessions);
      let time = now - day * DAY - (3 + index) * 1_200_000;
      const id = `demo-${index}-${session}`;
      const add = (mode: StatEvent['mode'], type: StatEvent['type'], detail: Partial<StatEvent> = {}) =>
        events.push({ time: Math.round(time), participant: person.name, session: id, mode, cube: 'dokulu', type, ...detail });
      const command = (name: string) => add('assistant', 'command', { command: name, input: chance(0.88) ? 'voice' : 'touch' });

      add('assistant', 'session-start');
      if (session === 0) {
        time += 8000;
        command('yuzey-tanit');
        add('assistant', 'calibration-start');
        for (let step = 1; step <= 6; step++) {
          const ms = 14_000 * vary(0.4);
          time += ms;
          command('tamam');
          add('assistant', 'calibration-face', { step, ms: Math.round(ms) });
        }
        const total = 6 * 27;
        add('assistant', 'calibration-done', { ok: Math.round(total * (0.95 + random() * 0.045)), total });
      }
      time += 6000;
      command('basla');
      add('solve', 'solve-start');

      const budget = minutes * 60_000;
      if (chance(0.3 * struggle)) add('solve', 'rescan');
      SCAN_HARDNESS.forEach((hard, step) => {
        const ms = budget * 0.028 * hard * vary(0.35);
        const hints = Math.floor(3 * hard * struggle * random());
        for (let k = 0; k < hints; k++) add('solve', 'scan-hint', { step: step + 1, hint: HINTS[Math.floor(random() * HINTS.length)] as string });
        time += ms;
        add('solve', 'scan-face', { step: step + 1, ms: Math.round(ms) });
      });
      const surfaces: SurfaceScore[] = SURFACES.map(([name, accuracy]) => ({
        name, total: 8, ok: 8 - Array.from({ length: 8 }).filter(() => !chance(accuracy)).length,
      }));
      add('solve', 'recognized', { ok: surfaces.reduce((sum, s) => sum + s.ok, 0), total: 48, surfaces });

      const count = 18 + Math.floor(random() * 5);
      const moves = Array.from({ length: count }, () => LETTERS[Math.floor(random() * LETTERS.length)] as string);
      const weight = moves.reduce((sum, letter) => sum + (HARDNESS[letter] as number), 0);
      // İki çözüm yarım bırakılır: her deneme başarıyla bitmez.
      const stopAt = (index === 4 && session === 1) || (index === 1 && session === 2) ? Math.floor(count * 0.6) : count;
      moves.slice(0, stopAt).forEach((letter) => {
        const hard = HARDNESS[letter] as number;
        const ms = ((budget * 0.8 * hard) / weight) * vary(0.45);
        time += ms / 2;
        for (const [name, share] of COMMANDS) {
          if (!chance((share / count) * (name === 'tamam' ? 1 : struggle + 0.15))) continue;
          command(name);
          if (name === 'ipucu') add('solve', 'hint');
          if (name === 'tekrar') add('solve', 'repeat');
          if (name === 'duraklat') {
            add('assistant', 'pause');
            time += 40_000;
            add('assistant', 'resume');
          }
        }
        if (chance(0.13 * hard * struggle)) add('solve', 'move-wrong', { move: letter });
        time += ms / 2;
        add('solve', 'move-correct', { move: chance(0.5) ? letter : `${letter}'` });
      });
      if (stopAt === count) add('solve', 'solve-complete');
      time += 5000;
      command('bitir');
      add('assistant', 'session-end');
    }
  });
  return events.sort((a, b) => a.time - b.time);
}

export function saveDemo(now = Date.now(), storage: Storage = localStorage): void {
  storage.setItem(DEMO_KEY, JSON.stringify(demoEvents(now)));
}

export function loadDemo(storage?: Storage): StatEvent[] {
  try {
    const parsed: unknown = JSON.parse((storage ?? localStorage).getItem(DEMO_KEY) ?? '[]');
    return Array.isArray(parsed) ? (parsed as StatEvent[]) : [];
  } catch {
    return [];
  }
}

export function clearDemo(storage?: Storage): void {
  try {
    (storage ?? localStorage).removeItem(DEMO_KEY);
  } catch {
    // Silinemezse demo kalır; gerçek kayıtlara etkisi yoktur.
  }
}
