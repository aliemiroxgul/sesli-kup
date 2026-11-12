import { FACES, type Face, type Facelets } from './facelets';
import {
  composePermutations,
  CUBE_ROTATIONS,
  cubeRotation,
  invertPermutation,
  permute,
  rotateGrid,
  type Permutation,
} from './rotate';
import { validateCube } from './validate';

export type AssembleResult =
  | { ok: true; facelets: Facelets; deviations: number; faces: Face[] }
  | { ok: false; reason: 'unreadable' | 'ambiguous' };

const SCAN_COUNT = 6;
const CAMERA_FACE = FACES.indexOf('B');

// Tarama sırası: dört yan yüz, sonra üst, sonra alt. Karşılıklı yüzler 1–3, 2–4 ve 5–6'dır.
// Bu kurala uyan iki yerleşim vardır ve birbirinin ayna görüntüsüdür; gerçek küpe yalnızca biri uyar.
// Her satır: k. taramanın konduğu yüzün FACES içindeki sırası.
const PLACEMENTS: readonly (readonly number[])[] = [
  ['R', 'F', 'L', 'B', 'U', 'D'],
  ['L', 'F', 'R', 'B', 'U', 'D'],
].map((faces) => faces.map((face) => FACES.indexOf(face as (typeof FACES)[number])));

// Kullanıcıdan istenen dönüşler: üç kez topaç gibi sağa, bir kez öne, iki kez ters yöne.
const INSTRUCTED: readonly Permutation[] = [
  cubeRotation('y', 3),
  cubeRotation('y', 3),
  cubeRotation('y', 3),
  cubeRotation('x', 1),
  cubeRotation('x', 2),
];
const TILT_FORWARD = cubeRotation('x', 1);
const TILT_BACK = cubeRotation('x', 3);

function same(a: Permutation, b: Permutation): boolean {
  return a.length === b.length && a.every((value, index) => value === b[index]);
}

/**
 * CAMERA_VIEWS[yüz][tur]: o yüzü kameraya getiren ve kameranın gördüğü ızgarayı,
 * yüzün kendi ızgarasına göre `tur` çeyrek tur geri dönük gösteren küp duruşu.
 */
function buildCameraViews(): Permutation[][] {
  const views: Permutation[][] = FACES.map(() => []);
  for (const rotation of CUBE_ROTATIONS) {
    const face = Math.floor((rotation[CAMERA_FACE * 9 + 4] ?? 0) / 9);
    const cells = Array.from({ length: 9 }, (_, k) => face * 9 + k);
    const seen = rotation.slice(CAMERA_FACE * 9, CAMERA_FACE * 9 + 9);
    for (let turns = 0; turns < 4; turns++) {
      if (same(rotateGrid(cells, -turns), seen)) (views[face] as Permutation[])[turns] = rotation;
    }
  }
  return views;
}

const CAMERA_VIEWS = buildCameraViews();

interface Candidate {
  facelets: Facelets;
  deviations: number;
  /** Her taramanın renginin, son tutuştaki yüz harfi. */
  faces: Face[];
}

/** Geçerli bir yerleşimden, kullanıcının son tutuşundaki küp durumunu çıkarır. */
function settle(cube: string, placement: readonly number[], turns: readonly number[]): Candidate {
  // views[k]: k. tarama anında küpün duruşu (yerleşim çerçevesinden kamera çerçevesine).
  const views = placement.map((face, scan) => (CAMERA_VIEWS[face] as Permutation[])[turns[scan] ?? 0] as Permutation);
  // steps[k]: k. ile k+1. tarama arasında kullanıcının küpe yaptırdığı dönüş.
  const steps = views.slice(1).map((view, k) => composePermutations(invertPermutation(views[k] as Permutation), view));
  const deviations = steps.filter((step, k) => !same(step, INSTRUCTED[k] as Permutation)).length;

  // Son taramadan sonra "öne doğru bir kez yatır" denir. Kullanıcı bu sözü beşinci
  // taramadan önce nasıl anladıysa yine öyle anlar.
  const tilt = steps[3] as Permutation;
  const lastTilt = same(tilt, TILT_BACK) ? TILT_BACK : TILT_FORWARD;
  const finalView = composePermutations(views[SCAN_COUNT - 1] as Permutation, lastTilt);
  // Her rengi, merkezinin son tutuşta bulunduğu yüzün harfiyle adlandır.
  const colors = permute(cube, finalView);
  const names = new Map(FACES.map((face, index) => [colors[index * 9 + 4], face]));
  return {
    facelets: colors.map((color) => names.get(color) ?? '?').join(''),
    deviations,
    faces: placement.map((face) => names.get(FACES[face]) ?? 'U'),
  };
}

/**
 * Taranan altı yüzden küpün durumunu kurar (taslak bölüm 7.3 ve 7.4).
 *
 * Girdi: tarama sırasıyla altı yüz; her yüz kameranın gördüğü gibi satır satır dokuz renk
 * numarası taşır ve k. yüzün merkezi k rengidir.
 *
 * Yüzlerin hangi yönde gösterildiği bilinmez. Olası bütün yönler denenir; gerçekten var
 * olabilen küpü veren yön kabul edilir. Aynı yönlerden kullanıcının küpü her adımda nasıl
 * çevirdiği de çıkar; sonuç, kullanıcının taramadan sonraki tutuşuna göre verilir:
 * U üstteki, F kullanıcıya bakan, B kameraya bakan yüzdür.
 *
 * Birden çok küp uyuyorsa, istenen dönüşlere en çok uyan seçilir. Eşitlik bozulmuyorsa
 * sonuç 'ambiguous' olur.
 */
export function assembleScan(faces: readonly (readonly number[])[]): AssembleResult {
  const readable =
    faces.length === SCAN_COUNT && faces.every((face, scan) => face.length === 9 && face[4] === scan);
  if (!readable) return { ok: false, reason: 'unreadable' };

  let best: Candidate | undefined;
  let tied = false;
  for (const placement of PLACEMENTS) {
    const letters = placement.map((face) => FACES[face] as string);
    // rotated[tarama][tur]: o taramanın `tur` kadar döndürülmüş, harfe çevrilmiş hali.
    const rotated = faces.map((face) =>
      [0, 1, 2, 3].map((turns) => rotateGrid(face, turns).map((color) => letters[color] ?? '?').join('')),
    );
    const scanOnFace = FACES.map((_, face) => placement.indexOf(face));

    for (let code = 0; code < 4 ** SCAN_COUNT; code++) {
      const turns = faces.map((_, scan) => (code >> (2 * scan)) & 3);
      const cube = scanOnFace.map((scan) => (rotated[scan] as string[])[turns[scan] ?? 0]).join('');
      if (!validateCube(cube).ok) continue;

      const candidate = settle(cube, placement, turns);
      if (!best || candidate.deviations < best.deviations) {
        best = candidate;
        tied = false;
      } else if (candidate.deviations === best.deviations && candidate.facelets !== best.facelets) {
        tied = true;
      }
    }
  }

  if (!best) return { ok: false, reason: 'unreadable' };
  if (tied) return { ok: false, reason: 'ambiguous' };
  return { ok: true, ...best };
}
