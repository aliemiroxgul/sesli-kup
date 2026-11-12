import { describe, expect, it } from 'vitest';
import { rgbDistance, type Rgb } from '../cube/colors';
import { standardCube } from '../profile/standard';
import { seededRandom } from '../testing/seeded-random';
import { readFace } from './read-face';
import { renderFace, type Scene } from './render';

const WHITE: Rgb = [235, 235, 235];
const RED: Rgb = [190, 30, 35];
const GREEN: Rgb = [30, 160, 70];
const YELLOW: Rgb = [220, 210, 40];
const ORANGE: Rgb = [235, 105, 25];
const BLUE: Rgb = [25, 70, 170];
const COLORS: Rgb[] = [WHITE, RED, GREEN, YELLOW, ORANGE, BLUE, BLUE, WHITE, RED];

const settings = standardCube.vision;

function scene(overrides: Partial<Scene> = {}): Scene {
  return { width: 640, height: 480, colors: COLORS, center: { x: 320, y: 240 }, size: 240, ...overrides };
}

function expectColors(samples: readonly Rgb[], expected: readonly Rgb[], skip: readonly number[] = []) {
  expect(samples).toHaveLength(9);
  expected.forEach((color, index) => {
    if (skip.includes(index)) return;
    expect(rgbDistance(samples[index] ?? [0, 0, 0], color), `kare ${index}`).toBeLessThan(6);
  });
}

describe('readFace', () => {
  it('ortadaki düz yüzü okur ve ölçer', () => {
    const reading = readFace(renderFace(scene()), settings);
    expectColors(reading?.samples ?? [], COLORS);
    expect(reading?.center.x).toBeCloseTo(0.5, 1);
    expect(reading?.center.y).toBeCloseTo(0.5, 1);
    expect(reading?.size).toBeCloseTo(0.5, 1);
    expect(Math.abs(reading?.angle ?? 99)).toBeLessThan(2);
    expect(reading?.glare).toBe(0);
  });

  it('kenara kaymış küçük yüzün yerini ve boyunu ölçer', () => {
    const reading = readFace(renderFace(scene({ center: { x: 160, y: 330 }, size: 150 })), settings);
    expectColors(reading?.samples ?? [], COLORS);
    expect(reading?.center.x).toBeCloseTo(0.25, 1);
    expect(reading?.center.y).toBeCloseTo(0.69, 1);
    expect(reading?.size).toBeCloseTo(0.31, 1);
  });

  it('eğik yüzü okur ve eğikliği ölçer', () => {
    for (const angle of [12, -20]) {
      const reading = readFace(renderFace(scene({ angle })), settings);
      expectColors(reading?.samples ?? [], COLORS);
      expect(Math.abs((reading?.angle ?? 99) - angle), `açı ${angle}`).toBeLessThan(2);
    }
  });

  it('gürültülü görüntüde renkleri doğru okur', () => {
    const reading = readFace(renderFace(scene({ noise: 10, random: seededRandom(3) })), settings);
    expectColors(reading?.samples ?? [], COLORS);
  });

  it('bir karesi elle örtülmüş yüzü ızgara düzeninden tamamlar', () => {
    const reading = readFace(renderFace(scene({ covered: [6] })), settings);
    expectColors(reading?.samples ?? [], COLORS, [6]);
  });

  it('bir sırası örtülmüş yüzde ızgarayı çizgilerden bulur, açık kareleri doğru okur', () => {
    const reading = readFace(renderFace(scene({ covered: [6, 7, 8] })), settings);
    expectColors(reading?.samples ?? [], COLORS, [6, 7, 8]);
    expect(reading?.center.y).toBeCloseTo(0.5, 1);
  });

  it('küp yoksa null döner', () => {
    expect(readFace(renderFace(scene({ size: 0 })), settings)).toBeNull();
    const noisy = renderFace(scene({ size: 0, noise: 10, random: seededRandom(4) }));
    expect(readFace(noisy, settings)).toBeNull();
  });

  it('görüntüden taşan yüzü okumaz', () => {
    expect(readFace(renderFace(scene({ center: { x: 60, y: 240 } })), settings)).toBeNull();
  });

  it('karanlık yüzde düşük parlaklık ölçer', () => {
    const dim = COLORS.map((color): Rgb => [color[0] * 0.3, color[1] * 0.3, color[2] * 0.3]);
    const bright = readFace(renderFace(scene()), settings);
    const dark = readFace(renderFace(scene({ colors: dim, background: [60, 60, 70], body: [0, 0, 0] })), settings);
    expect(bright?.brightness).toBeGreaterThan(100);
    expect(dark?.brightness).toBeLessThan(40);
  });

  it('parlayan kareyi ölçer ama rengini yine doğru okur', () => {
    const reading = readFace(renderFace(scene({ shine: 4 })), settings);
    expect(reading?.glare).toBeGreaterThan(0.2);
    expectColors(reading?.samples ?? [], COLORS);
  });

  it('bembeyaz kareyi parlama saymaz', () => {
    const colors = COLORS.map((color, index): Rgb => (index === 0 ? [255, 255, 255] : color));
    expect(readFace(renderFace(scene({ colors })), settings)?.glare).toBe(0);
  });
});
