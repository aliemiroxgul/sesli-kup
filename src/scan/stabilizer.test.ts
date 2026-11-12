import { describe, expect, it } from 'vitest';
import type { Rgb } from '../cube/colors';
import { rotateGrid } from '../cube/rotate';
import { facesMatch, FaceStabilizer } from './stabilizer';

const RED: Rgb = [190, 30, 35];
const BLUE: Rgb = [25, 70, 170];
const WHITE: Rgb = [235, 235, 235];
const FACE: Rgb[] = [RED, RED, BLUE, WHITE, RED, BLUE, WHITE, WHITE, BLUE];
const OTHER: Rgb[] = [BLUE, WHITE, RED, RED, BLUE, WHITE, RED, BLUE, WHITE];

function shifted(face: readonly Rgb[], amount: number): Rgb[] {
  return face.map((color): Rgb => [color[0] + amount, color[1] + amount, color[2] + amount]);
}

describe('FaceStabilizer', () => {
  it('yarım saniye aynı okunan yüzü kaydeder', () => {
    const stabilizer = new FaceStabilizer();
    expect(stabilizer.push(FACE, 0)).toBeNull();
    expect(stabilizer.push(FACE, 200)).toBeNull();
    expect(stabilizer.push(FACE, 400)).toBeNull();
    expect(stabilizer.push(FACE, 500)).toEqual(FACE);
  });

  it('okumaların ortalamasını döner', () => {
    const stabilizer = new FaceStabilizer();
    stabilizer.push(FACE, 0);
    const result = stabilizer.push(shifted(FACE, 4), 600);
    expect(result?.[0]).toEqual([192, 32, 37]);
  });

  it('yüz değişince süreyi baştan başlatır', () => {
    const stabilizer = new FaceStabilizer();
    stabilizer.push(FACE, 0);
    expect(stabilizer.push(OTHER, 400)).toBeNull();
    expect(stabilizer.push(OTHER, 800)).toBeNull();
    expect(stabilizer.push(OTHER, 900)).toEqual(OTHER);
  });

  it('reset bekleyen okumaları siler', () => {
    const stabilizer = new FaceStabilizer();
    stabilizer.push(FACE, 0);
    stabilizer.reset();
    expect(stabilizer.push(FACE, 600)).toBeNull();
  });

  it('kaydettikten sonra yeniden sayar', () => {
    const stabilizer = new FaceStabilizer({ stableMs: 300 });
    stabilizer.push(FACE, 0);
    expect(stabilizer.push(FACE, 300)).not.toBeNull();
    expect(stabilizer.push(FACE, 400)).toBeNull();
  });
});

describe('facesMatch', () => {
  it('aynı yüzü, dönük gösterilse de tanır', () => {
    expect(facesMatch(FACE, shifted(FACE, 3))).toBe(true);
    expect(facesMatch(FACE, rotateGrid(FACE, 1))).toBe(true);
    expect(facesMatch(FACE, rotateGrid(FACE, 2))).toBe(true);
  });

  it('farklı yüzü ayırır', () => {
    expect(facesMatch(FACE, OTHER)).toBe(false);
  });
});
