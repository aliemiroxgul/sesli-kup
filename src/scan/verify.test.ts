import { describe, expect, it } from 'vitest';
import type { Rgb } from '../cube/colors';
import { SOLVED, type Face, type Facelets } from '../cube/facelets';
import { applyMove, applyMoves, parseMoves, type Move } from '../cube/moves';
import { buildPalette, cameraView, judgeMove, viewCost, type Palette } from './verify';

const PALETTE: Palette = {
  U: [235, 235, 235],
  R: [190, 30, 35],
  F: [30, 160, 70],
  D: [220, 210, 40],
  L: [235, 105, 25],
  B: [25, 70, 170],
};

const START = applyMoves(SOLVED, parseMoves("D2 B' R' B L' B U2 F D R2 L' U F2 B D' R U'"));

/** Kameranın o küpte göreceği renkler; biraz ışık farkıyla. */
function seen(facelets: Facelets, shift = 5): Rgb[] {
  return [...cameraView(facelets)].map((letter): Rgb => {
    const color = PALETTE[letter as Face];
    return [color[0] + shift, color[1] + shift, color[2] + shift];
  });
}

function move(notation: string): Move {
  const [parsed] = parseMoves(notation);
  if (!parsed) throw new Error('no move');
  return parsed;
}

describe('buildPalette', () => {
  it('her rengin örneklerinin ortalamasını yüz harfiyle verir', () => {
    const samples: Rgb[] = [
      [10, 10, 10],
      [30, 30, 30],
      [200, 0, 0],
    ];
    const palette = buildPalette(samples, [0, 0, 1], ['U', 'R'] as Face[]);
    expect(palette.U).toEqual([20, 20, 20]);
    expect(palette.R).toEqual([200, 0, 0]);
  });
});

describe('viewCost', () => {
  it('tutan görünüşte küçük, tutmayanda büyüktür', () => {
    expect(viewCost(seen(START), cameraView(START), PALETTE)).toBeLessThan(5);
    expect(viewCost(seen(START), cameraView(applyMove(START, move('B'))), PALETTE)).toBeGreaterThan(20);
  });
});

describe('judgeMove', () => {
  it('beklenen hamle yapılınca done der', () => {
    const after = applyMove(START, move('R'));
    expect(judgeMove(START, move('R'), seen(after), PALETTE)).toEqual({ kind: 'done' });
  });

  it('hamle yapılmadıysa waiting der', () => {
    expect(judgeMove(START, move('R'), seen(START), PALETTE)).toEqual({ kind: 'waiting' });
  });

  it('kameradan görülemeyen hamlede waiting der', () => {
    const after = applyMove(START, move('F'));
    expect(cameraView(after)).toBe(cameraView(START));
    expect(judgeMove(START, move('F'), seen(after), PALETTE)).toEqual({ kind: 'waiting' });
  });

  it('ters yöne çevrilen katmanı tanır', () => {
    const wrong = applyMove(START, move("R'"));
    expect(judgeMove(START, move('R'), seen(wrong), PALETTE)).toEqual({ kind: 'other', move: move("R'") });
  });

  it('başka katmanın çevrildiğini tanır', () => {
    const wrong = applyMove(START, move('U'));
    expect(judgeMove(START, move('R'), seen(wrong), PALETTE)).toEqual({ kind: 'other', move: move('U') });
  });

  it('hiçbir tek hamleyle açıklanamayan yüzde unknown der', () => {
    const far = applyMoves(START, parseMoves('U R2 D L B'));
    expect(judgeMove(START, move('R'), seen(far), PALETTE)).toEqual({ kind: 'unknown' });
  });

  it('ışık biraz değişse de kararı değiştirmez', () => {
    const after = applyMove(START, move('U2'));
    expect(judgeMove(START, move('U2'), seen(after, -12), PALETTE)).toEqual({ kind: 'done' });
  });
});
