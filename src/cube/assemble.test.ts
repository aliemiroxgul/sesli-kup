import { describe, expect, it } from 'vitest';
import { seededRandom } from '../testing/seeded-random';
import { assembleScan } from './assemble';
import { FACES, SOLVED } from './facelets';
import { applyMoves, parseMoves } from './moves';
import { rotateCube, type Axis } from './rotate';
import { randomScramble } from './scramble';
import { validateCube } from './validate';

interface User {
  /** Topaç gibi çevirme: 3 = sağa (istenen), 1 = sola. */
  spin: number;
  /** Öne yatırma: 1 = öne (istenen), 3 = kendine doğru. */
  tilt: number;
  /** İstenmeyen ek dönüş: hangi taramadan önce, hangi eksende. */
  slip?: { beforeScan: number; axis: Axis; turns: number };
}

const CAREFUL: User = { spin: 3, tilt: 1 };

/** Her rengi, merkezinin bulunduğu yüzün harfiyle adlandırır. */
function nameByCenters(cube: string): string {
  const names = new Map(FACES.map((face, index) => [cube[index * 9 + 4], face]));
  return [...cube].map((color) => names.get(color) ?? '?').join('');
}

/** Gerçek bir küpü kullanıcının yaptığı gibi çevirir; kameranın gördüklerini ve son durumu verir. */
function scan(start: string, user: User) {
  let cube = start;
  const views: string[] = [];
  const turn = (axis: Axis, turns: number) => {
    cube = rotateCube(cube, axis, turns);
  };
  const look = () => {
    if (user.slip?.beforeScan === views.length + 1) turn(user.slip.axis, user.slip.turns);
    views.push(cube.slice(45, 54));
  };

  look();
  for (let i = 0; i < 3; i++) {
    turn('y', user.spin);
    look();
  }
  turn('x', user.tilt);
  look();
  turn('x', 2);
  look();
  turn('x', user.tilt);

  const colorOf = new Map(views.map((view, index) => [view[4], index]));
  const faces = views.map((view) => [...view].map((letter) => colorOf.get(letter) ?? -1));
  return { faces, held: nameByCenters(cube) };
}

function scrambled(seed: number): string {
  return applyMoves(SOLVED, randomScramble(25, seededRandom(seed)));
}

describe('assembleScan', () => {
  it('istenen gibi taranan küpü, son tutuşa göre kurar', () => {
    const { faces, held } = scan(scrambled(1), CAREFUL);
    expect(validateCube(held)).toEqual({ ok: true });
    expect(assembleScan(faces)).toMatchObject({ ok: true, facelets: held, deviations: 0 });
  });

  it('çözülmüş küpü tanır', () => {
    const { faces } = scan(SOLVED, CAREFUL);
    expect(assembleScan(faces)).toMatchObject({ ok: true, facelets: SOLVED, deviations: 0 });
  });

  it('tek hamle uzaktaki küpü tanır', () => {
    const { faces, held } = scan(applyMoves(SOLVED, parseMoves('R')), CAREFUL);
    expect(assembleScan(faces)).toMatchObject({ ok: true, facelets: held, deviations: 0 });
  });

  it('küp topaç gibi ters yöne çevrildiyse yine doğru kurar', () => {
    const { faces, held } = scan(scrambled(2), { spin: 1, tilt: 1 });
    expect(assembleScan(faces)).toMatchObject({ ok: true, facelets: held, deviations: 3 });
  });

  it('küp ters yöne yatırıldıysa yine doğru kurar', () => {
    const { faces, held } = scan(scrambled(3), { spin: 3, tilt: 3 });
    expect(assembleScan(faces)).toMatchObject({ ok: true, facelets: held, deviations: 1 });
  });

  it('küp yatırılırken elde yarım tur döndüyse yine doğru kurar', () => {
    const { faces, held } = scan(scrambled(4), { spin: 3, tilt: 1, slip: { beforeScan: 5, axis: 'z', turns: 2 } });
    const result = assembleScan(faces);
    expect(result.ok && result.facelets).toBe(held);
  });

  it('rastgele 100 küpü, kullanıcı nasıl çevirirse çevirsin doğru kurar', () => {
    const random = seededRandom(2026);
    const users: User[] = [CAREFUL, { spin: 1, tilt: 1 }, { spin: 3, tilt: 3 }, { spin: 1, tilt: 3 }];
    for (let i = 0; i < 100; i++) {
      const start = applyMoves(SOLVED, randomScramble(25, random));
      const user = users[i % users.length] ?? CAREFUL;
      const { faces, held } = scan(start, user);
      const result = assembleScan(faces);
      expect(result.ok && result.facelets, `küp ${i}`).toBe(held);
    }
  }, 60_000);

  it('yanlış okunmuş kareyle kurulamayan küpü reddeder', () => {
    const { faces } = scan(scrambled(5), CAREFUL);
    const first = faces[0] ?? [];
    const broken = [[...first.slice(0, 8), ((first[8] ?? 0) + 1) % 6], ...faces.slice(1)];
    expect(assembleScan(broken)).toEqual({ ok: false, reason: 'unreadable' });
  });

  it('eksik yüzü veya merkezi tutmayan yüzü reddeder', () => {
    const { faces } = scan(scrambled(6), CAREFUL);
    expect(assembleScan(faces.slice(0, 5))).toEqual({ ok: false, reason: 'unreadable' });
    expect(assembleScan([faces[1] ?? [], ...faces.slice(1)])).toEqual({ ok: false, reason: 'unreadable' });
  });
});
