import { describe, expect, it } from 'vitest';
import { seededRandom } from '../testing/seeded-random';
import { randomScramble } from './scramble';

describe('randomScramble', () => {
  it('istenen uzunlukta dizi üretir', () => {
    expect(randomScramble(20, seededRandom(1))).toHaveLength(20);
    expect(randomScramble(0, seededRandom(1))).toEqual([]);
  });

  it('aynı tohumla aynı diziyi üretir', () => {
    expect(randomScramble(20, seededRandom(7))).toEqual(randomScramble(20, seededRandom(7)));
  });

  it('aynı yüzü art arda çevirmez', () => {
    const moves = randomScramble(500, seededRandom(3));
    for (let i = 1; i < moves.length; i++) {
      expect(moves[i]?.face).not.toBe(moves[i - 1]?.face);
    }
  });

  it('karşı yüzden sonra ilk yüze geri dönmez', () => {
    const opposite: Record<string, string> = { U: 'D', D: 'U', R: 'L', L: 'R', F: 'B', B: 'F' };
    const moves = randomScramble(500, seededRandom(5));
    for (let i = 2; i < moves.length; i++) {
      const a = moves[i - 2]?.face ?? '';
      const b = moves[i - 1]?.face ?? '';
      const c = moves[i]?.face ?? '';
      expect(a === c && opposite[a] === b, `${a} ${b} ${c}`).toBe(false);
    }
  });
});
