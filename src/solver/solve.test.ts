import { describe, expect, it } from 'vitest';
import { SOLVED } from '../cube/facelets';
import { applyMoves, parseMoves } from '../cube/moves';
import { randomScramble } from '../cube/scramble';
import { seededRandom } from '../testing/seeded-random';
import { solve } from './solve';

// `npm test` 50, `npm run test:slow` 1000 karışıklık dener.
// npm, çalışan betiğin adını npm_lifecycle_event değişkenine yazar.
const SCRAMBLE_COUNT = process.env.npm_lifecycle_event === 'test:slow' ? 1000 : 50;

describe('solve', () => {
  it('çözülmüş küp için boş liste döner', () => {
    expect(solve(SOLVED)).toEqual([]);
  });

  it('geçersiz küpte hata verir', () => {
    expect(() => solve(`R${SOLVED.slice(1)}`)).toThrow('invalid cube: counts');
  });

  it('tek hamlelik karışıklığı çözer', () => {
    const scrambled = applyMoves(SOLVED, parseMoves('R'));
    expect(applyMoves(scrambled, solve(scrambled))).toBe(SOLVED);
  });

  it(`rastgele ${SCRAMBLE_COUNT} karışıklığı F hamlesi olmadan en çok 25 hamlede çözer`, () => {
    const random = seededRandom(2026);
    for (let i = 0; i < SCRAMBLE_COUNT; i++) {
      const scrambled = applyMoves(SOLVED, randomScramble(25, random));
      const solution = solve(scrambled);
      expect(solution.length, `karışıklık ${i}`).toBeLessThanOrEqual(25);
      expect(solution.some((move) => move.face === 'F'), `karışıklık ${i}`).toBe(false);
      expect(applyMoves(scrambled, solution), `karışıklık ${i}`).toBe(SOLVED);
    }
  }, 300_000);
});
