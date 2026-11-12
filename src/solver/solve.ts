import Cube from 'cubejs';
import { SOLVED, type Facelets } from '../cube/facelets';
import { parseMoves, type Move } from '../cube/moves';
import { validateCube } from '../cube/validate';

let ready = false;

/** Çözücü tablolarını hazırlar. Birkaç saniye sürer; bir kez çalışır. */
export function initSolver(): void {
  if (ready) return;
  Cube.initSolver();
  ready = true;
}

export function solve(facelets: Facelets): Move[] {
  const validation = validateCube(facelets);
  if (!validation.ok) throw new Error(`invalid cube: ${validation.reason}`);
  if (facelets === SOLVED) return [];
  initSolver();
  return parseMoves(Cube.fromString(facelets).solve());
}
