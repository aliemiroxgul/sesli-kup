/** Kırmızı, yeşil, mavi; her biri 0–255. */
export type Rgb = readonly [number, number, number];

/** CIELAB: L 0–100 parlaklık, a yeşil–kırmızı, b mavi–sarı. Gözün gördüğü farka yakın uzaklık verir. */
export type Lab = readonly [number, number, number];

const FACE_COUNT = 6;
const STICKERS_PER_FACE = 9;
const CENTER = 4;
const MAX_ROUNDS = 4;

function toLinear(channel: number): number {
  const value = channel / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function labCurve(t: number): number {
  return t > 216 / 24389 ? Math.cbrt(t) : ((24389 / 27) * t + 16) / 116;
}

export function rgbToLab([red, green, blue]: Rgb): Lab {
  const r = toLinear(red);
  const g = toLinear(green);
  const b = toLinear(blue);
  const x = labCurve((0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047);
  const y = labCurve(0.2126729 * r + 0.7151522 * g + 0.072175 * b);
  const z = labCurve((0.0193339 * r + 0.119192 * g + 0.9503041 * b) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}

export function colorDistance(a: Lab, b: Lab): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

export function rgbDistance(a: Rgb, b: Rgb): number {
  return colorDistance(rgbToLab(a), rgbToLab(b));
}

export function averageRgb(colors: readonly Rgb[]): Rgb {
  const sum = [0, 0, 0];
  for (const color of colors) {
    sum[0] = (sum[0] ?? 0) + color[0];
    sum[1] = (sum[1] ?? 0) + color[1];
    sum[2] = (sum[2] ?? 0) + color[2];
  }
  const count = Math.max(colors.length, 1);
  return [(sum[0] ?? 0) / count, (sum[1] ?? 0) / count, (sum[2] ?? 0) / count];
}

function averageLab(colors: readonly Lab[]): Lab {
  return averageRgb(colors);
}

/**
 * Her kareyi bir renge atar; her renge eşit sayıda kare düşer.
 * Önce en yakın eşleşmeler yerleşir, sonra toplam uzaklığı azaltan takaslar yapılır.
 */
function assignEvenly(stickers: readonly number[], labs: readonly Lab[], anchors: readonly Lab[]): number[] {
  const cost = (sticker: number, color: number): number =>
    colorDistance(labs[sticker] as Lab, anchors[color] as Lab);

  const pairs = stickers.flatMap((sticker) =>
    anchors.map((_, color) => ({ sticker, color, cost: cost(sticker, color) })),
  );
  pairs.sort((a, b) => a.cost - b.cost);

  const labels = new Array<number>(labs.length).fill(-1);
  const room = anchors.map(() => stickers.length / anchors.length);
  for (const pair of pairs) {
    if (labels[pair.sticker] !== -1 || (room[pair.color] ?? 0) <= 0) continue;
    labels[pair.sticker] = pair.color;
    room[pair.color] = (room[pair.color] ?? 0) - 1;
  }

  let improved = true;
  while (improved) {
    improved = false;
    for (const a of stickers) {
      for (const b of stickers) {
        const colorA = labels[a] as number;
        const colorB = labels[b] as number;
        if (colorA === colorB) continue;
        if (cost(a, colorB) + cost(b, colorA) + 1e-9 < cost(a, colorA) + cost(b, colorB)) {
          labels[a] = colorB;
          labels[b] = colorA;
          improved = true;
        }
      }
    }
  }
  return labels;
}

/**
 * Altı yüzün 54 renk örneğini altı renge ayırır.
 *
 * Girdi tarama sırasındadır: k. yüzün kareleri 9k…9k+8, merkezi 9k+4.
 * Çıktıda her kare, renginin ait olduğu yüzün sırasını (0–5) taşır.
 * Merkezler çapadır: k. yüzün merkezi her zaman k rengidir. Kalan 48 kare,
 * her renge tam sekiz kare düşecek biçimde dağıtılır; ışığa göre sabit eşik gerekmez.
 */
export function classifyStickers(samples: readonly Rgb[]): number[] {
  const expected = FACE_COUNT * STICKERS_PER_FACE;
  if (samples.length !== expected) throw new Error(`expected ${expected} samples, got ${samples.length}`);

  const labs = samples.map(rgbToLab);
  const centers = Array.from({ length: FACE_COUNT }, (_, face) => face * STICKERS_PER_FACE + CENTER);
  const others = labs.map((_, index) => index).filter((index) => index % STICKERS_PER_FACE !== CENTER);

  let anchors = centers.map((index) => labs[index] as Lab);
  let labels: number[] = [];
  for (let round = 0; round < MAX_ROUNDS; round++) {
    const next = assignEvenly(others, labs, anchors);
    centers.forEach((index, face) => {
      next[index] = face;
    });
    if (next.join() === labels.join()) break;
    labels = next;
    // Merkez örneği logo veya parlama yüzünden sapmış olabilir; çapayı rengin ortalamasına çek.
    anchors = centers.map((_, face) => averageLab(labs.filter((_, index) => labels[index] === face)));
  }
  return labels;
}
