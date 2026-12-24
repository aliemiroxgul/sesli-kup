import type { Facelets } from '../cube/facelets';
import { FACES, type Face } from '../cube/facelets';
import { applyMove, applyMoves, type Move, type Turns } from '../cube/moves';
import { rotateCube, type Axis } from '../cube/rotate';
import {
  crossGoal,
  daisyGoal,
  firstLayerGoal,
  holdColor,
  stageGoal,
  STAGE_KIND,
  STAGES,
  type Stage,
  type StageReport,
} from '../cube/goals';
import { lastLayersStep } from './lbl-last';
import { EDGES, faceOf, findPiece, centerOf, cornerTarget, lettersAt, type PieceCells, type PieceKind, type Vec3 } from '../cube/pieces';

const NORMALS: Record<Face, Vec3> = {
  U: [0, 1, 0],
  R: [1, 0, 0],
  F: [0, 0, 1],
  D: [0, -1, 0],
  L: [-1, 0, 0],
  B: [0, 0, -1],
};

const SEXY: readonly Move[] = [
  { face: 'R', turns: 1 },
  { face: 'U', turns: 1 },
  { face: 'R', turns: 3 },
  { face: 'U', turns: 3 },
];

/** Bir adım: gerekiyorsa önce bütün küp dönüşü (topaç), sonra söylenecek hamleler. */
export interface StageStep {
  /** Hamlelerden önce yapılan y ekseni bütün küp dönüşü (çeyrek tur). */
  turn?: 1 | 2 | 3;
  /** Bu adımda yerine konulacak parçanın renk harfleri (sıralı). */
  piece: string[];
  kind: PieceKind;
  /** Parçanın şu anki yeri (ipucu cümlesi için). */
  place: Vec3;
  moves: Move[];
}

function sameSpot(a: Vec3, b: Vec3): boolean {
  return a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
}

function move(face: Face, turns: Turns): Move {
  return { face, turns };
}

function atPosition(pieces: readonly PieceCells[], position: Vec3): PieceCells {
  const piece = pieces.find((piece) => sameSpot(piece.position, position));
  if (!piece) throw new Error(`no piece at ${position.join(',')}`);
  return piece;
}

/** Bir yüzün üstündeki kenar yuvası: o yüzün ortasının üstündeki kenar. */
function slotAbove(face: Face): PieceCells {
  const normal = NORMALS[face];
  return atPosition(EDGES, [normal[0], 1, normal[2]] as Vec3);
}

/** Yuva papatyada mı: o kubbedeki kenar, ilk kat rengini yukarı baktırıyor mu? */
function petalAt(cube: Facelets, slot: PieceCells): boolean {
  const hold = holdColor(cube);
  const letters = lettersAt(cube, slot.cells);
  const index = letters.indexOf(hold);
  return index >= 0 && faceOf(slot.cells[index] as number) === 'U';
}

/** Hedef kenar papatyaya oturmuş mu? */
function isPetal(cube: Facelets, letters: readonly string[]): boolean {
  const piece = findPiece(cube, 'edge', letters);
  if (!piece) return false;
  const hold = holdColor(cube);
  const index = piece.cells.findIndex((cell) => cube[cell] === hold);
  return piece.position[1] === 1 && index >= 0 && faceOf(piece.cells[index] as number) === 'U';
}

/** Bir konumu y ekseninde k çeyrek tur döndürür. */
function spinY(position: Vec3, turns: number): Vec3 {
  let [x, y, z] = position as [number, number, number];
  for (let i = 0; i < ((turns % 4) + 4) % 4; i++) {
    // y1: ön sola gider (sağ yüz öne gelir).
    [x, z] = [-z, x];
  }
  return [x, y, z] as Vec3;
}

/** Konumu hedefe getiren en küçük y dönüş sayısı; zaten hedefteyse 0. */
function turnsToReach(position: Vec3, target: Vec3): 0 | 1 | 2 | 3 {
  for (const turns of [0, 1, 2, 3] as const) {
    if (sameSpot(spinY(position, turns), target)) return turns;
  }
  throw new Error(`unreachable target: ${position.join(',')}`);
}

/**
 * Hedef yuvanın üstü boş olsun diye üst katmanı çevirir. Papatyadaki bir petal,
 * çıkarılacak yüzün üstündeyse kırılır; boş yuva oraya getirilir.
 */
function clearAbove(cube: Facelets, face: Face): { cube: Facelets; moves: Move[] } {
  const moves: Move[] = [];
  let working = cube;
  const slot = slotAbove(face);
  for (let i = 0; i < 4 && petalAt(working, slot); i++) {
    moves.push(move('U', 1));
    working = applyMove(working, moves[moves.length - 1] as Move);
  }
  return { cube: working, moves };
}

