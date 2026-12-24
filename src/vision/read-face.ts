import type { Rgb } from '../cube/colors';
import type { VisionSettings } from '../profile/profile';
import type { Frame, Point } from './frame';
import { fitLattice, type Lattice } from './lattice';
import { checkWholeFace, findOuterFace } from './outer-face';
import { findBoundaries, findSquares } from './squares';
import { measureTexture, type CellTexture } from './texture';

/** Kameranın gördüğü yüz: dokuz renk örneği ve hizalama ölçümleri. */
export interface FaceReading {
  /** Dokuz karenin rengi; kameranın gördüğü gibi, satır satır. */
  samples: Rgb[];
  /** Aynı dokuz karenin dokusu; ölçülemediyse yoktur. */
  textures?: CellTexture[];
  /** Yüzün ortası; görüntünün enine ve boyuna oran (0–1). */
  center: Point;
  /** Yüzün kenarı; görüntünün kısa kenarına oran. */
  size: number;
  /** Saat yönünde eğiklik (derece, −45…45). */
  angle: number;
  /** Örneklerin ortalama parlaklığı (0–255). */
  brightness: number;
  /** En çok parlayan karede parlayan piksellerin oranı (0–1). */
  glare: number;
  /** Izgaranın görüntüdeki yeri (piksel): hücre ortası = origin + sütun·u + satır·v. */
  origin: Point;
  u: Point;
  v: Point;
}

function median(values: number[]): number {
  values.sort((a, b) => a - b);
  return values[Math.floor(values.length / 2)] ?? 0;
}

/**
 * Bir görüntüden küp yüzünü okur (taslak bölüm 7.2). Yüz bulunamazsa null döner.
 * Renk, her hücrenin orta bölgesinin ortanca değeridir; kenarlar ve parlamalar dışarıda kalır.
 */
export function readFace(frame: Frame, settings: VisionSettings): FaceReading | null {
  const mask = findBoundaries(frame, settings);
  const boundaries = { mask, width: frame.width, height: frame.height };
  const fitted = fitLattice(findSquares(frame, settings, mask), boundaries, settings.minSquares);
  const lattice = !settings.outerFaceFallback
    ? fitted
    : fitted
      ? checkWholeFace(frame, settings, fitted)
      : findOuterFace(frame, settings);
  return lattice ? sampleFace(frame, settings, lattice) : null;
}

/** Yeri bilinen ızgaranın dokuz hücresini okur. */
export function sampleFace(
  frame: Frame,
  settings: VisionSettings,
  lattice: Pick<Lattice, 'origin' | 'u' | 'v'>,
): FaceReading | null {
  const { origin, u, v } = lattice;
  const { width, height, data } = frame;

  const step = Math.min(Math.hypot(u.x, u.y), Math.hypot(v.x, v.y));
  const reach = Math.max(1, Math.round((settings.sampleFraction * step) / 2));
  const hole = Math.min(reach, (settings.sampleHole * step) / 2);
  const samples: Rgb[] = [];
  const textures: CellTexture[] = [];
  let glare = 0;

  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      const centerX = Math.round(origin.x + col * u.x + row * v.x);
      const centerY = Math.round(origin.y + col * u.y + row * v.y);
      if (centerX - reach < 0 || centerY - reach < 0 || centerX + reach >= width || centerY + reach >= height) {
        return null;
      }
      const texture = measureTexture(frame, { x: centerX, y: centerY }, u, v);
      if (texture) textures.push(texture);
      const reds: number[] = [];
      const greens: number[] = [];
      const blues: number[] = [];
      let shining = 0;
      for (let y = centerY - reach; y <= centerY + reach; y++) {
        for (let x = centerX - reach; x <= centerX + reach; x++) {
          if (hole > 0 && Math.abs(x - centerX) < hole && Math.abs(y - centerY) < hole) continue;
          const offset = (y * width + x) * 4;
          const red = data[offset] ?? 0;
          const green = data[offset + 1] ?? 0;
          const blue = data[offset + 2] ?? 0;
          reds.push(red);
          greens.push(green);
          blues.push(blue);
          if (Math.min(red, green, blue) >= settings.glareLevel) shining++;
        }
      }
      const pixels = reds.length;
      const sample: Rgb = [median(reds), median(greens), median(blues)];
      samples.push(sample);
      // Beyaz zemindeki doygun pikselleri parlama sayma.
      if (Math.min(...sample) < (settings.whiteLevel ?? settings.glareLevel)) glare = Math.max(glare, shining / pixels);
    }
  }

  const brightness =
    samples.reduce((sum, [red, green, blue]) => sum + 0.299 * red + 0.587 * green + 0.114 * blue, 0) / samples.length;
  return {
    samples,
    ...(textures.length === 9 ? { textures } : {}),
    center: { x: (origin.x + u.x + v.x) / width, y: (origin.y + u.y + v.y) / height },
    size: (1.5 * (Math.hypot(u.x, u.y) + Math.hypot(v.x, v.y))) / Math.min(width, height),
    angle: (Math.atan2(u.y, u.x) * 180) / Math.PI,
    brightness,
    glare,
    origin,
    u,
    v,
  };
}
