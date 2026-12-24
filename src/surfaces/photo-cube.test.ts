import { describe, expect, it } from 'vitest';
import { classifyDetailed, type Rgb } from '../cube/colors';
import { FACES, SOLVED, type Face } from '../cube/facelets';
import { applyMoves } from '../cube/moves';
import { randomScramble } from '../cube/scramble';
import { texturedCube } from '../profile/textured';
import { hasPhotoCube, loadPhotoCube, photoFace } from '../testing/photo-cube';
import { seededRandom } from '../testing/seeded-random';
import { readFace } from '../vision/read-face';
import type { CellTexture } from '../vision/texture';

// Gerçek küpün fotoğraflarından kurulan karışık yüzler; ışık, uzaklık ve eğiklik rastgeledir.
describe.skipIf(!hasPhotoCube)('fotoğraftan kurulan karışık küp', () => {
  const sources = hasPhotoCube ? loadPhotoCube() : undefined!;

  function scan(random: () => number, gray: number, onDesk = false) {
    const cube = applyMoves(SOLVED, randomScramble(25, random));
    const samples: Rgb[] = [];
    const textures: CellTexture[] = [];
    const truth: number[] = [];
    let placed = 0;
    for (let face = 0; face < 6; face++) {
      const letters = cube.slice(face * 9, face * 9 + 9);
      const size = 235 + random() * 30;
      const power = 0.7 + random() * 0.4;
      const frame = photoFace(sources, letters, {
        random, gray, size, angle: random() * 14 - 7, light: [power * (0.95 + random() * 0.1), power, power * (0.95 + random() * 0.1)],
        ...(onDesk ? { background: sources.U } : {}),
      });
      const reading = readFace(frame, texturedCube.vision);
      if (!reading?.textures || Math.abs(reading.size * 480 - size) > 20) continue;
      placed++;
      samples.push(...reading.samples);
      textures.push(...reading.textures);
      truth.push(...[...letters].map((letter) => FACES.indexOf(letter as Face)));
    }
    return { samples, textures, truth, placed };
  }

  it('karışık yüzlerin ızgarasını gerçek masa zemininde bulur', () => {
    const random = seededRandom(11);
    const placed = scan(random, 0, true).placed + scan(random, 0, true).placed + scan(random, 0).placed;
    expect(placed).toBeGreaterThanOrEqual(17);
  }, 30_000);

  it('renk ayırt edici değilken dokuyla tanır; yalnız renk yetmez', () => {
    const random = seededRandom(12);
    let hybrid = 0;
    let colorOnly = 0;
    let total = 0;
    for (let i = 0; i < 6 && total < 108; i++) {
      const { samples, textures, truth, placed } = scan(random, 1);
      if (placed < 6) continue;
      total += 54;
      const right = (labels: number[]) => labels.filter((label, index) => label === truth[index]).length;
      hybrid += right(classifyDetailed(samples, { textures }).labels);
      colorOnly += right(classifyDetailed(samples).labels);
    }
    expect(total).toBe(108);
    expect(hybrid / total).toBeGreaterThan(0.94);
    expect(colorOnly / total).toBeLessThan(0.75);
  }, 30_000);
});
