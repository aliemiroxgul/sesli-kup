import type { SolvePhrases } from '../app/solve';
import type { Hint } from '../scan/alignment';
import { tr, trScan } from './phrases.tr';

// Sesle yönetilen ana ekranın cümleleri. Öteki kipler "sen" diye seslenir ve dokunuş ister;
// burada "siz" denir ve her adımın sesli komutu söylenir. Yön sözleri `phrases.tr.ts` ile aynıdır.

const DONE = 'Yapınca "tamam" deyin ya da ekrana iki kez dokunun.';

export const voiceWording: SolvePhrases = {
  guide: {
    ...tr,
    layer: {
      U: 'Üst sırayı',
      D: 'Alt sırayı',
      R: 'Sağ sırayı',
      L: 'Sol sırayı',
      F: 'Size bakan yüzü',
      B: 'Kameraya bakan yüzü',
    },
    quarter: {
      R: { 1: 'yukarı çevirin, size bakan tarafı yukarı kalksın', 3: 'aşağı çevirin, size bakan tarafı aşağı insin' },
      L: { 1: 'aşağı çevirin, size bakan tarafı aşağı insin', 3: 'yukarı çevirin, size bakan tarafı yukarı kalksın' },
      U: { 1: 'sola çevirin, size bakan kenarı sola gitsin', 3: 'sağa çevirin, size bakan kenarı sağa gitsin' },
      D: { 1: 'sağa çevirin, size bakan kenarı sağa gitsin', 3: 'sola çevirin, size bakan kenarı sola gitsin' },
      F: { 1: 'direksiyon gibi sağa çevirin', 3: 'direksiyon gibi sola çevirin' },
      B: { 1: 'çevirin, üst kenarı sizin solunuza gitsin', 3: 'çevirin, üst kenarı sizin sağınıza gitsin' },
    },
    half: 'iki tık çevirin, yönü fark etmez.',
    halfway: 'Yarısını geçtiniz.',
    wait: 'Bir saniye, düşünüyorum.',
    done: 'Tebrikler, küp çözüldü!',
  },
  scan: {
    ...trScan,
    welcome: 'Başlamak için "başla" deyin.',
    setup: 'Telefonu sabit bir yere koyun, kamera size baksın. Küpü iki elinizle yanlarından tutun.',
    faces: [
      'Birinci yüzeyi kameraya gösterin.',
      'Üst yüz yerinde kalsın, küpü yana çevirin. Sağdaki yüz kameraya gelsin.',
      'Yine yana çevirin. Sağdaki yüz kameraya gelsin.',
      'Bir kez daha yana çevirin. Sağdaki yüz kameraya gelsin.',
      'Şimdi küpün üstünü kameraya doğru devirin. Üstteki yüz kameraya gelsin.',
      'Son yüzey. Küpü yarım tur devirin, size bakan yüz kameraya gelsin.',
    ],
    waiting: (face) => `${face}. yüzeyi bekliyorum.`,
    saved: (face) => `${face}. yüzey başarıyla kaydedildi.`,
    hints: {
      lost: 'Küpü göremiyorum. Kameranın tam karşısında tutun.',
      dark: 'Burası karanlık, ışığa dönün.',
      glare: 'Işık parlıyor, küpü biraz eğin.',
      closer: 'Küpü kameraya biraz yaklaştırın.',
      farther: 'Küpü biraz uzaklaştırın.',
      left: 'Küpü biraz sola götürün.',
      right: 'Küpü biraz sağa götürün.',
      up: 'Küpü biraz yukarı kaldırın.',
      down: 'Küpü biraz aşağı indirin.',
      level: 'Küp eğik duruyor, kenarlarını düz tutun.',
      duplicate: 'Bu yüzeyi okumuştum.',
    },
    hintsMore: {
      left: 'Küpü biraz daha sola götürün.',
      right: 'Küpü biraz daha sağa götürün.',
      up: 'Küpü biraz daha yukarı kaldırın.',
      down: 'Küpü biraz daha aşağı indirin.',
    },
    recognized: 'Altı yüzey de okundu, küpü tanıdım.',
    returnHold: 'Küpün üstünü bir kez daha kameraya doğru devirin ve öyle tutun.',
    showAfter: 'Her hamleden sonra küpü kameraya gösterin, görünce devam ederim.',
    cannotSee: `Bunu göremem. ${DONE}`,
    adjusted: 'Farklı bir hamle gördüm, sorun değil. Yolu yeniden hesapladım.',
    rescan: 'Yüzeyleri tam seçemedim. Küpü baştan tarayalım.',
    alreadySolved: 'Bu küp zaten çözülmüş. Karıştırıp yeniden "başla" deyin.',
  },
  touch: {
    hold: (top, front) => `Parmağınızla bulun: ${top} orta üstte, ${front} orta size baksın.`,
    check: (top, front) => `Parmağınızla deneyin: üst yüzün ortası ${top}, size bakan yüzün ortası ${front} olmalı.`,
    finish: 'Her yüze dokunun, tek bir doku hissedeceksiniz.',
    faceCenter: (texture) => `Bu yüzün ortası ${texture}.`,
    pieceTypes: '',
  },
};

