import type { Facelets } from '../cube/facelets';
import {
  firstLayerGoal,
  holdColor,
  middleGoal,
  stageGoal,
  topColor,
  topCrossGoal,
  topEdgesGoal,
  type Stage,
} from '../cube/goals';
import { applyMoves, parseMoves, type Move } from '../cube/moves';
import { CORNERS, EDGES, faceOf, lettersAt, type Vec3 } from '../cube/pieces';
import { rotateCube } from '../cube/rotate';

/**
 * Katman katman yöntemin son beş aşaması (orta kat ve üst kat). Her aşama, başlangıç
 * kitaplarındaki tek bir algoritmayı kullanır; çözücü yalnızca o algoritmayı, üst katman
 * ayarını ve topaç dönüşünü birleştirir. Böylece kullanıcıya hep aynı kalıplar söylenir.
 */

/** Sağ yuvaya kenar: üst sağa, sağ yukarı, üst sola, sağ aşağı, üst sola, ön sola, üst sağa, ön sağa. */
export const RIGHT_INSERT: readonly Move[] = parseMoves("U R U' R' U' F' U F");
/** Sol yuvaya kenar: aynı hamlelerin aynası. */
export const LEFT_INSERT: readonly Move[] = parseMoves("U' L' U L U F U' F'");
/** Üst artı: ön, sağ, üst, sağ ters, üst ters, ön ters. */
export const TOP_CROSS: readonly Move[] = parseMoves("F R U R' U' F'");
/** Üst kenarları yerine koyan algoritma (Sune). */
export const SUNE: readonly Move[] = parseMoves("R U R' U R U2 R'");
/** Üst köşeleri yerine koyan algoritma: sağ öndeki köşe yerinde kalır, diğer üçü döner. */
export const CORNER_CYCLE: readonly Move[] = parseMoves("U R U' L' U R' U' L");
/** Köşe çevirme: sağ aşağı, alt ters, sağ yukarı, alt; köşe dönene dek tekrarlanır. */
export const TWIST: readonly Move[] = parseMoves("R' D' R D");

/** Arama adımı: ya bütün küp topaç dönüşü ya da hamle dizisi. */
type Macro = { turn: 1 | 2 | 3 } | { moves: readonly Move[] };

const U_TURNS: Macro[] = [1, 2, 3].map((turns) => ({ moves: [{ face: 'U', turns } as Move] }));
const SPINS: Macro[] = [1, 2, 3].map((turn) => ({ turn: turn as 1 | 2 | 3 }));

const MACROS: Partial<Record<Stage, Macro[]>> = {
  middle: [...U_TURNS, { moves: RIGHT_INSERT }, { moves: LEFT_INSERT }, ...SPINS],
  topCross: [...U_TURNS, { moves: TOP_CROSS }, ...SPINS],
  topEdges: [...U_TURNS, { moves: SUNE }, ...SPINS],
  // Köşe yeri aşamasında üst katman çevrilmez; kenarlar yerindedir.
  topCorners: [{ moves: CORNER_CYCLE }, ...SPINS],
};

/** Aşamanın önceki aşamalardan koruması gereken hedef. */
const KEEP: Partial<Record<Stage, (cube: Facelets) => boolean>> = {
  middle: (cube) => firstLayerGoal(cube).done,
  topCross: (cube) => middleGoal(cube).done,
  topEdges: (cube) => topCrossGoal(cube).done,
  topCorners: (cube) => topEdgesGoal(cube).done,
};

function sameSpot(a: Vec3, b: Vec3): boolean {
  return a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
}

/**
 * Aşamadaki ilerleme puanı; her adım puanı artırmalıdır.
 * - Orta kat: yerindeki kenar başına 2, üst katta bekleyen orta kat kenarı başına 1
 *   (orta katta yanlış duran kenarı üste çıkarmak da ilerlemedir).
 * - Üst artı: nokta 0, köşeli L 1, düz çizgi 2, artı 3.
 */
