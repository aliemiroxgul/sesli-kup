import Cube from 'cubejs';
import { describe, expect, it } from 'vitest';
import { FACES, SOLVED } from './facelets';
import { applyMove, applyMoves, formatMoves, invertMoves, parseMoves } from './moves';

describe('parseMoves / formatMoves', () => {
  it('gösterimi hamle listesine çevirir', () => {
    expect(parseMoves("R U' F2")).toEqual([
      { face: 'R', turns: 1 },
      { face: 'U', turns: 3 },
      { face: 'F', turns: 2 },
    ]);
  });

  it('boş metin için boş liste döner', () => {
    expect(parseMoves('  ')).toEqual([]);
  });

  it('bilinmeyen hamlede hata verir', () => {
    expect(() => parseMoves('R X')).toThrow('unknown move: X');
    expect(() => parseMoves('R3')).toThrow('unknown move: R3');
  });

  it('formatMoves, parseMoves işlemini geri alır', () => {
    expect(formatMoves(parseMoves("R U' F2 D L' B2"))).toBe("R U' F2 D L' B2");
  });
});

describe('applyMove', () => {
  it('U hamlesi ön yüzün üst sırasını sola taşır', () => {
    const after = applyMove(SOLVED, { face: 'U', turns: 1 });
    expect(after.slice(36, 39)).toBe('FFF'); // sol yüzün üst sırası
    expect(after.slice(18, 21)).toBe('RRR'); // ön yüzün üst sırası
  });

  it('her yüzde dört çeyrek tur küpü başa döndürür', () => {
    for (const face of FACES) {
      let state = SOLVED;
      for (let i = 0; i < 4; i++) state = applyMove(state, { face, turns: 1 });
      expect(state, face).toBe(SOLVED);
    }
  });

  it('yarım tur iki çeyrek tura eşittir', () => {
    const twice = applyMoves(SOLVED, parseMoves('R R'));
    expect(applyMove(SOLVED, { face: 'R', turns: 2 })).toBe(twice);
  });

  it("altı kez R U R' U' küpü başa döndürür", () => {
    const sequence = parseMoves("R U R' U'");
    let state = SOLVED;
    for (let i = 0; i < 6; i++) state = applyMoves(state, sequence);
    expect(state).toBe(SOLVED);
  });

  it('her tekil hamlede cubejs ile aynı sonucu verir', () => {
    for (const face of FACES) {
      for (const suffix of ['', '2', "'"]) {
        const text = `${face}${suffix}`;
        expect(applyMoves(SOLVED, parseMoves(text)), text).toBe(new Cube().move(text).asString());
      }
    }
  });

  it('uzun bir dizide cubejs ile aynı sonucu verir', () => {
    const text = "D2 B' R' B L' B U2 F D R2 L' U F2 B D' R U' L2 F' D";
    expect(applyMoves(SOLVED, parseMoves(text))).toBe(new Cube().move(text).asString());
  });
});

describe('invertMoves', () => {
  it('diziyi geri alır', () => {
    const moves = parseMoves("R U' F2 D L' B2");
    const scrambled = applyMoves(SOLVED, moves);
    expect(scrambled).not.toBe(SOLVED);
    expect(applyMoves(scrambled, invertMoves(moves))).toBe(SOLVED);
  });
});
