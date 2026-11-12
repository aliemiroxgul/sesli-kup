import { averageRgb, rgbDistance, type Rgb } from '../cube/colors';
import { rotateGrid } from '../cube/rotate';

export interface StabilizerOptions {
  /** Yüz bu süre boyunca aynı okunursa kaydedilir (milisaniye). */
  stableMs?: number;
  /** İki okuma arasındaki ortalama renk farkı bunu geçmezse aynı sayılır. */
  tolerance?: number;
}

function averageDistance(a: readonly Rgb[], b: readonly Rgb[]): number {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += rgbDistance(a[i] as Rgb, b[i] ?? [0, 0, 0]);
  return sum / Math.max(a.length, 1);
}

/** İki okuma aynı yüzün mü? Yüz dönük gösterilmiş olabilir; dört yön de denenir. */
export function facesMatch(a: readonly Rgb[], b: readonly Rgb[], tolerance = 12): boolean {
  return [0, 1, 2, 3].some((turns) => averageDistance(a, rotateGrid(b, turns)) < tolerance);
}

/** Art arda gelen okumalar yeterince uzun süre aynıysa yüzü kaydeder (taslak bölüm 6.3). */
export class FaceStabilizer {
  private readonly stableMs: number;
  private readonly tolerance: number;
  private readings: (readonly Rgb[])[] = [];
  private since = 0;

  constructor({ stableMs = 500, tolerance = 12 }: StabilizerOptions = {}) {
    this.stableMs = stableMs;
    this.tolerance = tolerance;
  }

  reset(): void {
    this.readings = [];
  }

  /** Yeni okumayı ekler. Yüz kararlıysa ortalama renkleri döner, değilse null. */
  push(samples: readonly Rgb[], now: number): Rgb[] | null {
    const first = this.readings[0];
    if (!first || averageDistance(first, samples) >= this.tolerance) {
      this.readings = [samples];
      this.since = now;
      return null;
    }
    this.readings.push(samples);
    if (now - this.since < this.stableMs) return null;

    const readings = this.readings;
    this.reset();
    return samples.map((_, cell) => averageRgb(readings.map((reading) => reading[cell] as Rgb)));
  }
}
