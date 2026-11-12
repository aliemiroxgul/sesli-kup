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
  /** Bütün kanalları bu değerin üstünde olan piksel parlamadır. */
  glareLevel: number;
}

/** Bir küpe özgü her şey (taslak bölüm 7.8). Uygulamanın geri kalanı hangi küple çalıştığını bilmez. */
export interface CubeProfile {
  name: string;
  vision: VisionSettings;
}
