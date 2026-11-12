import type { Frame } from '../vision/frame';
import type { FaceReading } from '../vision/read-face';

/** Kamera görüntüsünü eşlikçi görünümüne çizer (taslak bölüm 9). */
export function drawFrame(canvas: HTMLCanvasElement, frame: Frame): void {
  if (canvas.width !== frame.width) canvas.width = frame.width;
  if (canvas.height !== frame.height) canvas.height = frame.height;
  const image = new ImageData(frame.width, frame.height);
  image.data.set(frame.data);
  canvas.getContext('2d')?.putImageData(image, 0, 0);
}

/** Bulunan ızgarayı ve okunan renkleri görüntünün üstüne çizer. */
export function drawReading(canvas: HTMLCanvasElement, reading: FaceReading | null): void {
  const context = canvas.getContext('2d');
  if (!context || !reading) return;
  const { origin, u, v, samples } = reading;
  const corner = (col: number, row: number) => ({
    x: origin.x + (col - 0.5) * u.x + (row - 0.5) * v.x,
    y: origin.y + (col - 0.5) * u.y + (row - 0.5) * v.y,
  });

  context.lineWidth = 3;
  context.strokeStyle = '#ffffff';
  context.beginPath();
  for (let line = 0; line <= 3; line++) {
    const rowStart = corner(0, line);
    const rowEnd = corner(3, line);
    context.moveTo(rowStart.x, rowStart.y);
    context.lineTo(rowEnd.x, rowEnd.y);
    const colStart = corner(line, 0);
    const colEnd = corner(line, 3);
    context.moveTo(colStart.x, colStart.y);
    context.lineTo(colEnd.x, colEnd.y);
  }
  context.stroke();

  const dot = Math.hypot(u.x, u.y) / 6;
  samples.forEach(([red, green, blue], index) => {
    const x = origin.x + (index % 3) * u.x + Math.floor(index / 3) * v.x;
    const y = origin.y + (index % 3) * u.y + Math.floor(index / 3) * v.y;
    context.fillStyle = `rgb(${Math.round(red)}, ${Math.round(green)}, ${Math.round(blue)})`;
    context.beginPath();
    context.arc(x, y, dot, 0, Math.PI * 2);
    context.fill();
    context.stroke();
  });
}
