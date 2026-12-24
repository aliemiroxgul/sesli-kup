import { describe, expect, it } from 'vitest';
import { parseMoves } from '../cube/moves';
import { moveToPhrase } from './phrase';

function phrase(notation: string): string {
  const [move] = parseMoves(notation);
  if (!move) throw new Error('no move');
  return moveToPhrase(move);
}

describe('moveToPhrase', () => {
  it.each([
    ['R', 'Sağ katmanı yukarı çevir, sana bakan tarafı yukarı kalksın. Bir tık.'],
    ["R'", 'Sağ katmanı aşağı çevir, sana bakan tarafı aşağı insin. Bir tık.'],
    ['L', 'Sol katmanı aşağı çevir, sana bakan tarafı aşağı insin. Bir tık.'],
    ["L'", 'Sol katmanı yukarı çevir, sana bakan tarafı yukarı kalksın. Bir tık.'],
    ['U', 'Üst katmanı çevir, sana bakan kenarı sola gitsin. Bir tık.'],
    ["U'", 'Üst katmanı çevir, sana bakan kenarı sağa gitsin. Bir tık.'],
    ['D', 'Alt katmanı çevir, sana bakan kenarı sağa gitsin. Bir tık.'],
    ["D'", 'Alt katmanı çevir, sana bakan kenarı sola gitsin. Bir tık.'],
    ['F', 'Sana bakan yüzü direksiyon gibi sağa çevir, üst kenarı sağa gitsin. Bir tık.'],
    ["F'", 'Sana bakan yüzü direksiyon gibi sola çevir, üst kenarı sola gitsin. Bir tık.'],
    ['B', 'Kameraya bakan yüzü çevir, üst kenarı senin soluna gitsin. Bir tık.'],
    ["B'", 'Kameraya bakan yüzü çevir, üst kenarı senin sağına gitsin. Bir tık.'],
    ['R2', 'Sağ katmanı iki tık çevir, yönü fark etmez.'],
    ['U2', 'Üst katmanı iki tık çevir, yönü fark etmez.'],
    ['F2', 'Sana bakan yüzü iki tık çevir, yönü fark etmez.'],
  ])('%s → %s', (notation, expected) => {
    expect(phrase(notation)).toBe(expected);
  });

  it('hiçbir cümle on iki sözcüğü geçmez', () => {
    for (const face of ['U', 'R', 'F', 'D', 'L', 'B']) {
      for (const suffix of ['', '2', "'"]) {
        for (const sentence of phrase(`${face}${suffix}`).split('. ')) {
          expect(sentence.split(' ').length).toBeLessThanOrEqual(12);
        }
      }
    }
  });
});
