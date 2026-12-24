import { FACES, isFace, type Face, type Facelets } from './facelets';

export type Turns = 1 | 2 | 3;

export interface Move {
  face: Face;
  /** 1 = saat yönünde çeyrek tur, 2 = yarım tur, 3 = saat yönünün tersine çeyrek tur. */
  turns: Turns;
}

type Vec = readonly [number, number, number];

interface Frame {
  normal: Vec;
  right: Vec;
  down: Vec;
}

// x sağa, y yukarı, z kullanıcıya doğru. "right" sütunun, "down" satırın arttığı yön.
const FRAMES: Record<Face, Frame> = {
  U: { normal: [0, 1, 0], right: [1, 0, 0], down: [0, 0, 1] },
  R: { normal: [1, 0, 0], right: [0, 0, -1], down: [0, -1, 0] },
  F: { normal: [0, 0, 1], right: [1, 0, 0], down: [0, -1, 0] },
  D: { normal: [0, -1, 0], right: [1, 0, 0], down: [0, 0, -1] },
  L: { normal: [-1, 0, 0], right: [0, 0, 1], down: [0, -1, 0] },
  B: { normal: [0, 0, -1], right: [-1, 0, 0], down: [0, -1, 0] },
};

export interface Sticker {
  position: Vec;
  normal: Vec;
}

function addScaled(a: Vec, b: Vec, scale: number): Vec {
  return [a[0] + b[0] * scale, a[1] + b[1] * scale, a[2] + b[2] * scale];
}

function dot(a: Vec, b: Vec): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function cross(a: Vec, b: Vec): Vec {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

/** Eksenin ucundan bakınca saat yönünde 90 derece döndürür. */
function rotateClockwise(v: Vec, axis: Vec): Vec {
  const along = dot(axis, v);
  const c = cross(axis, v);
  return [axis[0] * along - c[0], axis[1] * along - c[1], axis[2] * along - c[2]];
}

function stickerKey(sticker: Sticker): string {
  return `${sticker.position.join(',')}|${sticker.normal.join(',')}`;
}

export const STICKERS: Sticker[] = FACES.flatMap((face) => {
  const frame = FRAMES[face];
  return Array.from({ length: 9 }, (_, k) => {
    const row = Math.floor(k / 3);
    const col = k % 3;
    const position = addScaled(addScaled(frame.normal, frame.right, col - 1), frame.down, row - 1);
    return { position, normal: frame.normal };
  });
});

const INDEX_BY_KEY = new Map(STICKERS.map((sticker, index) => [stickerKey(sticker), index]));

/** permutation[hedef] = kaynak */
function buildQuarterTurn(face: Face): number[] {
  const axis = FRAMES[face].normal;
  const permutation = STICKERS.map((_, index) => index);
  STICKERS.forEach((sticker, source) => {
    if (dot(sticker.position, axis) !== 1) return;
    const moved: Sticker = {
      position: rotateClockwise(sticker.position, axis),
      normal: rotateClockwise(sticker.normal, axis),
    };
    const target = INDEX_BY_KEY.get(stickerKey(moved));
    if (target === undefined) throw new Error(`sticker not found: ${stickerKey(moved)}`);
    permutation[target] = source;
  });
  return permutation;
}

const QUARTER_TURNS = Object.fromEntries(
  FACES.map((face) => [face, buildQuarterTurn(face)]),
) as Record<Face, number[]>;

export function applyMove(facelets: Facelets, move: Move): Facelets {
  const permutation = QUARTER_TURNS[move.face];
  let current = facelets;
  for (let i = 0; i < move.turns; i++) {
    const before = current;
    current = permutation.map((source) => before[source]).join('');
  }
  return current;
}

export function applyMoves(facelets: Facelets, moves: readonly Move[]): Facelets {
  return moves.reduce(applyMove, facelets);
}

export function parseMoves(text: string): Move[] {
  return text
    .trim()
    .split(/\s+/)
    .filter((token) => token.length > 0)
    .map((token): Move => {
      const face = token[0] ?? '';
      const suffix = token.slice(1);
      if (!isFace(face)) throw new Error(`unknown move: ${token}`);
      if (suffix === '') return { face, turns: 1 };
      if (suffix === '2') return { face, turns: 2 };
      if (suffix === "'") return { face, turns: 3 };
      throw new Error(`unknown move: ${token}`);
    });
}

const SUFFIX: Record<Turns, string> = { 1: '', 2: '2', 3: "'" };

export function formatMoves(moves: readonly Move[]): string {
  return moves.map((move) => `${move.face}${SUFFIX[move.turns]}`).join(' ');
}

export function invertMoves(moves: readonly Move[]): Move[] {
  return [...moves].reverse().map((move) => ({ face: move.face, turns: (4 - move.turns) as Turns }));
}
