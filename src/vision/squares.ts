import type { VisionSettings } from '../profile/profile';
import type { Frame } from './frame';

/** Görüntüde kareye benzeyen düz renkli bir bölge. */
export interface Square {
  x: number;
  y: number;
  side: number;
}

/** Bir kanalı önce yatay, sonra dikey kutu ortalamasıyla bulanıklaştırır. */
function boxBlur(source: Uint8Array, width: number, height: number, radius: number): Uint8Array {
  if (radius <= 0) return source;
  const pass = (input: Uint8Array, length: number, lines: number, step: number, lineStep: number): Uint8Array => {
    const output = new Uint8Array(input.length);
    for (let line = 0; line < lines; line++) {
      const start = line * lineStep;
      for (let i = 0; i < length; i++) {
        let sum = 0;
        let count = 0;
        for (let k = Math.max(0, i - radius); k <= Math.min(length - 1, i + radius); k++) {
          sum += input[start + k * step] ?? 0;
          count++;
        }
        output[start + i * step] = sum / count;
      }
    }
    return output;
  };
  const horizontal = pass(source, width, height, 1, width);
  return pass(horizontal, height, width, width, 1);
}

/** Renk kanallarından herhangi birinde komşular arası fark büyükse o piksel kenardır. */
function findEdges(frame: Frame, settings: VisionSettings): Uint8Array {
  const { width, height, data } = frame;
  const count = width * height;
  const channels = [0, 1, 2].map((channel) => {
    const values = new Uint8Array(count);
    for (let i = 0; i < count; i++) values[i] = data[i * 4 + channel] ?? 0;
    return boxBlur(values, width, height, settings.blurRadius);
  });

  const edges = new Uint8Array(count);
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      let strength = 0;
      for (const values of channels) {
        const across = Math.abs((values[i + 1] ?? 0) - (values[i - 1] ?? 0));
        const down = Math.abs((values[i + width] ?? 0) - (values[i - width] ?? 0));
        strength = Math.max(strength, across + down);
      }
      if (strength >= settings.edgeThreshold) edges[i] = 1;
    }
  }
  markValleys(channels, width, height, settings, edges);
  return thicken(edges, width, height, settings.edgeGrow);
}

/** Kenarları kalınlaştırır; çizgideki küçük kopukluklar kapanır ve bölgeler birbirine akmaz. */
function thicken(edges: Uint8Array, width: number, height: number, rounds: number): Uint8Array {
  let current = edges;
  for (let round = 0; round < rounds; round++) {
    const next = new Uint8Array(current);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = y * width + x;
        if (current[i]) continue;
        if (
          (x > 0 && current[i - 1]) ||
          (x < width - 1 && current[i + 1]) ||
          (y > 0 && current[i - width]) ||
          (y < height - 1 && current[i + width])
        ) {
          next[i] = 1;
        }
      }
    }
    current = next;
  }
  return current;
}

/**
 * Çevresinden belirgin biçimde koyu pikselleri de kenar sayar. Boşluksuz küplerde aynı renkli
 * komşu kareleri yalnızca aralarındaki ince gölge çizgisi ayırır; renk farkı bunu yakalamaz.
 */
function markValleys(
  channels: readonly Uint8Array[],
  width: number,
  height: number,
  settings: VisionSettings,
  edges: Uint8Array,
): void {
  const [reds, greens, blues] = channels as [Uint8Array, Uint8Array, Uint8Array];
  const count = width * height;
  const luma = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    luma[i] = 0.299 * (reds[i] ?? 0) + 0.587 * (greens[i] ?? 0) + 0.114 * (blues[i] ?? 0);
  }
  // sums[(y + 1) * (width + 1) + x + 1]: sol üst köşeden (x, y) pikseline kadar toplam.
  const stride = width + 1;
  const sums = new Float64Array(stride * (height + 1));
  for (let y = 0; y < height; y++) {
    let row = 0;
    for (let x = 0; x < width; x++) {
      row += luma[y * width + x] ?? 0;
      sums[(y + 1) * stride + x + 1] = (sums[y * stride + x + 1] ?? 0) + row;
    }
  }

  const reach = Math.max(3, Math.round(settings.valleyRadius * Math.min(width, height)));
  for (let y = 0; y < height; y++) {
    const top = Math.max(0, y - reach);
    const bottom = Math.min(height, y + reach + 1);
    for (let x = 0; x < width; x++) {
      const left = Math.max(0, x - reach);
      const right = Math.min(width, x + reach + 1);
      const total =
        (sums[bottom * stride + right] ?? 0) -
        (sums[top * stride + right] ?? 0) -
        (sums[bottom * stride + left] ?? 0) +
        (sums[top * stride + left] ?? 0);
      const mean = total / ((bottom - top) * (right - left));
      const drop = mean - (luma[y * width + x] ?? 0);
      if (drop > settings.valleyDepth * mean && drop > MIN_VALLEY_DROP) edges[y * width + x] = 1;
    }
  }
}

