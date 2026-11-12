/** Kameradan gelen tek görüntü: satır satır RGBA, her kanal 0–255. */
export interface Frame {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

/** Görüntüde bir nokta ya da yön; x sağa, y aşağı doğru artar. */
export interface Point {
  x: number;
  y: number;
}
