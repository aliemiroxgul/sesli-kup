import type { Move } from '../cube/moves';
import { tr, type Phrases } from './phrases.tr';

/** Bir hamleyi, kullanıcının beden yönüne göre söylenen cümleye çevirir. */
export function moveToPhrase(move: Move, phrases: Phrases = tr): string {
  const layer = phrases.layer[move.face];
  if (move.turns === 2) return `${layer} ${phrases.half}`;
  return `${layer} ${phrases.quarter[move.face][move.turns]}. ${phrases.oneClick}`;
}

/** Hareket dizisinin tekerlemesi: "sağ yukarı, üst sola, sağ aşağı, üst sağa". */
export function rhymeOf(moves: readonly Move[], phrases: Phrases = tr): string {
  return moves
    .map((move) => (move.turns === 2 ? `${phrases.short[move.face][1].split(' ')[0]} iki tık` : phrases.short[move.face][move.turns]))
    .join(', ');
}
