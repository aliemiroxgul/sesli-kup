import type { Frame, Point } from './frame';

/**
 * Bir hücrenin dokusu. Değerler ışığın gücünden ve küpün kameraya uzaklığından büyük ölçüde
 * bağımsızdır: hücre sabit boyda bir yamaya indirgenir, parlaklığı kendi ortalamasına bölünür.
 */
export interface CellTexture {
  /** Laplace varyansının logaritması: ince pürüz (zımpara, keçe, sim). */
  laplacian: number;
  /** Sobel gradyan büyüklüğü varyansının logaritması: kenar ve kabartma (mukavva, etiket). */
  sobel: number;
}

/** Yamanın kenarı (örnek sayısı). Tarama uzaklığında bir örnek yaklaşık iki piksele düşer. */
const PATCH = 24;
/** Hücrenin yamaya giren orta bölümü; komşu karenin tüyü ve ızgara çizgisi dışarıda kalır. */
const PATCH_FRACTION = 0.76;
/** Bütün kanalları bu değerin üstünde olan örnek parlamadır; beyaz yüzeyde bütün hücre böyledir. */
const GLARE = 250;
/** Karanlıkta bölme gürültüyü büyütmesin diye ortalamaya eklenen pay. */
const DARK_OFFSET = 12;
/** Düz yüzeylerde logaritmanın tabanı: bunun altındaki değişim kamera gürültüsüdür. */
const FLOOR = 1e-4;

/** Doku farkının renk farkı (CIEDE2000) ölçeğindeki ağırlığı ve üst sınırı. */
const LAPLACIAN_WEIGHT = 7;
const SOBEL_WEIGHT = 3;
const MAX_TEXTURE_DISTANCE = 20;

/**
 * İki dokunun farkı; renk farkıyla toplanabilecek ölçektedir. Aynı malzemenin kareleri 2–4,
 * farklı malzemeler 8–20 verir. Üst sınır, tek bir lekeli karenin rengi bastırmasını önler.
 */
export function textureDistance(a: CellTexture, b: CellTexture): number {
  const distance = LAPLACIAN_WEIGHT * Math.abs(a.laplacian - b.laplacian) + SOBEL_WEIGHT * Math.abs(a.sobel - b.sobel);
  return Math.min(MAX_TEXTURE_DISTANCE, distance);
}

/** Dokuların kanal başına ortancası; tek bir parlak ya da kirli kare sonucu kaydırmaz. */
export function medianTexture(textures: readonly CellTexture[]): CellTexture {
  const middle = (values: number[]) => values.sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? -4;
  return { laplacian: middle(textures.map((t) => t.laplacian)), sobel: middle(textures.map((t) => t.sobel)) };
}

/** Art arda okunan yüzlerin dokusunu hücre hücre birleştirir. */
export function mergeTextures(readings: readonly (readonly CellTexture[])[]): CellTexture[] | undefined {
  const first = readings[0];
  if (!first) return undefined;
  return first.map((_, cell) => medianTexture(readings.map((reading) => reading[cell]).filter((t) => t !== undefined)));
}

const luma = (r: number, g: number, b: number) => 0.299 * r + 0.587 * g + 0.114 * b;

/** Hücreyi ızgaranın kendi eksenlerinde, alan ortalamasıyla sabit boylu bir parlaklık yamasına indirger. */
function resample(frame: Frame, center: Point, u: Point, v: Point): { patch: Float32Array; shiny: Uint8Array } | null {
  const { width, height, data } = frame;
  const patch = new Float32Array(PATCH * PATCH);
  const shiny = new Uint8Array(PATCH * PATCH);
  const pixels = (Math.hypot(u.x, u.y) * PATCH_FRACTION) / PATCH;
  // Her örnek, kapladığı alandaki alt noktaların ortalamasıdır; uzak ve yakın küp aynı ayrıntıyı verir.
  const sub = Math.max(1, Math.min(4, Math.round(pixels)));
  for (let row = 0; row < PATCH; row++) {
    for (let col = 0; col < PATCH; col++) {
      let sum = 0;
      let glare = 0;
      for (let sy = 0; sy < sub; sy++) {
        for (let sx = 0; sx < sub; sx++) {
          const a = ((col + (sx + 0.5) / sub) / PATCH - 0.5) * PATCH_FRACTION;
          const b = ((row + (sy + 0.5) / sub) / PATCH - 0.5) * PATCH_FRACTION;
          const x = Math.round(center.x + a * u.x + b * v.x);
          const y = Math.round(center.y + a * u.y + b * v.y);
          if (x < 0 || y < 0 || x >= width || y >= height) return null;
          const offset = (y * width + x) * 4;
          const red = data[offset] as number;
          const green = data[offset + 1] as number;
          const blue = data[offset + 2] as number;
          if (Math.min(red, green, blue) >= GLARE) glare++;
          else sum += luma(red, green, blue);
        }
      }
      // Lekenin kıyısındaki örnek, yalnızca lekenin dışında kalan noktalarından ölçülür.
      const count = sub * sub;
      patch[row * PATCH + col] = glare === count ? 255 : sum / (count - glare);
      if (glare * 2 > count) shiny[row * PATCH + col] = 1;
    }
  }
  return { patch, shiny };
}

function variance(values: readonly number[]): number {
  if (values.length === 0) return 0;
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  return values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length;
}

/**
 * Ortası ve eksenleri bilinen hücrenin dokusunu ölçer; hücre görüntüden taşıyorsa null döner.
 * Parlayan örnekler ve komşuları hesaba katılmaz: parlak plastikteki ışık lekesi pürüz sayılmaz.
 */
export function measureTexture(frame: Frame, center: Point, u: Point, v: Point): CellTexture | null {
  const sampled = resample(frame, center, u, v);
  if (!sampled) return null;
  const { patch, shiny } = sampled;
  let total = 0;
  for (const value of patch) total += value;
  const scale = 1 / (total / patch.length + DARK_OFFSET);

  const laplacians: number[] = [];
  const gradients: number[] = [];
  for (let row = 1; row < PATCH - 1; row++) {
    for (let col = 1; col < PATCH - 1; col++) {
      const at = (dx: number, dy: number) => (patch[(row + dy) * PATCH + col + dx] as number) * scale;
      let clear = true;
      for (let dy = -1; dy <= 1 && clear; dy++) {
        for (let dx = -1; dx <= 1; dx++) if (shiny[(row + dy) * PATCH + col + dx]) clear = false;
      }
      if (!clear) continue;
      laplacians.push(at(-1, 0) + at(1, 0) + at(0, -1) + at(0, 1) - 4 * at(0, 0));
      const gx = at(1, -1) + 2 * at(1, 0) + at(1, 1) - at(-1, -1) - 2 * at(-1, 0) - at(-1, 1);
      const gy = at(-1, 1) + 2 * at(0, 1) + at(1, 1) - at(-1, -1) - 2 * at(0, -1) - at(1, -1);
      gradients.push(Math.hypot(gx, gy));
    }
  }
  return {
    laplacian: Math.log10(variance(laplacians) + FLOOR),
    sobel: Math.log10(variance(gradients) + FLOOR),
  };
}
