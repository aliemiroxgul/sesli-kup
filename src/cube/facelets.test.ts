import { describe, expect, it } from 'vitest';
import { FACES, isFace, SOLVED } from './facelets';

describe('facelets', () => {
  it('yüz sırası U R F D L B', () => {
    expect(FACES.join('')).toBe('URFDLB');
  });

  it('çözülmüş küp her yüzde dokuz aynı harf taşır', () => {
    expect(SOLVED).toBe('UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB');
  });

  it('isFace yalnızca altı yüz harfini kabul eder', () => {
    expect(isFace('U')).toBe(true);
    expect(isFace('B')).toBe(true);
    expect(isFace('X')).toBe(false);
    expect(isFace('u')).toBe(false);
    expect(isFace('')).toBe(false);
  });
});
