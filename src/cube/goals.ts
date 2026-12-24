import type { Facelets } from './facelets';
import { centerOf, EDGES, CORNERS, faceOf, lettersAt, type PieceCells, type PieceKind } from './pieces';

/**
 * Bir aşamanın durum raporu. Parçalar renk harfleriyle (sıralı) anılır;
 * cümle katmanı bu harfleri profildeki adlara çevirir.
 */
export interface StageReport {
  done: boolean;
  /** Yerine oturmuş parçaların renk harfleri. */
  placed: string[][];
  /** Eksik ya da yanlış olan parçaların renk harfleri. */
  missing: string[][];
}

/** İlk katın rengi: kullanıcının tutuşunda alttaki ortanın rengi. */
export function holdColor(cube: Facelets): string {
  return cube[31] ?? 'U';
}

function report(pieces: readonly PieceCells[], cube: Facelets, placed: (piece: PieceCells) => boolean): StageReport {
  const good: string[][] = [];
  const bad: string[][] = [];
  for (const piece of pieces) {
    const letters = [...lettersAt(cube, piece.cells)].sort();
    (placed(piece) ? good : bad).push(letters);
  }
  return { done: bad.length === 0, placed: good, missing: bad };
}

function holdStickerOn(cube: Facelets, cells: readonly number[], hold: string, face: string): boolean {
  const index = cells.findIndex((cell) => cube[cell] === hold);
  return index >= 0 && faceOf(cells[index] as number) === face;
}

/**
 * Papatya: ilk kat renginden dört kenar, üst ortanın çevresinde ve rengi yukarı bakıyor.
 * Üst katman döndürüldüğünde papatya bozulmaz; konum önemli değildir.
 */
export function daisyGoal(cube: Facelets): StageReport {
  const hold = holdColor(cube);
  return report(
    EDGES.filter((piece) => lettersAt(cube, piece.cells).includes(hold)),
    cube,
    (piece) => piece.position[1] === 1 && holdStickerOn(cube, piece.cells, hold, 'U'),
  );
}

function sideMatchesCenter(cube: Facelets, cells: readonly number[], hold: string): boolean {
  const index = cells.findIndex((cell) => cube[cell] !== hold);
  if (index < 0) return false;
  const face = faceOf(cells[index] as number);
  return cube[centerOf(face)] === cube[cells[index] as number];
}

/**
 * İlk artı: dört kenar altta, rengi aşağı bakıyor ve yan rengi kendi yan ortasıyla aynı.
 * Papatyadaki kenarlar sırayla indirilirken üst katman dönmesi papatyayı bozmaz.
 */
export function crossGoal(cube: Facelets): StageReport {
  const hold = holdColor(cube);
  return report(
    EDGES.filter((piece) => lettersAt(cube, piece.cells).includes(hold)),
    cube,
    (piece) => piece.position[1] === -1 && holdStickerOn(cube, piece.cells, hold, 'D') && sideMatchesCenter(cube, piece.cells, hold),
  );
}

/**
 * İlk kat: artı tam ve dört köşe yerinde, doğru yönde. Köşenin üç rengi de
 * kendi yüzünün orta rengiyle aynı olmalıdır.
 */
export function firstLayerGoal(cube: Facelets): StageReport {
  const hold = holdColor(cube);
  const cross = crossGoal(cube);
  const corners = report(
    CORNERS.filter((piece) => lettersAt(cube, piece.cells).includes(hold)),
    cube,
    (piece) =>
      piece.position[1] === -1 &&
      holdStickerOn(cube, piece.cells, hold, 'D') &&
      sideMatchesCenter(cube, piece.cells, hold),
  );
  return {
    done: cross.done && corners.done,
    placed: [...cross.placed, ...corners.placed],
    missing: cross.missing.length > 0 ? cross.missing : corners.missing,
  };
}

/** Üst katın rengi: kullanıcının tutuşunda üstteki ortanın rengi. */
export function topColor(cube: Facelets): string {
  return cube[4] ?? 'D';
}

/** Parçanın her karesi bulunduğu yüzün orta rengiyle aynı mı? */
function pieceSolved(cube: Facelets, cells: readonly number[]): boolean {
  return cells.every((cell) => cube[cell] === cube[centerOf(faceOf(cell))]);
}

