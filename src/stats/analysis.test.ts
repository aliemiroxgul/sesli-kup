import { describe, expect, it } from 'vitest';
import { reportCsv } from '../analysis/report';
import { memoryStorage } from '../testing/memory-storage';
import { commandCounts, moveSteps, people, recognition, scanSteps, solveAttempts } from './analysis';
import { demoEvents, loadDemo, saveDemo } from './demo-data';
import { loadEvents } from './recorder';
import type { StatEvent, StatType } from './summary';

const at = (minute: number, type: StatType, detail: Partial<StatEvent> = {}): StatEvent => ({
  time: minute * 60_000, participant: 'A', session: 's1', mode: 'solve', cube: 'dokulu', type, ...detail,
});

describe('analiz', () => {
  it('duraklatmayı çözüm süresine katmaz', () => {
    const [attempt] = solveAttempts([
      at(0, 'session-start'), at(1, 'solve-start'), at(4, 'pause', { mode: 'assistant' }), at(24, 'resume', { mode: 'assistant' }),
      at(30, 'move-correct', { move: 'R' }), at(31, 'solve-complete'),
    ]);
    expect(attempt).toMatchObject({ durationMs: 10 * 60_000, completed: true, correct: 1 });
  });

  it('A kişisi 10, B kişisi 30 dakikada: kişileri ayrı ayrı ölçer', () => {
    const b = { participant: 'B', session: 's2' };
    const result = people([
      at(0, 'solve-start'), at(20, 'solve-complete'), at(30, 'solve-start'), at(40, 'solve-complete'),
      at(0, 'solve-start', b), at(30, 'solve-complete', b), at(31, 'solve-start', b), at(35, 'session-end', b), at(90, 'command', b),
    ]);
    expect(result.map((p) => [p.participant, p.firstMs, p.lastMs, p.completed, p.attempts])).toEqual([
      ['A', 1_200_000, 600_000, 2, 2],
      ['B', 1_800_000, 1_800_000, 1, 2],
    ]);
  });

  it('yanlış hamleyi istenen hamleye yazar, ilk hamlenin süresini ölçmez', () => {
    const steps = moveSteps([
      at(0, 'solve-start'), at(1, 'move-correct', { move: 'U' }), at(2, 'move-wrong', { move: 'R' }), at(4, 'move-correct', { move: "B'" }),
    ]);
    expect(steps.find((s) => s.label === 'Üst sıra')).toMatchObject({ count: 1, averageMs: null });
    expect(steps.find((s) => s.label === 'Kameraya bakan yüz')).toMatchObject({ count: 1, averageMs: 180_000, troubles: 1 });
  });

  it('tanıma doğruluğunu ve komutları sayar', () => {
    const events = [
      at(0, 'recognized', { ok: 45, total: 48, surfaces: [{ name: 'keçe', ok: 5, total: 8 }] }), at(1, 'rescan'),
      at(1, 'command', { command: 'ipucu', input: 'voice' }), at(1, 'command', { command: 'ipucu', input: 'touch' }),
      at(1, 'scan-face', { step: 2, ms: 4000 }), at(1, 'scan-hint', { step: 2 }),
    ];
    expect(recognition(events)).toMatchObject({ scan: { ratio: 45 / 48 }, calibration: { ratio: null }, firstTry: { ok: 1, total: 2 }, surfaces: [{ ratio: 5 / 8 }] });
    expect(commandCounts(events)).toEqual([{ command: 'ipucu', voice: 1, touch: 1 }]);
    expect(scanSteps(events)[1]).toEqual({ label: '2. yüzey', count: 1, averageMs: 4000, troubles: 1 });
  });
});

describe('demo verisi', () => {
  const now = Date.UTC(2026, 11, 24);

  it('gerçek kayıtlara karışmaz', () => {
    const storage = memoryStorage();
    saveDemo(now, storage);
    expect(loadEvents(storage)).toEqual([]);
    expect(loadDemo(storage).length).toBeGreaterThan(500);
  });

  it('kişilerin sonunda hızlandığı, yarım kalan denemeleri de olan geçmiş kayıtlar üretir', () => {
    const events = demoEvents(now);
    expect(Math.max(...events.map((e) => e.time))).toBeLessThan(now);
    const persons = people(events);
    expect(persons).toHaveLength(6);
    for (const p of persons) expect(p.lastMs!).toBeLessThan(p.firstMs!);
    expect(persons.some((p) => p.completed < p.attempts)).toBe(true);
  });

  it('CSV\'nin her veri satırında demo olduğu yazar', () => {
    const lines = reportCsv(demoEvents(now), 'demo').split('\r\n');
    expect(lines[0]).toContain('DEMO VERİSİ');
    const data = lines.slice(1).filter((line) => line.includes(';') && !line.startsWith('Veri türü'));
    expect(data.length).toBeGreaterThan(40);
    expect(data.every((line) => line.startsWith('DEMO;'))).toBe(true);
  });

  it('CSV Türkçe Excel biçimindedir ve formül içeren adı etkisizleştirir', () => {
    const csv = reportCsv([at(0, 'solve-start', { participant: '=1+1' }), at(1.5, 'solve-complete', { participant: '=1+1' })], 'gercek');
    expect(csv).toContain("GERÇEK;'=1+1;1;1;1;1,50;1,50");
  });
});
