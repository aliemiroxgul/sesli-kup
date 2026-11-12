import { FACES, type Face, type Facelets } from './facelets';

/** Küpün bütün olarak döndüğü eksenler: x sağ yüz (R), y üst yüz (U), z sana bakan yüz (F) gibi döner. */
export type Axis = 'x' | 'y' | 'z';

/** permutation[hedef] = kaynak */
export type Permutation = readonly number[];

function normalizeTurns(turns: number): number {
  return ((turns % 4) + 4) % 4;
}

/** Satır satır dizili 3×3 ızgarayı saat yönünde çeyrek turlarla döndürür. */
export function rotateGrid<T>(cells: readonly T[], turns: number): T[] {
  let current = [...cells];
  for (let i = 0; i < normalizeTurns(turns); i++) {
    const before = current;
    current = before.map((_, k) => before[(2 - (k % 3)) * 3 + Math.floor(k / 3)] as T);
  }
  return current;
}

export function permute<T>(items: ArrayLike<T>, permutation: Permutation): T[] {
  return permutation.map((source) => items[source] as T);
}

/** Önce `first`, sonra `second` uygulanmış gibi davranan tek permütasyon. */
export function composePermutations(first: Permutation, second: Permutation): number[] {
  return second.map((source) => first[source] as number);
}

export function invertPermutation(permutation: Permutation): number[] {
  const inverse = new Array<number>(permutation.length).fill(0);
  permutation.forEach((source, target) => {
    inverse[source] = target;
  });
  return inverse;
}

interface FaceSource {
  from: Face;
  turns: number;
}

// Saat yönünde çeyrek turdan sonra her yüzün içeriği: eski `from` yüzü, `turns` kadar döndürülmüş.
const QUARTER_SOURCES: Record<Axis, Record<Face, FaceSource>> = {
  // Küp öne yatar: üst yüz kameraya, sana bakan yüz üste gider.
  x: {
    U: { from: 'F', turns: 0 },
    R: { from: 'R', turns: 1 },
    F: { from: 'D', turns: 0 },
    D: { from: 'B', turns: 2 },
    L: { from: 'L', turns: 3 },
    B: { from: 'U', turns: 2 },
  },
  // Küp topaç gibi sola döner: sana bakan yüz sola gider.
  y: {
    U: { from: 'U', turns: 1 },
    R: { from: 'B', turns: 0 },
    F: { from: 'R', turns: 0 },
    D: { from: 'D', turns: 3 },
    L: { from: 'F', turns: 0 },
    B: { from: 'L', turns: 0 },
  },
  // Küp sağa yatar: üst yüz sağa gider.
  z: {
    U: { from: 'L', turns: 1 },
    R: { from: 'U', turns: 1 },
    F: { from: 'F', turns: 1 },
    D: { from: 'R', turns: 1 },
    L: { from: 'D', turns: 1 },
    B: { from: 'B', turns: 3 },
  },
};

function buildQuarterRotation(axis: Axis): number[] {
  return FACES.flatMap((face) => {
    const source = QUARTER_SOURCES[axis][face];
    const start = FACES.indexOf(source.from) * 9;
    return rotateGrid(
      Array.from({ length: 9 }, (_, k) => start + k),
      source.turns,
    );
  });
}

const QUARTER_ROTATIONS: Record<Axis, Permutation> = {
  x: buildQuarterRotation('x'),
  y: buildQuarterRotation('y'),
  z: buildQuarterRotation('z'),
};

const IDENTITY: Permutation = Array.from({ length: 54 }, (_, index) => index);

/** Küpü bir eksende saat yönünde `turns` çeyrek tur döndüren permütasyon. */
export function cubeRotation(axis: Axis, turns: number): number[] {
  let rotation = [...IDENTITY];
  for (let i = 0; i < normalizeTurns(turns); i++) {
    rotation = composePermutations(rotation, QUARTER_ROTATIONS[axis]);
  }
  return rotation;
}

/**
 * Küpü elde bütün olarak döndürür. Harfler kareyle birlikte taşınır;
 * bu yüzden sonuçta merkezler kendi yüz harfini taşımayabilir.
 */
export function rotateCube(facelets: Facelets, axis: Axis, turns: number): Facelets {
  return permute(facelets, cubeRotation(axis, turns)).join('');
}

function buildAllRotations(): Permutation[] {
  const seen = new Map<string, Permutation>([[IDENTITY.join(','), IDENTITY]]);
  const queue: Permutation[] = [IDENTITY];
  for (let head = 0; head < queue.length; head++) {
    const current = queue[head] as Permutation;
    for (const axis of ['x', 'y', 'z'] as const) {
      const next = composePermutations(current, QUARTER_ROTATIONS[axis]);
      const key = next.join(',');
      if (seen.has(key)) continue;
      seen.set(key, next);
      queue.push(next);
    }
  }
  return queue;
}

/** Küpün 24 duruşu. İlki "hiç dönmemiş" duruştur. */
export const CUBE_ROTATIONS: readonly Permutation[] = buildAllRotations();
