import type { Frame } from '../vision/frame';
import type { FrameSource } from './source';

const WIDTH = 640;
const HEIGHT = 480;

/** Cihazın kullanıcıya bakan kamerası. Görüntü 640×480'e küçültülür ve cihazdan çıkmaz. */
export class CameraSource implements FrameSource {
  private readonly video = document.createElement('video');
  private readonly canvas = document.createElement('canvas');
  private stream: MediaStream | undefined;

  async start(): Promise<void> {
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: 'user', width: { ideal: WIDTH }, height: { ideal: HEIGHT } },
    });
    this.video.muted = true;
    this.video.playsInline = true;
    this.video.srcObject = this.stream;
    await this.video.play();
    this.canvas.width = WIDTH;
    this.canvas.height = HEIGHT;
  }

  grab(): Frame | null {
    if (this.video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return null;
    const context = this.canvas.getContext('2d', { willReadFrequently: true });
    if (!context) return null;
    // Görüntü aynalanmaz: kamera yüze dışarıdan bakar, küp modeli de yüzleri dışarıdan tarif eder.
    context.drawImage(this.video, 0, 0, WIDTH, HEIGHT);
    const image = context.getImageData(0, 0, WIDTH, HEIGHT);
    return { width: WIDTH, height: HEIGHT, data: image.data };
  }

  stop(): void {
    this.stream?.getTracks().forEach((track) => track.stop());
    this.stream = undefined;
  }
}
