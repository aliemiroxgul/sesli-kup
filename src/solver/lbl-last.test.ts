import { describe, expect, it } from 'vitest';
import { SOLVED } from '../cube/facelets';
import { STAGES, stageGoal } from '../cube/goals';
import { applyMoves } from '../cube/moves';
import { randomScramble } from '../cube/scramble';
import { seededRandom } from '../testing/seeded-random';
import { solveLayerByLayer, solveStage } from './lbl';

describe('katman katman çözüm', () => {
  it('çözülmüş küpte bütün aşamalar tamamdır (papatya dışında)', () => {
    for (const stage of STAGES.filter((stage) => stage !== 'daisy')) {
      expect(stageGoal(stage)(SOLVED).done, stage).toBe(true);
    }
  });

  it('150 rastgele karışıklığı sekiz aşamada çözer; her aşama öncekileri korur', () => {
    const random = seededRandom(77);
    let longest = 0;
    let total = 0;
    for (let i = 0; i < 150; i++) {
      const scrambled = applyMoves(SOLVED, randomScramble(25, random));
      let cube = scrambled;
      for (const stage of STAGES) {
        cube = solveStage(cube, stage).cube;
        expect(stageGoal(stage)(cube).done, `${i} ${stage}`).toBe(true);
      }
      const { steps } = solveLayerByLayer(scrambled);
      const count = steps.reduce((sum, step) => sum + step.moves.length, 0);
      longest = Math.max(longest, count);
      total += count;
    }
    // Başlangıç yöntemi uzundur ama sınırlı kalmalı.
    expect(longest).toBeLessThan(320);
    expect(total / 150).toBeLessThan(215);
  }, 300_000);

  it('son aşamadan sonra küp tümüyle çözülmüş durumdadır (tutuşa göre)', () => {
    const random = seededRandom(5);
    for (let i = 0; i < 30; i++) {
      const { cube } = solveLayerByLayer(applyMoves(SOLVED, randomScramble(25, random)));
      for (let face = 0; face < 6; face++) {
        const stickers = cube.slice(face * 9, face * 9 + 9);
        expect(new Set(stickers).size, `${i} yüz ${face}`).toBe(1);
      }
    }
  }, 120_000);
});
