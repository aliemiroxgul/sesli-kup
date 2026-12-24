import type { Frame } from '../vision/frame';

/** Görüntü kaynağı: gerçek kamera ya da yapay kamera. */
export interface FrameSource {
  /** Kaynağı açar. Kamera izni verilmezse reddeder. */
  start(): Promise<void>;
  /** Kamera kullanıcıya mı bakıyor? Yalnızca gerçek arka kamera için yanlıştır; yoksa öndeki kamera varsayılır. */
  readonly facesUser?: boolean;
  /** Canlı önizleme: işleme hızını beklemeden, kare kopyalamadan ucuza ekrana çizer. Yoksa grab() + drawFrame kullanılır. */
  drawPreview?(view: HTMLCanvasElement): void;
  /** Şu anki görüntü; henüz görüntü yoksa null. */
  grab(): Frame | null;
  stop(): void;
}
