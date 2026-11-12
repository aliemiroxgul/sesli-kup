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
    U: { 1: 'sola çevir', 3: 'sağa çevir' },
    D: { 1: 'sağa çevir', 3: 'sola çevir' },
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