/** Süreyi söyler: "4 dakika 12 saniye". */
export function spokenDuration(ms: number): string {
  const total = Math.max(1, Math.round(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  if (minutes === 0) return `${seconds} saniye`;
  return seconds === 0 ? `${minutes} dakika` : `${minutes} dakika ${seconds} saniye`;
}

export type MediaProblem = 'insecure' | 'unsupported' | 'denied' | 'missing' | 'busy' | 'other';

/** Asistanın kendi cümleleri. */
export const voice = {
  soundBlocked: 'Tarayıcı sesi kapalı tutuyor. Açmak için ekrana bir kez dokunun.',
  idle: 'Başlamak için ekranın herhangi bir yerine dokunun.',
  greeting: 'Merhaba, ben Sesli Küp.',
  permission: 'Tarayıcı kamera ve mikrofon izni isterse, izin ver düğmesine basın.',

  askName: 'Hesabınıza girmek için adınızı ve soyadınızı söyleyin.',
  askLast: (name: string) => `${name} olarak devam etmek için "evet" deyin. Başka biriyseniz adınızı ve soyadınızı söyleyin.`,
  askNear: (name: string) => `Doğru mu duydum: ${name}? Evet ya da hayır deyin.`,
  askCreate: (name: string) => `${name} adına hesap yok. Yeni hesap açayım mı? Evet ya da hayır deyin.`,
  created: (name: string) => `${name}, hesabınız açıldı.`,
  welcomeBack: (name: string) => `Hoş geldiniz, ${name}.`,
  yesOrNo: 'Evet ya da hayır deyin.',

  menuNew: 'Küpünüzün yüzeylerini tanıtmak için "yüzey tanıt", hemen çözmek için "başla" deyin.',
  menu: 'Küpü çözmek için "başla" deyin. Bütün komutlar için "yardım" deyin.',
  menuTouch: 'Küpü çözmek için ekrana bir kez, yüzey tanıtmak için iki kez dokunun. Yardım için basılı tutun.',
  help: 'Şunları söyleyebilirsiniz: Başla. Yüzey tanıt. Yüzeyi oku. Tekrar et. İpucu ver. Yavaş oku. Hızlı oku. Duraklat. Devam et. Hesap değiştir. Bitir.',
  helpTouch: 'Konuşmadan da kullanabilirsiniz: bir kez dokunmak tekrar eder, iki kez dokunmak ilerletir, basılı tutmak ipucu verir.',

  calibrateIntro: 'Yüzey tanıtma. Altı yüzeyi sırayla kaydedeceğim. Yüzeye ad vermek isterseniz tamam dedikten sonra adını ekleyin; örneğin: tamam, keçe.',
  calibrateFace: (number: number) => `${number}. yüzeyi kameraya gösterin ve "tamam" deyin.`,
  calibrateFaceTouch: (number: number) => `${number}. yüzeyi kameraya gösterin ve ekrana bir kez dokunun.`,
  calibrateSeen: 'Görüyorum. Tamam deyin.',
  calibrateUnseen: 'Henüz kaydedemedim.',
  calibrateSteady: 'Küpü biraz sabit tutup yeniden "tamam" deyin.',
  calibrateDuplicate: (number: number) =>
    `Bu, ${number}. yüzeye çok benziyor. Başka bir yüzey gösterin. Farklı bir yüzeyse yeniden "tamam" deyin.`,
  calibrateSaved: (number: number, name: string) => `${number}. yüzey başarıyla kaydedildi: ${name}.`,
  calibrateDone: (percent: number) => `Altı yüzey de kaydedildi. Tanıma doğruluğu yüzde ${percent}.`,
  calibrateConfusable: (a: number, b: number) =>
    `${a}. ve ${b}. yüzeyler birbirine benziyor, karışabilir. Birine farklı bir malzeme yapıştırmanızı öneririm.`,

  readUnseen: 'Okuyacak bir yüzey göremiyorum.',
  readWhole: (name: string) => `Bu yüzeyin tamamı ${name}.`,
  readRows: (rows: string[][]) =>
    `Kameradan görünen sırayla, soldan sağa. Üst sıra: ${rows[0]?.join(', ')}. Orta sıra: ${rows[1]?.join(', ')}. Alt sıra: ${rows[2]?.join(', ')}.`,
  readUnknown: 'bilinmeyen',

  slow: 'Yavaş okuyorum.',
  normal: 'Normal hızda okuyorum.',
  fast: 'Hızlı okuyorum.',
  paused: 'Duraklattım. Sürdürmek için "devam et" deyin.',
  resumed: 'Devam ediyoruz.',
  notStarted: 'Henüz bir çözüm başlatmadınız.',
  notUnderstood: 'Anlayamadım. Komutları duymak için "yardım" deyin.',

  solvedIn: (duration: string) => `Süreniz ${duration}.`,
  faster: (duration: string) => `İlk çözümünüzden ${duration} daha hızlı!`,
  again: 'Yeni bir küp için "başla", çıkmak için "bitir" deyin.',
  goodbye: (name: string, solved: number) =>
    `${solved > 0 ? `Bu oturumda ${solved} küp çözdünüz. ` : ''}Görüşmek üzere, ${name}. Kamerayı kapattım. Yeniden girmek için "başla" deyin ya da ekrana dokunun.`,
  goodbyeAnonymous: 'Görüşmek üzere. Yeniden girmek için ekrana dokunun.',

  cameraFront: 'Ön kameraya geçtim.',
  cameraBack: 'Arka kameraya geçtim.',
  camera: {
    insecure: 'Kamera yalnızca güvenli adreste açılır. Sayfayı https ile açın.',
    unsupported: 'Bu tarayıcı kamerayı desteklemiyor. Chrome ya da Safari kullanın.',
    denied: 'Kamera izni verilmemiş. Tarayıcının site ayarlarından kameraya izin verin, sonra "başla" deyin.',
    missing: 'Bu cihazda kamera bulamadım.',
    busy: 'Kamerayı başka bir uygulama kullanıyor. Onu kapatın, sonra "başla" deyin.',
    other: 'Kamerayı açamadım. Yeniden denemek için "başla" deyin.',
  } satisfies Record<MediaProblem, string>,
  microphone: {
    unsupported: 'Bu tarayıcı sesli komutu desteklemiyor. Ekrana dokunarak kullanabilirsiniz.',
    denied: 'Mikrofon izni verilmemiş, sizi duyamıyorum. Tarayıcının site ayarlarından mikrofona izin verin. O zamana kadar ekrana dokunarak kullanabilirsiniz.',
    'no-microphone': 'Mikrofon bulamadım. Ekrana dokunarak kullanabilirsiniz.',
    'no-turkish': 'Bu cihazda Türkçe ses tanıma yok. Ekrana dokunarak kullanabilirsiniz.',
    offline: 'Ses tanıma için internet gerekiyor, bağlantıyı bulamadım. Bağlanana kadar ekrana dokunarak kullanabilirsiniz.',
  },
  formName: 'Adınızı yazıp girin.',
  formPick: 'Adınızı yazıp girin ya da listeden seçin.',
};

export function calibrationHint(hint: Hint): string {
  return hint === 'ok' ? voice.calibrateSteady : voiceWording.scan.hints[hint];
}
