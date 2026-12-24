import { describe, expect, it } from 'vitest';
import { classifyStickers, type Rgb } from '../cube/colors';
import { SOLVED } from '../cube/facelets';
import { applyMoves, parseMoves } from '../cube/moves';
import { rotateCube } from '../cube/rotate';
import { recognizeScan } from './recognize';

const COLORS: Record<string, Rgb> = {
  U: [235, 235, 235],
  R: [190, 30, 35],
  F: [30, 160, 70],
  D: [220, 210, 40],
  L: [235, 105, 25],
  B: [25, 70, 170],
};

/** İstenen tutuşlarla tarar: üç kez yana, bir kez devir, yarım tur devir. */
function scanViews(start: string): Rgb[][] {
  let cube = start;
  const views: Rgb[][] = [];
  const look = () => views.push([...cube.slice(45, 54)].map((letter) => COLORS[letter] as Rgb));
  look();
  for (let i = 0; i < 3; i++) {
    cube = rotateCube(cube, 'y', 3);
    look();
  }
  cube = rotateCube(cube, 'x', 1);
  look();
  cube = rotateCube(cube, 'x', 2);
  look();
  return views;
}

describe('recognizeScan', () => {
  it('temiz taramayı ilk adayla tanır', () => {
    const cube = applyMoves(SOLVED, parseMoves("R U F' L2 D B'"));
    expect(recognizeScan(scanViews(cube))?.result.ok).toBe(true);
  });

  it('kırmızı ile turuncu kareler ortada kaldığında geçerli küpü yine bulur', () => {
    const cube = applyMoves(SOLVED, parseMoves("R U F' L2 D B' R2 U'"));
    const faces = scanViews(cube);
    // Turuncuya çok yakın kırmızı, kırmızıya çok yakın turuncu.
    const red = COLORS.R as Rgb;
    const orange = COLORS.L as Rgb;
    const blendRed: Rgb = [212, 70, 30];
    const blendOrange: Rgb = [213, 66, 31];
    let changedRed = false;
    let changedOrange = false;
    for (const face of faces) {
      face.forEach((color, index) => {
        if (index === 4) return;
        if (!changedRed && color === red) {
          face[index] = blendOrange;
          changedRed = true;
        } else if (!changedOrange && color === orange) {
          face[index] = blendRed;
          changedOrange = true;
        }
      });
    }
    const recognized = recognizeScan(faces);
    expect(recognized).not.toBeNull();
  });
});

// Dokulu yüzlerin elle işaretlenen dokuzar hücresi. Fotoğrafsız da çalışır.
const measured: Record<string, Rgb[]> = {
  U: [
    [254, 255, 236], [253, 253, 233], [249, 250, 227],
    [255, 255, 255], [255, 255, 255], [255, 255, 253],
    [255, 255, 255], [255, 255, 255], [255, 255, 255],
  ],
  D: [
    [186, 183, 27], [187, 176, 27], [181, 179, 26],
    [200, 204, 33], [213, 211, 64], [190, 189, 29],
    [201, 202, 35], [211, 210, 43], [198, 202, 33],
  ],
  L: [
    [63, 66, 54], [73, 71, 62], [64, 62, 53],
    [91, 93, 82], [105, 104, 94], [87, 88, 77],
    [108, 112, 102], [134, 138, 126], [111, 116, 104],
  ],
  B: [
    [55, 147, 209], [61, 154, 217], [60, 151, 213],
    [62, 163, 229], [73, 168, 233], [75, 166, 229],
    [68, 173, 240], [79, 178, 245], [83, 176, 240],
  ],
  R: [
    [224, 31, 114], [228, 36, 112], [228, 38, 114],
    [235, 37, 121], [240, 45, 127], [229, 34, 115],
    [247, 51, 138], [243, 45, 134], [239, 40, 125],
  ],
  F: [
    [27, 118, 36], [22, 120, 31], [22, 114, 26],
    [18, 111, 33], [43, 160, 50], [23, 115, 32],
    [27, 136, 42], [28, 131, 40], [47, 160, 55],
  ],
};

it.each([0.8, 1, 1.2])('dokulu küpte 54 kareyi gürültüyle ayırır (ışık ×%s)', (light) => {
  const views = scanViews(applyMoves(SOLVED, parseMoves("R U F' L2 D B' R2 U'")));
  const centers = views.map(face => face[4]);
  const expected = views.flat().map(color => centers.indexOf(color));
  const remaining = new Map(Object.entries(COLORS).map(([key, rgb]) => [rgb, [...measured[key]!]]));
  // Aynı gürültüyü her ışık düzeyinde tekrarla (kanal başına ±8).
  let seed = 42;
  function vary(value: number): number {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.max(0, Math.min(255, Math.round(value * light) + (seed % 17) - 8));
  }
  const faces = views.map(face => face.map((color): Rgb => {
    const [r, g, b] = remaining.get(color)!.pop()!;
    return [vary(r), vary(g), vary(b)];
  }));
  expect(classifyStickers(faces.flat())).toEqual(expected);
  expect(recognizeScan(faces)?.labels).toEqual(expected);
});
