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
    ['R', 'Sağ katmanı ileri çevir. Bir tık.'],
    ["R'", 'Sağ katmanı kendine çevir. Bir tık.'],
    ['L', 'Sol katmanı kendine çevir. Bir tık.'],
    ["L'", 'Sol katmanı ileri çevir. Bir tık.'],
    ['U', 'Üst katmanı çevir, ön kenarı sola gitsin. Bir tık.'],
    ["U'", 'Üst katmanı çevir, ön kenarı sağa gitsin. Bir tık.'],
    ['D', 'Alt katmanı çevir, ön kenarı sağa gitsin. Bir tık.'],
    ["D'", 'Alt katmanı çevir, ön kenarı sola gitsin. Bir tık.'],
    ['F', 'Sana bakan yüzü sağa yatır. Bir tık.'],
    ["F'", 'Sana bakan yüzü sola yatır. Bir tık.'],
    ['B', 'Kameraya bakan yüzü sola yatır. Bir tık.'],
    ["B'", 'Kameraya bakan yüzü sağa yatır. Bir tık.'],
    ['R2', 'Sağ katmanı iki tık çevir.'],
    ['U2', 'Üst katmanı iki tık çevir.'],
    ['F2', 'Sana bakan yüzü iki tık çevir.'],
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
