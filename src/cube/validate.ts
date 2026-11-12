import { FACES, isFace, type Face, type Facelets } from './facelets';

export type ValidationReason =
  | 'length'
  | 'symbols'
  | 'counts'
  | 'centers'
  | 'corner-piece'
  | 'edge-piece'
  | 'duplicate-piece'
  | 'corner-twist'
  | 'edge-flip'
  | 'parity';

export type ValidationResult = { ok: true } | { ok: false; reason: ValidationReason };

/** Yüz harfi ve 1–9 arası kare numarasından dizideki sırayı verir. */
function at(face: Face, number: number): number {
  return FACES.indexOf(face) * 9 + number - 1;
}

// Her köşe yuvasının üç karesi: önce U/D karesi, sonra saat yönünde diğer ikisi.
const CORNER_SLOTS: readonly (readonly [number, number, number])[] = [
  [at('U', 9), at('R', 1), at('F', 3)],
  [at('U', 7), at('F', 1), at('L', 3)],
  [at('U', 1), at('L', 1), at('B', 3)],
  [at('U', 3), at('B', 1), at('R', 3)],
  [at('D', 3), at('F', 9), at('R', 7)],
  [at('D', 1), at('L', 9), at('F', 7)],
  [at('D', 7), at('B', 9), at('L', 7)],
  [at('D', 9), at('R', 9), at('B', 7)],
];

const CORNER_PIECES: readonly string[] = ['URF', 'UFL', 'ULB', 'UBR', 'DFR', 'DLF', 'DBL', 'DRB'];

const EDGE_SLOTS: readonly (readonly [number, number])[] = [
  [at('U', 6), at('R', 2)],
  [at('U', 8), at('F', 2)],
  [at('U', 4), at('L', 2)],
  [at('U', 2), at('B', 2)],
  [at('D', 6), at('R', 8)],
  [at('D', 2), at('F', 8)],
  [at('D', 4), at('L', 8)],
  [at('D', 8), at('B', 8)],
  [at('F', 6), at('R', 4)],
  [at('F', 4), at('L', 6)],
  [at('B', 6), at('L', 4)],
  [at('B', 4), at('R', 6)],
];

const EDGE_PIECES: readonly string[] = [
  'UR', 'UF', 'UL', 'UB', 'DR', 'DF', 'DL', 'DB', 'FR', 'FL', 'BL', 'BR',
];

function isOddPermutation(permutation: readonly number[]): boolean {
  let inversions = 0;
  for (let i = 0; i < permutation.length; i++) {
    for (let j = i + 1; j < permutation.length; j++) {
      if ((permutation[i] ?? 0) > (permutation[j] ?? 0)) inversions++;
    }
  }
  return inversions % 2 === 1;
}

function fail(reason: ValidationReason): ValidationResult {
  return { ok: false, reason };
}

export function validateCube(facelets: Facelets): ValidationResult {
  if (facelets.length !== 54) return fail('length');
  if (![...facelets].every(isFace)) return fail('symbols');
  for (const face of FACES) {
    if ([...facelets].filter((c) => c === face).length !== 9) return fail('counts');
  }
  for (const face of FACES) {
    if (facelets[at(face, 5)] !== face) return fail('centers');
  }

  const cornerPermutation: number[] = [];
  let twist = 0;
  for (const slot of CORNER_SLOTS) {
    const colors = slot.map((index) => facelets[index] ?? '');
    const orientation = colors.findIndex((c) => c === 'U' || c === 'D');
    if (orientation === -1) return fail('corner-piece');
    const name = [0, 1, 2].map((k) => colors[(orientation + k) % 3]).join('');
    const piece = CORNER_PIECES.indexOf(name);
    if (piece === -1) return fail('corner-piece');
    cornerPermutation.push(piece);
    twist += orientation;
  }
  if (new Set(cornerPermutation).size !== 8) return fail('duplicate-piece');

  const edgePermutation: number[] = [];
  let flip = 0;
  for (const slot of EDGE_SLOTS) {
    const name = slot.map((index) => facelets[index] ?? '').join('');
    const straight = EDGE_PIECES.indexOf(name);
    const flipped = EDGE_PIECES.indexOf(`${name[1] ?? ''}${name[0] ?? ''}`);
    if (straight === -1 && flipped === -1) return fail('edge-piece');
    edgePermutation.push(straight !== -1 ? straight : flipped);
    if (straight === -1) flip++;
  }
  if (new Set(edgePermutation).size !== 12) return fail('duplicate-piece');

  if (twist % 3 !== 0) return fail('corner-twist');
  if (flip % 2 !== 0) return fail('edge-flip');
  if (isOddPermutation(cornerPermutation) !== isOddPermutation(edgePermutation)) return fail('parity');
  return { ok: true };
}
