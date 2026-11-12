import { describe, expect, it } from 'vitest';
import { seededRandom } from '../testing/seeded-random';
import { averageRgb, classifyStickers, colorDistance, rgbDistance, rgbToLab, type Rgb } from './colors';
import { FACES, SOLVED, type Face } from './facelets';
import { applyMoves } from './moves';
import { randomScramble } from './scramble';

// Kırmızı ile turuncu bilerek birbirine yakın seçildi.
const PALETTE: Record<Face, Rgb> = {
  U: [235, 235, 235],
  R: [190, 30, 35],
  F: [30, 160, 70],
  D: [220, 210, 40],
  L: [235, 105, 25],
  B: [25, 70, 170],
};

/** Küpün her yüzünü ayrı ışık altında ve gürültüyle "fotoğraflar". */
function photograph(facelets: string, random: () => number, gains: readonly number[]): Rgb[] {
  return [...facelets].map((letter, index): Rgb => {
    const gain = gains[Math.floor(index / 9)] ?? 1;
    const base = PALETTE[letter as Face];
    const channel = (value: number) => Math.max(0, Math.min(255, value * gain + (random() - 0.5) * 16));
    return [channel(base[0]), channel(base[1]), channel(base[2])];
  });
}

function truth(facelets: string): number[] {
  return [...facelets].map((letter) => FACES.indexOf(letter as Face));
}

/** Eşit sayı kısıtı olmadan: her kare en yakın merkeze. */
function nearestCenter(samples: readonly Rgb[]): number[] {
  const centers = [0, 1, 2, 3, 4, 5].map((face) => rgbToLab(samples[face * 9 + 4] as Rgb));
  return samples.map((sample) => {
    const distances = centers.map((center) => colorDistance(rgbToLab(sample), center));
    return distances.indexOf(Math.min(...distances));
  });
}

describe('rgbToLab', () => {
  it('beyaz, siyah ve kırmızıyı bilinen değerlere çevirir', () => {
    const white = rgbToLab([255, 255, 255]);
    expect(white[0]).toBeCloseTo(100, 1);
    expect(white[1]).toBeCloseTo(0, 1);
    expect(white[2]).toBeCloseTo(0, 1);
    expect(rgbToLab([0, 0, 0])[0]).toBeCloseTo(0, 5);
    const red = rgbToLab([255, 0, 0]);
    expect(red[0]).toBeCloseTo(53.24, 1);
    expect(red[1]).toBeCloseTo(80.09, 1);
    expect(red[2]).toBeCloseTo(67.2, 1);
  });
});

describe('renk yardımcıları', () => {
  it('aynı rengin uzaklığı sıfırdır, farklı renklerinki büyüktür', () => {
    expect(rgbDistance([10, 20, 30], [10, 20, 30])).toBe(0);
    expect(rgbDistance(PALETTE.U, PALETTE.B)).toBeGreaterThan(50);
  });

  it('averageRgb kanalların ortalamasını alır', () => {
    expect(
      averageRgb([
        [0, 100, 200],
        [100, 200, 0],
      ]),
    ).toEqual([50, 150, 100]);
  });
});

describe('classifyStickers', () => {
  it('54 örnek ister', () => {
    expect(() => classifyStickers([[0, 0, 0]])).toThrow('expected 54 samples, got 1');
  });

  it('çözülmüş küpü tanır', () => {
    const samples = photograph(SOLVED, seededRandom(1), [1, 1, 1, 1, 1, 1]);
    expect(classifyStickers(samples)).toEqual(truth(SOLVED));
  });

  it('her yüzü farklı ışıkta çekilmiş 50 karışık küpü hatasız ayırır', () => {
    const random = seededRandom(54);
    for (let i = 0; i < 50; i++) {
      const facelets = applyMoves(SOLVED, randomScramble(25, random));
      const gains = [0, 1, 2, 3, 4, 5].map(() => 0.55 + random() * 0.45);
      const labels = classifyStickers(photograph(facelets, random, gains));
      expect(labels, `küp ${i}`).toEqual(truth(facelets));
    }
  });

  it('her renge tam dokuz kare verir', () => {
    const random = seededRandom(7);
    const facelets = applyMoves(SOLVED, randomScramble(25, random));
    const labels = classifyStickers(photograph(facelets, random, [0.6, 1, 0.7, 0.9, 0.55, 1]));
    for (let color = 0; color < 6; color++) {
      expect(labels.filter((label) => label === color)).toHaveLength(9);
    }
  });

  it('eşit sayı kısıtı, en yakın merkez yönteminin karıştırdığı kareleri kurtarır', () => {
    const random = seededRandom(54);
    let nearestMistakes = 0;
    for (let i = 0; i < 50; i++) {
      const facelets = applyMoves(SOLVED, randomScramble(25, random));
      const gains = [0, 1, 2, 3, 4, 5].map(() => 0.55 + random() * 0.45);
      const samples = photograph(facelets, random, gains);
      const expected = truth(facelets);
      nearestMistakes += nearestCenter(samples).filter((label, index) => label !== expected[index]).length;
    }
    expect(nearestMistakes).toBeGreaterThan(0);
  });
});
