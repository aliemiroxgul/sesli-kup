import type { FaceReading } from '../vision/read-face';

/** Kullanıcıya söylenecek hizalama yönlendirmesi. 'ok' ise yüz okunmaya hazırdır. */
export type Hint =
  | 'lost'
  | 'dark'
  | 'glare'
  | 'closer'
  | 'farther'
  | 'left'
  | 'right'
  | 'up'
  | 'down'
  | 'level'
  | 'ok';

export interface AlignmentOptions {
  /** Bundan karanlık yüz okunmaz (0–255). */
  minBrightness?: number;
  /** Bir karede parlayan piksellerin oranı bunu geçerse yüz okunmaz. */
  maxGlare?: number;
  /** Yüzün kenarı, görüntünün kısa kenarına oranla bu aralıkta olmalıdır. */
  minSize?: number;
  maxSize?: number;
  /** Yüzün ortası, görüntünün ortasından en çok bu kadar uzak olabilir (0–0.5). */
  maxOffset?: number;
  /** En çok eğiklik (derece). */
  maxAngle?: number;
}

const DEFAULTS: Required<AlignmentOptions> = {
  minBrightness: 45,
  maxGlare: 0.15,
  minSize: 0.3,
  maxSize: 0.8,
  maxOffset: 0.2,
  maxAngle: 15,
};

/**
 * Ölçümlerden tek bir yönlendirme seçer (taslak bölüm 6.3).
 *
 * Yön çevirmesi yalnızca burada yapılır: kamera kullanıcıya baktığı için görüntünün solu
 * kullanıcının sağıdır. Küp görüntünün solundaysa kullanıcının sağındadır ve "biraz sola" denir.
 */
export function alignmentHint(reading: FaceReading | null, options: AlignmentOptions = {}): Hint {
  const limits = { ...DEFAULTS, ...options };
  if (!reading) return 'lost';
  if (reading.brightness < limits.minBrightness) return 'dark';
  if (reading.glare > limits.maxGlare) return 'glare';
  if (reading.size < limits.minSize) return 'closer';
  if (reading.size > limits.maxSize) return 'farther';

  const offsetX = reading.center.x - 0.5;
  const offsetY = reading.center.y - 0.5;
  if (Math.abs(offsetX) > limits.maxOffset || Math.abs(offsetY) > limits.maxOffset) {
    if (Math.abs(offsetX) >= Math.abs(offsetY)) return offsetX < 0 ? 'left' : 'right';
    return offsetY < 0 ? 'down' : 'up';
  }
  if (Math.abs(reading.angle) > limits.maxAngle) return 'level';
  return 'ok';
}

/** Küp doğru konuma ne kadar yakın: 0 uzak, 1 tam yerinde. Hizalama tonunun inceliğini belirler. */
export function closeness(reading: FaceReading, options: AlignmentOptions = {}): number {
  const limits = { ...DEFAULTS, ...options };
  const middle = (limits.minSize + limits.maxSize) / 2;
  const worst = Math.max(
    Math.abs(reading.center.x - 0.5) / 0.5,
    Math.abs(reading.center.y - 0.5) / 0.5,
    Math.abs(reading.size - middle) / middle,
    Math.abs(reading.angle) / 45,
  );
  return Math.max(0, Math.min(1, 1 - worst));
}
