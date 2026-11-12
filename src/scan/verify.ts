import { averageRgb, rgbDistance, type Rgb } from '../cube/colors';
import { FACES, type Face, type Facelets } from '../cube/facelets';
import { applyMove, type Move, type Turns } from '../cube/moves';

/** Küpün altı renginin kameradaki görünüşü; yüz harfiyle anılır. Taramadaki örneklerden çıkar. */
export type Palette = Record<Face, Rgb>;

/**
 * Taramada okunan örneklerden her rengin ortalamasını alır.
 * `labels` her örneğin renk numarası, `faces` her renk numarasının yüz harfidir.
 */
export function buildPalette(samples: readonly Rgb[], labels: readonly number[], faces: readonly Face[]): Palette {
  const palette = {} as Palette;
  faces.forEach((face, color) => {
    palette[face] = averageRgb(samples.filter((_, index) => labels[index] === color));
  });
  return palette;
}

/** Kameranın görmesi beklenen dokuz kare: kameraya bakan yüz. */
export function cameraView(facelets: Facelets): string {
  return facelets.slice(45, 54);
}

/** Okunan renklerin beklenen görünüşe ortalama uzaklığı; küçükse görünüş tutuyor demektir. */
export function viewCost(samples: readonly Rgb[], view: string, palette: Palette): number {
  let sum = 0;
  for (let i = 0; i < 9; i++) sum += rgbDistance(samples[i] ?? [0, 0, 0], palette[view[i] as Face]);
  return sum / 9;
}

export type Verdict =
  /** Beklenen hamle yapılmış. */
  | { kind: 'done' }
  /** Hamle henüz yapılmamış ya da kameradan görülemeyen bir hamle. */
  | { kind: 'waiting' }
  /** Başka bir hamle yapılmış; hangisi olduğu belli. */
  | { kind: 'other'; move: Move }
  /** Görünen yüz hiçbir tek hamleyle açıklanamıyor. */
  | { kind: 'unknown' };

const ALL_MOVES: Move[] = FACES.flatMap((face) => ([1, 2, 3] as Turns[]).map((turns) => ({ face, turns })));

/**
 * Kameranın gördüğü yüzü beklenenle karşılaştırır (taslak bölüm 6.5 ve 7.6, birinci basamak).
 * Görünen yüz; beklenen hamleyle, hiç hamle yapılmamasıyla veya başka tek bir hamleyle
 * açıklanabiliyor mu diye bakar.
 */
export function judgeMove(
  before: Facelets,
  expected: Move,
  samples: readonly Rgb[],
  palette: Palette,
  maxCost = 20,
): Verdict {
  const beforeView = cameraView(before);
  const afterView = cameraView(applyMove(before, expected));

  // Aynı görünüşü veren hamleler birlikte tutulur.
  const others = new Map<string, Move[]>();
  for (const move of ALL_MOVES) {
    if (move.face === expected.face && move.turns === expected.turns) continue;
    const view = cameraView(applyMove(before, move));
    if (view === beforeView || view === afterView) continue;
    others.set(view, [...(others.get(view) ?? []), move]);
  }

  let bestView = beforeView;
  let bestCost = viewCost(samples, beforeView, palette);
  for (const view of [afterView, ...others.keys()]) {
    const cost = viewCost(samples, view, palette);
    if (cost < bestCost) {
      bestView = view;
      bestCost = cost;
    }
  }

  if (bestCost > maxCost) return { kind: 'unknown' };
  if (bestView === beforeView) return { kind: 'waiting' };
  if (bestView === afterView) return { kind: 'done' };
  const moves = others.get(bestView) ?? [];
  const only = moves[0];
  return moves.length === 1 && only ? { kind: 'other', move: only } : { kind: 'unknown' };
}
