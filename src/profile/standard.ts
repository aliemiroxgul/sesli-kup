import type { CubeProfile } from './profile';

/** Siyah gövdeli, düz renkli standart küp. Değerler deney sayfasında gerçek küple ayarlanır. */
export const standardCube: CubeProfile = {
  name: 'standart',
  vision: {
    blurRadius: 1,
    edgeThreshold: 24,
    minSide: 0.04,
    maxSide: 0.3,
    minSquares: 6,
    sampleFraction: 0.35,
    glareLevel: 250,
  },
};
