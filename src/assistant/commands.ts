import { foldTurkish } from '../speech/text';

/** Asistanın anladığı komutlar. */
export type Command =
  | 'basla'
  | 'yuzey-tanit'
  | 'tekrar'
  | 'ipucu'
  | 'yavas'
  | 'normal'
  | 'hizli'
  | 'duraklat'
  | 'devam'
  | 'bitir'
  | 'tamam'
  | 'yuzey-oku'
  | 'kamera'
  | 'hesap'
  | 'yardim';

export const COMMAND_NAMES: Record<Command, string> = {
  basla: 'Başla',
  'yuzey-tanit': 'Yüzey tanıt',
  tekrar: 'Tekrar et',
  ipucu: 'İpucu ver',
  yavas: 'Yavaş oku',
  normal: 'Normal oku',
  hizli: 'Hızlı oku',
  duraklat: 'Duraklat',
  devam: 'Devam et',
  bitir: 'Bitir',
  tamam: 'Tamam',
  'yuzey-oku': 'Yüzeyi oku',
  kamera: 'Kamerayı değiştir',
  hesap: 'Hesap değiştir',
  yardim: 'Yardım',
};

// Sıra önemlidir: iki sözcüklü ve özel olan önce gelir ("yavaş oku", "yüzeyi oku"dan;
// "yüzey tanıt", "tekrar"dan önce sınanır). Kalıplar sadeleştirilmiş metinde aranır.
const PATTERNS: readonly (readonly [Command, RegExp])[] = [
  ['yuzey-tanit', /\b(yuzey\w*|yuz\w*|kup\w*|doku\w*) (tani\w*|kaydet\w*)|\bkalibr\w*/],
  ['yavas', /\b(yavas|yavasla\w*)\b/],
  ['hizli', /\b(hizli|hizlan\w*|cabuk)\b/],
  ['normal', /\bnormal\b/],
  ['yuzey-oku', /\b(yuzey\w*|yuz\w*) (oku\w*|soyle\w*|ne)\b|\bne (goruyorsun|gorunuyor)\b|\bbu ne\b/],
  ['hesap', /\bhesa\w* (degis\w*|cik\w*)|\bkullanici degis\w*|\bcikis yap\w*/],
  ['kamera', /\bkamera\w* (degis\w*|cevir\w*)|\b(on|arka) kamera\w*/],
  ['ipucu', /\b(ipucu\w*|ip ucu\w*|yardim et)\b/],
  ['yardim', /\b(yardim|komut\w*)\b/],
  ['duraklat', /\b(durakla\w*|dur|bekle|mola)\b/],
  ['devam', /\b(devam\w*|siradaki|sonraki)\b/],
  ['bitir', /\b(bitir\w*|kapat\w*|cikis)\b/],
  ['tekrar', /\b(tekrar\w*|yeniden|bir daha|anlamadim|efendim)\b/],
  ['basla', /\b(basla\w*|baslat\w*)\b/],
  ['tamam', /\b(tamam\w*|yaptim|oldu|cevirdim|hazir\w*)\b/],
];

/** Duyulan metindeki komutu bulur; komut yoksa undefined. */
export function parseCommand(text: string): Command | undefined {
  const folded = foldTurkish(text);
  // Uzun cümleler asistana değil çevredekilere söylenmiştir.
  if (folded.split(' ').length > 7) return undefined;
  return PATTERNS.find(([, pattern]) => pattern.test(folded))?.[0];
}

const YES = /\b(evet|olur|tamam|dogru|aynen|ac)\b/;
const NO = /\b(hayir|yok|degil|yanlis|istemiyorum)\b/;

export function parseYesNo(text: string): 'yes' | 'no' | undefined {
  const folded = foldTurkish(text);
  if (NO.test(folded)) return 'no';
  return YES.test(folded) ? 'yes' : undefined;
}

/** "Tamam, keçe" → "keçe": tanıtma sırasında yüzeye verilen ad; yoksa undefined. */
export function nameAfterOkay(text: string): string | undefined {
  const match = /(?:^|\s)tamam(?:d[ıi]r)?[\s,.:;!]+(.+)$/iu.exec(text.trim());
  const name = match?.[1]?.replace(/[.,!?;:]+$/u, '').trim().toLocaleLowerCase('tr');
  if (!name || name.split(/\s+/).length > 3 || parseCommand(name)) return undefined;
  return name;
}