// Karanlık bölgelerdeki gürültü gölge çizgisi sayılmasın.
const MIN_VALLEY_DROP = 6;

/** Hata ayıklama için: kenar sayılan pikseller (1) ve düz bölgeler (0). */
export function findBoundaries(frame: Frame, settings: VisionSettings): Uint8Array {
  return findEdges(frame, settings);
}

// Bir karenin iki yöndeki yayılımı eşittir; alanı da yayılımından hesaplanan alana yakındır.
const MIN_ROUNDNESS = 0.55;
const MIN_FILL = 0.8;
const MAX_FILL = 1.25;

/**
 * Kenarlarla çevrili düz bölgeleri bulur ve kareye benzeyenleri döner (taslak bölüm 7.2, adım 1–2).
 * Görüntünün kenarına değen bölgeler arka plan sayılır.
 */
export function findSquares(frame: Frame, settings: VisionSettings, boundaries?: Uint8Array): Square[] {
  const { width, height } = frame;
  const visited = boundaries ? new Uint8Array(boundaries) : findEdges(frame, settings);
  const shortSide = Math.min(width, height);
  const minSide = settings.minSide * shortSide;
  const maxSide = settings.maxSide * shortSide;
  const stack = new Int32Array(width * height);
  const squares: Square[] = [];

  for (let seed = 0; seed < visited.length; seed++) {
    if (visited[seed] !== 0) continue;
    let top = 0;
    stack[top++] = seed;
    visited[seed] = 2;
    let area = 0;
    let sumX = 0;
    let sumY = 0;
    let sumXX = 0;
    let sumYY = 0;
    let sumXY = 0;
    let touchesBorder = false;

    while (top > 0) {
      const index = stack[--top] ?? 0;
      const x = index % width;
      const y = (index - x) / width;
      area++;
      sumX += x;
      sumY += y;
      sumXX += x * x;
      sumYY += y * y;
      sumXY += x * y;
      if (x === 0 || y === 0 || x === width - 1 || y === height - 1) touchesBorder = true;

      if (x > 0 && visited[index - 1] === 0) {
        visited[index - 1] = 2;
        stack[top++] = index - 1;
      }
      if (x < width - 1 && visited[index + 1] === 0) {
        visited[index + 1] = 2;
        stack[top++] = index + 1;
      }
      if (y > 0 && visited[index - width] === 0) {
        visited[index - width] = 2;
        stack[top++] = index - width;
      }
      if (y < height - 1 && visited[index + width] === 0) {
        visited[index + width] = 2;
        stack[top++] = index + width;
      }
    }

    if (touchesBorder) continue;
    // Kalınlaşan kenarlar bölgeyi her yandan daraltır; kenarı geri ekle.
    const side = Math.sqrt(area) + 2 * settings.edgeGrow;
    if (side < minSide || side > maxSide) continue;

    const meanX = sumX / area;
    const meanY = sumY / area;
    const spreadXX = sumXX / area - meanX * meanX;
    const spreadYY = sumYY / area - meanY * meanY;
    const spreadXY = sumXY / area - meanX * meanY;
    const half = (spreadXX + spreadYY) / 2;
    const root = Math.sqrt(Math.max(0, half * half - (spreadXX * spreadYY - spreadXY * spreadXY)));
    const wide = half + root;
    const narrow = half - root;
    if (narrow <= 0 || narrow / wide < MIN_ROUNDNESS) continue;
    const fill = area / (12 * Math.sqrt(wide * narrow));
    if (fill < MIN_FILL || fill > MAX_FILL) continue;

    squares.push({ x: meanX, y: meanY, side });
  }
  return squares;
}
