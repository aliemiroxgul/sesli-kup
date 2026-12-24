import { describe, expect, it } from 'vitest';
import { SOLVED } from '../cube/facelets';
import { standardCube } from '../profile/standard';
import { colorNameOf, paletteNamer, pieceName, piecePlaceSentence, placeName, profileNamer, stageSummary } from './pieces';
import { daisyGoal, crossGoal, type StageReport } from '../cube/goals';
import { applyMoves, parseMoves } from '../cube/moves';

const names = profileNamer(standardCube);
const EMPTY_REPORT: StageReport = { done: false, placed: [], missing: [['B', 'D']] };
describe('guide/pieces', () => {
  it('okunan renk örneğini profildeki en yakın ada eşler', () => {
    expect(colorNameOf(standardCube, [235, 235, 235])).toBe('beyaz');
    expect(colorNameOf(standardCube, [200, 200, 45])).toBe('sarı');
    expect(colorNameOf(standardCube, [40, 80, 170])).toBe('mavi');
  });

  it('parça cümlesi renk adlarından kurulur', () => {
    expect(pieceName(names, ['D', 'R'], 'edge')).toBe('sarı–kırmızı kenar');
    expect(pieceName(names, ['B', 'D', 'R'], 'corner')).toBe('mavi–sarı–kırmızı köşe');
  });

  it('adlar harften değil taramada okunan renkten gelir', () => {
    // Küp baş aşağı tutulmuş: üstteki (U) sarı, alttaki (D) beyaz; ön ile arka yer değiştirmiş.
    const flipped = paletteNamer(standardCube, {
      U: [220, 210, 40],
      D: [235, 235, 235],
      R: [190, 30, 35],
      L: [235, 105, 25],
      F: [25, 70, 170],
      B: [30, 160, 70],
    });
    expect(pieceName(flipped, ['D', 'F'], 'edge')).toBe('beyaz–mavi kenar');
    expect(flipped('U')).toBe('sarı');
    expect(flipped('B')).toBe('yeşil');
  });

  it('yakın renkler aynı ada düşmez', () => {
    // Loş ışıkta turuncu kırmızıya yaklaşır: ikisi de en yakın "kırmızı"ya düşerdi.
    const dim = paletteNamer(standardCube, {
      U: [200, 200, 200],
      D: [190, 170, 40],
      R: [170, 30, 35],
      L: [185, 60, 35],
      F: [30, 130, 60],
      B: [25, 60, 150],
    });
    expect(dim('R')).toBe('kırmızı');
    expect(dim('L')).toBe('turuncu');
  });

  it('parça yerine cümlesi konumu söyler', () => {
    expect(placeName([1, 0, 1])).toBe('orta katta, sağda, sana yakın');
    expect(placeName([-1, -1, -1])).toBe('alt katta, solda, kameraya yakın köşede');
    expect(placeName([0, -1, 1])).toBe('alt katta, sana yakın');
  });

  it('parça bulunduğunda yeriyle birlikte söylenir', () => {
    const text = piecePlaceSentence(names, SOLVED, ['D', 'R'], 'edge');
    expect(text).toBe('sarı–kırmızı kenar alt katta, sağda.');
  });

  it('denetim özeti yerinde ve eksik parçayı söyler', () => {
    expect(stageSummary(names, EMPTY_REPORT, 'edge', 'artı')).toBe(
      '0 kenar yerinde. mavi–sarı kenar kaldı.',
    );
    const done: StageReport = { done: true, placed: [['D', 'R']], missing: [] };
    expect(stageSummary(names, done, 'edge', 'artı')).toBe('Harika! artı tamam.');
  });

  it('gerçek durumda özet eksik parçayı doğru söyler', () => {
    const cube = applyMoves(SOLVED, parseMoves('R U F'));
    const report = daisyGoal(cube);
    const text = stageSummary(names, report, 'edge', 'papatya');
    expect(text).toMatch(/^\d+ kenar yerinde\. .+ kenar kaldı\.$/);
    expect(text).not.toContain('undefined');
    expect(crossGoal(cube).done).toBe(false);
  });
});

describe('dokulu küp adları', () => {
  it('parçalar ve ortalar renkle değil dokuyla adlandırılır', async () => {
    const { texturedCube } = await import('../profile/textured');
    const { pieceName: name, profileNamer: namer, colorNameOf: center } = await import('./pieces');
    expect(name(namer(texturedCube), ['U', 'F'], 'edge')).toBe('düz–simli kenar');
    expect(center(texturedCube, [198, 202, 33])).toBe('emojili');
  });
});
