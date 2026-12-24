import { FACES, type Face } from '../cube/facelets';
import { STICKERS, type Move } from '../cube/moves';

export type Vector = readonly [number, number, number];
export interface CubieSlot {
  position: Vector;
  stickers: { face: Face; index: number }[];
}

export function cubieSlots(): CubieSlot[] {
  const slots: CubieSlot[] = [];
  for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
    const position: Vector = [x,y,z];
    const stickers = STICKERS.flatMap((sticker,index) =>
      sticker.position.every((n,i) => n === position[i]) ? [{ face: FACES[Math.floor(index/9)]!, index }] : []);
    slots.push({ position, stickers });
  }
  return slots;
}

/** CSS has a downward y axis; reflection reverses the rotation handedness. */
export function rotationForMove(move: Move): { axis: 'x' | 'y' | 'z'; degrees: number } {
  const axes: Record<Face, ['x' | 'y' | 'z', number]> = {
    R: ['x',1], L: ['x',-1], U: ['y',-1], D: ['y',1], F: ['z',1], B: ['z',-1],
  };
  const [axis,sign] = axes[move.face];
  return { axis, degrees: sign * (move.turns === 3 ? -90 : move.turns*90) };
}
