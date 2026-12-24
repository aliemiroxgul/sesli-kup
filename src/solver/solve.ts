import Cube from 'cubejs';
import { SOLVED, type Facelets } from '../cube/facelets';
import { parseMoves, type Move } from '../cube/moves';
import { validateCube } from '../cube/validate';
import NoFrontCube from './vendor/no-front.js';

/**
 * F'siz çözümde aranan en uzun çözüm. U, R, D, L, B ile çözüm 22 hamleye sığmayabilir;
 * 25 hamle sınırında 100 karışıklıkta en yavaş arama 0,3 saniyedir.
 */
const NO_FRONT_DEPTH = 25;

let ready = false;

/** Çözücü tablolarını hazırlar. Birkaç saniye sürer; bir kez çalışır. */
export function initSolver(): void {
  if (ready) return;
  Cube.initSolver();
  NoFrontCube.initNoFrontSolver();
  ready = true;
}

/**
 * Küpü çözer. Çözüm ön yüzü (F, kullanıcıya bakan yüz) hiç çevirmez: kamera karşıdaki yüzü
 * görür ve F hamlesi o yüzü değiştirmez. F'siz çözümde her hamle kamerayla denetlenir;
 * bedeli birkaç hamle fazlasıdır. F'siz çözüm bulunamazsa olağan çözüme düşülür.
 */
export function solve(facelets: Facelets): Move[] {
  const validation = validateCube(facelets);
  if (!validation.ok) throw new Error(`invalid cube: ${validation.reason}`);
  if (facelets === SOLVED) return [];
  initSolver();
  const cube = Cube.fromString(facelets);
  const noFront = cube.solveNoFront(NO_FRONT_DEPTH);
  return parseMoves(noFront ?? cube.solve());
}
