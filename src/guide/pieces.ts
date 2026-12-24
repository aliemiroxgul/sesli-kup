import type { Facelets } from '../cube/facelets';
import { findPiece, type Vec3 } from '../cube/pieces';
import { rgbDistance, type Rgb } from '../cube/colors';
import { spokenName, type ColorName, type CubeProfile } from '../profile/profile';
import type { StageReport } from '../cube/goals';

const PLACES: Record<string, string> = {
  // "Ön" ve "arka" sözcükleri hamle cümlelerinde kaldırıldı; yer de "sana yakın / kameraya yakın" diye söylenir.
  '1,1,1': 'üst katta, sağda, sana yakın köşede',
  '-1,1,1': 'üst katta, solda, sana yakın köşede',
  '1,1,-1': 'üst katta, sağda, kameraya yakın köşede',
  '-1,1,-1': 'üst katta, solda, kameraya yakın köşede',
  '1,0,1': 'orta katta, sağda, sana yakın',
  '-1,0,1': 'orta katta, solda, sana yakın',
  '1,0,-1': 'orta katta, sağda, kameraya yakın',
  '-1,0,-1': 'orta katta, solda, kameraya yakın',
  '0,1,1': 'üst katta, sana yakın',
  '0,1,-1': 'üst katta, kameraya yakın',
  '1,1,0': 'üst katta, sağda',
  '-1,1,0': 'üst katta, solda',
  '1,-1,1': 'alt katta, sağda, sana yakın köşede',
  '-1,-1,1': 'alt katta, solda, sana yakın köşede',
  '1,-1,-1': 'alt katta, sağda, kameraya yakın köşede',
  '-1,-1,-1': 'alt katta, solda, kameraya yakın köşede',
  '0,-1,1': 'alt katta, sana yakın',
  '0,-1,-1': 'alt katta, kameraya yakın',
  '1,-1,0': 'alt katta, sağda',
  '-1,-1,0': 'alt katta, solda',
};

/** Bir parçanın bulunduğu yerin cümlesi: "orta katta, sağda, sana yakın". */
export function placeName(position: Vec3): string {
  return PLACES[position.join(',')] ?? 'bilinmeyen bir yerde';
}

function namedColor(profile: CubeProfile, sample: Rgb): ColorName {
  const entries = Object.values(profile.pieceNames);
  return entries.reduce((best, name) =>
    rgbDistance(sample, name.sample) < rgbDistance(sample, best.sample) ? name : best,
  );
}

/** Okunan renk örneğini profildeki en yakın renk adına eşler. */
export function colorNameOf(profile: CubeProfile, sample: Rgb): string {
  return spokenName(namedColor(profile, sample));
}

/** Renk harfini (küp modelindeki yüz harfi) söylenecek renk adına çevirir. */
export type ColorNamer = (letter: string) => string;

/**
 * Harfleri doğrudan profildeki adlara eşler. Yalnızca küp standart tutuluyorsa
 * (beyaz üstte, yeşil kullanıcıya bakıyor) doğrudur; taramadan sonra `paletteNamer` kullanılır.
 */
export function profileNamer(profile: CubeProfile): ColorNamer {
  return (letter) => {
    const color = profile.pieceNames?.[letter];
    return color ? spokenName(color) : letter;
  };
}

function permutations<T>(items: readonly T[]): T[][] {
  if (items.length <= 1) return [[...items]];
  return items.flatMap((item, index) =>
    permutations([...items.slice(0, index), ...items.slice(index + 1)]).map((rest) => [item, ...rest]),
  );
}

/**
 * Taramadaki harfler rengi değil tutuşu anlatır: U, kullanıcı küpü nasıl tutuyorsa üstteki
 * renktir. Adlar bu yüzden taramada okunan renklerden (palet) çıkarılır. Her ada tek bir
 * harf düşsün diye toplam uzaklığı en küçük eşleme seçilir; turuncu ile kırmızı gibi
 * yakın renkler aynı ada düşmez.
 */
export function paletteNamer(profile: CubeProfile, palette: Readonly<Record<string, Rgb>>): ColorNamer {
  const letters = Object.keys(palette);
  const names = Object.values(profile.pieceNames ?? {});
  if (names.length < letters.length) return profileNamer(profile);
  let best: ColorName[] = names;
  let bestCost = Infinity;
  for (const order of permutations(names)) {
    const cost = letters.reduce(
      (sum, letter, index) => sum + rgbDistance(palette[letter] as Rgb, (order[index] as ColorName).sample),
      0,
    );
    if (cost < bestCost) {
      best = order;
      bestCost = cost;
    }
  }
  const byLetter = new Map(letters.map((letter, index) => [letter, spokenName(best[index] as ColorName)]));
  return (letter) => byLetter.get(letter) ?? letter;
}

/** Renk harflerini adlara çevirir; sırayı korur. */
export function colorNames(namer: ColorNamer, letters: readonly string[]): string[] {
  return letters.map(namer);
}

/** Parça cümlesi: "beyaz–kırmızı kenar". */
export function pieceName(namer: ColorNamer, letters: readonly string[], kind: 'edge' | 'corner'): string {
  return `${colorNames(namer, letters).join('–')} ${kind === 'edge' ? 'kenar' : 'köşe'}`;
}

/**
 * Sıradaki parça ve yeri cümlesi (İpucuyla yap düzeyi):
 * "Beyaz–kırmızı kenar orta katta, sağ önde."
 */
export function piecePlaceSentence(
  namer: ColorNamer,
  cube: Facelets,
  letters: readonly string[],
  kind: 'edge' | 'corner',
): string {
  const piece = findPiece(cube, kind, letters);
  if (!piece) return `${pieceName(namer, letters, kind)} küpte görünmüyor.`;
  return `${pieceName(namer, letters, kind)} ${placeName(piece.position)}.`;
}

/** Denetimden geçmeyen durumun özeti: "Üç kenar yerinde. Beyaz–mavi kenar kaldı." */
export function stageSummary(
  namer: ColorNamer,
  report: StageReport,
  kind: 'edge' | 'corner',
  stageLabel: string,
): string {
  if (report.done) return `Harika! ${stageLabel} tamam.`;
  const word = kind === 'edge' ? 'kenar' : 'köşe';
  const letters = report.missing[0] ?? [];
  return `${report.placed.length} ${word} yerinde. ${pieceName(namer, letters, kind)} kaldı.`;
}