/** Bir kenarı papatyaya kuran hamleleri hesaplar (taslak bölüm 2.1, papatya satırı). */
function daisyMoves(cube: Facelets, piece: PieceCells, letters: readonly string[]): Move[] {
  const hold = holdColor(cube);
  const holdIndex = piece.cells.findIndex((cell) => cube[cell] === hold);
  const holdFace = faceOf(piece.cells[holdIndex] as number);
  const [x, y, z] = piece.position;

  // Üst katta ve rengi yukarı bakıyor: petal. (Hedef zaten kurulmuş; çağıran böyle bir adım istemez.)
  if (y === 1 && holdFace === 'U') return [];

  // Üst katta ama ters bakıyor: yan yüzü bir çevir, orta kata düşsün; orta kat kuralı uygulanır.
  if (y === 1) return [move(holdFace, 1)];

  const other = piece.cells.find((cell) => cube[cell] !== hold);
  const otherFace = other === undefined ? 'F' : faceOf(other);

  // Orta katta: komşu iki yan yüzden diğerini, kenarı üste getirip rengi yukarı baktıran yönde çevir.
  if (y === 0) {
    for (const turns of [1, 3] as Turns[]) {
      const cleared = clearAbove(cube, otherFace);
      const candidate = [...cleared.moves, move(otherFace, turns)];
      if (isPetal(applyMoves(cube, candidate), letters)) return candidate;
    }
    return [move(otherFace, 1)];
  }

  // Alt katta ve rengi aşağı bakıyor: bulunduğu yan yüzü iki tık çevir; doğrudan petal olur.
  if (holdFace === 'D') {
    const cleared = clearAbove(cube, otherFace);
    return [...cleared.moves, move(otherFace, 2)];
  }

  // Alt katta ve rengi yana bakıyor: önce petal kırmamak için boş yuvayı üste al,
  // sonra o yüzü bir çevir; kenar orta kata düşer, orta kat kuralı uygulanır.
  const clearedSide = clearAbove(cube, holdFace);
  return [...clearedSide.moves, move(holdFace, 1)];
}

/** Bir kenarı papatyadan artıya indirir (taslak bölüm 2.1, ilk artı satırı). */
function crossMoves(cube: Facelets, piece: PieceCells, letters: readonly string[]): Move[] {
  const hold = holdColor(cube);
  const other = piece.cells.find((cell) => cube[cell] !== hold);
  if (other === undefined) return daisyMoves(cube, piece, letters);

  // Petal değilse önce papatyaya çıkar; sonra buradan indirilir.
  if (!isPetal(cube, letters)) return daisyMoves(cube, piece, letters);

  const wanted = cube[other] ?? '';
  // Üst katmanı, kenarın yan rengi kendi ortasının üstüne gelene dek çevir.
  for (const turns of [0, 1, 2, 3] as const) {
    const rotated = applyMoves(cube, turns === 0 ? [] : [move('U', turns)]);
    const moved = findPiece(rotated, 'edge', letters);
    if (!moved) continue;
    const sideCell = moved.cells.find((cell) => rotated[cell] !== hold);
    if (sideCell === undefined) continue;
    const sideFace = faceOf(sideCell);
    if (rotated[centerOf(sideFace)] !== wanted) continue;
    const moves = turns === 0 ? [move(sideFace, 2)] : [move('U', turns), move(sideFace, 2)];
    const after = applyMoves(cube, moves);
    const done = findPiece(after, 'edge', letters);
    if (done && done.position[1] === -1 && faceOf(done.cells.find((cell) => after[cell] === hold) ?? 0) === 'D') {
      return moves;
    }
  }
  return [move('F', 2)];
}

