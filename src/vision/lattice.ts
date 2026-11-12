import type { Point } from './frame';
import type { Square } from './squares';

/** 3×3 ızgara: (satır, sütun) hücresinin ortası = origin + sütun·u + satır·v. */
export interface Lattice {
  origin: Point;
  u: Point;
  v: Point;
  /** Dokuz hücreden kaçında kare bulundu. */
  matched: number;
}

/** Kenar sayılan pikseller (1) ve düz bölgeler (0); `findBoundaries` üretir. */
export interface Boundaries {
  mask: Uint8Array;
  width: number;
  height: number;
}

interface Match {
  row: number;
  col: number;
  square: Square;
}

interface Fit {
  origin: Point;
  u: Point;
  v: Point;
  matches: Match[];
  score: number;
}

// İki komşu karenin ortaları arasındaki uzaklık, kare kenarının bu katları arasındadır.
const MIN_PITCH = 0.9;
const MAX_PITCH = 1.6;
// Komşu kareler birbirine yakın boydadır.
const MAX_SIDE_RATIO = 1.45;
// Bir kare, beklenen hücre ortasına adımın bu oranından yakınsa o hücreye sayılır.
const TOLERANCE = 0.3;
// Izgara çizgilerinin en az bu kadarı görüntüdeki kenarlara oturmalıdır.
const MIN_LINE_SCORE = 0.6;
const LINE_SAMPLES = 30;

function matchCells(squares: readonly Square[], origin: Point, u: Point, v: Point, side: number): Match[] {
  const reach = TOLERANCE * Math.hypot(u.x, u.y);
  const used = new Set<Square>();
  const matches: Match[] = [];
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      const x = origin.x + col * u.x + row * v.x;
      const y = origin.y + col * u.y + row * v.y;
      let best: Square | undefined;
      let bestDistance = reach;
      for (const square of squares) {
        if (used.has(square)) continue;
        if (square.side > side * MAX_SIDE_RATIO || side > square.side * MAX_SIDE_RATIO) continue;
        const distance = Math.hypot(square.x - x, square.y - y);
        if (distance <= bestDistance) {
          best = square;
          bestDistance = distance;
        }
      }
      if (best) {
        used.add(best);
        matches.push({ row, col, square: best });
      }
    }
  }
  return matches;
}

/**
 * Izgaranın sekiz çizgisinin (dört yatay, dört dikey) ne kadarının kenara oturduğunu ölçer;
 * hücre ortalarındaki kenarları da ceza olarak düşer. Görüntü dışına taşan noktalar boş sayılır.
 */
function lineScore(boundaries: Boundaries, origin: Point, u: Point, v: Point): number {
  const { mask, width, height } = boundaries;
  const at = (col: number, row: number): number => {
    const x = Math.round(origin.x + col * u.x + row * v.x);
    const y = Math.round(origin.y + col * u.y + row * v.y);
    if (x < 0 || y < 0 || x >= width || y >= height) return 0;
    return mask[y * width + x] ? 1 : 0;
  };

  let onLines = 0;
  for (let line = 0; line < 4; line++) {
    for (let sample = 0; sample <= LINE_SAMPLES; sample++) {
      const along = -0.5 + (3 * sample) / LINE_SAMPLES;
      onLines += at(along, line - 0.5) + at(line - 0.5, along);
    }
  }
  let inCells = 0;
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      for (const [dx, dy] of [[0, 0], [0.15, 0], [-0.15, 0], [0, 0.15], [0, -0.15]] as const) {
        inCells += at(col + dx, row + dy);
      }
    }
  }
  return onLines / (8 * (LINE_SAMPLES + 1)) - inCells / 45;
}

