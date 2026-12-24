import { describe, expect, it } from 'vitest';
import { parseMoves, type Move } from '../cube/moves';
import { tr } from '../guide/phrases.tr';
import { Demo } from './demo';

function setup(options: { scramble?: string; solution?: string; failSolve?: boolean } = {}) {
  const said: string[] = [];
  const solveCalls: string[] = [];
  let release: (moves: Move[]) => void = () => {};
  let fail: (error: Error) => void = () => {};
  const demo = new Demo({
    say: async (text) => {
      said.push(text);
    },
    solve: (facelets) => {
      solveCalls.push(facelets);
      return new Promise<Move[]>((resolve, reject) => {
        release = resolve;
        fail = reject;
      });
    },
    scramble: () => parseMoves(options.scramble ?? 'R U'),
  });
  const finishSolve = async () => {
    if (options.failSolve) fail(new Error('boom'));
    else release(parseMoves(options.solution ?? "U' R'"));
    await Promise.resolve();
    await Promise.resolve();
  };
  return { demo, said, solveCalls, finishSolve, last: () => said[said.length - 1] };
}

describe('Demo', () => {
  it('ilk dokunuşta tutuşu anlatır ve ilk karıştırma hamlesini söyler', async () => {
    const { demo, said, solveCalls } = setup();
    expect(demo.phase).toBe('idle');
    await demo.tap();
    expect(demo.phase).toBe('scramble');
    expect(said).toEqual([
      `${tr.hold} ${tr.scrambleIntro} ${tr.controls} Sağ katmanı yukarı çevir, sana bakan tarafı yukarı kalksın. Bir tık.`,
    ]);
    expect(solveCalls).toHaveLength(1);
  });

  it('tek dokunuş hamleyi tekrar söyler, çift dokunuş sıradakine geçer', async () => {
    const { demo, last } = setup();
    await demo.tap();
    await demo.tap();
    expect(last()).toBe('Sağ katmanı yukarı çevir, sana bakan tarafı yukarı kalksın. Bir tık.');
    await demo.doubleTap();
    expect(last()).toBe('Üst katmanı çevir, sana bakan kenarı sola gitsin. Bir tık.');
  });

  it('karıştırma bitince çözümü anlatmaya başlar', async () => {
    const { demo, last, finishSolve } = setup();
    await demo.tap();
    await finishSolve();
    await demo.doubleTap();
    await demo.doubleTap();
    expect(demo.phase).toBe('solve');
    expect(last()).toBe(`${tr.solveIntro(2)} Üst katmanı çevir, sana bakan kenarı sağa gitsin. Bir tık.`);
  });

  it('çözüm hazır değilse beklediğini söyler, hazır olunca devam eder', async () => {
    const { demo, said, finishSolve } = setup();
    await demo.tap();
    await demo.doubleTap();
    const pending = demo.doubleTap();
    await Promise.resolve();
    expect(demo.phase).toBe('thinking');
    expect(said[said.length - 1]).toBe(tr.wait);
    await finishSolve();
    await pending;
    expect(demo.phase).toBe('solve');
  });

  it('son çözüm hamlesinden sonra kutlar ve yeniden başlatılabilir', async () => {
    const { demo, last, finishSolve } = setup();
    await demo.tap();
    await finishSolve();
    await demo.doubleTap();
    await demo.doubleTap();
    await demo.doubleTap();
    await demo.doubleTap();
    expect(demo.phase).toBe('done');
    expect(last()).toBe(tr.done);
    await demo.tap();
    expect(demo.phase).toBe('scramble');
  });

  it('uzun basış hamle numarasını ve hamleyi söyler', async () => {
    const { demo, last } = setup();
    await demo.longPress();
    expect(last()).toBe(tr.idle);
    await demo.tap();
    await demo.doubleTap();
    await demo.longPress();
    expect(last()).toBe(`${tr.whereAmI(2, 2)} Üst katmanı çevir, sana bakan kenarı sola gitsin. Bir tık.`);
  });

  it('yarıyı geçince ve her beş hamlede ilerlemeyi söyler', async () => {
    const solution = "R U R' U' R U R' U' R U R' U'"; // 12 hamle
    const { demo, said, finishSolve } = setup({ scramble: 'R', solution });
    await demo.tap();
    await finishSolve();
    await demo.doubleTap(); // çözüm başlar, 1. hamle
    const notes: string[] = [];
    for (let i = 0; i < 11; i++) {
      await demo.doubleTap();
      notes.push(said[said.length - 1] ?? '');
    }
    expect(notes[4]).toBe(`${tr.remaining(7)} Üst katmanı çevir, sana bakan kenarı sola gitsin. Bir tık.`); // 5 hamle bitti
    expect(notes[5]).toBe(`${tr.halfway} Sağ katmanı aşağı çevir, sana bakan tarafı aşağı insin. Bir tık.`); // 6 hamle bitti
    expect(notes[9]).toBe(`${tr.remaining(2)} Sağ katmanı aşağı çevir, sana bakan tarafı aşağı insin. Bir tık.`); // 10 hamle bitti
    expect(notes[0]).toBe('Üst katmanı çevir, sana bakan kenarı sola gitsin. Bir tık.');
  });

  it('çözücü hata verirse başa döner', async () => {
    const { demo, last, finishSolve } = setup({ failSolve: true });
    await demo.tap();
    await finishSolve();
    await demo.doubleTap();
    await demo.doubleTap();
    expect(demo.phase).toBe('idle');
    expect(last()).toBe(tr.error);
  });
});
