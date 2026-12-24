import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { rgbDistance, type Rgb } from '../cube/colors';
import { texturedCube } from '../profile/textured';
import { decodePng } from '../testing/png';
import { seededRandom } from '../testing/seeded-random';
import { readFace } from './read-face';
import { renderFace } from './render';

const DIR = join('photos', 'dokulu');

interface ExpectedFace {
  file: string;
  /** Yaklaşık yüz kutusu (480×640): [x0, y0, x1, y1]. */
  box: readonly [number, number, number, number];
  /** Beklenen malzeme rengi (dokuz hücrenin ortancası bu renge yakın olmalıdır). */
  expectedRgb: Rgb;
  /** Kabul edilen en büyük Lab renk uzaklığı. */
  maxDistance: number;
}

const FACES: readonly ExpectedFace[] = [
  { file: '1-beyaz-duz.png', box: [136, 234, 344, 446], expectedRgb: [253, 254, 245], maxDistance: 12 },
  { file: '2-sari-emoji.png', box: [82, 258, 348, 534], expectedRgb: [195, 185, 85], maxDistance: 30 },
  { file: '3-gri-zimpara.png', box: [96, 230, 376, 502], expectedRgb: [96, 97, 87], maxDistance: 20 },
  { file: '4-mavi-sunger.png', box: [98, 230, 340, 468], expectedRgb: [69, 162, 225], maxDistance: 15 },
  { file: '5-pembe-tuylu.png', box: [108, 254, 332, 466], expectedRgb: [234, 38, 125], maxDistance: 15 },
  { file: '6-yesil-sim.png', box: [120, 232, 342, 438], expectedRgb: [30, 130, 38], maxDistance: 25 },
];

function medianChannel(samples: readonly Rgb[], channel: 0 | 1 | 2): number {
  const values = samples.map((rgb) => rgb[channel]).sort((a, b) => a - b);
  return values[Math.floor(values.length / 2)] ?? 0;
}

function medianRgb(samples: readonly Rgb[]): Rgb {
  return [medianChannel(samples, 0), medianChannel(samples, 1), medianChannel(samples, 2)];
}

const hasPhotos = existsSync(DIR) && FACES.every((face) => existsSync(join(DIR, face.file)));

describe('dokulu küp fotoğrafları', () => {
  it.skipIf(!hasPhotos)('altı dokulu yüzün hepsinde ızgarayı bulur ve beklenen malzeme rengini okur', () => {
    for (const face of FACES) {
      const frame = decodePng(readFileSync(join(DIR, face.file)));
      const reading = readFace(frame, texturedCube.vision);
      expect(reading, `${face.file} bulunamadı`).not.toBeNull();
      if (!reading) continue;

      const [x0, y0, x1, y1] = face.box;
      const expectedCx = (x0 + x1) / 2;
      const expectedCy = (y0 + y1) / 2;
      const expectedSide = (x1 - x0 + (y1 - y0)) / 2;
      const actualCx = reading.center.x * frame.width;
      const actualCy = reading.center.y * frame.height;
      const actualSide = reading.size * Math.min(frame.width, frame.height);

      // Izgara merkezi ve boyutu gerçek yüz kutusuna yakın olmalıdır.
      expect(Math.hypot(actualCx - expectedCx, actualCy - expectedCy), `${face.file} merkez sapması`).toBeLessThan(20);
      expect(Math.abs(actualSide - expectedSide), `${face.file} kenar sapması`).toBeLessThan(25);

      // Dokuz hücrenin ortancası beklenen malzeme rengine yakın olmalıdır.
      const med = medianRgb(reading.samples);
      expect(rgbDistance(med, face.expectedRgb), `${face.file} renk=${med.join(',')}`).toBeLessThan(face.maxDistance);
    }
  });
});

describe('dokulu profil yedek bulucu', () => {
  it('küp yoksa ve gürültülü görüntüde null döner', () => {
    const empty = renderFace({ width: 640, height: 480, colors: [], center: { x: 320, y: 240 }, size: 0 });
    expect(readFace(empty, texturedCube.vision)).toBeNull();
    const noisy = renderFace({
      width: 640,
      height: 480,
      colors: [],
      center: { x: 320, y: 240 },
      size: 0,
      noise: 12,
      random: seededRandom(7),
    });
    expect(readFace(noisy, texturedCube.vision)).toBeNull();
  });

  it('iç çizgisiz tek renkli eğik yüzü dış kenarından bulur', () => {
    const pink: Rgb = [232, 40, 125];
    const frame = renderFace({
      width: 640,
      height: 480,
      colors: Array.from({ length: 9 }, () => pink),
      center: { x: 310, y: 250 },
      size: 210,
      angle: 18,
      gap: 0,
      body: pink,
      noise: 15,
      random: seededRandom(11),
    });
    const reading = readFace(frame, texturedCube.vision);
    expect(reading).not.toBeNull();
    expect(Math.abs((reading?.angle ?? 99) - 18)).toBeLessThan(4);
    expect(rgbDistance(medianRgb(reading?.samples ?? []), pink)).toBeLessThan(10);
  });
});
