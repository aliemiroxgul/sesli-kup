import { describe, expect, it } from 'vitest';
import type { Rgb } from '../cube/colors';
import type { FaceReading } from '../vision/read-face';
import type { CellTexture } from '../vision/texture';
import { Calibrator } from './calibrator';
import { DEFAULT_SURFACES, describeSurface, matchCenters, nameCells, nearestSurface } from './signature';

const FLAT: CellTexture = { laplacian: -4, sobel: -4 };
const FELT: CellTexture = { laplacian: -1.6, sobel: -1.4 };
const WHITE: Rgb = [240, 240, 238];

function reading(cells: { color: Rgb; texture: CellTexture }[], size = 0.5): FaceReading {
  return {
    samples: cells.map((c) => c.color), textures: cells.map((c) => c.texture),
    center: { x: 0.5, y: 0.5 }, size, angle: 0, brightness: 150, glare: 0,
    origin: { x: 0, y: 0 }, u: { x: 1, y: 0 }, v: { x: 0, y: 1 },
  };
}
const whole = (color: Rgb, texture: CellTexture) => reading(Array.from({ length: 9 }, () => ({ color, texture })));

/** Yüzeyi bir saniye gösterir ve "tamam" der. */
function show(calibrator: Calibrator, face: FaceReading, start: number, name?: string) {
  for (let t = 0; t <= 1000; t += 100) calibrator.push(face, start + t);
  return calibrator.capture(start + 1000, name);
}

describe('yüzey imzaları', () => {
  it('aynı renkte iki yüzeyi dokusundan ayırt eder', () => {
    const surfaces = [{ name: 'plastik', color: WHITE, texture: FLAT }, { name: 'keçe', color: WHITE, texture: FELT }];
    const names = nameCells([{ color: [215, 214, 210], texture: { laplacian: -1.8, sobel: -1.2 } }, { color: WHITE, texture: FLAT }], surfaces);
    expect(names).toEqual(['keçe', 'plastik']);
  });

  it('hiçbirine benzemeyen kareye ad uydurmaz', () => {
    expect(nameCells([{ color: [20, 20, 200], texture: FELT }], [{ name: 'keçe', color: WHITE, texture: FLAT }])).toEqual([undefined]);
  });

  it('bilinmeyen malzemeyi renk ve dokusuyla tarif eder', () => {
    expect(describeSurface({ color: [120, 40, 170], texture: FELT })).toBe('dokulu mor');
    expect(describeSurface({ color: [20, 20, 22], texture: { laplacian: -0.5, sobel: -0.4 } })).toBe('pürüzlü siyah');
  });

  it('projenin küpünü adıyla tanır, başka bir küpü o sanmaz', () => {
    const own = DEFAULT_SURFACES.map(({ color, texture }) => ({ color, texture }));
    expect(matchCenters([...own].reverse(), DEFAULT_SURFACES)?.map((s) => s.name)).toEqual([...DEFAULT_SURFACES].reverse().map((s) => s.name));
    const other = Array.from({ length: 6 }, (_, i) => ({ color: [10 + i * 8, 5, 60 + i] as Rgb, texture: FLAT }));
    expect(matchCenters(other, DEFAULT_SURFACES)).toBeUndefined();
  });
});

describe('Calibrator', () => {
  const faces = DEFAULT_SURFACES.map(({ color, texture }) => whole(color, texture));

  it('altı yüzeyi kaydeder ve ayrılmış okumalarla doğruluğu ölçer', () => {
    const calibrator = new Calibrator();
    faces.forEach((face, i) => expect(show(calibrator, face, i * 3000)).toMatchObject({ kind: 'saved', number: i + 1 }));
    expect(calibrator.complete).toBe(true);
    const report = calibrator.report();
    expect(report.surfaces.map((s) => s.name)).toEqual(DEFAULT_SURFACES.map((s) => s.name));
    expect(report.total).toBeGreaterThan(100);
    expect(report.correct).toBe(report.total);
    expect(report.confusable).toBeUndefined();
  });

  it('küp karışık olsa da ortadaki yüzeyi kaydeder', () => {
    const mixed = reading(Array.from({ length: 9 }, (_, i) => DEFAULT_SURFACES[i === 4 ? 2 : i % 2]!));
    const result = show(new Calibrator(), mixed, 0, 'şönil');
    expect(result).toMatchObject({ kind: 'saved', signature: { name: 'şönil' } });
    if (result.kind === 'saved') expect(nearestSurface(result.signature, DEFAULT_SURFACES)?.index).toBe(2);
  });

  it('küp görünmüyorsa kaydetmez ve nedenini söyler', () => {
    const calibrator = new Calibrator();
    expect(calibrator.capture(0)).toEqual({ kind: 'unseen', hint: 'lost' });
    expect(show(calibrator, { ...faces[0]!, size: 0.95 }, 0)).toEqual({ kind: 'unseen', hint: 'farther' });
  });

  it('aynı yüzey yeniden gösterilirse sorar, ısrar edilirse kaydeder', () => {
    const calibrator = new Calibrator();
    show(calibrator, faces[0]!, 0);
    expect(show(calibrator, faces[0]!, 3000)).toEqual({ kind: 'duplicate', of: 1 });
    expect(show(calibrator, faces[0]!, 6000)).toMatchObject({ kind: 'saved', number: 2 });
  });

  it('birbirine benzeyen yüzeyleri bildirir', () => {
    const calibrator = new Calibrator();
    const near = [...faces.slice(0, 5), whole([255, 250, 240], { laplacian: -3.3, sobel: -3.6 })];
    near.forEach((face, i) => show(calibrator, face, i * 3000));
    expect(calibrator.report().confusable).toEqual([1, 6]);
  });
});
