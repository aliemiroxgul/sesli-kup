import type { CellTexture } from '../vision/texture';

/** Görüntü işleme ayarları. Küpe ve ışığa göre değişir; koda gömülmez, profilde durur. */
export interface VisionSettings {
  /** Kenar aramadan önceki bulanıklaştırma yarıçapı (piksel). Kabartmalı küpte artırılır. */
  blurRadius: number;
  /** Komşu pikseller arasındaki fark bu değeri geçerse orası kenardır (0–510). */
  edgeThreshold: number;
  /** Kenarların kaç piksel kalınlaştırılacağı; çizgideki kopuklukları kapatır. */
  edgeGrow: number;
  /** Gölge çizgisi aranırken bakılan çevrenin yarıçapı; görüntünün kısa kenarına oran. */
  valleyRadius: number;
  /** Bir piksel çevresinin ortalamasından bu oranda koyuysa gölge çizgisidir. */
  valleyDepth: number;
  /** Bir karenin en küçük ve en büyük kenarı; görüntünün kısa kenarına oran. */
  minSide: number;
  maxSide: number;
  /** Izgarayı kabul etmek için bulunması gereken en az kare sayısı (dokuzda). */
  minSquares: number;
  /** Rengin alındığı orta bölgenin kenarı; hücre kenarına oran. */
  sampleFraction: number;
  /** Örnekten çıkarılan orta karenin kenarı; hücre kenarına oran. */
  sampleHole: number;
  /** Beyaz sayılan ortancanın en düşük kanalı. Varsayılanı parlama eşiğidir. */
  whiteLevel?: number;
  /** Bütün kanalları bu değerin üstünde olan piksel parlamadır. */
  glareLevel: number;
  /** Karelerden ızgara kurulamazsa yüzün dış kenarlarından 3×3 ızgara arar (dokulu küp). */
  outerFaceFallback?: boolean;
}

/** Bir rengin adı ve kameradaki örnek görünüşü; ders cümleleri bu adları söyler. */
export interface ColorName {
  /** Türkçe ad: "beyaz", "kırmızı"… */
  name: string;
  /** Bu rengin tipik RGB değeri; okunan örnek en yakın ada eşlenir. */
  sample: readonly [number, number, number];
  /**
   * Dokulu küpte bu rengin kabartmasının adı: "simli". Varsa parçalar ve ortalar
   * renkle değil dokuyla adlandırılır (taslak 7.8); kullanıcı parmağıyla bulur.
   */
  texture?: string;
  /** Dokunun kameradaki ölçümü (`measureTexture`); yüzey tanımada renkle birlikte kullanılır. */
  relief?: CellTexture;
}

/** Bir küpe özgü her şey (taslak bölüm 7.8). Uygulamanın geri kalanı hangi küple çalıştığını bilmez. */
export interface CubeProfile {
  name: string;
  vision: VisionSettings;
  /** Renk harfine (taramadaki yüz harfi) göre renk adları. */
  pieceNames: Record<string, ColorName>;
}

/** Söylenen ad: dokulu küpte doku, standart küpte renk. */
export function spokenName(color: ColorName): string {
  return color.texture ?? color.name;
}

/** Profil dokulu mu: altı rengin hepsinin doku adı var. */
export function isTextured(profile: CubeProfile): boolean {
  const names = Object.values(profile.pieceNames ?? {});
  return names.length > 0 && names.every((color) => color.texture !== undefined);
}
