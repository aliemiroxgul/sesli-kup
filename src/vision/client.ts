import type { Frame } from './frame';
import type { FaceReading } from './read-face';
import type { VisionSettings } from '../profile/profile';

export interface VisionRequest {
  id: number;
  width: number;
  height: number;
  /** Görüntünün RGBA baytları. Worker'a kopyalanmadan devredilir. */
  buffer: ArrayBufferLike;
  /** Küp profilinin görüntü ayarları; yoksa standart küpünkiler kullanılır. */
  settings?: VisionSettings;
}

export interface VisionResponse {
  id: number;
  reading: FaceReading | null;
}

export interface VisionClient {
  /** Görüntüyü worker'a yollar. Görüntünün baytları devredilir; çağrıdan sonra kullanılamaz. */
  read(frame: Frame): Promise<FaceReading | null>;
  /** Worker'dan gelen her yanıt buraya verilir. */
  receive(response: VisionResponse): void;
}

/** Görüntü worker'ı ile konuşmayı söz (Promise) tabanlı bir arayüze çevirir. */
export function createVisionClient(
  post: (request: VisionRequest, transfer: Transferable[]) => void,
  settings?: VisionSettings,
): VisionClient {
  let nextId = 1;
  const pending = new Map<number, (reading: FaceReading | null) => void>();

  return {
    read(frame) {
      const id = nextId++;
      return new Promise((resolve) => {
        pending.set(id, resolve);
        const buffer = frame.data.buffer;
        post({ id, width: frame.width, height: frame.height, buffer, ...(settings ? { settings } : {}) }, [buffer as ArrayBuffer]);
      });
    },
    receive(response) {
      const resolve = pending.get(response.id);
      if (!resolve) return;
      pending.delete(response.id);
      resolve(response.reading);
    },
  };
}
