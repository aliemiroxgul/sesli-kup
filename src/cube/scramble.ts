import { FACES, type Face } from './facelets';
import type { Move, Turns } from './moves';

const OPPOSITE: Record<Face, Face> = { U: 'D', D: 'U', R: 'L', L: 'R', F: 'B', B: 'F' };

/**
 * Rastgele karıştırma dizisi üretir. Aynı yüz art arda gelmez;
 * karşılıklı iki yüzden sonra ilk yüze geri dönülmez (R L R gibi).
 */
export function randomScramble(length: number, random: () => number = Math.random): Move[] {
  const moves: Move[] = [];
  while (moves.length < length) {
    const face = FACES[Math.floor(random() * FACES.length)] ?? 'U';
    const last = moves[moves.length - 1];
    const beforeLast = moves[moves.length - 2];
    if (last?.face === face) continue;
    if (last?.face === OPPOSITE[face] && beforeLast?.face === face) continue;
    const turns = (Math.floor(random() * 3) + 1) as Turns;
    moves.push({ face, turns });
  }
  return moves;
}
