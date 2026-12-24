import { describe, expect, it } from 'vitest';
import { FACES } from '../cube/facelets';
import { applyMove, STICKERS, type Turns } from '../cube/moves';
import { cubieSlots, rotationForMove } from './cube-geometry';

describe('CSS cube geometry', () => {
  it('groups 54 stickers into 27 distinct solid cubies', () => {
    const slots = cubieSlots();
    expect(slots).toHaveLength(27);
    expect(new Set(slots.map(slot => slot.position.join(','))).size).toBe(27);
    const indices = slots.flatMap(slot => slot.stickers.map(sticker => sticker.index));
    expect(indices.sort((a,b) => a-b)).toEqual(Array.from({length:54}, (_,i) => i));
  });
  it('ends every CSS layer rotation at exactly the permutation used by the solver', () => {
    const tokens = Array.from({length:54}, (_,index) => String.fromCharCode(0x100 + index)).join('');
    for (const face of FACES) for (const turns of [1,2,3] as Turns[]) {
      const rotation = rotationForMove({face,turns});
      const normal = STICKERS[FACES.indexOf(face)*9]!.normal;
      const radians = rotation.degrees*Math.PI/180;
      const rotate = (vec: readonly number[]) => {
        const [x,y,z] = [vec[0]!, -vec[1]!, vec[2]!];
        const c = Math.cos(radians), s = Math.sin(radians);
        const css = rotation.axis === 'x' ? [x, y*c-z*s, y*s+z*c] : rotation.axis === 'y' ? [x*c+z*s,y,-x*s+z*c] : [x*c-y*s,x*s+y*c,z];
        return [Math.round(css[0]!), -Math.round(css[1]!), Math.round(css[2]!)].map(n => n === 0 ? 0 : n);
      };
      const output = [...tokens];
      STICKERS.forEach((sticker,source) => {
        if (sticker.position.reduce((sum,n,i) => sum+n*normal[i]!,0) !== 1) return;
        const position = rotate(sticker.position), direction = rotate(sticker.normal);
        const target = STICKERS.findIndex(other => other.position.join(',') === position.join(',') && other.normal.join(',') === direction.join(','));
        expect(target, `${face}${turns} sticker ${source}`).toBeGreaterThanOrEqual(0);
        output[target] = tokens[source]!;
      });
      expect(output.join(''), `${face}${turns}`).toBe(applyMove(tokens,{face,turns}));
    }
  });
});