/** sütun·p + satır·q + k = hedef denklemlerini en küçük karelerle çözer; [p, q, k] döner. */
function fitPlane(matches: readonly Match[], target: (square: Square) => number): [number, number, number] | null {
  let cc = 0;
  let cr = 0;
  let c1 = 0;
  let rr = 0;
  let r1 = 0;
  let ct = 0;
  let rt = 0;
  let t1 = 0;
  for (const { row, col, square } of matches) {
    const value = target(square);
    cc += col * col;
    cr += col * row;
    c1 += col;
    rr += row * row;
    r1 += row;
    ct += col * value;
    rt += row * value;
    t1 += value;
  }
  const n = matches.length;
  const det = cc * (rr * n - r1 * r1) - cr * (cr * n - r1 * c1) + c1 * (cr * r1 - rr * c1);
  if (Math.abs(det) < 1e-9) return null;
  const p = (ct * (rr * n - r1 * r1) - cr * (rt * n - r1 * t1) + c1 * (rt * r1 - rr * t1)) / det;
  const q = (cc * (rt * n - r1 * t1) - ct * (cr * n - r1 * c1) + c1 * (cr * t1 - rt * c1)) / det;
  const k = (cc * (rr * t1 - rt * r1) - cr * (cr * t1 - rt * c1) + ct * (cr * r1 - rr * c1)) / det;
  return [p, q, k];
}

/** Izgarayı, sütunlar görüntüde sağa ve satırlar aşağıya gidecek biçimde yeniden adlandırır. */
function upright(origin: Point, u: Point, v: Point, matched: number): Lattice {
  const middle = { x: origin.x + u.x + v.x, y: origin.y + u.y + v.y };
  const back = (point: Point): Point => ({ x: -point.x, y: -point.y });
  const turns: [Point, Point][] = [
    [u, v],
    [v, back(u)],
    [back(u), back(v)],
    [back(v), u],
  ];
  let best = turns[0] as [Point, Point];
  for (const turn of turns) if (turn[0].x > best[0].x) best = turn;
  const [right, down] = best;
  return {
    origin: { x: middle.x - right.x - down.x, y: middle.y - right.y - down.y },
    u: right,
    v: down,
    matched,
  };
}

/**
 * Karelerden 3×3 ızgarayı kurar (taslak bölüm 7.2, adım 3).
 *
 * Yan yana iki kare ızgaranın adımını ve yönünü verir. Izgaranın nerede başladığı, çizgilerinin
 * görüntüdeki kenarlara ne kadar oturduğuna bakılarak seçilir. Böylece dokuz karenin hepsinin
 * tek tek bulunması gerekmez; boşluksuz küplerde ve elle örtülen karelerde eksikler tamamlanır.
 */
export function fitLattice(squares: readonly Square[], boundaries: Boundaries, minSquares: number): Lattice | null {
  let best: Fit | undefined;

  for (const a of squares) {
    for (const b of squares) {
      if (a === b) continue;
      const side = (a.side + b.side) / 2;
      if (a.side > b.side * MAX_SIDE_RATIO || b.side > a.side * MAX_SIDE_RATIO) continue;
      const u = { x: b.x - a.x, y: b.y - a.y };
      const pitch = Math.hypot(u.x, u.y);
      if (pitch < MIN_PITCH * side || pitch > MAX_PITCH * side) continue;
      const v = { x: -u.y, y: u.x };

      // a karesi (row, col) hücresinde, b onun sağındaki hücrede olsun.
      for (let row = 0; row < 3; row++) {
        for (let col = 0; col < 2; col++) {
          const origin = { x: a.x - col * u.x - row * v.x, y: a.y - col * u.y - row * v.y };
          const matches = matchCells(squares, origin, u, v, side);
          if (matches.length < minSquares) continue;
          const score = lineScore(boundaries, origin, u, v) + matches.length / 100;
          if (!best || score > best.score) best = { origin, u, v, matches, score };
        }
      }
    }
  }

  if (!best || best.score - best.matches.length / 100 < MIN_LINE_SCORE) return null;

  // Yeterince kare varsa ızgarayı onlara en küçük karelerle oturt; yoksa ilk tahmin kalır.
  const fitX = fitPlane(best.matches, (square) => square.x);
  const fitY = fitPlane(best.matches, (square) => square.y);
  if (fitX && fitY && best.matches.length >= 4) {
    const origin = { x: fitX[2], y: fitY[2] };
    const u = { x: fitX[0], y: fitY[0] };
    const v = { x: fitX[1], y: fitY[1] };
    if (lineScore(boundaries, origin, u, v) >= lineScore(boundaries, best.origin, best.u, best.v)) {
      return upright(origin, u, v, best.matches.length);
    }
  }
  return upright(best.origin, best.u, best.v, best.matches.length);
}