function score(stage: Stage, cube: Facelets): number {
  const report = stageGoal(stage)(cube);
  if (stage === 'middle') {
    const hold = holdColor(cube);
    const top = topColor(cube);
    const onTop = EDGES.filter((piece) => {
      const letters = lettersAt(cube, piece.cells);
      return piece.position[1] === 1 && !letters.includes(hold) && !letters.includes(top);
    }).length;
    return 2 * middleOwn(cube) + onTop;
  }
  if (stage === 'topCross') {
    const top = topColor(cube);
    const up = EDGES.filter(
      (piece) => piece.position[1] === 1 && piece.cells.some((cell) => faceOf(cell) === 'U' && cube[cell] === top),
    );
    if (up.length === 4) return 3;
    if (up.length < 2) return 0;
    const [a, b] = up.map((piece) => piece.position) as [Vec3, Vec3];
    // Karşılıklı iki kenar düz çizgidir; komşu iki kenar köşeli L.
    return a[0] === -b[0] && a[2] === -b[2] ? 2 : 1;
  }
  return ownPlaced(stage, cube);
}

/** Aşamanın kendi parçalarından yerinde olanların sayısı (önceki aşamalar sayılmaz). */
function ownPlaced(stage: Stage, cube: Facelets): number {
  const previous = stage === 'topEdges' ? topCrossGoal : stage === 'topCorners' ? topEdgesGoal : undefined;
  const all = stageGoal(stage)(cube).placed.length;
  return previous ? all - previous(cube).placed.length : all;
}

function middleOwn(cube: Facelets): number {
  return middleGoal(cube).placed.length - firstLayerGoal(cube).placed.length;
}

/** Art arda gelen aynı yüz çevirmelerini birleştirir: "U2 U" → "U'", "U U'" → hiç. */
export function simplify(moves: readonly Move[]): Move[] {
  const out: Move[] = [];
  for (const next of moves) {
    const last = out[out.length - 1];
    if (last && last.face === next.face) {
      const turns = (last.turns + next.turns) % 4;
      out.pop();
      if (turns !== 0) out.push({ face: next.face, turns: turns as Move['turns'] });
    } else {
      out.push(next);
    }
  }
  return out;
}

function moveCount(path: readonly Macro[]): number {
  return simplify(path.flatMap((macro) => ('turn' in macro ? [] : [...macro.moves]))).length;
}

function applyMacro(cube: Facelets, macro: Macro): Facelets {
  return 'turn' in macro ? rotateCube(cube, 'y', macro.turn) : applyMoves(cube, macro.moves);
}

/**
 * Puanı artıran makro dizisini genişlik öncelikli aramayla bulur. `maxDepth` derinliğe kadar
 * bütün ilerlemeler toplanır; en yüksek puana ulaşan, eşitlikte en az hamle süren seçilir.
 * En kısa ilerlemeyi hemen almak kötüdür: orta katta bir kenarı üste çıkarmak tek hamle
 * dizisiyle puanı artırır, ama asıl iş olan yerine koymayı geciktirir.
 *
 * Topaç dönüşü yalnızca en başta denenir: üst katman çevirmesi topaçla yer değiştirebilir,
 * böylece her yol tek adım olur (önce topaç, sonra hamleler). Yol ortasında topaç olsaydı
 * adım ikiye bölünür, ara durumun puanı düşük kalabilir ve çözücü ileri geri gidebilirdi.
 * Art arda iki üst katman çevirmesi de denenmez (tek çevirmede birleşirler).
 */
