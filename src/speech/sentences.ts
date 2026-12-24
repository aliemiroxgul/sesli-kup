/**
 * Metni cümlelere böler: nokta, ünlem ya da soru işaretinden sonra boşluk gelen yerden.
 * Ses paketi cümle cümle tutulur; uygulamanın birleştirdiği cümleler ("hamle + bunu göremem")
 * böylece paketteki parçalardan kurulur.
 */
export function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+/u)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length > 0);
}
