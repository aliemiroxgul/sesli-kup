import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Face, Facelets } from '../cube/facelets';
import { texturedCube } from '../profile/textured';
import type { Frame, Point } from '../vision/frame';
import { readFace } from '../vision/read-face';
import { decodePng } from './png';

// Gerçek küpün altı çözülmüş yüz fotoğrafından (photos/dokulu) karışık yüz görüntüleri kurar.
// Fotoğraflar depoda yoktur; onlara dayanan testler fotoğraf yoksa atlanır.
const DIR = join('photos', 'dokulu');
const FILES: Record<Face, string> = {
  U: '1-beyaz-duz.png',
  D: '2-sari-emoji.png',
  L: '3-gri-zimpara.png',
  B: '4-mavi-sunger.png',
  R: '5-pembe-tuylu.png',
  F: '6-yesil-sim.png',
};

export const hasPhotoCube = Object.values(FILES).every((file) => existsSync(join(DIR, file)));

interface Source {
  frame: Frame;
  origin: Point;
  u: Point;
  v: Point;
}

export function loadPhotoCube(): Record<Face, Source> {
  const sources = {} as Record<Face, Source>;
  for (const [face, file] of Object.entries(FILES)) {
    const frame = decodePng(readFileSync(join(DIR, file)));
    const reading = readFace(frame, texturedCube.vision);
    if (!reading) throw new Error(`${file}: yüz bulunamadı`);
    sources[face as Face] = { frame, origin: reading.origin, u: reading.u, v: reading.v };
  }
  return sources;
}

export interface Conditions {
  random: () => number;
  /** Yüzün kenarı (piksel). */
  size?: number;
  /** Eğiklik (derece). */
  angle?: number;
  /** Kanal başına ışık çarpanı. */
  light?: readonly [number, number, number];
  noise?: number;
  /** Bulanıklık yarıçapı (piksel). */
  blur?: number;
  /** 0 renkler olduğu gibi, 1 bütünüyle gri: yalnız dokuyla ayırt etmeyi ölçer. */
  gray?: number;
  /** Düz zemin yerine kullanılacak fotoğraf; yüz, o fotoğraftaki küpün üstüne çizilir. */
  background?: Source;
}

const WIDTH = 480;
const HEIGHT = 640;
const GAP = 0.05;

/** Dokuz harflik yüzü, her karesi o yüzeyin fotoğrafındaki rastgele bir karesinden alınmış görüntü olarak kurar. */
export function photoFace(sources: Record<Face, Source>, letters: Facelets, conditions: Conditions): Frame {
  const { background, random, size = 230, angle = 0, light = [1, 1, 1], noise = 4, blur = 0, gray = 0 } = conditions;
  const picks = [...letters].map((letter, index) => ({
    source: sources[letter as Face],
    cell: index === 4 ? 4 : Math.floor(random() * 9),
    turns: Math.floor(random() * 4),
  }));
  const cos = Math.cos((angle * Math.PI) / 180);
  const sin = Math.sin((angle * Math.PI) / 180);
  const pitch = size / 3;
  const center = background
    ? { x: background.origin.x + background.u.x + background.v.x, y: background.origin.y + background.u.y + background.v.y }
    : { x: WIDTH / 2, y: HEIGHT / 2 };
  let data = new Uint8ClampedArray(WIDTH * HEIGHT * 4);
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      const dx = x - center.x;
      const dy = y - center.y;
      const a = (dx * cos + dy * sin) / pitch + 1.5;
      const b = (-dx * sin + dy * cos) / pitch + 1.5;
      const back = (y * WIDTH + x) * 4;
      let color: readonly number[] = background ? [...background.frame.data.subarray(back, back + 3)] : [22, 24, 30];
      if (a >= 0 && a < 3 && b >= 0 && b < 3) {
        const col = Math.floor(a);
        const row = Math.floor(b);
        const pick = picks[row * 3 + col]!;
        let p = a - col - 0.5;
        let q = b - row - 0.5;
        if (Math.abs(p) > 0.5 - GAP / 2 || Math.abs(q) > 0.5 - GAP / 2) color = [12, 12, 12];
        else {
          for (let t = 0; t < pick.turns; t++) [p, q] = [q, -p];
          const { frame, origin, u, v } = pick.source;
          const ci = (pick.cell % 3) + p * 0.92;
          const cj = Math.floor(pick.cell / 3) + q * 0.92;
          const sx = Math.round(origin.x + ci * u.x + cj * v.x);
          const sy = Math.round(origin.y + ci * u.y + cj * v.y);
          const at = (sy * frame.width + sx) * 4;
          color = [frame.data[at] ?? 0, frame.data[at + 1] ?? 0, frame.data[at + 2] ?? 0];
        }
      }
      const mean = 0.299 * color[0]! + 0.587 * color[1]! + 0.114 * color[2]!;
      const offset = (y * WIDTH + x) * 4;
      for (let channel = 0; channel < 3; channel++) {
        const value = color[channel]! * (1 - gray) + mean * gray;
        data[offset + channel] = value * light[channel]! + (random() - 0.5) * 2 * noise;
      }
      data[offset + 3] = 255;
    }
  }
  if (blur > 0) data = boxBlur(data, blur);
  return { width: WIDTH, height: HEIGHT, data };
}

function boxBlur(data: Uint8ClampedArray, radius: number): Uint8ClampedArray<ArrayBuffer> {
  const out = new Uint8ClampedArray(data.length);
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      for (let c = 0; c < 4; c++) {
        let sum = 0;
        let count = 0;
        for (let dy = -radius; dy <= radius; dy++) {
          for (let dx = -radius; dx <= radius; dx++) {
            const px = x + dx;
            const py = y + dy;
            if (px < 0 || py < 0 || px >= WIDTH || py >= HEIGHT) continue;
            sum += data[(py * WIDTH + px) * 4 + c]!;
            count++;
          }
        }
        out[(y * WIDTH + x) * 4 + c] = sum / count;
      }
    }
  }
  return out;
}
