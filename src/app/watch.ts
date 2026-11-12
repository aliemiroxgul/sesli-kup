import type { FrameSource } from '../camera/source';
import { drawFrame, drawReading } from '../ui/overlay';
import { createVisionClient, type VisionResponse } from '../vision/client';
import type { Frame } from '../vision/frame';
import type { FaceReading } from '../vision/read-face';

const FRAME_INTERVAL_MS = 80;

/**
 * Kaynaktan görüntü alır, görüntü worker'ına okutur, eşlikçi görünümüne çizer ve her okumayı
 * `onReading` ile bildirir. Bir okuma bitmeden yenisi başlamaz; saniyede en çok 12 görüntü işlenir.
 */
export function watch(
  source: FrameSource,
  view: HTMLCanvasElement,
  onReading: (reading: FaceReading | null, frame: Frame) => void,
): void {
  const worker = new Worker(new URL('../vision/vision.worker.ts', import.meta.url), { type: 'module' });
  const vision = createVisionClient((request, transfer) => worker.postMessage(request, transfer));
  worker.onmessage = (event: MessageEvent<VisionResponse>) => vision.receive(event.data);

  const tick = async (): Promise<void> => {
    const frame = source.grab();
    if (frame) {
      drawFrame(view, frame);
      // Baytlar worker'a devredilir; geri bildirim için bir kopya tutulur.
      const copy: Frame = { ...frame, data: new Uint8ClampedArray(frame.data) };
      const reading = await vision.read(frame);
      drawReading(view, reading);
      onReading(reading, copy);
    }
    setTimeout(() => void tick(), FRAME_INTERVAL_MS);
  };
  void tick();
}
