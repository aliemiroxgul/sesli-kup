import { describe, expect, it } from 'vitest';
import type { StatEvent } from './summary';
import { eventsToCsv, LESSON_TITLES, summarize } from './summary';

let clock = 0;
function event(type: StatEvent['type'], detail: Partial<StatEvent> = {}): StatEvent {
  clock += 1000;
  return { time: clock, participant: 'D01', session: 's1', mode: 'learn', cube: 'dokulu', type, ...detail };
}

describe('summarize, öğren modu', () => {
  it('dersi kendin yap düzeyinde geçen denek öğrendi sayılır', () => {
    clock = 0;
    const events = [
      event('lesson-start', { lesson: 2, level: 'together' }),
      event('move-correct', { lesson: 2, move: 'R', phase: 'lesson' }),
      event('move-wrong', { lesson: 2, move: 'U', phase: 'lesson' }),
      event('correction', { lesson: 2 }),
      event('move-correct', { lesson: 2, move: 'F', phase: 'lesson' }),
      event('move-correct', { lesson: 2, move: 'F', phase: 'scramble' }),
      event('audit-pass', { lesson: 2, level: 'together' }),
      event('level-up', { lesson: 2, level: 'hint' }),
      event('hint', { lesson: 2, level: 'hint' }),
      event('repeat', { lesson: 2 }),
      event('audit-pass', { lesson: 2, level: 'hint' }),
      event('level-up', { lesson: 2, level: 'alone' }),
      event('audit-fail', { lesson: 2, level: 'alone' }),
      event('audit-pass', { lesson: 2, level: 'alone' }),
      event('lesson-complete', { lesson: 2, level: 'alone' }),
    ];
    const [lesson] = summarize(events).lessons;
    expect(lesson).toMatchObject({
      participant: 'D01',
      lesson: 2,
      attempts: 1,
      completed: true,
      correct: 3,
      wrong: 1,
      corrections: 1,
      accuracy: 0.75,
      hints: 1,
      repeats: 1,
      auditPass: 3,
      auditFail: 1,
      maxLevel: 'alone',
      verdict: 'öğrendi',
      durationMs: 14_000,
    });
  });

  it('üç kez kalıp birlikte yapma önerilen denek zorlandı sayılır', () => {
    clock = 0;
    const events = [
      event('lesson-start', { lesson: 3, level: 'together' }),
      event('audit-pass', { lesson: 3, level: 'together' }),
      event('level-up', { lesson: 3, level: 'hint' }),
      event('audit-fail', { lesson: 3 }),
      event('audit-fail', { lesson: 3 }),
      event('audit-fail', { lesson: 3 }),
      event('offer-together', { lesson: 3 }),
    ];
    expect(summarize(events).lessons[0]).toMatchObject({ completed: false, offeredTogether: 1, verdict: 'zorlandı' });
  });

  it('ipucu düzeyine çıkıp bitirmeyen kısmen, hiç ilerlemeyen bitiremedi sayılır', () => {
    clock = 0;
    const partial = [
      event('lesson-start', { lesson: 4, level: 'together' }),
      event('level-up', { lesson: 4, level: 'hint' }),
    ];
    const none = [event('lesson-start', { lesson: 5, level: 'together' }, ), event('move-correct', { lesson: 5, phase: 'lesson' })];
    const lessons = summarize([...partial, ...none]).lessons;
    expect(lessons.map((lesson) => lesson.verdict)).toEqual(['kısmen', 'bitiremedi']);
  });

  it('aynı dersin denemelerini birleştirir ve ilk ile son denemeyi karşılaştırır', () => {
    clock = 0;
    const events = [
      event('lesson-start', { lesson: 1 }),
      event('move-wrong', { lesson: 1, phase: 'lesson' }),
      event('move-correct', { lesson: 1, phase: 'lesson' }),
      event('lesson-start', { lesson: 1, session: 's2' }),
      event('move-correct', { lesson: 1, phase: 'lesson', session: 's2' }),
      event('move-correct', { lesson: 1, phase: 'lesson', session: 's2' }),
      event('lesson-complete', { lesson: 1, session: 's2' }),
    ];
    const [lesson] = summarize(events).lessons;
    expect(lesson).toMatchObject({ attempts: 2, completed: true, firstAccuracy: 0.5, lastAccuracy: 1 });
    expect(lesson?.firstDurationMs).toBe(2000);
    expect(lesson?.lastDurationMs).toBe(3000);
  });

  it('köprü hamlelerini ders doğruluğuna katmaz', () => {
    clock = 0;
    const events = [
      event('lesson-start', { lesson: 2 }),
      event('move-correct', { lesson: 2, phase: 'lesson' }),
      event('move-wrong', { lesson: 2, phase: 'bridge' }),
    ];
    expect(summarize(events).lessons[0]).toMatchObject({ correct: 1, wrong: 0, accuracy: 1 });
  });

  it('denekleri ayrı tutar', () => {
    clock = 0;
    const events = [event('lesson-start', { lesson: 0 }), event('lesson-start', { lesson: 0, participant: 'D02' })];
    expect(summarize(events).lessons.map((lesson) => lesson.participant)).toEqual(['D01', 'D02']);
  });
});

describe('summarize, çöz modu', () => {
  it('çözüm oturumlarını sayar', () => {
    clock = 0;
    const solve = { mode: 'solve' as const };
    const events = [
      event('solve-start', solve),
      event('rescan', solve),
      event('move-correct', solve),
      event('move-wrong', solve),
      event('move-correct', solve),
      event('repeat', solve),
      event('solve-complete', solve),
      event('solve-start', { ...solve, session: 's2' }),
    ];
    expect(summarize(events).solves[0]).toMatchObject({
      participant: 'D01',
      attempts: 2,
      completed: 1,
      correct: 2,
      wrong: 1,
      rescans: 1,
      repeats: 1,
    });
  });
});

describe('eventsToCsv', () => {
  it('her olayı bir satır yazar, virgül içeren alanı tırnaklar', () => {
    const csv = eventsToCsv([
      { time: 0, participant: 'D,1', session: 's', mode: 'learn', cube: 'dokulu', type: 'lesson-start', lesson: 2 },
    ]);
    const [header, row] = csv.trim().split('\n');
    expect(header).toBe('zaman,denek,oturum,mod,kup,olay,ders,duzey,hamle,asama');
    expect(row).toBe('1970-01-01T00:00:00.000Z,"D,1",s,learn,dokulu,lesson-start,2,,,');
  });
});

describe('LESSON_TITLES', () => {
  it('derslerin adlarıyla aynıdır (rapor betiği ders dosyasını içe aktaramaz)', async () => {
    const { LESSONS } = await import('../lessons/types');
    expect(Object.fromEntries(LESSONS.map((lesson) => [lesson.id, lesson.title]))).toEqual(LESSON_TITLES);
  });
});
