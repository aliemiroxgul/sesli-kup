import type Cube from 'cubejs';

/** cubejs Cube sınıfı, ön yüzü çevirmeyen çözücünün tablolarını hazırlayan işlevle. */
declare const NoFrontCube: typeof Cube & {
  initNoFrontSolver(): void;
};
export default NoFrontCube;