function search(stage: Stage, cube: Facelets, maxDepth: number): Macro[] | undefined {
  const macros = MACROS[stage] ?? [];
  const keep = KEEP[stage] ?? (() => true);
  const start = score(stage, cube);
  let frontier: { cube: Facelets; path: Macro[] }[] = [{ cube, path: [] }];
  const seen = new Set([cube]);
  let best: { path: Macro[]; score: number; moves: number } | undefined;
  for (let depth = 0; depth < maxDepth; depth++) {
    const next: typeof frontier = [];
    for (const node of frontier) {
      const last = node.path[node.path.length - 1];
      for (const macro of macros) {
        if (last && 'turn' in macro) continue;
        if (last && !('turn' in last) && !('turn' in macro) && last.moves.length === 1 && macro.moves.length === 1) continue;
        const after = applyMacro(node.cube, macro);
        if (seen.has(after)) continue;
        seen.add(after);
        const path = [...node.path, macro];
        next.push({ cube: after, path });
        if (!keep(after)) continue;
        const reached = score(stage, after);
        if (reached <= start) continue;
        const moves = moveCount(path);
        if (!best || reached > best.score || (reached === best.score && moves < best.moves)) {
          best = { path, score: reached, moves };
        }
      }
    }
    frontier = next;
  }
  return best?.path;
}

/** Arama ya da kuralla bulunan sıradaki adım. */
export interface LastStep {
  turn?: 1 | 2 | 3;
  moves: Move[];
}

/** Üst köşelerin yönü: sağ ön üstteki köşe dönene dek köşe çevirme, sonra üst katmanla sıradaki. */
function twistStep(cube: Facelets): LastStep | undefined {
  const top = topColor(cube);
  const corner = CORNERS.find((piece) => sameSpot(piece.position, [1, 1, 1]));
  if (!corner) return undefined;
  const upright = (state: Facelets) =>
    corner.cells.some((cell) => faceOf(cell) === 'U' && state[cell] === top);
  const allUp = (state: Facelets) =>
    CORNERS.filter((piece) => piece.position[1] === 1).every((piece) =>
      piece.cells.some((cell) => faceOf(cell) === 'U' && state[cell] === top),
    );

  if (allUp(cube)) {
    // Bütün köşeler döndü; üst katmanı oturt.
    for (const turns of [1, 2, 3] as const) {
      const moves: Move[] = [{ face: 'U', turns }];
      if (stageGoal('topTwist')(applyMoves(cube, moves)).done) return { moves };
    }
    return undefined;
  }
  if (!upright(cube)) {
    for (const reps of [2, 4]) {
      const moves = Array.from({ length: reps }, () => [...TWIST]).flat();
      if (upright(applyMoves(cube, moves))) return { moves };
    }
    return undefined;
  }
  // Sağ ön üstteki köşe tamam: dönmemiş bir köşeyi oraya getir. Alt katlar bu sırada bozuk görünebilir.
  for (const turns of [1, 2, 3] as const) {
    const moves: Move[] = [{ face: 'U', turns }];
    if (!upright(applyMoves(cube, moves))) return { moves };
  }
  return undefined;
}

/**
 * Orta kat ve üst kat aşamalarında sıradaki adım; aşama bittiyse undefined.
 * Topaç dönüşü ayrı bir adımdır (`turn`), hamleler döndürülmüş tutuşa göredir.
 */
export function lastLayersStep(cube: Facelets, stage: Stage): LastStep | undefined {
  if (stage === 'topTwist') {
    if (stageGoal('topTwist')(cube).done) return undefined;
    // Önceki aşama burada denetlenmez: köşe çevirirken alt katlar geçici olarak bozuk görünür.
    return twistStep(cube);
  }
  if (stageGoal(stage)(cube).done) return undefined;
  const keep = KEEP[stage];
  if (keep && !keep(cube)) throw new Error(`previous stage is not done: ${stage}`);
  const path = search(stage, cube, 4) ?? search(stage, cube, 6);
  if (!path) throw new Error(`no progress found: ${stage}`);
  const first = path[0] as Macro;
  const moves = simplify(path.flatMap((macro) => ('turn' in macro ? [] : [...macro.moves])));
  return 'turn' in first ? { turn: first.turn, moves } : { moves };
}
