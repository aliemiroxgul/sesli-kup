import type { CubeProfile } from './profile';
import { standardCube } from './standard';

/**
 * Düz plastik, emoji çıkartması, şönil, zımpara, sim püskül ve EVA sünger.
 * Her örnek, ilgili yüzün dokuz hücresinin kanal başına ortancasıdır.
 */
export const texturedCube: CubeProfile = {
  name: 'dokulu',
  vision: {
    ...standardCube.vision,
    // İnce ızgara çizgileri (beyaz, mavi) kaybolmasın; çizgisi örtülü yüzlerde dış sınır yedeği çalışır.
    blurRadius: 1,
    outerFaceFallback: true,
    // Emoji çizimini ve kenardaki komşu tüyleri dışarıda bırak.
    sampleFraction: 0.8,
    sampleHole: 0.5,
    // Beyaz plastikte mavi kanal doygunluğun altında kalabiliyor.
    whiteLevel: 225,
  },
  pieceNames: {
    U: { name: 'beyaz', sample: [255, 255, 255], texture: 'düz', relief: { laplacian: -4.0, sobel: -4.0 } },
    D: { name: 'sarı', sample: [198, 202, 33], texture: 'emojili', relief: { laplacian: -1.28, sobel: -0.89 } },
    R: { name: 'pembe', sample: [235, 38, 121], texture: 'tüylü', relief: { laplacian: -1.44, sobel: -1.22 } },
    L: { name: 'gri', sample: [91, 93, 82], texture: 'zımparalı', relief: { laplacian: -0.84, sobel: -1.21 } },
    F: { name: 'yeşil', sample: [27, 120, 36], texture: 'simli', relief: { laplacian: -0.37, sobel: -0.06 } },
    B: { name: 'mavi', sample: [68, 166, 229], texture: 'süngerli', relief: { laplacian: -2.31, sobel: -2.58 } },
  },
};