/** Önceki aşama bitmediyse onun eksiklerini öne alır; bitmişse bu aşamanın raporunu verir. */
function chain(previous: StageReport, own: StageReport): StageReport {
  return {
    done: previous.done && own.done,
    placed: [...previous.placed, ...own.placed],
    missing: previous.done ? own.missing : previous.missing,
  };
}

/** Orta kat: ilk kat tam ve iki rengi de yan renk olan dört kenar orta katta, renkleri yerinde. */
export function middleGoal(cube: Facelets): StageReport {
  const hold = holdColor(cube);
  const top = topColor(cube);
  const own = report(
    EDGES.filter((piece) => {
      const letters = lettersAt(cube, piece.cells);
      return !letters.includes(hold) && !letters.includes(top);
    }),
    cube,
    (piece) => piece.position[1] === 0 && pieceSolved(cube, piece.cells),
  );
  return chain(firstLayerGoal(cube), own);
}

function topEdges(cube: Facelets): PieceCells[] {
  const top = topColor(cube);
  return EDGES.filter((piece) => lettersAt(cube, piece.cells).includes(top));
}

function topCorners(cube: Facelets): PieceCells[] {
  const top = topColor(cube);
  return CORNERS.filter((piece) => lettersAt(cube, piece.cells).includes(top));
}

/** Üst artı: üst renkten dört kenar üstte, üst rengi yukarı bakıyor (yan renkleri henüz önemsiz). */
export function topCrossGoal(cube: Facelets): StageReport {
  const top = topColor(cube);
  const own = report(topEdges(cube), cube, (piece) => piece.position[1] === 1 && holdStickerOn(cube, piece.cells, top, 'U'));
  return chain(middleGoal(cube), own);
}

/** Üst kenarlar: üst artının dört kenarının yan renkleri de kendi ortalarıyla aynı. */
export function topEdgesGoal(cube: Facelets): StageReport {
  const own = report(topEdges(cube), cube, (piece) => piece.position[1] === 1 && pieceSolved(cube, piece.cells));
  return chain(topCrossGoal(cube), own);
}

/** Köşenin bulunduğu yer, renklerinin gerektirdiği yer mi? (Yönü önemsiz.) */
function cornerAtHome(cube: Facelets, piece: PieceCells): boolean {
  const letters = lettersAt(cube, piece.cells).sort().join('');
  const centers = piece.cells.map((cell) => cube[centerOf(faceOf(cell))] ?? '').sort().join('');
  return letters === centers;
}

/** Üst köşelerin yeri: dört üst köşe doğru yerde; yönleri henüz önemsiz. */
export function topCornersGoal(cube: Facelets): StageReport {
  const own = report(topCorners(cube), cube, (piece) => cornerAtHome(cube, piece));
  return chain(topEdgesGoal(cube), own);
}

/** Son aşama: dört üst köşe doğru yönde; küp çözülmüştür. */
export function solvedGoal(cube: Facelets): StageReport {
  const own = report(topCorners(cube), cube, (piece) => pieceSolved(cube, piece.cells));
  return chain(topCornersGoal(cube), own);
}

export type Stage =
  | 'daisy'
  | 'cross'
  | 'corners'
  | 'middle'
  | 'topCross'
  | 'topEdges'
  | 'topCorners'
  | 'topTwist';

/** Katman katman yöntemin aşamaları, sırasıyla. */
export const STAGES: readonly Stage[] = ['daisy', 'cross', 'corners', 'middle', 'topCross', 'topEdges', 'topCorners', 'topTwist'];

export const STAGE_KIND: Record<Stage, PieceKind> = {
  daisy: 'edge',
  cross: 'edge',
  corners: 'corner',
  middle: 'edge',
  topCross: 'edge',
  topEdges: 'edge',
  topCorners: 'corner',
  topTwist: 'corner',
};

const GOALS: Record<Stage, (cube: Facelets) => StageReport> = {
  daisy: daisyGoal,
  cross: crossGoal,
  corners: firstLayerGoal,
  middle: middleGoal,
  topCross: topCrossGoal,
  topEdges: topEdgesGoal,
  topCorners: topCornersGoal,
  topTwist: solvedGoal,
};

export function stageGoal(stage: Stage): (cube: Facelets) => StageReport {
  return GOALS[stage];
}
