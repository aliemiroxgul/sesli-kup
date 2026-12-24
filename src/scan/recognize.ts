import { assembleScan, type AssembleResult } from '../cube/assemble';
import { labelCandidates, type Rgb, type SurfaceEvidence } from '../cube/colors';

export type Recognized = { labels: number[]; result: Extract<AssembleResult, { ok: true }> };

/**
 * Taranan altı yüzden küpü tanır. Renk ayrımı belirsiz kalırsa (kırmızı–turuncu, beyaz–sarı)
 * en olası etiketleme geçersiz bir küp verebilir; o zaman sıradaki olası etiketlemeler denenir.
 * Hiçbiri geçerli küp vermezse null döner ve tarama baştan yapılır.
 */
export function recognizeScan(faces: readonly (readonly Rgb[])[], limit = 30, evidence?: SurfaceEvidence): Recognized | null {
  let candidates: number[][];
  try {
    candidates = labelCandidates(faces.flat(), limit, evidence);
  } catch {
    return null;
  }
  for (const labels of candidates) {
    const result = assembleScan(faces.map((_, face) => labels.slice(face * 9, face * 9 + 9)));
    if (result.ok) return { labels, result };
  }
  return null;
}
