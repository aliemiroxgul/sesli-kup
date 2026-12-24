import { describe, expect, it } from 'vitest';
import { seededRandom } from '../testing/seeded-random';
import type { Frame } from './frame';
import { measureTexture, textureDistance } from './texture';

/** Ortası (100, 100) olan, verilen parlaklık desenine sahip görüntü. */
function patch(value: (x: number, y: number) => number): Frame {
  const data = new Uint8ClampedArray(200 * 200 * 4);
  for (let y = 0; y < 200; y++) {
    for (let x = 0; x < 200; x++) data.set([value(x, y), value(x, y), value(x, y), 255], (y * 200 + x) * 4);
  }
  return { width: 200, height: 200, data };
}
const measure = (frame: Frame, pitch = 70) => measureTexture(frame, { x: 100, y: 100 }, { x: pitch, y: 0 }, { x: 0, y: pitch })!;

const random = seededRandom(3);
const grain = Array.from({ length: 200 * 200 }, () => random() - 0.5);
const rough = (light: number) => patch((x, y) => light * (120 + 90 * grain[y * 200 + x]!));

describe('measureTexture', () => {
  it('düz yüzeyi pürüzlüden, renk aynı olsa da ayırır', () => {
    expect(textureDistance(measure(patch(() => 120)), measure(rough(1)))).toBeGreaterThan(10);
  });

  it('ışık yarıya inince aynı dokuyu ölçer', () => {
    expect(textureDistance(measure(rough(1)), measure(rough(0.5)))).toBeLessThan(2);
  });

  it('oluklu mukavva gibi çizgili yüzeyi düz yüzeyden ayırır', () => {
    const ridged = patch((x) => 130 + 40 * Math.sin((x * 2 * Math.PI) / 9));
    expect(textureDistance(measure(ridged), measure(patch(() => 130)))).toBeGreaterThan(10);
  });

  it('parlak plastikteki ışık lekesini pürüz saymaz', () => {
    const shiny = patch((x, y) => (Math.hypot(x - 92, y - 95) < 9 ? 255 : 120));
    expect(textureDistance(measure(shiny), measure(patch(() => 120)))).toBeLessThan(6);
  });

  it('görüntüden taşan hücrede null döner', () => {
    expect(measureTexture(patch(() => 9), { x: 5, y: 5 }, { x: 70, y: 0 }, { x: 0, y: 70 })).toBeNull();
  });
});
