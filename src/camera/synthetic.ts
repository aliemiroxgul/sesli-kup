import type { Rgb } from '../cube/colors';
import type { Face, Facelets } from '../cube/facelets';
import { rotateCube, type Axis } from '../cube/rotate';
import type { Frame } from '../vision/frame';
import { renderFace } from '../vision/render';
import type { FrameSource } from './source';

/** Yapay küpün renkleri. Yalnızca yapay kamerada kullanılır; gerçek küpün renkleri okunarak bulunur. */
export const SYNTHETIC_COLORS: Record<Face, Rgb> = {
  U: [235, 235, 235],
  R: [190, 30, 35],
  F: [30, 160, 70],
  D: [220, 210, 40],
  L: [235, 105, 25],
  B: [25, 70, 170],
};

// Her yüz okunduktan sonra kullanıcıdan istenen dönüş; sonuncusu taramadan sonraki geri yatırmadır.
const INSTRUCTIONS: readonly { axis: Axis; turns: number }[] = [
  { axis: 'y', turns: 3 },
  { axis: 'y', turns: 3 },
  { axis: 'y', turns: 3 },
  { axis: 'x', turns: 1 },
  { axis: 'x', turns: 2 },
  { axis: 'x', turns: 1 },
];

export interface SyntheticOptions {
  width?: number;
  height?: number;
  noise?: number;
  random?: () => number;
}

/**
 * Kamera yerine geçen yapay küp. Gerçek küp ve kamera olmadan taramayı baştan sona
 * denemek için kullanılır: testlerde ve sayfanın `?yapay` kipinde.
 */
export class SyntheticSource implements FrameSource {
  /** Küpün şu anki durumu; harfler kareyle birlikte döner. */
  cube: string;

  constructor(
    start: Facelets,
    private readonly options: SyntheticOptions = {},
  ) {
    this.cube = start;
  }

  async start(): Promise<void> {}

  stop(): void {}

  /** Küpü elde bütün olarak döndürür. */
  turn(axis: Axis, turns: number): void {
    this.cube = rotateCube(this.cube, axis, turns);
  }

  /** `captured` yüz okunduktan sonra söylenen dönüşü yapar. */
  follow(captured: number): void {
    const instruction = INSTRUCTIONS[captured - 1];
    if (instruction) this.turn(instruction.axis, instruction.turns);
  }

  grab(): Frame {
    const width = this.options.width ?? 640;
    const height = this.options.height ?? 480;
    // Kamera, kameraya bakan yüzü (B) dışarıdan görür.
    const colors = [...this.cube.slice(45, 54)].map((letter) => SYNTHETIC_COLORS[letter as Face]);
    return renderFace({
      width,
      height,
      colors,
      center: { x: width / 2, y: height / 2 },
      size: Math.min(width, height) / 2,
      noise: this.options.noise ?? 6,
      ...(this.options.random ? { random: this.options.random } : {}),
    });
  }
}
