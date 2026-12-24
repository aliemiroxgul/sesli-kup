import { FACES, type Face, type Facelets } from './facelets';
import { STICKERS } from './moves';

/** Uzaydeki yön: x sağa, y yukarı, z kullanıcıya doğru. */
export type Vec3 = readonly [number, number, number];

export type PieceKind = 'edge' | 'corner';

/** Aynı parçayı oluşturan kareler: kenarda iki, köşede üç kare. Merkezler tek başına durur. */
export interface PieceCells {
  kind: PieceKind;
  /** Facelets dizinleri; aynı parçanın kareleri. */
  cells: number[];
  /** Parçanın uzaydeki yeri; parçanın bütün kareleri bu konumu paylaşır. */
  position: Vec3;
}

function samePosition(a: Vec3, b: Vec3): boolean {
  return a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
}

function buildPieces(): PieceCells[] {
  const pieces: PieceCells[] = [];
  STICKERS.forEach((sticker, index) => {
    const known = pieces.find((piece) => samePosition(piece.position, sticker.position));
    if (known) {
      (known.cells as number[]).push(index);
      return;
    }
    const axes = sticker.position.filter((value) => value !== 0).length;
    // Merkezler (tek kare) parça listesine girmez: yerleri yalnızca bütün küp dönüşüyle değişir.
    if (axes === 1) return;
    pieces.push({
      kind: axes === 3 ? 'corner' : 'edge',
      cells: [index],
      position: sticker.position as Vec3,
    });
  });
  return pieces;
}

/** Kenar ve köşe parçalarının kareleri; merkezler hariç. */
export const PIECES: readonly PieceCells[] = buildPieces();

export const EDGES: readonly PieceCells[] = PIECES.filter((piece) => piece.kind === 'edge');
export const CORNERS: readonly PieceCells[] = PIECES.filter((piece) => piece.kind === 'corner');

const NORMAL_FACES: Record<string, Face> = {
  '0,1,0': 'U',
  '1,0,0': 'R',
  '0,0,1': 'F',
  '0,-1,0': 'D',
  '-1,0,0': 'L',
  '0,0,-1': 'B',
};

/** Bir karenin baktığı yüz. */
export function faceOf(cell: number): Face {
  return NORMAL_FACES[STICKERS[cell]?.normal.join(',') ?? ''] ?? 'U';
}

/** Bir yüzün orta karesinin dizini. */
export function centerOf(face: Face): number {
  return FACES.indexOf(face) * 9 + 4;
}

/** Parçanın karelerindeki renk harfleri, kare sırasıyla. */
export function lettersAt(cube: Facelets, cells: readonly number[]): string[] {
  return cells.map((cell) => cube[cell] ?? '');
}

/** Parçayı renk harfleriyle arar; harf kümesi eşleşen ilk parçayı döner. */
export function findPiece(cube: Facelets, kind: PieceKind, letters: readonly string[]): PieceCells | undefined {
  const wanted = [...letters].sort().join('');
  const pieces = kind === 'edge' ? EDGES : CORNERS;
  return pieces.find((piece) => lettersAt(cube, piece.cells).sort().join('') === wanted);
}

/** Parçanın bütün karelerindeki yüzler; kare sırasıyla. */
export function facesOf(cells: readonly number[]): Face[] {
  return cells.map(faceOf);
}

/**
 * Köşenin hedef yeri: renk harfleri, komşu yüzlerin orta renkleriyle eşleşen
 * alt köşe konumu. Köşe renk kümesi tam bir alt köşeye işaret eder.
 */
export function cornerTarget(cube: Facelets, letters: readonly string[]): Vec3 | undefined {
  const wanted = [...letters].sort().join('');
  const slots = CORNERS.filter((piece) => piece.position[1] === -1);
  return slots.find((slot) => {
    const centers = slot.cells
      .map((_, index) => {
        const face = faceOf(slot.cells[index] as number);
        return cube[centerOf(face)] ?? '';
      })
      .sort()
      .join('');
    return centers === wanted;
  })?.position;
}
