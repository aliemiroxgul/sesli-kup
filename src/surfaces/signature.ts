import { averageRgb, minCostAssignment, rgbToLab, stickerDistance, type Rgb } from '../cube/colors';
import { texturedCube } from '../profile/textured';
import { medianTexture, textureDistance, type CellTexture } from '../vision/texture';

/** Kullanıcının tanıttığı bir yüzey: söylenen adı, rengi ve dokusu. */
export interface SurfaceSignature {
  name: string;
  color: Rgb;
  texture: CellTexture;
}

/** Bir karenin ölçümü. */
export interface CellSample {
  color: Rgb;
  texture: CellTexture;
}

/** Renk tonu (0–360), doygunluk ve parlaklık (0–1). */
export function rgbToHsv([r, g, b]: Rgb): [number, number, number] {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const range = max - min;
  let hue = 0;
  if (range > 0) {
    if (max === r) hue = ((g - b) / range) % 6;
    else if (max === g) hue = (b - r) / range + 2;
    else hue = (r - g) / range + 4;
  }
  return [(hue * 60 + 360) % 360, max === 0 ? 0 : range / max, max / 255];
}

function colorWord(color: Rgb): string {
  const [hue, saturation, value] = rgbToHsv(color);
  if (value < 0.2) return 'siyah';
  if (saturation < 0.18) return value > 0.72 ? 'beyaz' : 'gri';
  if (hue < 14 || hue >= 350) return 'kırmızı';
  if (hue < 45) return value < 0.55 ? 'kahverengi' : 'turuncu';
  if (hue < 72) return 'sarı';
  if (hue < 170) return 'yeşil';
  if (hue < 255) return 'mavi';
  if (hue < 295) return 'mor';
  return 'pembe';
}

function textureWord({ laplacian }: CellTexture): string {
  if (laplacian < -2.9) return 'düz';
  if (laplacian < -1.9) return 'hafif dokulu';
  if (laplacian < -1) return 'dokulu';
  return 'pürüzlü';
}

/** Renk ve doku farkının toplamı: aynı yüzey 0–10, farklı yüzey 20 ve üstü. */
export function surfaceDistance(a: CellSample, b: CellSample): number {
  return stickerDistance(rgbToLab(a.color), rgbToLab(b.color)) + textureDistance(a.texture, b.texture);
}

/** Projenin kendi küpü: tanıtma yapılmadan da adlarıyla okunur (fotoğraflardan ölçüldü). */
export const DEFAULT_SURFACES: readonly SurfaceSignature[] = Object.values(texturedCube.pieceNames).map((piece) => ({
  name: `${piece.texture} ${piece.name}`,
  color: piece.sample,
  texture: piece.relief ?? { laplacian: -4, sobel: -4 },
}));

const KNOWN_SURFACE = 14;

/** Kullanıcı ad vermediyse yüzeyin adı: bilinen malzeme ya da "pürüzlü gri" gibi bir tarif. */
export function describeSurface(sample: CellSample): string {
  const known = nearestSurface(sample, DEFAULT_SURFACES);
  if (known && known.distance < KNOWN_SURFACE) return (DEFAULT_SURFACES[known.index] as SurfaceSignature).name;
  return `${textureWord(sample.texture)} ${colorWord(sample.color)}`;
}

export interface SurfaceMatch {
  index: number;
  distance: number;
  /** İkinci en yakın yüzeyin ne kadar daha uzak olduğu; küçükse karar belirsizdir. */
  margin: number;
}

/** Ölçüme en yakın yüzey. */
export function nearestSurface(sample: CellSample, surfaces: readonly SurfaceSignature[]): SurfaceMatch | undefined {
  let best: SurfaceMatch | undefined;
  surfaces.forEach((surface, index) => {
    const distance = surfaceDistance(sample, surface);
    if (!best) best = { index, distance, margin: Infinity };
    else if (distance < best.distance) best = { index, distance, margin: best.distance - distance };
    else best.margin = Math.min(best.margin, distance - best.distance);
  });
  return best;
}

/** Bundan uzak bir kare, tanıtılan yüzeylerin hiçbiri sayılmaz. */
const UNKNOWN_SURFACE = 32;

/** Kameradaki dokuz karenin adları; tanınmayan kare undefined olur. */
export function nameCells(cells: readonly CellSample[], surfaces: readonly SurfaceSignature[]): (string | undefined)[] {
  return cells.map((cell) => {
    const match = nearestSurface(cell, surfaces);
    return match && match.distance < UNKNOWN_SURFACE ? surfaces[match.index]?.name : undefined;
  });
}

export function toCells(samples: readonly Rgb[], textures: readonly CellTexture[]): CellSample[] {
  return samples.map((color, index) => ({ color, texture: textures[index] ?? { laplacian: -4, sobel: -4 } }));
}

export function mergeCells(cells: readonly CellSample[]): CellSample {
  return { color: averageRgb(cells.map((c) => c.color)), texture: medianTexture(cells.map((c) => c.texture)) };
}

/** Tanıtılan küp bu ortalamadan uzaksa elindeki küp başka bir küptür. */
const OTHER_CUBE = 26;

/**
 * Taranan altı yüzün ortalarını tanıtılan altı yüzeye bire bir eşler: sonuç, k. taramanın
 * ortasındaki yüzeydir. Küp tanıtılan küp değilse undefined döner.
 */
export function matchCenters(
  centers: readonly CellSample[],
  surfaces: readonly SurfaceSignature[],
): SurfaceSignature[] | undefined {
  if (centers.length !== 6 || surfaces.length !== 6) return undefined;
  const cost = centers.map((center) => surfaces.map((surface) => surfaceDistance(center, surface)));
  const order = minCostAssignment(cost);
  const mean = order.reduce((sum, surface, scan) => sum + (cost[scan]?.[surface] ?? 0), 0) / 6;
  return mean > OTHER_CUBE ? undefined : order.map((surface) => surfaces[surface] as SurfaceSignature);
}
