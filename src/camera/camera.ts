import type { Frame } from '../vision/frame';
import type { FrameSource } from './source';

const WIDTH = 640;
const HEIGHT = 480;
/** Kamera açıldıktan bu kadar sonra beyaz ayarı dondurulur (milisaniye). */
const LOCK_AFTER_MS = 2000;

/** Cihazın kamerası: telefonlarda arka kamera, masaüstünde tek kamera. Görüntü kısa kenarı 640'a küçültülür ve cihazdan çıkmaz. */
export class CameraSource implements FrameSource {
  private readonly video = document.createElement('video');
  private readonly canvas = document.createElement('canvas');
  private stream: MediaStream | undefined;
  facesUser = true;

  /** Kamera açık ve görüntü veriyor mu; telefon kilitlenince ya da arama gelince kapanabilir. */
  get live(): boolean {
    return this.stream?.getVideoTracks()[0]?.readyState === 'live';
  }

  /** İstenen kamera: arka (`environment`) ya da ön (`user`). */
  facing: 'environment' | 'user' = 'environment';

  async start(): Promise<void> {
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      // Telefonlarda doğal tarama arka kameradır; `ideal` masum bir tercihtir,
      // arka kamerası olmayan cihazda tek kameraya düşer.
      video: { facingMode: { ideal: this.facing }, width: { ideal: WIDTH }, height: { ideal: HEIGHT } },
    });
    // Tarayıcı facingMode bildirmiyorsa öndeki kamera varsayılır (masaüstü web kamerası).
    this.facesUser = this.stream.getVideoTracks()[0]?.getSettings().facingMode !== 'environment';
    this.video.muted = true;
    this.video.playsInline = true;
    this.video.srcObject = this.stream;
    await this.video.play();
    // Telefon dikey tutulunca kare 480×640 gibi dikey gelir: sabit 640×480'e zorlamak
    // kareleri ezer. Kenar oranını koruyup uzun kenarı WIDTH ile sınırlarız.
    const scale = Math.min(1, WIDTH / Math.max(this.video.videoWidth, this.video.videoHeight));
    this.canvas.width = Math.round(this.video.videoWidth * scale);
    this.canvas.height = Math.round(this.video.videoHeight * scale);
    // Kamera önce ışığa alışsın, sonra ayarları dondurulsun.
    this.lockTimer = setTimeout(() => void this.lockColors(), LOCK_AFTER_MS);
  }

  private lockTimer: ReturnType<typeof setTimeout> | undefined;

  /**
   * Beyaz ayarını dondurur. Otomatik ayar her yüzde yeniden yapılınca kırmızı
   * ağırlıklı yüzde turuncu kırmızıya, sarı ağırlıklı yüzde beyaz sarıya kayar; dondurulunca
   * altı yüz aynı renk ayarıyla okunur. Desteklemeyen tarayıcıda (çoğu masaüstü, iOS) sessizce geçer.
   */
  private async lockColors(): Promise<void> {
    const track = this.stream?.getVideoTracks()[0];
    if (!track?.getCapabilities) return;
    const capabilities = track.getCapabilities() as Record<string, unknown>;
    const lock: Record<string, string> = {};
    // Pozlama serbest kalır: ışık değişince görüntü kararmasın; parlaklık farkını renk ayırıcı düzeltir.
    for (const key of ['whiteBalanceMode']) {
      const modes = capabilities[key];
      if (Array.isArray(modes) && modes.includes('manual')) lock[key] = 'manual';
    }
    if (Object.keys(lock).length === 0) return;
    try {
      await track.applyConstraints({ advanced: [lock as MediaTrackConstraintSet] });
    } catch {
      // Kilit yalnızca iyileştirmedir; olmazsa otomatik ayarla devam edilir.
    }
  }

  /** Önizleme, doğrudan videodan çizilir: getImageData kopyalaması olmadan, akıcı. */
  drawPreview(view: HTMLCanvasElement): void {
    if (this.video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return;
    const width = this.canvas.width;
    const height = this.canvas.height;
    if (view.width !== width) view.width = width;
    if (view.height !== height) view.height = height;
    view.getContext('2d')?.drawImage(this.video, 0, 0, width, height);
  }

  grab(): Frame | null {
    if (this.video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return null;
    const width = this.canvas.width;
    const height = this.canvas.height;
    const context = this.canvas.getContext('2d', { willReadFrequently: true });
    if (!context) return null;
    // Görüntü aynalanmaz: kamera yüze dışarıdan bakar, küp modeli de yüzleri dışarıdan tarif eder.
    context.drawImage(this.video, 0, 0, width, height);
    const image = context.getImageData(0, 0, width, height);
    return { width, height, data: image.data };
  }

  stop(): void {
    clearTimeout(this.lockTimer);
    this.stream?.getTracks().forEach((track) => track.stop());
    this.stream = undefined;
    // Son kare okunmayı sürdürmesin.
    this.video.srcObject = null;
  }
}
