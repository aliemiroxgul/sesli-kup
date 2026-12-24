import { describe, expect, it } from 'vitest';
import type { Rgb } from '../cube/colors';
import { SOLVED, type Facelets } from '../cube/facelets';
import { applyMove, applyMoves, parseMoves } from '../cube/moves';
import type { Palette } from '../scan/verify';
import type { FaceReading } from '../vision/read-face';
import { blindMove, MoveWatcher } from './guided-moves';

const PALETTE: Palette = {
  U: [235, 235, 235],
  D: [235, 200, 40],
  R: [190, 40, 40],
  L: [230, 130, 30],
  F: [40, 150, 60],
  B: [40, 70, 180],
};

/** Kameranın gördüğü yüzün (B) renkleri. */
function view(cube: Facelets): Rgb[] {
  return [...cube.slice(45, 54)].map((letter) => PALETTE[letter as keyof Palette]);
}

const CUBE = applyMoves(SOLVED, parseMoves("R U F' L2 D"));
const R = parseMoves('R')[0]!;
const F = parseMoves('F')[0]!;

describe('guided-moves', () => {
  it('kameraya bakan yüzü değiştirmeyen hamle görülemez', () => {
    expect(blindMove(CUBE, F)).toBe(true);
    expect(blindMove(CUBE, R)).toBe(false);
  });

  it('yüz yeterince uzun aynı görünmeden karar verilmez', () => {
    let clock = 0;
    const watcher = new MoveWatcher(() => clock);
    const reading = { samples: view(CUBE) } as unknown as FaceReading;
    expect(watcher.settle(reading)).toBeNull();
    clock = 600;
    expect(watcher.settle(reading)).not.toBeNull();
    expect(watcher.settle(null)).toBeNull();
  });

  it('beklenen hamleyi, başka hamleyi ve açıklanamayan yüzü ayırt eder', () => {
    const watcher = new MoveWatcher(() => 0);
    expect(watcher.sees(view(CUBE), CUBE, PALETTE)).toBe(true);
    expect(watcher.judge(view(CUBE), CUBE, R, PALETTE)).toEqual({ kind: 'none' });
    expect(watcher.judge(view(applyMove(CUBE, R)), CUBE, R, PALETTE)).toEqual({ kind: 'done' });
    const other = watcher.judge(view(applyMove(CUBE, parseMoves("L'")[0]!)), CUBE, R, PALETTE);
    expect(other.kind).toBe('other');

    const noise: Rgb[] = Array.from({ length: 9 }, (_, i) => [i * 25, 255 - i * 20, (i * 70) % 255]);
    const events = Array.from({ length: 4 }, () => watcher.judge(noise, CUBE, R, PALETTE).kind);
    expect(events).toEqual(['none', 'none', 'none', 'lost']);
    watcher.forgive();
    expect(watcher.judge(noise, CUBE, R, PALETTE).kind).toBe('none');
  });
});
