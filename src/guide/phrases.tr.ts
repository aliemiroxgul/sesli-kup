import type { Face } from '../cube/facelets';

/** Uygulamanın söylediği bütün Türkçe cümleler. Metin düzeltmeleri yalnızca bu dosyada yapılır. */
export const tr = {
  layer: {
    U: 'Üst katmanı',
    D: 'Alt katmanı',
    R: 'Sağ katmanı',
    L: 'Sol katmanı',
    F: 'Sana bakan yüzü',
    B: 'Kameraya bakan yüzü',
  } satisfies Record<Face, string>,

  /** 1 = saat yönünde çeyrek tur, 3 = ters yönde çeyrek tur. */
  quarter: {
    R: { 1: 'ileri çevir', 3: 'kendine çevir' },
    L: { 1: 'kendine çevir', 3: 'ileri çevir' },
    // 'Sola çevir' iki türlü anlaşılıyordu; hangi kenarın nereye gittiği açıkça söylenir.
    U: { 1: 'çevir, ön kenarı sola gitsin', 3: 'çevir, ön kenarı sağa gitsin' },
    D: { 1: 'çevir, ön kenarı sağa gitsin', 3: 'çevir, ön kenarı sola gitsin' },
    F: { 1: 'sağa yatır', 3: 'sola yatır' },
    B: { 1: 'sola yatır', 3: 'sağa yatır' },
  } satisfies Record<Face, { 1: string; 3: string }>,

  oneClick: 'Bir tık.',
  half: 'iki tık çevir.',

  hold: 'Çözülmüş bir küp al. İki elinle tut ve küpü elinde hiç döndürme. Kameraya bakan yüz, senden uzaktaki yüzdür.',
  controls: 'Hamleyi yapınca ekrana iki kez dokun. Tekrar duymak için bir kez dokun.',
  scrambleIntro: 'Önce küpü birlikte karıştıralım.',
  solveIntro: (total: number) => `Küp karıştı. Şimdi çözelim. ${total} hamle var.`,
  halfway: 'Yarısını geçtik!',
  remaining: (count: number) => `${count} hamle kaldı.`,
  whereAmI: (step: number, total: number) => `Hamle ${step}. Toplam ${total} hamle.`,
  wait: 'Bir saniye, düşünüyorum.',
  done: 'Başardın! Küp çözüldü. Yeniden oynamak için ekrana dokun.',
  idle: 'Başlamak için ekrana dokun.',
  error: 'Bir sorun oldu. Yeniden başlamak için ekrana dokun.',
};

export type Phrases = typeof tr;

/** Tarama ve kameralı çözüm cümleleri (taslak bölüm 6.1, 6.3, 6.4). */
export const trScan = {
  welcome: 'Merhaba! Birlikte küp çözeceğiz. Başlamak için ekrana bir kez dokun.',
  setup: 'Cihazı sabit bir yere koy. Kamera sana baksın. Küpü iki elinle yanlarından tut.',

  /** Altı yüzün sırayla istenişi. */
  faces: [
    'Küpün bir yüzünü kameraya göster.',
    'Küpü topaç gibi çevir. Sağ yandaki yüz kameraya gelsin.',
    'Küpü topaç gibi çevir. Sağ yandaki yüz kameraya gelsin.',
    'Küpü topaç gibi çevir. Sağ yandaki yüz kameraya gelsin.',
    'Şimdi küpü öne yatır. Üstteki yüz kameraya gelsin.',
    'Küpü geriye iki kez yatır. Alttaki yüz kameraya gelsin.',
  ],
  waiting: (face: number) => `${face}. yüzü bekliyorum.`,

  hints: {
    lost: 'Küpü göremiyorum. Kameranın önünde tut.',
    dark: 'Burası karanlık, ışığa dön.',
    glare: 'Işık parlıyor, küpü biraz eğ.',
    closer: 'Biraz yaklaş.',
    farther: 'Biraz uzaklaş.',
    left: 'Biraz sola.',
    right: 'Biraz sağa.',
    up: 'Biraz yukarı.',
    down: 'Biraz aşağı.',
    level: 'Küpü düz tut.',
    duplicate: 'Bu yüzü okumuştum.',
  },

  recognized: 'Harika, küpü tanıdım.',
  returnHold: 'Küpü öne bir kez yatır. Sonra kameraya göster.',
  showAfter: 'Her hamleden sonra küpü kameraya göster. Görünce devam ederim.',
  cannotSee: 'Bunu göremem. Yapınca ekrana iki kez dokun.',
  adjusted: 'Küçük bir değişiklik oldu, sorun değil. Devam ediyoruz.',
  plan: (total: number) => `${total} hamlede çözeceğiz.`,
  rescan: 'Bir daha bakalım. Küpü baştan tarayalım.',
  alreadySolved: 'Bu küp zaten çözülmüş. Yeniden başlamak için ekrana dokun.',
  noCamera: 'Kamerayı açamadım. Kamera iznini ver, sonra ekrana dokun.',
};

export type ScanPhrases = typeof trScan;
