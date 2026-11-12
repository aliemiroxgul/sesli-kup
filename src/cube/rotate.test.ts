import { describe, expect, it } from 'vitest';
import { FACES, SOLVED, type Face } from './facelets';
import { applyMove, applyMoves, parseMoves } from './moves';
import {
  composePermutations,
  CUBE_ROTATIONS,
  cubeRotation,
  invertPermutation,
  permute,
  rotateCube,
  rotateGrid,
  type Axis,
} from './rotate';

const SCRAMBLED = applyMoves(SOLVED, parseMoves("D2 B' R' B L' B U2 F D R2 L' U F2 B D' R U'"));

describe('rotateGrid', () => {
  const grid = [1, 2, 3, 4, 5, 6, 7, 8, 9];

  it('saat yönünde çeyrek tur: sol sütun üst satıra çıkar', () => {
    expect(rotateGrid(grid, 1)).toEqual([7, 4, 1, 8, 5, 2, 9, 6, 3]);
  });

  it('yarım tur ızgarayı ters çevirir', () => {
    expect(rotateGrid(grid, 2)).toEqual([9, 8, 7, 6, 5, 4, 3, 2, 1]);
  });

  it('dört çeyrek tur başa döndürür, eksi tur ters yöne döndürür', () => {
    expect(rotateGrid(grid, 4)).toEqual(grid);
    expect(rotateGrid(grid, -1)).toEqual(rotateGrid(grid, 3));
    expect(rotateGrid(rotateGrid(grid, 1), -1)).toEqual(grid);
  });
});

describe('permütasyon yardımcıları', () => {
  it('compose önce ilkini sonra ikincisini uygular', () => {
    const x = cubeRotation('x', 1);
    const y = cubeRotation('y', 1);
    const both = composePermutations(x, y);
    expect(permute(SCRAMBLED, both).join('')).toBe(rotateCube(rotateCube(SCRAMBLED, 'x', 1), 'y', 1));
  });

  it('invert dönüşü geri alır', () => {
    const z = cubeRotation('z', 1);
    const back = composePermutations(z, invertPermutation(z));
    expect(permute(SCRAMBLED, back).join('')).toBe(SCRAMBLED);
  });
});

describe('rotateCube', () => {
  it('her eksende dört çeyrek tur küpü başa döndürür', () => {
    for (const axis of ['x', 'y', 'z'] as const) {
      expect(rotateCube(SCRAMBLED, axis, 4), axis).toBe(SCRAMBLED);
      expect(rotateCube(rotateCube(SCRAMBLED, axis, 1), axis, 3), axis).toBe(SCRAMBLED);
    }
  });

  it('x dönüşü üst yüzü kameraya, sana bakan yüzü üste taşır', () => {
    const rotated = rotateCube(SOLVED, 'x', 1);
    expect(rotated.slice(45, 54)).toBe('UUUUUUUUU');
    expect(rotated.slice(0, 9)).toBe('FFFFFFFFF');
  });

  it('y dönüşü sana bakan yüzü sola taşır', () => {
    const rotated = rotateCube(SOLVED, 'y', 1);
    expect(rotated.slice(36, 45)).toBe('FFFFFFFFF');
    expect(rotated.slice(18, 27)).toBe('RRRRRRRRR');
  });

  it('z dönüşü üst yüzü sağa taşır', () => {
    const rotated = rotateCube(SOLVED, 'z', 1);
    expect(rotated.slice(9, 18)).toBe('UUUUUUUUU');
  });

  // Küp döndükten sonra bir yüzü çevirmek, dönmeden önce o yüzün geldiği yeri çevirmekle aynıdır.
  const carried: Record<Axis, Record<Face, Face>> = {
    x: { F: 'U', U: 'B', B: 'D', D: 'F', R: 'R', L: 'L' },
    y: { F: 'L', L: 'B', B: 'R', R: 'F', U: 'U', D: 'D' },
    z: { U: 'R', R: 'D', D: 'L', L: 'U', F: 'F', B: 'B' },
  };

  it('her eksende yüz hamleleriyle tutarlıdır', () => {
    for (const axis of ['x', 'y', 'z'] as const) {
      for (const face of FACES) {
        const moveThenRotate = rotateCube(applyMove(SCRAMBLED, { face, turns: 1 }), axis, 1);
        const rotateThenMove = applyMove(rotateCube(SCRAMBLED, axis, 1), { face: carried[axis][face], turns: 1 });
        expect(moveThenRotate, `${axis} ${face}`).toBe(rotateThenMove);
      }
    }
  });

  it('dönen yüzün kendisinde aynı adlı hamleyle aynı sonucu verir', () => {
    const faceOf: Record<Axis, Face> = { x: 'R', y: 'U', z: 'F' };
    for (const axis of ['x', 'y', 'z'] as const) {
      const start = FACES.indexOf(faceOf[axis]) * 9;
      const rotated = rotateCube(SCRAMBLED, axis, 1);
      const moved = applyMove(SCRAMBLED, { face: faceOf[axis], turns: 1 });
      expect(rotated.slice(start, start + 9), axis).toBe(moved.slice(start, start + 9));
    }
  });
});

describe('CUBE_ROTATIONS', () => {
  it('birbirinden farklı 24 duruş içerir ve ilki dönmemiş duruştur', () => {
    expect(CUBE_ROTATIONS).toHaveLength(24);
    expect(new Set(CUBE_ROTATIONS.map((rotation) => rotation.join(','))).size).toBe(24);
    expect(permute(SCRAMBLED, CUBE_ROTATIONS[0] ?? []).join('')).toBe(SCRAMBLED);
  });

  it('her duruşta merkezler yine merkezde kalır', () => {
    for (const rotation of CUBE_ROTATIONS) {
      for (let face = 0; face < 6; face++) {
        expect((rotation[face * 9 + 4] ?? 0) % 9).toBe(4);
      }
    }
  });
});
