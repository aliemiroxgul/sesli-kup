import type { VisionSettings } from '../profile/profile';
import type { Frame } from './frame';
import type { Lattice } from './lattice';

interface SmallImage {
  width: number;
  height: number;
  r: Float32Array;
  g: Float32Array;
  b: Float32Array;
}

interface CoarseHit {
  x0: number;
  y0: number;
  side: number;
  score: number;
}

interface OrientedScore {
  score: number;
  minSide: number;
}

// Kaba aramada kısa kenar bu piksele indirilir; doku gürültüsü (zımpara, sim, tüy) sönümlenir.
const COARSE_SHORT = 64;
// İnce aramada kısa kenar bu piksele indirilir; konum ve açı hassaslaştırılır.
const FINE_SHORT = 120;
// Yumuşak doygunluk yarı noktası: tekil parlak sim noktaları düz kenarı bastırmasın.
const CONTRAST_HALF = 55;
// Kaba aramada taranan eğiklik açıları (derece); ±45° aralığını kapsar.
const COARSE_ANGLES = [-36, -24, -12, 0, 12, 24, 36];
// Yüz kenarının görüntünün kısa kenarına göre kabul edilen en küçük ve en büyük oranı.
const MIN_FACE_RATIO = 0.25;
const MAX_FACE_RATIO = 0.82;
// Kabul eşikleri: boş/gürültülü karelerde yanlış pozitif üretmemek için.
const MIN_COARSE_SIDE = 0.25;
const MIN_COARSE_SCORE = 0.3;
const MIN_FINE_SIDE = 0.35;
const MIN_FINE_SCORE = 0.45;

/** Görüntüyü kutu ortalamasıyla küçültür; yüksek frekanslı doku gürültüsünü temizler. */
function downsample(frame: Frame, targetShort: number): { image: SmallImage; scale: number } {
  const scale = Math.max(1, Math.round(Math.min(frame.width, frame.height) / targetShort));
  const width = Math.floor(frame.width / scale);
  const height = Math.floor(frame.height / scale);
  const count = width * height;
  const r = new Float32Array(count);
  const g = new Float32Array(count);
  const b = new Float32Array(count);
  const area = scale * scale;
  const { width: srcWidth, data } = frame;

  for (let y = 0; y < height; y++) {
    const y0 = y * scale;
    for (let x = 0; x < width; x++) {
      const x0 = x * scale;
      let sumR = 0;
      let sumG = 0;
      let sumB = 0;
      for (let dy = 0; dy < scale; dy++) {
        let offset = ((y0 + dy) * srcWidth + x0) * 4;
        for (let dx = 0; dx < scale; dx++) {
          sumR += data[offset] ?? 0;
          sumG += data[offset + 1] ?? 0;
          sumB += data[offset + 2] ?? 0;
          offset += 4;
        }
      }
      const index = y * width + x;
      r[index] = sumR / area;
      g[index] = sumG / area;
      b[index] = sumB / area;
    }
  }
  return { image: { width, height, r, g, b }, scale };
}

