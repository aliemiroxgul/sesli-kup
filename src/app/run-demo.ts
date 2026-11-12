import { randomScramble } from '../cube/scramble';
import { tr } from '../guide/phrases.tr';
import type { SolverClient } from '../solver/client';
import { Demo } from './demo';
import type { Page } from './page';

const SCRAMBLE_LENGTH = 12;

/** Kamerasız demo: çözülmüş küpü sesle karıştırtır, sonra sesle çözdürür. Adres: `?demo`. */
export function runDemo(page: Page, solver: SolverClient): void {
  const demo = new Demo({
    say: page.say,
    solve: (facelets) => solver.solve(facelets),
    scramble: () => randomScramble(SCRAMBLE_LENGTH),
  });
  page.bind({
    tap: () => void demo.tap(),
    doubleTap: () => void demo.doubleTap(),
    longPress: () => void demo.longPress(),
  });
  page.caption.textContent = tr.idle;
}
