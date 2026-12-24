import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { colorNameOf, profileNamer } from '../guide/pieces';
import { standardCube } from '../profile/standard';
import { texturedCube } from '../profile/textured';
import { decodePng } from '../testing/png';
import { readFace, sampleFace } from './read-face';

// Gerçek kamerayla çekilmiş fotoğraf seti (taslak bölüm 10). Deney sayfasında S tuşuyla
// kaydedilen görüntüler `photos/<grup>/` altına konur. Her değişiklikte, yüzün bulunduğu
// fotoğrafların oranı ölçülür. Bu test yalnızca ızgaranın bulunduğunu ölçer, renkleri değil.
const ROOT = 'photos';
const MIN_FOUND = 0.85;

const photos = existsSync(ROOT)
  ? readdirSync(ROOT, { recursive: true, encoding: 'utf8' })
      .filter((name) => name.endsWith('.png') && name.split(/[\\/]/)[0] !== 'dokulu')
      .map((name) => join(ROOT, name))
  : [];

describe('fotoğraf seti', () => {
  it.skipIf(photos.length === 0)(`standart küp fotoğraflarının en az %${MIN_FOUND * 100} kadarında yüzü bulur`, () => {
    const missed = photos.filter((path) => readFace(decodePng(readFileSync(path)), standardCube.vision) === null);
    expect(1 - missed.length / photos.length, `bulunamayanlar: ${missed.join(', ')}`).toBeGreaterThanOrEqual(MIN_FOUND);
  });
});

// Elle ölçülen yüz kutuları. Izgara araması örnekleme sonucunu etkilemesin.
const boxes = [
  ['U', '1-beyaz-duz', 136, 234, 344, 446],
  ['D', '2-sari-emoji', 82, 258, 348, 534],
  ['L', '3-gri-zimpara', 96, 230, 376, 502],
  ['B', '4-mavi-sunger', 98, 230, 340, 468],
  ['R', '5-pembe-tuylu', 108, 254, 332, 466],
  ['F', '6-yesil-sim', 120, 232, 342, 438],
] as const;

it.skipIf(!existsSync('photos/dokulu'))('dokulu yüzlerin her hücresini doğru adlandırır', () => {
  for (const [letter, file, left, top, right, bottom] of boxes) {
    const frame = decodePng(readFileSync(`photos/dokulu/${file}.png`));
    const u = { x: (right - left) / 3, y: 0 };
    const v = { x: 0, y: (bottom - top) / 3 };
    const origin = { x: left + u.x / 2, y: top + v.y / 2 };
    const reading = sampleFace(frame, texturedCube.vision, { origin, u, v });
    expect(reading?.samples.map(rgb => colorNameOf(texturedCube, rgb)), file)
      .toEqual(Array(9).fill(profileNamer(texturedCube)(letter)));
    if (letter === 'U') expect(reading?.glare).toBe(0);
    if (letter === 'D') expect(Math.max(...reading!.samples.map(rgb => rgb[2]))).toBeLessThan(80);
  }
});