/** Küçük görüntüyü ortası çevresinde çift doğrusal ara değerlemeyle döndürür. */
function rotateImage(source: SmallImage, degrees: number): SmallImage {
  if (degrees === 0) return source;
  const { width, height, r, g, b } = source;
  const count = width * height;
  const outR = new Float32Array(count);
  const outG = new Float32Array(count);
  const outB = new Float32Array(count);
  const rad = (degrees * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const centerX = (width - 1) / 2;
  const centerY = (height - 1) / 2;

  for (let y = 0; y < height; y++) {
    const dy = y - centerY;
    for (let x = 0; x < width; x++) {
      const dx = x - centerX;
      const sx = centerX + dx * cos - dy * sin;
      const sy = centerY + dx * sin + dy * cos;
      const ix = Math.floor(sx);
      const iy = Math.floor(sy);
      const dst = y * width + x;
      if (ix < 0 || iy < 0 || ix >= width - 1 || iy >= height - 1) {
        const cx = Math.max(0, Math.min(width - 1, Math.round(sx)));
        const cy = Math.max(0, Math.min(height - 1, Math.round(sy)));
        const src = cy * width + cx;
        outR[dst] = r[src] ?? 0;
        outG[dst] = g[src] ?? 0;
        outB[dst] = b[src] ?? 0;
      } else {
        const fx = sx - ix;
        const fy = sy - iy;
        const i00 = iy * width + ix;
        const i10 = i00 + 1;
        const i01 = i00 + width;
        const i11 = i01 + 1;
        const w00 = (1 - fx) * (1 - fy);
        const w10 = fx * (1 - fy);
        const w01 = (1 - fx) * fy;
        const w11 = fx * fy;
        outR[dst] = (r[i00] ?? 0) * w00 + (r[i10] ?? 0) * w10 + (r[i01] ?? 0) * w01 + (r[i11] ?? 0) * w11;
        outG[dst] = (g[i00] ?? 0) * w00 + (g[i10] ?? 0) * w10 + (g[i01] ?? 0) * w01 + (g[i11] ?? 0) * w11;
        outB[dst] = (b[i00] ?? 0) * w00 + (b[i10] ?? 0) * w10 + (b[i01] ?? 0) * w01 + (b[i11] ?? 0) * w11;
      }
    }
  }
  return { width, height, r: outR, g: outG, b: outB };
}

/**
 * Eksen hizalı kareleri 1B ön-ek toplamlarıyla O(1) sürede puanlar.
 * Dört kenarın hepsinde güçlü renk geçişi ve dış halkada sakin arka plan arar.
 */
function searchAxisAligned(image: SmallImage, minSide: number, maxSide: number): CoarseHit | null {
  const { width, height, r, g, b } = image;
  const count = width * height;
  const eh = new Float32Array(count);
  const ev = new Float32Array(count);

  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      const up = i - width;
      const down = i + width;
      const dh = Math.hypot((r[down] ?? 0) - (r[up] ?? 0), (g[down] ?? 0) - (g[up] ?? 0), (b[down] ?? 0) - (b[up] ?? 0));
      eh[i] = dh / (dh + CONTRAST_HALF);

      const left = i - 1;
      const right = i + 1;
      const dv = Math.hypot(
        (r[right] ?? 0) - (r[left] ?? 0),
        (g[right] ?? 0) - (g[left] ?? 0),
        (b[right] ?? 0) - (b[left] ?? 0),
      );
      ev[i] = dv / (dv + CONTRAST_HALF);
    }
  }

  const rowStride = width + 1;
  const rowPref = new Float32Array(height * rowStride);
  for (let y = 0; y < height; y++) {
    let sum = 0;
    const base = y * rowStride;
    const row = y * width;
    for (let x = 0; x < width; x++) {
      sum += eh[row + x] ?? 0;
      rowPref[base + x + 1] = sum;
    }
  }

  const colStride = height + 1;
  const colPref = new Float32Array(width * colStride);
  for (let x = 0; x < width; x++) {
    let sum = 0;
    const base = x * colStride;
    for (let y = 0; y < height; y++) {
      sum += ev[y * width + x] ?? 0;
      colPref[base + y + 1] = sum;
    }
  }

  const intStride = width + 1;
  const edgeIntegral = new Float32Array(intStride * (height + 1));
  for (let y = 0; y < height; y++) {
    let rowSum = 0;
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      rowSum += (eh[i] ?? 0) + (ev[i] ?? 0);
      edgeIntegral[(y + 1) * intStride + x + 1] = (edgeIntegral[y * intStride + x + 1] ?? 0) + rowSum;
    }
  }

  const rectMean = (x0: number, y0: number, x1: number, y1: number): number => {
    const ax = Math.max(0, Math.min(width, x0));
    const ay = Math.max(0, Math.min(height, y0));
    const bx = Math.max(0, Math.min(width, x1));
    const by = Math.max(0, Math.min(height, y1));
    if (bx <= ax || by <= ay) return 0;
    const total =
      (edgeIntegral[by * intStride + bx] ?? 0) -
      (edgeIntegral[ay * intStride + bx] ?? 0) -
      (edgeIntegral[by * intStride + ax] ?? 0) +
      (edgeIntegral[ay * intStride + ax] ?? 0);
    return total / ((bx - ax) * (by - ay));
  };

  let best: CoarseHit | null = null;
  const margin = 3;

  for (let side = minSide; side <= maxSide; side += 2) {
    const pad = Math.max(2, Math.round(side * 0.1));
    const span = side - 2 * pad;
    if (span <= 4) continue;

    for (let y0 = margin; y0 + side < height - margin; y0 += 2) {
      const topBase = y0 * rowStride;
      const botBase = (y0 + side) * rowStride;
      for (let x0 = margin; x0 + side < width - margin; x0 += 2) {
        const top = ((rowPref[topBase + x0 + side - pad] ?? 0) - (rowPref[topBase + x0 + pad] ?? 0)) / span;
        const bot = ((rowPref[botBase + x0 + side - pad] ?? 0) - (rowPref[botBase + x0 + pad] ?? 0)) / span;
        const left = ((colPref[x0 * colStride + y0 + side - pad] ?? 0) - (colPref[x0 * colStride + y0 + pad] ?? 0)) / span;
        const right =
          ((colPref[(x0 + side) * colStride + y0 + side - pad] ?? 0) - (colPref[(x0 + side) * colStride + y0 + pad] ?? 0)) /
          span;

        const minEdge = Math.min(top, bot, left, right);
        if (minEdge < MIN_COARSE_SIDE) continue;
        const meanEdge = (top + bot + left + right) / 4;

        // Küpün dışındaki yakın şerit sakin (arka plan) olmalıdır; küp içi alt kareleri eler.
        const outNoise =
          (rectMean(x0, y0 - 6, x0 + side, y0 - 3) +
            rectMean(x0, y0 + side + 3, x0 + side, y0 + side + 6) +
            rectMean(x0 - 6, y0, x0 - 3, y0 + side) +
            rectMean(x0 + side + 3, y0, x0 + side + 6, y0 + side)) /
          4;

        const score = 0.55 * meanEdge + 0.45 * minEdge - 0.35 * outNoise;
        if (!best || score > best.score) best = { x0, y0, side, score };
      }
    }
  }
  return best;
}

