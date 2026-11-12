import type { Rgb } from '../cube/colors';
import type { Frame, Point } from './frame';

/** Yapay bir küp yüzü görüntüsünün tarifi. Testlerde ve yapay kamerada kullanılır. */
export interface Scene {
  width: number;
  height: number;
  /** Dokuz karenin rengi, satır satır. */
  colors: readonly Rgb[];
  /** Yüzün ortası (piksel). */
  center: Point;
  /** Yüzün kenarı (piksel). Sıfırsa görüntüde küp olmaz. */
  size: number;
  /** Saat yönünde eğiklik (derece). */
  angle?: number;
  background?: Rgb;
  body?: Rgb;
  /** Kareler arasındaki boşluk; hücre kenarına oran. */
  gap?: number;
  /** Her kanala eklenen rastgele sapmanın en büyük değeri. */
  noise?: number;
  random?: () => number;
  /** El gibi bir şeyle örtülen hücreler (0–8). */
  covered?: readonly number[];
  /** Sol yanı parlayan hücre (0–8). */
  shine?: number;
}

const SKIN: Rgb = [205, 160, 130];
const WHITE: Rgb = [255, 255, 255];

export function renderFace(scene: Scene): Frame {
  const { width, height, colors, center, size } = scene;
  const background = scene.background ?? [90, 100, 110];
  const body = scene.body ?? [15, 15, 15];
  const gap = scene.gap ?? 0.12;
  const noise = scene.noise ?? 0;
  const random = scene.random ?? Math.random;
  const radians = ((scene.angle ?? 0) * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  const cell = size / 3;
  const data = new Uint8ClampedArray(width * height * 4);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const dx = x + 0.5 - center.x;
      const dy = y + 0.5 - center.y;
      // Yüzün kendi eksenlerine çevir.
      const localX = dx * cos + dy * sin + size / 2;
      const localY = -dx * sin + dy * cos + size / 2;

      let color = background;
      if (localX >= 0 && localX < size && localY >= 0 && localY < size) {
        const col = Math.floor(localX / cell);
        const row = Math.floor(localY / cell);
        const index = row * 3 + col;
        const inCellX = localX / cell - col;
        const inCellY = localY / cell - row;
        const inside =
          inCellX > gap / 2 && inCellX < 1 - gap / 2 && inCellY > gap / 2 && inCellY < 1 - gap / 2;
        if (scene.covered?.includes(index)) color = SKIN;
        else if (!inside) color = body;
        else if (scene.shine === index && inCellX < 0.45) color = WHITE;
        else color = colors[index] ?? body;
      }

      const offset = (y * width + x) * 4;
      for (let channel = 0; channel < 3; channel++) {
        const jitter = noise > 0 ? (random() - 0.5) * 2 * noise : 0;
        data[offset + channel] = (color[channel] ?? 0) + jitter;
      }
      data[offset + 3] = 255;
    }
  }
  return { width, height, data };
}
