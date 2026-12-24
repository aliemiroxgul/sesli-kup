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

  /**
   * 1 = saat yönünde çeyrek tur, 3 = ters yönde çeyrek tur.
   * "Ön", "ileri", "yatır" iki türlü anlaşılıyordu (sana doğru mu, kameraya doğru mu).
   * Her cümle, kullanıcının gördüğü bir kenarın nereye gideceğini söyler; "ön" sözcüğü kullanılmaz.
   * Sağ ve sol katman için "yukarı / aşağı", sağ dörtlü tekerlemesiyle aynı dildir.
   */
  quarter: {
    R: { 1: 'yukarı çevir, sana bakan tarafı yukarı kalksın', 3: 'aşağı çevir, sana bakan tarafı aşağı insin' },
    L: { 1: 'aşağı çevir, sana bakan tarafı aşağı insin', 3: 'yukarı çevir, sana bakan tarafı yukarı kalksın' },
    U: { 1: 'çevir, sana bakan kenarı sola gitsin', 3: 'çevir, sana bakan kenarı sağa gitsin' },
    D: { 1: 'çevir, sana bakan kenarı sağa gitsin', 3: 'çevir, sana bakan kenarı sola gitsin' },
    F: { 1: 'direksiyon gibi sağa çevir, üst kenarı sağa gitsin', 3: 'direksiyon gibi sola çevir, üst kenarı sola gitsin' },
    B: { 1: 'çevir, üst kenarı senin soluna gitsin', 3: 'çevir, üst kenarı senin sağına gitsin' },
  } satisfies Record<Face, { 1: string; 3: string }>,

  /** Tekerlemelerdeki kısa adlar; uzun cümlelerdeki yönlerle aynıdır (sağ dörtlü: sağ yukarı, üst sola…). */
  short: {
    R: { 1: 'sağ yukarı', 3: 'sağ aşağı' },
    L: { 1: 'sol aşağı', 3: 'sol yukarı' },
    U: { 1: 'üst sola', 3: 'üst sağa' },
    D: { 1: 'alt sağa', 3: 'alt sola' },
    F: { 1: 'direksiyon sağa', 3: 'direksiyon sola' },
    B: { 1: 'arka sola', 3: 'arka sağa' },
  } satisfies Record<Face, { 1: string; 3: string }>,

  oneClick: 'Bir tık.',
  half: 'iki tık çevir, yönü fark etmez.',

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
    'Üst yüz yerinde kalsın, küpü yana çevir. Sağdaki yüz kameraya gelsin.',
    'Üst yüz yerinde kalsın, küpü yana çevir. Sağdaki yüz kameraya gelsin.',
    'Üst yüz yerinde kalsın, küpü yana çevir. Sağdaki yüz kameraya gelsin.',
    'Şimdi küpün üstünü kameraya doğru devir. Üstteki yüz kameraya gelsin.',
    'Küpü yarım tur devir, yönü fark etmez. Sana bakan yüz kameraya gelsin.',
  ],
  waiting: (face: number) => `${face}. yüzü bekliyorum.`,

  hints: {
    lost: 'Küpü göremiyorum. Kameranın tam karşısında tut.',
    dark: 'Burası karanlık, ışığa dön.',
    glare: 'Işık parlıyor, küpü biraz eğ.',
    closer: 'Küpü kameraya biraz yaklaştır.',
    farther: 'Küpü kameradan biraz uzaklaştır.',
    left: 'Küpü biraz sola götür.',
    right: 'Küpü biraz sağa götür.',
    up: 'Küpü biraz yukarı kaldır.',
    down: 'Küpü biraz aşağı indir.',
    level: 'Küp eğik duruyor, kenarlarını düz tut.',
    duplicate: 'Bu yüzü okumuştum.',
  },

  /** Aynı yönlendirme üst üste gelince söylenen artırılmış sürüm. */
  hintsMore: {
    left: 'Küpü biraz daha sola götür.',
    right: 'Küpü biraz daha sağa götür.',
    up: 'Küpü biraz daha yukarı kaldır.',
    down: 'Küpü biraz daha aşağı indir.',
  },

  recognized: 'Harika, küpü tanıdım.',
  returnHold: 'Küpün üstünü bir kez daha kameraya doğru devir. Sonra öyle tut.',
  showAfter: 'Her hamleden sonra küpü kameraya göster. Görünce devam ederim.',
  cannotSee: 'Bunu göremem. Yapınca ekrana iki kez dokun.',
  adjusted: 'Küçük bir değişiklik oldu, sorun değil. Devam ediyoruz.',
  plan: (total: number) => `${total} hamlede çözeceğiz.`,
  rescan: 'Renkleri tam seçemedim. Küpü baştan tarayalım.',
  alreadySolved: 'Bu küp zaten çözülmüş. Yeniden başlamak için ekrana dokun.',
  noCamera: 'Kamerayı açamadım. Kamera iznini ver, sonra ekrana dokun.',
};

