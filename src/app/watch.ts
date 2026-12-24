import type { FrameSource } from '../camera/source';
import { drawFrame, drawReading } from '../ui/overlay';
import { createVisionClient, type VisionResponse } from '../vision/client';
import type { Frame } from '../vision/frame';
import type { FaceReading } from '../vision/read-face';
import type { VisionSettings } from '../profile/profile';

const FRAME_INTERVAL_MS = 80;

/**
 * Kaynaktan görüntü alır, görüntü worker'ına okutur, eşlikçi görünümüne çizer ve her okumayı
 * `onReading` ile bildirir. Bir okuma bitmeden yenisi başlamaz; saniyede en çok 12 görüntü işlenir.
 */
export function watch(
  source: FrameSource,
  view: HTMLCanvasElement,
  onReading: (reading: FaceReading | null, frame: Frame) => void,
  settings?: VisionSettings,
): void {
  const worker = new Worker(new URL('../vision/vision.worker.ts', import.meta.url), { type: 'module' });
  const vision = createVisionClient((request, transfer) => worker.postMessage(request, transfer), settings);
  worker.onmessage = (event: MessageEvent<VisionResponse>) => vision.receive(event.data);

  // Hizalama yönlendirmesi kullanıcı çerçevesinde söylenir ve öndeki kameraya göre kurulmuştur
  // (görüntünün solu kullanıcının sağıdır). Arka kamera buna ayna gibidir: sola/sağayı çevirir.
  const facesUser = source.facesUser ?? true;

  /** Ekrana bindirilecek son okuma; undefined ise henüz okuma yapılmadı. */
  let overlay: FaceReading | null | undefined;

  // Canlı önizleme: kamerayı işleme hızından bağımsız güncel tutar. İşleme telefonda yavaşsa
  // bile görüntü donmaz ve gecikmez; yalnızca ızgara bindirmesi bir işleme turu geride kalır.
  const preview = (): void => {
    if (source.drawPreview) {
      source.drawPreview(view);
    } else {
      const frame = source.grab();
      if (frame) drawFrame(view, frame);
    }
    if (overlay !== undefined) drawReading(view, overlay);
    requestAnimationFrame(preview);
  };

  // Görüntü işleme: saniyede en çok 12 kare; bir okuma bitmeden yenisi başlamaz.
  const tick = async (): Promise<void> => {
    const frame = source.grab();
    if (frame) {
      // Baytlar worker'a devredilir; onReading için bir kopya tutulur.
      const copy: Frame = { ...frame, data: new Uint8ClampedArray(frame.data) };
      const reading = await vision.read(frame);
      if (reading && !facesUser) {
        reading.center.x = 1 - reading.center.x;
        reading.angle = -reading.angle;
      }
      overlay = reading;
      onReading(reading, copy);
    }
    setTimeout(() => void tick(), FRAME_INTERVAL_MS);
  };

  // Kamera açıldı: sahnedeki küp yüzü yerini kameranın gördüğüne bırakır (style.css).
  view.dataset.live = 'true';
  requestAnimationFrame(preview);
  void tick();
}
