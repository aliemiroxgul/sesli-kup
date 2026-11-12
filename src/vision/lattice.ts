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

interface Match {
  row: number;
  col: number;
  square: Square;
}

interface Fit {
  matches: Match[];
  error: number;
}

// İki komşu karenin ortaları arasındaki uzaklık, kare kenarının bu katları arasındadır.
const MIN_PITCH = 0.9;
const MAX_PITCH = 1.6;
// Komşu kareler birbirine yakın boydadır.
const MAX_SIDE_RATIO = 1.45;
// Bir kare, beklenen hücre ortasına adımın bu oranından yakınsa o hücreye sayılır.
const TOLERANCE = 0.3;

function matchCells(squares: readonly Square[], origin: Point, u: Point, v: Point, side: number): Fit {
  const reach = TOLERANCE * Math.hypot(u.x, u.y);
  const used = new Set<Square>();
  const matches: Match[] = [];
  let error = 0;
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
        error += bestDistance;
      }
    }
  }
  return { matches, error };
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
 * Karelerden 3×3 ızgarayı kurar (taslak bölüm 7.2, adım 3). Eksik kareler ızgara düzeninden
 * tamamlanır; ama bulunan kareler üç satıra ve üç sütuna yayılmış olmalıdır, yoksa ızgaranın
 * nerede başladığı bilinemez.
 */
export function fitLattice(squares: readonly Square[], minSquares: number): Lattice | null {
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
          const fit = matchCells(squares, origin, u, v, side);
          const better =
            !best ||
            fit.matches.length > best.matches.length ||
            (fit.matches.length === best.matches.length && fit.error < best.error);
          if (better) best = fit;
        }
      }
    }
  }

  if (!best || best.matches.length < minSquares) return null;
  const rows = new Set(best.matches.map((match) => match.row));
  const cols = new Set(best.matches.map((match) => match.col));
  if (rows.size < 3 || cols.size < 3) return null;

  const fitX = fitPlane(best.matches, (square) => square.x);
  const fitY = fitPlane(best.matches, (square) => square.y);
  if (!fitX || !fitY) return null;
  return upright(
    { x: fitX[2], y: fitY[2] },
    { x: fitX[0], y: fitY[0] },
    { x: fitX[1], y: fitY[1] },
    best.matches.length,
  );
}
