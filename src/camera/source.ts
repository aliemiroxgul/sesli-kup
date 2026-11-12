import type { Frame } from '../vision/frame';

/** Görüntü kaynağı: gerçek kamera ya da yapay kamera. */
export interface FrameSource {
  /** Kaynağı açar. Kamera izni verilmezse reddeder. */
  start(): Promise<void>;
  /** Şu anki görüntü; henüz görüntü yoksa null. */
  grab(): Frame | null;
  stop(): void;
}
