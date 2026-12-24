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
    sampleHole: 0,
    glareLevel: 250,
  },
  pieceNames: {
    U: { name: 'beyaz', sample: [235, 235, 235] },
    D: { name: 'sarı', sample: [235, 200, 40] },
    R: { name: 'kırmızı', sample: [190, 40, 40] },
    L: { name: 'turuncu', sample: [230, 130, 30] },
    F: { name: 'yeşil', sample: [40, 150, 60] },
    B: { name: 'mavi', sample: [40, 70, 180] },
  },
};
