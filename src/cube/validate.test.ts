import { describe, expect, it } from 'vitest';
import { SOLVED } from './facelets';
import { applyMoves, parseMoves } from './moves';
import { validateCube } from './validate';

/** Verilen sıralardaki kareleri sırayla birbirinin yerine kaydırır. */
function cycle(facelets: string, indices: number[]): string {
  const chars = [...facelets];
  indices.forEach((index, k) => {
    chars[index] = facelets[indices[(k + 1) % indices.length] ?? 0] ?? '';
  });
  return chars.join('');
}

describe('validateCube', () => {
  it('çözülmüş küpü kabul eder', () => {
    expect(validateCube(SOLVED)).toEqual({ ok: true });
  });

  it('karıştırılmış küpü kabul eder', () => {
    const scrambled = applyMoves(SOLVED, parseMoves("D2 B' R' B L' B U2 F D R2 L' U F2 B D' R U'"));
    expect(validateCube(scrambled)).toEqual({ ok: true });
  });

  it('yanlış uzunluğu reddeder', () => {
    expect(validateCube(SOLVED.slice(1))).toEqual({ ok: false, reason: 'length' });
  });

  it('bilinmeyen harfi reddeder', () => {
    expect(validateCube(`X${SOLVED.slice(1)}`)).toEqual({ ok: false, reason: 'symbols' });
  });

  it('bir renkten dokuzdan farklı sayıda kare varsa reddeder', () => {
    expect(validateCube(`R${SOLVED.slice(1)}`)).toEqual({ ok: false, reason: 'counts' });
  });

  it('merkezleri yer değiştirmiş küpü reddeder', () => {
    // U merkezi (4) ile R merkezi (13) yer değiştirir; sayılar bozulmaz.
    expect(validateCube(cycle(SOLVED, [4, 13]))).toEqual({ ok: false, reason: 'centers' });
  });

  it('var olmayan köşe parçasını reddeder', () => {
    // URF köşesinin R ve F kareleri yer değiştirir: ayna görüntüsü bir parça oluşur.
    expect(validateCube(cycle(SOLVED, [9, 20]))).toEqual({ ok: false, reason: 'corner-piece' });
  });

  it('var olmayan kenar parçasını reddeder', () => {
    // UR kenarının R karesi ile DL kenarının L karesi yer değiştirir: "UL" iki kez, "UR" hiç.
    // Önce U-L renkli bir kenar UR yuvasında oluşur; DL yuvasında D-R renkli parça kalır.
    expect(validateCube(cycle(SOLVED, [10, 43]))).toEqual({ ok: false, reason: 'duplicate-piece' });
  });

  it('tek köşesi dönmüş küpü reddeder', () => {
    // URF köşesinin üç karesi yerinde döner.
    expect(validateCube(cycle(SOLVED, [8, 9, 20]))).toEqual({ ok: false, reason: 'corner-twist' });
  });

  it('tek kenarı çevrilmiş küpü reddeder', () => {
    // UF kenarının iki karesi yer değiştirir.
    expect(validateCube(cycle(SOLVED, [7, 19]))).toEqual({ ok: false, reason: 'edge-flip' });
  });

  it('iki kenarı yer değiştirmiş küpü reddeder', () => {
    // UF ve UR kenarları bütün olarak yer değiştirir.
    const swapped = cycle(cycle(SOLVED, [7, 5]), [19, 10]);
    expect(validateCube(swapped)).toEqual({ ok: false, reason: 'parity' });
  });
});