/** İnce görüntüde eğik bir karenin dört kenarı boyunca iç-dış renk geçişini puanlar. */
function scoreOriented(image: SmallImage, cx: number, cy: number, side: number, degrees: number): OrientedScore {
  const { width, height, r, g, b } = image;
  const rad = (degrees * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const half = side / 2;
  const samples = 18;
  const gap = 1.5;

  const edgeContrast = (u: number, v: number, nu: number, nv: number): number => {
    const ix1 = Math.round(cx + (u - nu * gap) * cos - (v - nv * gap) * sin);
    const iy1 = Math.round(cy + (u - nu * gap) * sin + (v - nv * gap) * cos);
    const ix2 = Math.round(cx + (u + nu * gap) * cos - (v + nv * gap) * sin);
    const iy2 = Math.round(cy + (u + nu * gap) * sin + (v + nv * gap) * cos);
    if (ix1 < 0 || iy1 < 0 || ix1 >= width || iy1 >= height) return 0;
    if (ix2 < 0 || iy2 < 0 || ix2 >= width || iy2 >= height) return 0;
    const i1 = iy1 * width + ix1;
    const i2 = iy2 * width + ix2;
    const diff = Math.hypot((r[i1] ?? 0) - (r[i2] ?? 0), (g[i1] ?? 0) - (g[i2] ?? 0), (b[i1] ?? 0) - (b[i2] ?? 0));
    return diff / (diff + CONTRAST_HALF);
  };

  let top = 0;
  let bot = 0;
  let left = 0;
  let right = 0;
  for (let k = 0; k < samples; k++) {
    const along = -0.8 * half + (1.6 * half * k) / (samples - 1);
    top += edgeContrast(along, -half, 0, -1);
    bot += edgeContrast(along, half, 0, 1);
    left += edgeContrast(-half, along, -1, 0);
    right += edgeContrast(half, along, 1, 0);
  }
  top /= samples;
  bot /= samples;
  left /= samples;
  right /= samples;

  const minSide = Math.min(top, bot, left, right);
  const meanSide = (top + bot + left + right) / 4;
  return { score: 0.55 * meanSide + 0.45 * minSide, minSide };
}

/**
 * İç ızgara çizgileri dokuyla (tüy, sim, emoji, zımpara) örtüldüğünde yedek yöntem:
 * yüzün dış kare sınırını bulur ve onu 3×3 ızgaraya böler.
 */
export function findOuterFace(frame: Frame, settings: VisionSettings): Lattice | null {
  const { image: coarse, scale: coarseScale } = downsample(frame, COARSE_SHORT);
  const coarseShort = Math.min(coarse.width, coarse.height);
  const minRatio = Math.max(MIN_FACE_RATIO, settings.minSide * 3);
  const maxRatio = Math.min(MAX_FACE_RATIO, settings.maxSide * 3);
  const minSide = Math.max(12, Math.round(minRatio * coarseShort));
  const maxSide = Math.round(maxRatio * coarseShort);
  if (minSide >= maxSide) return null;

  const centerX = (coarse.width - 1) / 2;
  const centerY = (coarse.height - 1) / 2;
  let best: { cx: number; cy: number; side: number; degrees: number; score: number } | null = null;

  for (const degrees of COARSE_ANGLES) {
    const rotated = rotateImage(coarse, degrees);
    const hit = searchAxisAligned(rotated, minSide, maxSide);
    if (!hit) continue;
    if (!best || hit.score > best.score) {
      const rcx = hit.x0 + hit.side / 2 - centerX;
      const rcy = hit.y0 + hit.side / 2 - centerY;
      const rad = (degrees * Math.PI) / 180;
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);
      best = {
        cx: centerX + rcx * cos - rcy * sin,
        cy: centerY + rcx * sin + rcy * cos,
        side: hit.side,
        degrees,
        score: hit.score,
      };
    }
  }

  if (!best || best.score < MIN_COARSE_SCORE) return null;

  const { image: fine, scale: fineScale } = downsample(frame, FINE_SHORT);
  const fineShort = Math.min(fine.width, fine.height);
  const fineMin = minRatio * fineShort;
  const fineMax = maxRatio * fineShort;
  const start = {
    cx: ((best.cx + 0.5) * coarseScale) / fineScale - 0.5,
    cy: ((best.cy + 0.5) * coarseScale) / fineScale - 0.5,
    side: (best.side * coarseScale) / fineScale,
    degrees: best.degrees,
  };
  const found = settleOnWholeFace(fine, climb(fine, start, fineMin, fineMax), fineMin, fineMax);
  if (found.score < MIN_FINE_SCORE || found.minSide < MIN_FINE_SIDE) return null;
  return toLattice(found, fineScale, 0);
}

