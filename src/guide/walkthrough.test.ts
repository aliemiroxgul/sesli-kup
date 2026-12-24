import { describe, expect, it } from 'vitest';
import { parseMoves } from '../cube/moves';
import { tr } from './phrases.tr';
import { Walkthrough } from './walkthrough';

function setup(notation: string) {
  const said: string[] = [];
  const walkthrough = new Walkthrough(parseMoves(notation), async (text) => {
    said.push(text);
  });
  return { walkthrough, said, last: () => said[said.length - 1] };
}

describe('Walkthrough', () => {
  it('giriş cümlesiyle ilk hamleyi söyler', async () => {
    const { walkthrough, last } = setup('R U');
    expect(walkthrough.total).toBe(2);
    await walkthrough.begin('Başlıyoruz.');
    expect(last()).toBe('Başlıyoruz. Sağ katmanı yukarı çevir, sana bakan tarafı yukarı kalksın. Bir tık.');
  });

  it('tekrar ve neredeyim cümlelerini söyler', async () => {
    const { walkthrough, last } = setup('R U');
    await walkthrough.repeat();
    expect(last()).toBe('Sağ katmanı yukarı çevir, sana bakan tarafı yukarı kalksın. Bir tık.');
    await walkthrough.next();
    await walkthrough.whereAmI();
    expect(last()).toBe(`${tr.whereAmI(2, 2)} Üst katmanı çevir, sana bakan kenarı sola gitsin. Bir tık.`);
  });

  it('son hamleden sonra false döner ve bir şey söylemez', async () => {
    const { walkthrough, said } = setup('R U');
    expect(await walkthrough.next()).toBe(true);
    expect(await walkthrough.next()).toBe(false);
    expect(said).toHaveLength(1);
    await walkthrough.repeat();
    expect(said).toHaveLength(1);
  });

  it('yarıyı geçince ve her beş hamlede ilerlemeyi söyler', async () => {
    const { walkthrough, said } = setup("R U R' U' R U R' U' R U R' U'");
    for (let i = 0; i < 11; i++) await walkthrough.next();
    expect(said[0]).toBe('Üst katmanı çevir, sana bakan kenarı sola gitsin. Bir tık.');
    expect(said[4]).toBe(`${tr.remaining(7)} Üst katmanı çevir, sana bakan kenarı sola gitsin. Bir tık.`);
    expect(said[5]).toBe(`${tr.halfway} Sağ katmanı aşağı çevir, sana bakan tarafı aşağı insin. Bir tık.`);
    expect(said[9]).toBe(`${tr.remaining(2)} Sağ katmanı aşağı çevir, sana bakan tarafı aşağı insin. Bir tık.`);
  });

  it('boş çözümde yalnızca girişi söyler', async () => {
    const { walkthrough, last } = setup('');
    await walkthrough.begin('Başlıyoruz.');
    expect(last()).toBe('Başlıyoruz.');
    expect(await walkthrough.next()).toBe(false);
  });
});
