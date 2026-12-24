import { describe, expect, it } from 'vitest';
import { seededRandom } from '../testing/seeded-random';
import {
  averageRgb,
  classifyStickers,
  colorDistance,
  deltaE2000,
  labelCandidates,
  minCostAssignment,
  rgbDistance,
  rgbToLab,
  type Rgb,
} from './colors';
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

describe('deltaE2000', () => {
  it('Sharma ve diğ. (2005) başvuru çiftlerini verir', () => {
    expect(deltaE2000([50, 2.6772, -79.7751], [50, 0, -82.7485])).toBeCloseTo(2.0425, 3);
    expect(deltaE2000([50, -1.3802, -84.2814], [50, 0, -82.7485])).toBeCloseTo(1.0, 3);
    expect(deltaE2000([50, 2.5, 0], [73, 25, -18])).toBeCloseTo(27.1492, 3);
    expect(deltaE2000([2.0776, 0.0795, -1.135], [0.9033, -0.0636, -0.5514])).toBeCloseTo(0.9082, 3);
  });

  it('parlaklık ağırlığı küçülünce yalnızca parlaklığı farklı renkler yakınlaşır', () => {
    expect(deltaE2000([40, 30, 20], [70, 30, 20], 2)).toBeLessThan(deltaE2000([40, 30, 20], [70, 30, 20]));
  });
});

describe('minCostAssignment', () => {
  it('en ucuz bire bir eşlemeyi bulur', () => {
    const cost = [
      [4, 1, 3],
      [2, 0, 5],
      [3, 2, 2],
    ];
    // En ucuz: 0→1 (1), 1→0 (2), 2→2 (2) = 5
    expect(minCostAssignment(cost)).toEqual([1, 0, 2]);
  });
});

/** Her yüzü ayrı beyaz ayarıyla "fotoğraflar": kanallar yüz başına farklı kazanç alır. */
function photographTinted(facelets: string, random: () => number, tints: readonly Rgb[]): Rgb[] {
  return [...facelets].map((letter, index): Rgb => {
    const tint = tints[Math.floor(index / 9)] ?? [1, 1, 1];
    const base = PALETTE[letter as Face];
    const channel = (value: number, gain: number) => Math.max(0, Math.min(255, value * gain + (random() - 0.5) * 16));
    return [channel(base[0], tint[0]), channel(base[1], tint[1]), channel(base[2], tint[2])];
  });
}

describe('yüz başına beyaz ayarı', () => {
  it('her yüzü farklı renk sıcaklığında çekilmiş 50 karışık küpü ayırır', () => {
    const random = seededRandom(99);
    let mistakes = 0;
    for (let i = 0; i < 50; i++) {
      const facelets = applyMoves(SOLVED, randomScramble(25, random));
      const tints = [0, 1, 2, 3, 4, 5].map((): Rgb => {
        const level = 0.6 + random() * 0.4;
        return [level * (0.9 + random() * 0.2), level * (0.9 + random() * 0.2), level * (0.85 + random() * 0.3)];
      });
      const expected = truth(facelets);
      mistakes += classifyStickers(photographTinted(facelets, random, tints)).filter(
        (label, index) => label !== expected[index],
      ).length;
    }
    expect(mistakes).toBe(0);
  });
});

describe('labelCandidates', () => {
  it('ilk aday en olası etiketlemedir; takaslı adaylarda renk sayıları korunur', () => {
    const random = seededRandom(3);
    const facelets = applyMoves(SOLVED, randomScramble(25, random));
    const samples = photograph(facelets, random, [1, 0.8, 0.9, 1, 0.7, 0.85]);
    const candidates = labelCandidates(samples, 20);
    expect(candidates[0]).toEqual(classifyStickers(samples));
    expect(candidates).toHaveLength(20);
    for (const candidate of candidates) {
      for (let color = 0; color < 6; color++) expect(candidate.filter((label) => label === color)).toHaveLength(9);
    }
  });

  it('iki karenin rengi ortada kalınca doğru etiketleme adaylar arasında çıkar', () => {
    const random = seededRandom(5);
    const facelets = applyMoves(SOLVED, randomScramble(25, random));
    const samples = photograph(facelets, random, [1, 1, 1, 1, 1, 1]);
    const expected = truth(facelets);
    // Bir kırmızı ve bir turuncu kareyi ikisinin ortasına çek: hangisinin hangisi olduğu belirsizleşir.
    const red = expected.findIndex((label, index) => index % 9 !== 4 && label === FACES.indexOf('R'));
    const orange = expected.findIndex((label, index) => index % 9 !== 4 && label === FACES.indexOf('L'));
    const middle: Rgb = averageRgb([PALETTE.R, PALETTE.L]);
    samples[red] = [middle[0] + 4, middle[1] + 4, middle[2]];
    samples[orange] = [middle[0] - 4, middle[1] - 4, middle[2]];
    const candidates = labelCandidates(samples, 10);
    expect(candidates.some((candidate) => candidate.join() === expected.join())).toBe(true);
  });
});