interface FaceSquare {
  cx: number;
  cy: number;
  side: number;
  degrees: number;
}

type ScoredSquare = FaceSquare & OrientedScore;

/** Kareyi, dört kenarındaki renk geçişi en güçlü olana dek küçük adımlarla oynatır. */
function climb(fine: SmallImage, start: FaceSquare, fineMin: number, fineMax: number): ScoredSquare {
  let { cx, cy, side, degrees } = start;
  let current = scoreOriented(fine, cx, cy, side, degrees);

  const steps: readonly (readonly [number, number, number])[] = [
    [2, 3, 4],
    [1, 1.5, 2],
    [0.5, 0.75, 1],
  ];
  for (const [dPos, dSide, dAngle] of steps) {
    let improved = true;
    for (let iter = 0; iter < 4 && improved; iter++) {
      improved = false;
      const moves: readonly (readonly [number, number, number, number])[] = [
        [dPos, 0, 0, 0],
        [-dPos, 0, 0, 0],
        [0, dPos, 0, 0],
        [0, -dPos, 0, 0],
        [0, 0, dSide, 0],
        [0, 0, -dSide, 0],
        [0, 0, 0, dAngle],
        [0, 0, 0, -dAngle],
      ];
      for (const [dx, dy, ds, da] of moves) {
        const nextSide = side + ds;
        if (nextSide < fineMin || nextSide > fineMax) continue;
        const nextAngle = degrees + da;
        if (Math.abs(nextAngle) > 45) continue;
        const candidate = scoreOriented(fine, cx + dx, cy + dy, nextSide, nextAngle);
        if (candidate.score > current.score + 1e-4) {
          cx += dx;
          cy += dy;
          side = nextSide;
          degrees = nextAngle;
          current = candidate;
          improved = true;
        }
      }
    }
  }

  return { cx, cy, side, degrees, ...current };
}

