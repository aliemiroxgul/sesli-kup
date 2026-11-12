import type { Move } from '../cube/moves';
import { tr, type Phrases } from './phrases.tr';

/** Bir hamleyi, kullanıcının beden yönüne göre söylenen cümleye çevirir. */
export function moveToPhrase(move: Move, phrases: Phrases = tr): string {
  const layer = phrases.layer[move.face];
  if (move.turns === 2) return `${layer} ${phrases.half}`;
  return `${layer} ${phrases.quarter[move.face][move.turns]}. ${phrases.oneClick}`;
}
