import type { CubeProfile } from './profile';

/** Siyah gövdeli, düz renkli standart küp. Değerler deney sayfasında gerçek küple ayarlanır. */
export const standardCube: CubeProfile = {
  name: 'standart',
  vision: {
    blurRadius: 1,
    edgeThreshold: 16,
    edgeGrow: 3,
    valleyRadius: 0.03,
    valleyDepth: 0.12,
    minSide: 0.04,
    maxSide: 0.3,
    minSquares: 2,
    sampleFraction: 0.35,
    glareLevel: 250,
  },
};
