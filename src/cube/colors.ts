import { textureDistance, medianTexture, type CellTexture } from '../vision/texture';

/** Kırmızı, yeşil, mavi; her biri 0–255. */
export type Rgb = readonly [number, number, number];

/** CIELAB: L 0–100 parlaklık, a yeşil–kırmızı, b mavi–sarı. Gözün gördüğü farka yakın uzaklık verir. */
export type Lab = readonly [number, number, number];

const FACE_COUNT = 6;
const STICKERS_PER_FACE = 9;
const CENTER = 4;
const MAX_ROUNDS = 6;

function toLinear(channel: number): number {
  const value = channel / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function labCurve(t: number): number {
  return t > 216 / 24389 ? Math.cbrt(t) : ((24389 / 27) * t + 16) / 116;
}

/** Doğrusal (ışık gücüyle orantılı, 0–1) RGB'den CIELAB'a. */
function linearToLab([r, g, b]: Rgb): Lab {
  const x = labCurve((0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047);
  const y = labCurve(0.2126729 * r + 0.7151522 * g + 0.072175 * b);
  const z = labCurve((0.0193339 * r + 0.119192 * g + 0.9503041 * b) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}

function toLinearRgb([red, green, blue]: Rgb): Rgb {
  return [toLinear(red), toLinear(green), toLinear(blue)];
}

export function rgbToLab(rgb: Rgb): Lab {
  return linearToLab(toLinearRgb(rgb));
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

const DEG = Math.PI / 180;

function hueAngle(b: number, a: number): number {
  if (a === 0 && b === 0) return 0;
  const angle = Math.atan2(b, a) / DEG;
  return angle < 0 ? angle + 360 : angle;
}

/**
 * CIEDE2000 renk farkı. Düz Lab uzaklığı parlaklığı renk tonu kadar sayar; kırmızı ile turuncu,
 * beyaz ile sarı gibi tonu yakın renklerde ışık değişimi asıl farkı bastırır. CIEDE2000 tonu ve
 * doygunluğu gözün gördüğü gibi tartar. `lightness` parlaklığın bölenidir (2 = yarı ağırlık).
 */
export function deltaE2000(first: Lab, second: Lab, lightness = 1): number {
  const [l1, a1, b1] = first;
  const [l2, a2, b2] = second;
  const c1 = Math.hypot(a1, b1);
  const c2 = Math.hypot(a2, b2);
  const cMean7 = ((c1 + c2) / 2) ** 7;
  const g = 0.5 * (1 - Math.sqrt(cMean7 / (cMean7 + 25 ** 7)));
  const ap1 = (1 + g) * a1;
  const ap2 = (1 + g) * a2;
  const cp1 = Math.hypot(ap1, b1);
  const cp2 = Math.hypot(ap2, b2);
  const hp1 = hueAngle(b1, ap1);
  const hp2 = hueAngle(b2, ap2);

  const dL = l2 - l1;
  const dC = cp2 - cp1;
  let dh = 0;
  if (cp1 * cp2 !== 0) {
    dh = hp2 - hp1;
    if (dh > 180) dh -= 360;
    else if (dh < -180) dh += 360;
  }
  const dH = 2 * Math.sqrt(cp1 * cp2) * Math.sin((dh / 2) * DEG);

  const lMean = (l1 + l2) / 2;
  const cpMean = (cp1 + cp2) / 2;
  let hMean = hp1 + hp2;
  if (cp1 * cp2 !== 0) {
    if (Math.abs(hp1 - hp2) <= 180) hMean /= 2;
    else hMean = hMean < 360 ? (hMean + 360) / 2 : (hMean - 360) / 2;
  }
  const t =
    1 -
    0.17 * Math.cos((hMean - 30) * DEG) +
    0.24 * Math.cos(2 * hMean * DEG) +
    0.32 * Math.cos((3 * hMean + 6) * DEG) -
    0.2 * Math.cos((4 * hMean - 63) * DEG);
  const dTheta = 30 * Math.exp(-(((hMean - 275) / 25) ** 2));
  const cpMean7 = cpMean ** 7;
  const rc = 2 * Math.sqrt(cpMean7 / (cpMean7 + 25 ** 7));
  const sl = 1 + (0.015 * (lMean - 50) ** 2) / Math.sqrt(20 + (lMean - 50) ** 2);
  const sc = 1 + 0.045 * cpMean;
  const sh = 1 + 0.015 * cpMean * t;
  const rt = -Math.sin(2 * dTheta * DEG) * rc;
  const termL = dL / (lightness * sl);
  const termC = dC / sc;
  const termH = dH / sh;
  return Math.sqrt(Math.max(0, termL ** 2 + termC ** 2 + termH ** 2 + rt * termC * termH));
}

/** Kareler arası renk farkı: ışık değişimine dayanıklı olsun diye parlaklık yarı ağırlıkta. */
export function stickerDistance(a: Lab, b: Lab): number {
  return deltaE2000(a, b, 2);
}

/**
 * Kare maliyet matrisinde en ucuz bire bir eşleme (Macar yöntemi, O(n³)).
 * Sonuç: her satırın eşlendiği sütun.
 */
export function minCostAssignment(cost: readonly (readonly number[])[]): number[] {
  const n = cost.length;
  const u = new Array<number>(n + 1).fill(0);
  const v = new Array<number>(n + 1).fill(0);
  // match[sütun] = satır, ikisi de 1 tabanlı; 0 boş demektir.
  const match = new Array<number>(n + 1).fill(0);
  const way = new Array<number>(n + 1).fill(0);
  for (let row = 1; row <= n; row++) {
    match[0] = row;
    let column0 = 0;
    const minv = new Array<number>(n + 1).fill(Infinity);
    const used = new Array<boolean>(n + 1).fill(false);
    do {
      used[column0] = true;
      const row0 = match[column0] as number;
      let delta = Infinity;
      let column1 = 0;
      for (let column = 1; column <= n; column++) {
        if (used[column]) continue;
        const reduced = (cost[row0 - 1]?.[column - 1] ?? 0) - (u[row0] as number) - (v[column] as number);
        if (reduced < (minv[column] as number)) {
          minv[column] = reduced;
          way[column] = column0;
        }
        if ((minv[column] as number) < delta) {
          delta = minv[column] as number;
          column1 = column;
        }
      }
      for (let column = 0; column <= n; column++) {
        if (used[column]) {
          const owner = match[column] as number;
          u[owner] = (u[owner] as number) + delta;
          v[column] = (v[column] as number) - delta;
        } else {
          minv[column] = (minv[column] as number) - delta;
        }
      }
      column0 = column1;
    } while ((match[column0] as number) !== 0);
    do {
      const column1 = way[column0] as number;
      match[column0] = match[column1] as number;
      column0 = column1;
    } while (column0 !== 0);
  }
  const result = new Array<number>(n).fill(-1);
  for (let column = 1; column <= n; column++) {
    const row = match[column] as number;
    if (row > 0) result[row - 1] = column - 1;
  }
  return result;
}

/** Her kareyi bir renge atar; her renge eşit sayıda kare düşer ve toplam fark en küçüktür. */
function assignEvenly(stickers: readonly number[], distances: readonly (readonly number[])[], colors: number): number[] {
  const per = stickers.length / colors;
  const cost = stickers.map((sticker) =>
    Array.from({ length: stickers.length }, (_, slot) => distances[sticker]?.[Math.floor(slot / per)] ?? 0),
  );
  const slots = minCostAssignment(cost);
  const labels = new Array<number>(distances.length).fill(-1);
  stickers.forEach((sticker, index) => {
    labels[sticker] = Math.floor((slots[index] as number) / per);
  });
  return labels;
}

function clamp(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value));
}

/** Sınıflandırmanın ayrıntılı sonucu: etiketler ve her karenin her renge uzaklığı. */
export interface Classification {
  labels: number[];
  /** distances[kare][renk] */
  distances: number[][];
}

type Gain = [number, number, number];

/** Rengin yanında kullanılan bilgiler: karelerin dokusu ve varsa kullanıcının tanıttığı yüzeyler. */
export interface SurfaceEvidence {
  /** 54 karenin dokusu, renk örnekleriyle aynı sırada. */
  textures: readonly CellTexture[];
  /**
   * k. taramanın ortasındaki yüzeyin kayıtlı imzası (tanıtma modu). Varsa çapa dokusu buradan
   * gelir ve kayıtlı renge uzaklık da maliyete girer.
   */
  signatures?: readonly { color: Rgb; texture: CellTexture }[];
}

/** Kayıtlı rengin payı: ışık değişmiş olabilir, taramanın kendi renkleri ağır basar. */
const SIGNATURE_COLOR_WEIGHT = 0.3;

/**
 * Altı yüzün 54 renk örneğini altı renge ayırır; ayrıntılı sonuç verir.
 *
 * Kamera her yüzde beyaz ayarını ve pozlamayı yeniden yapar: kırmızı ağırlıklı bir yüzde
 * turuncu kırmızıya, sarı ağırlıklı bir yüzde beyaz sarıya kayar. Bu yüzden her taramanın
 * kendi ışık kazancı (kanal başına çarpan) etiketlerle birlikte kestirilir ve düzeltilir.
 */
export function classifyDetailed(samples: readonly Rgb[], evidence?: SurfaceEvidence): Classification {
  const expected = FACE_COUNT * STICKERS_PER_FACE;
  if (samples.length !== expected) throw new Error(`expected ${expected} samples, got ${samples.length}`);

  const linear = samples.map(toLinearRgb);
  const faceOf = (index: number) => Math.floor(index / STICKERS_PER_FACE);
  const centers = Array.from({ length: FACE_COUNT }, (_, face) => face * STICKERS_PER_FACE + CENTER);
  const others = linear.map((_, index) => index).filter((index) => index % STICKERS_PER_FACE !== CENTER);

  const gains: Gain[] = centers.map((): Gain => [1, 1, 1]);
  const corrected = (): Rgb[] =>
    linear.map(([r, g, b], index) => {
      const gain = gains[faceOf(index)] as Gain;
      return [r * gain[0], g * gain[1], b * gain[2]];
    });
  const meanOf = (colors: readonly Rgb[], labels: readonly number[]): Rgb[] =>
    centers.map((_, color) => averageRgb(colors.filter((_, index) => labels[index] === color)));

  let current = corrected();
  let anchors: Rgb[] = centers.map((index) => current[index] as Rgb);
  let labels: number[] = [];
  let distances: number[][] = [];
  const { textures, signatures } = evidence ?? {};
  let textureAnchors = signatures?.map((s) => s.texture) ?? centers.map((index) => textures?.[index]);
  const signatureLabs = signatures?.map((s) => rgbToLab(s.color));

  for (let round = 0; round < MAX_ROUNDS; round++) {
    const labs = current.map(linearToLab);
    const anchorLabs = anchors.map(linearToLab);
    distances = labs.map((lab, index) =>
      anchorLabs.map((anchor, color) => {
        let distance = stickerDistance(lab, anchor);
        const texture = textures?.[index];
        const expected = textureAnchors[color];
        if (texture && expected) distance += textureDistance(texture, expected);
        const known = signatureLabs?.[color];
        if (known) distance += SIGNATURE_COLOR_WEIGHT * stickerDistance(lab, known);
        return distance;
      }),
    );
    const next = assignEvenly(others, distances, FACE_COUNT);
    centers.forEach((index, face) => {
      next[index] = face;
    });
    if (next.join() === labels.join()) break;
    labels = next;

    // Merkez örneği logo veya parlama yüzünden sapmış olabilir; çapayı rengin ortalamasına çek.
    anchors = meanOf(current, labels);
    if (textures && !signatures) {
      textureAnchors = centers.map((_, color) => medianTexture(textures.filter((_, index) => labels[index] === color)));
    }

    // Her taramanın kazancını, karelerinin atandıkları rengin ortalamasına en iyi uyacak biçimde kestir.
    for (let face = 0; face < FACE_COUNT; face++) {
      const gain = gains[face] as Gain;
      for (let channel = 0; channel < 3; channel++) {
        let up = 0;
        let down = 0;
        for (let k = 0; k < STICKERS_PER_FACE; k++) {
          const index = face * STICKERS_PER_FACE + k;
          const seen = (current[index] as Rgb)[channel] as number;
          const target = (anchors[labels[index] as number] as Rgb)[channel] as number;
          up += seen * target;
          down += seen * seen;
        }
        // Karekök: yarım adım; tek turda aşırı düzeltme olmaz.
        const step = down > 0 && up > 0 ? Math.sqrt(up / down) : 1;
        gain[channel] = clamp((gain[channel] as number) * step, 0.4, 2.5);
      }
    }
    // Kazançların ortalaması 1 kalsın; yoksa kazançlar ile çapalar birlikte kayar.
    for (let channel = 0; channel < 3; channel++) {
      const mean = gains.reduce((sum, gain) => sum + (gain[channel] as number), 0) / FACE_COUNT;
      for (const gain of gains) gain[channel] = (gain[channel] as number) / mean;
    }
    current = corrected();
    anchors = meanOf(current, labels);
  }
  return { labels, distances };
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
  return classifyDetailed(samples).labels;
}

/**
 * En olası etiketlemeden başlayarak sıralı adaylar üretir. Okunan küp geçersizse
 * (yakın iki renk karıştı) sıradaki aday denenir; böylece taramayı baştan yapmak nadir kalır.
 *
 * Adaylar, iki karenin rengini takas etmenin (renk sayıları korunur) maliyet artışına göre
 * sıralanır: tek takaslar ve en ucuz takaslardan ikişerli birleşimler birlikte.
 */
export function labelCandidates(samples: readonly Rgb[], limit = 30, evidence?: SurfaceEvidence): number[][] {
  const { labels, distances } = classifyDetailed(samples, evidence);
  const cost = (sticker: number, color: number) => distances[sticker]?.[color] ?? 0;
  const movable = labels.map((_, index) => index).filter((index) => index % STICKERS_PER_FACE !== CENTER);

  const swaps: { a: number; b: number; delta: number }[] = [];
  for (let i = 0; i < movable.length; i++) {
    for (let j = i + 1; j < movable.length; j++) {
      const a = movable[i] as number;
      const b = movable[j] as number;
      const colorA = labels[a] as number;
      const colorB = labels[b] as number;
      if (colorA === colorB) continue;
      swaps.push({ a, b, delta: cost(a, colorB) + cost(b, colorA) - cost(a, colorA) - cost(b, colorB) });
    }
  }
  swaps.sort((x, y) => x.delta - y.delta);

  const options = swaps.slice(0, limit).map((swap) => ({ delta: swap.delta, changes: [swap] }));
  const top = swaps.slice(0, 10);
  for (let i = 0; i < top.length; i++) {
    for (let j = i + 1; j < top.length; j++) {
      const first = top[i] as (typeof top)[number];
      const second = top[j] as (typeof top)[number];
      if ([first.a, first.b].some((cell) => cell === second.a || cell === second.b)) continue;
      options.push({ delta: first.delta + second.delta, changes: [first, second] });
    }
  }
  options.sort((x, y) => x.delta - y.delta);

  const candidates = [labels];
  for (const option of options.slice(0, Math.max(0, limit - 1))) {
    const next = [...labels];
    for (const { a, b } of option.changes) {
      const colorA = next[a] as number;
      next[a] = next[b] as number;
      next[b] = colorA;
    }
    candidates.push(next);
  }
  return candidates;
}