// Büyük aday, bulunan kareden biraz zayıf olabilir: zımpara gibi koyu yüzeyler zemine karışır.
const LARGER_FACE_SCORE = 0.8;
const LARGER_FACE_SIDE = 0.3;

/**
 * Karışık küpte yüzün içindeki 2×2'lik bölüm ya da bir sıra kaymış kare de dört güçlü kenar
 * verebilir. Bulunan kareyi içine alan büyük kareler ve bir sıra kaymış eşleri de sınanır.
 * Yüzün dışına taşan adayın bir kenarı zeminde kalır ve elenir.
 */
function settleOnWholeFace(fine: SmallImage, found: ScoredSquare, fineMin: number, fineMax: number): ScoredSquare {
  const rad = (found.degrees * Math.PI) / 180;
  const shifted = (right: number, down: number, side: number): FaceSquare => ({
    cx: found.cx + right * Math.cos(rad) - down * Math.sin(rad),
    cy: found.cy + right * Math.sin(rad) + down * Math.cos(rad),
    side,
    degrees: found.degrees,
  });

  let best = found;
  for (const cells of [1, 2]) {
    // Bulunan kare aslında `cells`×`cells` hücreyse yüzün tamamı bu boydadır.
    const cell = found.side / cells;
    const side = cell * 3;
    if (side > fineMax) continue;
    const reach = (3 - cells) / 2;
    for (let down = -reach; down <= reach; down++) {
      for (let right = -reach; right <= reach; right++) {
        const candidate = climb(fine, shifted(right * cell, down * cell, side), fineMin, fineMax);
        if (candidate.side < found.side * 1.25 || candidate.minSide < LARGER_FACE_SIDE) continue;
        if (candidate.score < LARGER_FACE_SCORE * found.score) continue;
        if (best === found || candidate.score > best.score) best = candidate;
      }
    }
  }
  if (best !== found) return best;

  const cell = found.side / 3;
  for (let down = -1; down <= 1; down++) {
    for (let right = -1; right <= 1; right++) {
      const candidate = { ...shifted(right * cell, down * cell, found.side) };
      const score = scoreOriented(fine, candidate.cx, candidate.cy, candidate.side, candidate.degrees);
      if (score.minSide > best.minSide + 0.1 && score.score > best.score) best = { ...candidate, ...score };
    }
  }
  return best;
}

/** Karelerden kurulan ızgaranın gerçekten yüzün tamamına oturduğunu dış kenarlardan denetler. */
export function checkWholeFace(frame: Frame, settings: VisionSettings, lattice: Lattice): Lattice {
  const { image: fine, scale } = downsample(frame, FINE_SHORT);
  const short = Math.min(fine.width, fine.height);
  const square: FaceSquare = {
    cx: (lattice.origin.x + lattice.u.x + lattice.v.x) / scale - 0.5,
    cy: (lattice.origin.y + lattice.u.y + lattice.v.y) / scale - 0.5,
    side: (3 * Math.hypot(lattice.u.x, lattice.u.y)) / scale,
    degrees: (Math.atan2(lattice.u.y, lattice.u.x) * 180) / Math.PI,
  };
  const found = { ...square, ...scoreOriented(fine, square.cx, square.cy, square.side, square.degrees) };
  const minRatio = Math.max(MIN_FACE_RATIO, settings.minSide * 3);
  const maxRatio = Math.min(MAX_FACE_RATIO, settings.maxSide * 3);
  const whole = settleOnWholeFace(fine, found, minRatio * short, maxRatio * short);
  return whole === found ? lattice : toLattice(whole, scale, lattice.matched);
}

function toLattice({ cx, cy, side, degrees }: FaceSquare, fineScale: number, matched: number): Lattice {
  const fullCx = (cx + 0.5) * fineScale;
  const fullCy = (cy + 0.5) * fineScale;
  const fullSide = side * fineScale;
  const step = fullSide / 3;
  const rad = (degrees * Math.PI) / 180;
  const u = { x: step * Math.cos(rad), y: step * Math.sin(rad) };
  const v = { x: -u.y, y: u.x };
  const origin = { x: fullCx - u.x - v.x, y: fullCy - u.y - v.y };
  return { origin, u, v, matched };
}
