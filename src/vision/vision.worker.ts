import { standardCube } from '../profile/standard';
import type { VisionRequest, VisionResponse } from './client';
import { readFace } from './read-face';

// Görüntü işleme arka planda çalışır; ana iş parçacığındaki ses ve dokunma takılmaz.
self.onmessage = (event: MessageEvent<VisionRequest>) => {
  const { id, width, height, buffer, settings } = event.data;
  const frame = { width, height, data: new Uint8ClampedArray(buffer) };
  const response: VisionResponse = { id, reading: readFace(frame, settings ?? standardCube.vision) };
  self.postMessage(response);
};