export type ScanPhrases = typeof trScan & {
  /** Yüz okununca söylenen onay; yoksa yalnızca onay sesi çalar. */
  saved?: (face: number) => string;
};

/** Öğren modu cümleleri (Faz 6 tasarımı, bölüm 3–6). */
export const trLearn = {
  welcome: 'Öğren moduna hoş geldin.',
  /** Karşılamada mod seçimi (tasarım bölüm 6). */
  modeChoice: 'Küpü birlikte çözmek için bir kez, çözmeyi öğrenmek için iki kez dokun.',
  /**
   * Köşe aşamasındaki topaç dönüşü, çeyrek tur sayısına göre. Üç çeyrek, taramadaki
   * dönüşle aynıdır (sağ yüz kameraya gelir); bir çeyrek ters yöndür.
   */
  spin: {
    1: 'Üst yüz yerinde kalsın, küpü yana çevir. Soldaki yüz kameraya gelsin.',
    2: 'Üst yüz yerinde kalsın, küpü yarım tur çevir. Sana bakan yüz kameraya gelsin.',
    3: 'Üst yüz yerinde kalsın, küpü yana çevir. Sağdaki yüz kameraya gelsin.',
  },
  /** İpucuyla yap: denetimde ilerleme görüldü, sıradaki ipucuna geçilir. */
  hintProgress: 'Güzel, bu oldu.',
  suggest: (lesson: string) => `Sıradaki ders ${lesson}. Başlamak için bir kez, başka ders için iki kez dokun.`,
  chooseLesson: (lesson: string, index: number, count: number) =>
    `${lesson}. ${index}. ders, ${count} dersten. Seçmek için bir kez, sıradakini duymak için iki kez dokun.`,
  /** Parça türleri anlatımı (Ders 0 sonu). */
  pieceTypes:
    'Orta kareler tek renktir ve yer değiştirmez. Kenarlar iki renk taşır. Köşeler üç renk taşır.',
  faceCenter: (color: string) => `Bu yüzün ortası ${color}.`,
  lessonDone: (lesson: string) => `${lesson} dersi bitti. Tebrikler!`,
  /** Tur hazırlığı: karıştırma (tasarım bölüm 4). */
  scrambleIntro: 'Önce küpü karıştıralım.',
  rebuildStage: (stage: string) => `Karıştırma ${stage} bozdu. Önce onu birlikte kuralım.`,
  levelIntro: { together: 'Bu turu birlikte yapacağız.', hint: 'Bu turda ipuçlarıyla yapacaksın.', alone: 'Bu turu kendin yapacaksın. Bitince iki kez dokun.' },
  /** Birlikte yap: hamle öncesi parça açıklaması. */
  pieceIntro: (piece: string) => `Şimdi ${piece} yerine koyacağız.`,
  /** İpucuyla yap / Kendin yap: bitince iki kez dokun. */
  touchWhenDone: 'Bitince ekrana iki kez dokun.',
  hintHow: 'İpucu istersen ekrana uzun bas.',
  /** Denetim (tasarım bölüm 5). */
  auditStart: 'Bitmiş mi? Kontrol edelim. Küpü tarama tutuşuna getir.',
  auditScan: 'Küpün bir yüzünü kameraya göster.',
  auditPass: (label: string) => `Harika! ${label} tamam.`,
  auditFail: (summary: string) => `Henüz olmadı. ${summary}`,
  auditFailCount: (count: number) => `${count} kez olmadı.`,
  offerTogether: 'İstersen bu sefer birlikte yapalım. Bir kez dokunursan birlikte yaparız, iki kez dokunursan aynı şekilde devam ederiz.',
  levelOffer: 'Birlikte yapmak için bir kez, aynı şekilde devam etmek için iki kez dokun.',
  /** Ders 1: hamleler. */
  movesIntro: 'Bu derste küpün altı yüzünü çevirmeyi öğreneceksin. Her hamleyi bir tık yapacaksın.',
  moveRepeat: 'Aynı hamleyi yapma. Olmadı, geri al.',
  blindMove: 'Bu hamleyi göremem. Yapınca ekrana iki kez dokun.',
  sexyIntro:
    'Şimdi sağ dörtlüyü öğreneceğiz. Tekerlemesi: sağ yukarı, üst sola, sağ aşağı, üst sağa. Altı kez yapacağız.',
  sexySix: 'Altı kez yapınca küp eski hâline döner. Bakalım: ',
  /** Yeni hareket dizisi (ana taslak 6.7, "Yeni hareket"). */
  newMove: (name: string, rhyme: string) => `Yeni hareketimizin adı ${name}. Tekerlemesi: ${rhyme}.`,
  /** "Kalanını birlikte bitirelim" köprüsü (ana taslak 6.7). */
  bridgeOffer: 'Küpü şimdi birlikte bitirmek istersen ekrana uzun bas.',
  bridgeIntro: (total: number) => `Kalanını birlikte bitirelim. ${total} hamle var.`,
  bridgeDone: 'Başardın! Küp çözüldü.',
  /** Genel. */
  noCamera: 'Kamerayı açamadım. Kamera iznini ver, sonra ekrana dokun.',
  whereAmI: (lesson: string, level: string, placed: number, word: string) =>
    `${lesson}, ${level}. ${placed} ${word} yerinde.`,
  progress: (lesson: string, level: string) => `${lesson}, ${level}.`,
  repeatLast: 'Son cümleyi tekrarlıyorum.',
  badge: 'Rozet kazandın!',
};

export type LearnPhrases = typeof trLearn;

/** Dokulu küp cümleleri (taslak 7.8): tutuş, dokunarak denetim, bitiş. */
export const trTouch = {
  /** Tutuşu dokuyla kurmak; küp bırakılıp geri alınınca da aynı cümle söylenir. */
  hold: (top: string, front: string) => `Tutuşu parmağınla bul: ${top} orta üstte, ${front} orta sana baksın.`,
  /** "Neredeyim?" sorusunda parmakla sınanabilecek ipucu. */
  check: (top: string, front: string) =>
    `Parmağınla dene: üst yüzün ortası ${top}, sana bakan yüzün ortası ${front} olmalı.`,
  /** Bitişi kullanıcının kendisi doğrular. */
  finish: 'Şimdi her yüze dokun. Her yüzde tek bir doku hissedeceksin.',
  /** Ders 0 doku tanıtım turu. */
  faceCenter: (texture: string) => `Bu yüzün ortası ${texture}. Parmağınla dokun.`,
  pieceTypes:
    'Orta kareler tek dokuludur ve yer değiştirmez. Kenarlar iki doku taşır. Köşeler üç doku taşır.',
};

export type TouchPhrases = typeof trTouch;