/** Bir köşeyi ilk kata koyar; gereken topaç dönüşünü ayrı bir adım olarak döner. */
function cornerMoves(cube: Facelets, piece: PieceCells, letters: readonly string[]): StageStep | Move[] {
  const place = piece.position;
  const front = piece.position[1] === -1 && piece.position[0] === 1 && piece.position[2] === 1;

  // Alt katta, yanlış yerde: önce köşeyi sağ öne getirecek topaç dönüşü, sonra bir sağ dörtlü üste çıkarır.
  if (piece.position[1] === -1) {
    if (!front) {
      return { turn: turnsToReach(place, [1, -1, 1]) as 1 | 2 | 3, piece: [...letters].sort(), kind: 'corner', place, moves: [] };
    }
    return [...SEXY];
  }

  // Üst katta: hedef yeri sağ öne getirecek topaç dönüşü.
  const target = cornerTarget(cube, letters);
  if (!target) return [...SEXY];
  if (!sameSpot(target, [1, -1, 1])) {
    return { turn: turnsToReach(target, [1, -1, 1]) as 1 | 2 | 3, piece: [...letters].sort(), kind: 'corner', place, moves: [] };
  }

  // Hedef yeri sağ önde: köşeyi sağ ön üstün altına getir, sonra sağ dörtlüyü tekrarla.
  if (!sameSpot(place, [1, 1, 1])) {
    const turns = turnsToReach(place, [1, 1, 1]);
    return turns === 0 ? [...SEXY] : [move('U', turns)];
  }
  return [...SEXY];
}

/**
 * Aşamadaki sıradaki adımı döner; aşama bittiyse undefined döner.
 * `turn` içeren adımlarda uygulama küpü topaç gibi döndürtür ve modeli de döndürür
 * (rotateCube); hamleler döndürülmüş tutuşa göredir.
 */
export function nextStep(cube: Facelets, stage: Stage): StageStep | undefined {
  const goal = stageGoal(stage);
  const report = goal(cube);
  if (report.done) return undefined;
  // Hedef, parçanın kimliğine göre seçilir: üst katman ve topaç dönüşleri yuva
  // sırasını değiştirse de aynı parça, yerine oturana dek işlenir.
  const letters = [...report.missing].sort((a, b) => a.join('').localeCompare(b.join('')))[0] ?? [];
  const kind = STAGE_KIND[stage];

  if (stage !== 'daisy' && stage !== 'cross' && stage !== 'corners') {
    // Köşe çevirme sırasında alt katlar geçici olarak bozuk görünür; eksik parça bir kenar
    // olabilir. Bu yüzden adım parçadan bağımsız bulunur; parça yalnızca ipucu cümlesi içindir.
    const step = lastLayersStep(cube, stage);
    if (!step) return undefined;
    const shown = findPiece(cube, letters.length === 3 ? 'corner' : 'edge', letters);
    return { piece: [...letters].sort(), kind: letters.length === 3 ? 'corner' : 'edge', place: shown?.position ?? [0, 0, 0], ...step };
  }

  const piece = findPiece(cube, kind, letters);
  if (!piece) return undefined;

  const place = piece.position;
  const base = { piece: [...letters].sort(), kind, place };

  if (stage === 'corners') {
    const step = cornerMoves(cube, piece, letters);
    if (Array.isArray(step)) return { ...base, moves: step };
    return { ...base, ...step, moves: step.moves };
  }

  const moves = stage === 'daisy' ? daisyMoves(cube, piece, letters) : crossMoves(cube, piece, letters);
  return { ...base, moves };
}

/** Aşama bitene dek adım adımları uygular. */
export function solveStage(cube: Facelets, stage: Stage, maxSteps = 500): { steps: StageStep[]; cube: Facelets } {
  let working = cube;
  const steps: StageStep[] = [];
  for (let i = 0; i < maxSteps; i++) {
    const step = nextStep(working, stage);
    if (!step) return { steps, cube: working };
    steps.push(step);
    if (step.turn) {
      working = rotateCube(working, 'y', step.turn);
    } else {
      working = applyMoves(working, step.moves);
    }
  }
  throw new Error(`stage did not finish: ${stage}`);
}

/** Bir aşama adımını küpe uygular: önce topaç dönüşü, sonra hamleler. */
export function applyStep(cube: Facelets, step: StageStep): Facelets {
  const turned = step.turn ? rotateCube(cube, 'y', step.turn) : cube;
  return applyMoves(turned, step.moves);
}

/** Küpü katman katman, sekiz aşamada çözer; her adım hangi aşamada olduğunu taşır. */
export function solveLayerByLayer(cube: Facelets): { steps: (StageStep & { stage: Stage })[]; cube: Facelets } {
  let working = cube;
  const steps: (StageStep & { stage: Stage })[] = [];
  for (const stage of STAGES) {
    const result = solveStage(working, stage);
    steps.push(...result.steps.map((step) => ({ ...step, stage })));
    working = result.cube;
  }
  return { steps, cube: working };
}

/** Taslağın öğrettiği sağ dörtlü: sağ ileri, üst sola, sağ kendine, üst sağa. */
export function rightFour(): Move[] {
  return [...SEXY];
}

export type { Stage, StageReport };
export { daisyGoal, crossGoal, firstLayerGoal, holdColor };
export { FACES, type Axis, type Face };
