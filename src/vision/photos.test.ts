import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { standardCube } from '../profile/standard';
import { decodePng } from '../testing/png';
import { readFace } from './read-face';

// Gerçek kamerayla çekilmiş fotoğraf seti (taslak bölüm 10). Deney sayfasında S tuşuyla
// kaydedilen görüntüler `photos/<grup>/` altına konur. Her değişiklikte, yüzün bulunduğu
// fotoğrafların oranı ölçülür. Bu test yalnızca ızgaranın bulunduğunu ölçer, renkleri değil.
const ROOT = 'photos';
const MIN_FOUND = 0.85;

const photos = existsSync(ROOT)
  ? readdirSync(ROOT, { recursive: true, encoding: 'utf8' })
      .filter((name) => name.endsWith('.png'))
      .map((name) => join(ROOT, name))
  : [];

describe('fotoğraf seti', () => {
  it.skipIf(photos.length === 0)(`gerçek fotoğrafların en az %${MIN_FOUND * 100} kadarında yüzü bulur`, () => {
    const missed = photos.filter((path) => readFace(decodePng(readFileSync(path)), standardCube.vision) === null);
    expect(1 - missed.length / photos.length, `bulunamayanlar: ${missed.join(', ')}`).toBeGreaterThanOrEqual(MIN_FOUND);
  });
});
