import { describe, expect, it } from 'vitest';
import { tr, trScan } from './phrases.tr';

/** Bir cümle nesnesindeki bütün metinleri toplar; işlevleri örnek sayılarla çağırır. */
function collect(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (typeof value === 'function') return collect((value as (...numbers: number[]) => unknown)(3, 12));
  if (value && typeof value === 'object') return Object.values(value).flatMap(collect);
  return [];
}

const texts = [...collect(tr), ...collect(trScan)];
const sentences = texts.flatMap((text) => text.split(/(?<=[.!?])\s+/)).filter((sentence) => sentence.length > 0);

describe('Türkçe cümleler', () => {
  it('hiçbir cümle on iki sözcüğü geçmez', () => {
    for (const sentence of sentences) {
      expect(sentence.split(/\s+/).length, sentence).toBeLessThanOrEqual(12);
    }
  });

  it('hata dili kullanmaz', () => {
    for (const text of texts) {
      expect(text.toLocaleLowerCase('tr'), text).not.toMatch(/yanlış|olmadı|hata/);
    }
  });

  it('altı yüzün her biri için bir tarama cümlesi vardır', () => {
    expect(trScan.faces).toHaveLength(6);
  });
});
