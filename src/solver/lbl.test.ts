import { describe, expect, it } from 'vitest';
import { SOLVED, type Facelets } from '../cube/facelets';
import { applyMoves } from '../cube/moves';
import { rotateCube } from '../cube/rotate';
import { randomScramble } from '../cube/scramble';
import { crossGoal, daisyGoal, firstLayerGoal } from '../cube/goals';
import { nextStep, rightFour, solveStage, type StageStep } from './lbl';

function applyStep(cube: Facelets, step: StageStep): Facelets {
  const turned = step.turn ? rotateCube(cube, 'y', step.turn) : cube;
  return applyMoves(turned, step.moves);
}

describe('lbl solver', () => {
  it('çözülmüş küpte artı ve ilk kat kuruludur, papatya bozulmuştur', () => {
    expect(daisyGoal(SOLVED).done).toBe(false);
    expect(crossGoal(SOLVED).done).toBe(true);
    expect(firstLayerGoal(SOLVED).done).toBe(true);
  });

  it('sağ dörtlü altı kez yapılınca küp eski hâline döner', () => {
    const scrambled = applyMoves(SOLVED, randomScramble(20));
    const after = applyMoves(scrambled, [...rightFour(), ...rightFour(), ...rightFour(), ...rightFour(), ...rightFour(), ...rightFour()]);
    expect(after).toBe(scrambled);
  });

  it('papatyada petal sayısı dört olana dek artar', () => {
    const scrambled = applyMoves(SOLVED, randomScramble(20));
    const { cube } = solveStage(scrambled, 'daisy');
    expect(daisyGoal(cube).done).toBe(true);
  });

  it('1000 rastgele karışıklıkta papatya, artı ve ilk kat sırayla kurulur', () => {
    let seed = 12345;
    const random = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    for (let i = 0; i < 1000; i++) {
      const scrambled = applyMoves(SOLVED, randomScramble(20, random));
      const daisy = solveStage(scrambled, 'daisy');
      expect(daisyGoal(daisy.cube).done, `daisy ${i}`).toBe(true);

      const cross = solveStage(daisy.cube, 'cross');
      expect(crossGoal(cross.cube).done, `cross ${i}`).toBe(true);

      const corners = solveStage(cross.cube, 'corners');
      expect(firstLayerGoal(corners.cube).done, `corners ${i}`).toBe(true);
      expect(crossGoal(corners.cube).done, `cross preserved ${i}`).toBe(true);
    }
  }, 60000);

  it('köşe aşamasında köşe başına en çok altı sağ dörtlü kullanılır', () => {
    let seed = 999;
    const random = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    for (let i = 0; i < 100; i++) {
      const scrambled = applyMoves(SOLVED, randomScramble(20, random));
      const daisy = solveStage(scrambled, 'daisy');
      const cross = solveStage(daisy.cube, 'cross');
      const { steps } = solveStage(cross.cube, 'corners');
      const sexySteps = steps.filter((step) => !step.turn && step.moves.length === 4).length;
      // Köşe başına en çok 5 tekrar + 1 çıkarma; dört köşe.
      expect(sexySteps, `sexy count ${i}`).toBeLessThanOrEqual(24);
      expect(firstLayerGoal(solveStage(cross.cube, 'corners').cube).done, `corners ${i}`).toBe(true);
    }
  }, 60000);
});
