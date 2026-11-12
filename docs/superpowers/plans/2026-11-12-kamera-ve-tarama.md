# Sesli Küp — Kamera ve Tarama Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Karışık bir küpün altı yüzünü kamerayla, sesli yönlendirmeyle taramak; küpü tanımak ve çözümünü hamle hamle söylemek. Sonunda "tara, sesle çöz" baştan sona çalışır (taslaktaki gösterilebilir ilk sürüm).

**Architecture:** Kamera görüntüsü bir Web Worker'da işlenir: kenarlarla çevrili düz bölgelerden kareler, karelerden 3×3 ızgara, ızgaradan dokuz renk örneği ve hizalama ölçümleri çıkar. Ana iş parçacığında bir tarama oturumu bu ölçümlerle kullanıcıyı sesle yönlendirir ve yarım saniye duran yüzü kendiliğinden kaydeder. Altı yüz tamamlanınca renkler birlikte sınıflandırılır, yüzlerin yönü "gerçekten var olabilen küp" denetimiyle bulunur ve küp, kullanıcının son tutuşuna göre kurulur. Çözüm Plan 1'deki çözücü ve hamle diliyle söylenir.

**Tech Stack:** TypeScript 7, Vite 8, Vitest 5, Web Worker, `getUserMedia`, Canvas 2D, Web Audio API, Web Speech API. Yeni bağımlılık yok.

**Spec:** `docs/superpowers/specs/2026-11-12-sesli-rubik-kup-design.md`

**Önceki plan:** `docs/superpowers/plans/2026-11-12-cekirdek-ve-sesli-demo.md` (tamamlandı; bu plan onun dosyalarının üstüne kurulur)

## Kapsam

Bu plan taslaktaki Faz 0'ın yazılım kısmını, Faz 2'nin tamamını ve Faz 3'ün kalanını kapsar.

Bu planda **yok**, sonraki planlarda var:

| Sonraki plan | İçerik | Taslaktaki yeri |
|---|---|---|
| Plan 3: Kamera doğrulama | Çözüm sırasında hamle denetimi, tutuşu kameradan izleme, üç basamaklı toparlanma | Faz 4 |
| Plan 3 veya cila | Fotoğraf setiyle otomatik başarı ölçümü, zafer melodisi, titreşim, sesli komut, hazır ses paketi, çevrimdışı çalışma | Bölüm 7.7, 10 |
| Plan 4: Dokulu küp | Dokulu küp profili, doku cümleleri | Faz 5 |
| Plan 5–6: Öğren modu | Mod seçimi, dersler, katman katman çözücü | Faz 6–7 |

## Taslaktan sapmalar (onayına sunulur)

Bu plan taslaktan üç yerde bilerek ayrılır. Uygulamaya başlamadan önce okunmalı; itiraz varsa ilgili görev değişir.

1. **OpenCV.js yok; görüntü işleme projenin kendi TypeScript kodudur.** Taslak bölüm 5.3 ve 7.1 OpenCV.js der. Gereken işlemler (bulanıklaştırma, kenar bulma, bölge etiketleme, ızgara oturtma) yaklaşık 350 satırdır. Gerekçe: OpenCV.js yaklaşık 10 MB'tır ve çevrimdışı çalışacak bir telefonda yükü ağırdır; Plan 1'de hazır bir kütüphanenin worker içinde derleyiciyle uyuşmadığı görüldü; kendi kodumuz Node'da kamerasız, tümüyle testle doğrulanır. Yöntem taslaktakiyle aynıdır (klasik görüntü işleme). `vision` modülünün dışa açtığı tek işlev `readFace` olduğu için, gerçek fotoğraflarda yetersiz kalırsa içi OpenCV.js ile değiştirilebilir.
2. **Yüz yönü 4096 birleşimden daha geniş aranır ve tutuş da buradan çıkar.** Taslak bölüm 7.3 yalnızca "90° dönük gösterilen yüz"ü düzeltir. Bu plan iki ayna yerleşimini de dener (8192 birleşim) ve geçerli küpü veren yönlerden, kullanıcının küpü her adımda nasıl çevirdiğini hesaplar. Böylece "topaç gibi sağa" yerine sola çeviren veya küpü ters yöne yatıran kullanıcıda da çözüm doğru tutuşa göre söylenir. Bu, taslak bölüm 7.4'ün (tutuş yönü) taramaya düşen kısmıdır; çözüm sırasındaki izleme Plan 3'tedir.
3. **Geçersiz taramada bütün yüzler yeniden istenir.** Taslak bölüm 6.4 "yalnızca şüpheli yüz" der. Hangi yüzün şüpheli olduğunu bulmak ayrı bir iştir ve bu planda yoktur.

**Bu plandaki bütün kod, yazılmadan önce depo kopyasında çalıştırılıp doğrulandı:** 169 test geçti (78'i Plan 1'den), tip denetimi ve derleme temiz. Sayfa, yapay kamerayla tarayıcıda baştan sona denendi: altı yüz tarandı, 22 hamlelik çözüm söylendi, konsolda hata çıkmadı. Belge, doğrulanan dosyalardan otomatik üretildi ve temiz bir kopyada belgeden geri kurularak yeniden sınandı. **Doğrulanmayan:** gerçek kamera, gerçek küp, gerçek ışık. Görüntü işleme yalnızca yapay görüntülerde sınandı; gerçek dünyadaki başarısı Task 12'deki insan adımlarıyla ölçülür ve ayarlar oradan çıkar.

## Global Constraints

- Uygulamanın söylediği her şey Türkçedir ve yalnızca `src/guide/phrases.tr.ts` dosyasında durur.
- Bir cümlede tek iş; cümle en çok on iki sözcük. Kullanıcıya söylenen metinde "yanlış", "olmadı", "hata" sözcükleri geçmez. `src/guide/phrases.test.ts` bunu bütün cümlelerde denetler.
- Hamle cümlelerinde renk adı, doku adı, "saat yönü", "algoritma" veya harf gösterimi geçmez.
- Sunucu yok; tüm işlem cihazda yapılır. Kamera görüntüsü cihazdan çıkmaz. Ağ isteği atan kod eklenmez.
- `src/cube/` içindeki kod başka hiçbir modüle ve hiçbir pakete bağlı değildir (testler hariç).
- Gerçek küpün renk değerleri ve görüntü ayarları koda gömülmez. Renkler okunan altı merkezden bulunur; görüntü ayarları küp profilinde (`src/profile/`) durur.
- Kamera görüntüsü aynalanmaz. Kamera yüze dışarıdan bakar; küp modeli de yüzleri dışarıdan tarif eder.
- Kullanıcının sağı ile görüntünün sağı arasındaki çevirme yalnızca `src/scan/alignment.ts` içinde yapılır.
- Sözlü yönlendirme en çok iki saniyede bir verilir; aynı yönlendirme beş saniyeden önce yinelenmez.
- Çözüm en çok 22 hamledir.
- TypeScript `strict` ve `noUncheckedIndexedAccess` açıktır; `any` kullanılmaz.
- Klavye ve dokunma eşlemesi: tek dokunuş veya `R` = tekrar söyle; çift dokunuş, boşluk veya Enter = ilerle; uzun basış veya `N` = neredeyim.
- Her commit iletisi şu satırla biter: `Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>`
- Komutlar proje kökünde (`RUBİKKÜP` klasörü) çalıştırılır.

## Dosya yapısı

Yeni dosyalar (her kaynak dosyanın testi yanında durur):

```
src/
  cube/
    rotate.ts               ızgara döndürme, küpü elde bütün olarak döndürme, 24 duruş
    colors.ts               RGB → CIELAB, 54 örneği altı renge eşit sayıyla ayırma
    assemble.ts             taranan altı yüzden küp durumu ve son tutuş
  profile/
    profile.ts              küp profili ve görüntü ayarlarının tipi
    standard.ts             standart küpün ayarları
  vision/
    frame.ts                görüntü ve nokta tipleri
    render.ts               yapay küp yüzü görüntüsü (testler ve yapay kamera için)
    squares.ts              görüntüde kareye benzeyen bölgeleri bulma
    lattice.ts              karelerden 3×3 ızgara kurma
    read-face.ts            ızgaradan dokuz renk ve hizalama ölçümleri
    client.ts               görüntü worker'ı ile söz (Promise) tabanlı konuşma
    vision.worker.ts        görüntü işlemeyi arka planda çalıştıran worker
  scan/
    alignment.ts            ölçümlerden yönlendirme seçme, yakınlık puanı
    stabilizer.ts           yarım saniye duran yüzü kaydetme, aynı yüzü tanıma
    session.ts              altı yüzlük tarama oturumu
  guide/
    walkthrough.ts          çözümü hamle hamle söyleme
    phrases.test.ts         bütün cümlelerde dil kuralı denetimi
  speech/
    tones.ts                onay sesi ve hizalama tonu
  camera/
    source.ts               görüntü kaynağı arayüzü
    camera.ts               cihazın kamerası
    synthetic.ts            kamera yerine geçen yapay küp
  ui/
    overlay.ts              eşlikçi görünümü: görüntü ve ızgara çizimi
  app/
    solve.ts                Çöz modu durum makinesi
    page.ts                 sayfanın ortak parçaları
    watch.ts                kaynak → worker → çizim döngüsü
    run-solve.ts            Çöz modunu sayfaya bağlar
    run-demo.ts             Plan 1'deki kamerasız demoyu sayfaya bağlar
    run-lab.ts              deney sayfası
```

Değişen dosyalar: `src/guide/phrases.tr.ts` (sonuna ekleme), `src/app/style.css` (sonuna ekleme), `src/app/main.ts` ve `index.html` (tümüyle değişir). Plan 1'in diğer dosyalarına dokunulmaz.

Birim testsiz dosyalar: `vision.worker.ts`, `camera.ts`, `overlay.ts`, `page.ts`, `watch.ts`, `run-*.ts`, `main.ts`. Bunlar tarayıcı API'lerini bağlayan ince katmanlardır ve Task 12'de tarayıcıda sınanır.

**Ortak kavramlar (bütün görevler bunları kullanır):**

- **Küp gösterimi** Plan 1'deki gibidir: 54 karakter, yüz sırası `U R F D L B`, her yüz satır satır dokuz kare. `B` kameraya bakan yüzdür; kamera `B` yüzünün dokuz karesini (45–53. karakterler) tam bu sırayla, döndürmeden ve aynalamadan görür.
- **Küpü elde döndürme:** `x` küpü öne yatırır (sağ katmanı ileri çevirmek gibi; üst yüz kameraya gider), `y` topaç gibi sola çevirir (üst katmanı sola çevirmek gibi), `z` sağa yatırır. "Topaç gibi sağa" bu yüzden `y` ekseninde 3 çeyrek turdur.
- **Tarama sırası:** 1–4. yüzler yan yüzlerdir (her birinden sonra küp topaç gibi sağa döner), 5. yüz üst, 6. yüz alttır. Taramadan sonra kullanıcı küpü bir kez öne yatırır ve 4. yüz yine kameraya bakar.
- **Renk numarası:** Renklerin adı yoktur. Her renk, merkezi o renkte olan yüzün tarama sırasıyla (0–5) anılır.

---

### Task 1: Küpü elde döndürme

Taranan yüzleri küpe yerleştirmek ve kullanıcının küpü nasıl çevirdiğini hesaplamak için küpün bütün olarak döndürülmesi gerekir. Dönüşler yüz düzeyinde bir tabloyla tanımlanır ve Plan 1'deki hamlelerle tutarlılığı testle sabitlenir.

**Files:**
- Create: `src/cube/rotate.ts`
- Test: `src/cube/rotate.test.ts`

**Interfaces:**
- Consumes: `FACES`, `Face`, `Facelets`, `SOLVED` (`src/cube/facelets.ts`); `applyMove`, `applyMoves`, `parseMoves` (`src/cube/moves.ts`, yalnızca testte)
- Produces:
  - `type Axis = 'x' | 'y' | 'z'`
  - `type Permutation = readonly number[]` — `permutation[hedef] = kaynak`
  - `rotateGrid<T>(cells: readonly T[], turns: number): T[]` — 3×3 ızgarayı saat yönünde döndürür; eksi tur ters yöndür
  - `permute<T>(items: ArrayLike<T>, permutation: Permutation): T[]`
  - `composePermutations(first: Permutation, second: Permutation): number[]` — önce `first`, sonra `second`
  - `invertPermutation(permutation: Permutation): number[]`
  - `cubeRotation(axis: Axis, turns: number): number[]`
  - `rotateCube(facelets: Facelets, axis: Axis, turns: number): Facelets`
  - `CUBE_ROTATIONS: readonly Permutation[]` — küpün 24 duruşu

- [x] **Step 1: Başarısız testi yaz**

`src/cube/rotate.test.ts`:

```ts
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
```

- [x] **Step 2: Testin başarısız olduğunu gör**

Run: `npx vitest run src/cube/rotate.test.ts`
Expected: FAIL — `./rotate` modülü bulunamaz.

- [x] **Step 3: `src/cube/rotate.ts` yaz**

`src/cube/rotate.ts`:

```ts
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
```

- [x] **Step 4: Testin geçtiğini gör**

Run: `npx vitest run src/cube/rotate.test.ts`
Expected: PASS — 13 test.

- [x] **Step 5: Tip denetimi ve commit**

Run: `npm run typecheck`
Expected: çıktı yok.

```bash
git add src/cube/rotate.ts src/cube/rotate.test.ts docs
git commit -m "feat: küpü elde döndürme ve 24 duruş"
```

---

### Task 2: Renk sınıflandırma

Taslak bölüm 7.3. Renkler yüz okunurken değil, altı yüz tamamlanınca birlikte sınıflandırılır. Altı merkez çapadır; kalan 48 kare her renge tam sekiz kare düşecek biçimde dağıtılır. Kırmızı–turuncu karışıklığını çözen bu eşit sayı kısıtıdır; testlerden biri, kısıt olmadan aynı verinin karıştığını gösterir.

**Files:**
- Create: `src/cube/colors.ts`
- Test: `src/cube/colors.test.ts`

**Interfaces:**
- Consumes: yok (testte `FACES`, `SOLVED`, `applyMoves`, `randomScramble`, `seededRandom`)
- Produces:
  - `type Rgb = readonly [number, number, number]` — her kanal 0–255
  - `type Lab = readonly [number, number, number]`
  - `rgbToLab(color: Rgb): Lab`
  - `colorDistance(a: Lab, b: Lab): number`
  - `rgbDistance(a: Rgb, b: Rgb): number`
  - `averageRgb(colors: readonly Rgb[]): Rgb`
  - `classifyStickers(samples: readonly Rgb[]): number[]` — 54 örnek alır (k. yüzün kareleri 9k…9k+8, merkezi 9k+4), 54 renk numarası döner; 54'ten farklı sayıda örnekte `Error('expected 54 samples, got <sayı>')` fırlatır

- [x] **Step 1: Başarısız testi yaz**

`src/cube/colors.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { seededRandom } from '../testing/seeded-random';
import { averageRgb, classifyStickers, colorDistance, rgbDistance, rgbToLab, type Rgb } from './colors';
import { FACES, SOLVED, type Face } from './facelets';
import { applyMoves } from './moves';
import { randomScramble } from './scramble';

// Kırmızı ile turuncu bilerek birbirine yakın seçildi.
const PALETTE: Record<Face, Rgb> = {
  U: [235, 235, 235],
  R: [190, 30, 35],
  F: [30, 160, 70],
  D: [220, 210, 40],
  L: [235, 105, 25],
  B: [25, 70, 170],
};

/** Küpün her yüzünü ayrı ışık altında ve gürültüyle "fotoğraflar". */
function photograph(facelets: string, random: () => number, gains: readonly number[]): Rgb[] {
  return [...facelets].map((letter, index): Rgb => {
    const gain = gains[Math.floor(index / 9)] ?? 1;
    const base = PALETTE[letter as Face];
    const channel = (value: number) => Math.max(0, Math.min(255, value * gain + (random() - 0.5) * 16));
    return [channel(base[0]), channel(base[1]), channel(base[2])];
  });
}

function truth(facelets: string): number[] {
  return [...facelets].map((letter) => FACES.indexOf(letter as Face));
}

/** Eşit sayı kısıtı olmadan: her kare en yakın merkeze. */
function nearestCenter(samples: readonly Rgb[]): number[] {
  const centers = [0, 1, 2, 3, 4, 5].map((face) => rgbToLab(samples[face * 9 + 4] as Rgb));
  return samples.map((sample) => {
    const distances = centers.map((center) => colorDistance(rgbToLab(sample), center));
    return distances.indexOf(Math.min(...distances));
  });
}

describe('rgbToLab', () => {
  it('beyaz, siyah ve kırmızıyı bilinen değerlere çevirir', () => {
    const white = rgbToLab([255, 255, 255]);
    expect(white[0]).toBeCloseTo(100, 1);
    expect(white[1]).toBeCloseTo(0, 1);
    expect(white[2]).toBeCloseTo(0, 1);
    expect(rgbToLab([0, 0, 0])[0]).toBeCloseTo(0, 5);
    const red = rgbToLab([255, 0, 0]);
    expect(red[0]).toBeCloseTo(53.24, 1);
    expect(red[1]).toBeCloseTo(80.09, 1);
    expect(red[2]).toBeCloseTo(67.2, 1);
  });
});

describe('renk yardımcıları', () => {
  it('aynı rengin uzaklığı sıfırdır, farklı renklerinki büyüktür', () => {
    expect(rgbDistance([10, 20, 30], [10, 20, 30])).toBe(0);
    expect(rgbDistance(PALETTE.U, PALETTE.B)).toBeGreaterThan(50);
  });

  it('averageRgb kanalların ortalamasını alır', () => {
    expect(
      averageRgb([
        [0, 100, 200],
        [100, 200, 0],
      ]),
    ).toEqual([50, 150, 100]);
  });
});

describe('classifyStickers', () => {
  it('54 örnek ister', () => {
    expect(() => classifyStickers([[0, 0, 0]])).toThrow('expected 54 samples, got 1');
  });

  it('çözülmüş küpü tanır', () => {
    const samples = photograph(SOLVED, seededRandom(1), [1, 1, 1, 1, 1, 1]);
    expect(classifyStickers(samples)).toEqual(truth(SOLVED));
  });

  it('her yüzü farklı ışıkta çekilmiş 50 karışık küpü hatasız ayırır', () => {
    const random = seededRandom(54);
    for (let i = 0; i < 50; i++) {
      const facelets = applyMoves(SOLVED, randomScramble(25, random));
      const gains = [0, 1, 2, 3, 4, 5].map(() => 0.55 + random() * 0.45);
      const labels = classifyStickers(photograph(facelets, random, gains));
      expect(labels, `küp ${i}`).toEqual(truth(facelets));
    }
  });

  it('her renge tam dokuz kare verir', () => {
    const random = seededRandom(7);
    const facelets = applyMoves(SOLVED, randomScramble(25, random));
    const labels = classifyStickers(photograph(facelets, random, [0.6, 1, 0.7, 0.9, 0.55, 1]));
    for (let color = 0; color < 6; color++) {
      expect(labels.filter((label) => label === color)).toHaveLength(9);
    }
  });

  it('eşit sayı kısıtı, en yakın merkez yönteminin karıştırdığı kareleri kurtarır', () => {
    const random = seededRandom(54);
    let nearestMistakes = 0;
    for (let i = 0; i < 50; i++) {
      const facelets = applyMoves(SOLVED, randomScramble(25, random));
      const gains = [0, 1, 2, 3, 4, 5].map(() => 0.55 + random() * 0.45);
      const samples = photograph(facelets, random, gains);
      const expected = truth(facelets);
      nearestMistakes += nearestCenter(samples).filter((label, index) => label !== expected[index]).length;
    }
    expect(nearestMistakes).toBeGreaterThan(0);
  });
});
```

- [x] **Step 2: Testin başarısız olduğunu gör**

Run: `npx vitest run src/cube/colors.test.ts`
Expected: FAIL — `./colors` modülü bulunamaz.

- [x] **Step 3: `src/cube/colors.ts` yaz**

`src/cube/colors.ts`:

```ts
/** Kırmızı, yeşil, mavi; her biri 0–255. */
export type Rgb = readonly [number, number, number];

/** CIELAB: L 0–100 parlaklık, a yeşil–kırmızı, b mavi–sarı. Gözün gördüğü farka yakın uzaklık verir. */
export type Lab = readonly [number, number, number];

const FACE_COUNT = 6;
const STICKERS_PER_FACE = 9;
const CENTER = 4;
const MAX_ROUNDS = 4;

function toLinear(channel: number): number {
  const value = channel / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function labCurve(t: number): number {
  return t > 216 / 24389 ? Math.cbrt(t) : ((24389 / 27) * t + 16) / 116;
}

export function rgbToLab([red, green, blue]: Rgb): Lab {
  const r = toLinear(red);
  const g = toLinear(green);
  const b = toLinear(blue);
  const x = labCurve((0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047);
  const y = labCurve(0.2126729 * r + 0.7151522 * g + 0.072175 * b);
  const z = labCurve((0.0193339 * r + 0.119192 * g + 0.9503041 * b) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}

export function colorDistance(a: Lab, b: Lab): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

export function rgbDistance(a: Rgb, b: Rgb): number {
  return colorDistance(rgbToLab(a), rgbToLab(b));
}

export function averageRgb(colors: readonly Rgb[]): Rgb {
  const sum = [0, 0, 0];
  for (const color of colors) {
    sum[0] = (sum[0] ?? 0) + color[0];
    sum[1] = (sum[1] ?? 0) + color[1];
    sum[2] = (sum[2] ?? 0) + color[2];
  }
  const count = Math.max(colors.length, 1);
  return [(sum[0] ?? 0) / count, (sum[1] ?? 0) / count, (sum[2] ?? 0) / count];
}

function averageLab(colors: readonly Lab[]): Lab {
  return averageRgb(colors);
}

/**
 * Her kareyi bir renge atar; her renge eşit sayıda kare düşer.
 * Önce en yakın eşleşmeler yerleşir, sonra toplam uzaklığı azaltan takaslar yapılır.
 */
function assignEvenly(stickers: readonly number[], labs: readonly Lab[], anchors: readonly Lab[]): number[] {
  const cost = (sticker: number, color: number): number =>
    colorDistance(labs[sticker] as Lab, anchors[color] as Lab);

  const pairs = stickers.flatMap((sticker) =>
    anchors.map((_, color) => ({ sticker, color, cost: cost(sticker, color) })),
  );
  pairs.sort((a, b) => a.cost - b.cost);

  const labels = new Array<number>(labs.length).fill(-1);
  const room = anchors.map(() => stickers.length / anchors.length);
  for (const pair of pairs) {
    if (labels[pair.sticker] !== -1 || (room[pair.color] ?? 0) <= 0) continue;
    labels[pair.sticker] = pair.color;
    room[pair.color] = (room[pair.color] ?? 0) - 1;
  }

  let improved = true;
  while (improved) {
    improved = false;
    for (const a of stickers) {
      for (const b of stickers) {
        const colorA = labels[a] as number;
        const colorB = labels[b] as number;
        if (colorA === colorB) continue;
        if (cost(a, colorB) + cost(b, colorA) + 1e-9 < cost(a, colorA) + cost(b, colorB)) {
          labels[a] = colorB;
          labels[b] = colorA;
          improved = true;
        }
      }
    }
  }
  return labels;
}

/**
 * Altı yüzün 54 renk örneğini altı renge ayırır.
 *
 * Girdi tarama sırasındadır: k. yüzün kareleri 9k…9k+8, merkezi 9k+4.
 * Çıktıda her kare, renginin ait olduğu yüzün sırasını (0–5) taşır.
 * Merkezler çapadır: k. yüzün merkezi her zaman k rengidir. Kalan 48 kare,
 * her renge tam sekiz kare düşecek biçimde dağıtılır; ışığa göre sabit eşik gerekmez.
 */
export function classifyStickers(samples: readonly Rgb[]): number[] {
  const expected = FACE_COUNT * STICKERS_PER_FACE;
  if (samples.length !== expected) throw new Error(`expected ${expected} samples, got ${samples.length}`);

  const labs = samples.map(rgbToLab);
  const centers = Array.from({ length: FACE_COUNT }, (_, face) => face * STICKERS_PER_FACE + CENTER);
  const others = labs.map((_, index) => index).filter((index) => index % STICKERS_PER_FACE !== CENTER);

  let anchors = centers.map((index) => labs[index] as Lab);
  let labels: number[] = [];
  for (let round = 0; round < MAX_ROUNDS; round++) {
    const next = assignEvenly(others, labs, anchors);
    centers.forEach((index, face) => {
      next[index] = face;
    });
    if (next.join() === labels.join()) break;
    labels = next;
    // Merkez örneği logo veya parlama yüzünden sapmış olabilir; çapayı rengin ortalamasına çek.
    anchors = centers.map((_, face) => averageLab(labs.filter((_, index) => labels[index] === face)));
  }
  return labels;
}
```

- [x] **Step 4: Testin geçtiğini gör**

Run: `npx vitest run src/cube/colors.test.ts`
Expected: PASS — 8 test.

- [x] **Step 5: Tip denetimi ve commit**

Run: `npm run typecheck`
Expected: çıktı yok.

```bash
git add src/cube/colors.ts src/cube/colors.test.ts
git commit -m "feat: eşit sayı kısıtlı renk sınıflandırma"
```

---

### Task 3: Taranan yüzlerden küpü kurma

Taslak bölüm 7.3 (yön düzeltme) ve 7.4'ün taramaya düşen kısmı. Altı yüzün hangi yönde gösterildiği bilinmez. İki olası yerleşim ve her yüz için dört yön denenir (2 × 4⁶ = 8192 birleşim); `validateCube`'dan geçen kabul edilir. Geçerli birleşim, her tarama anında küpün duruşunu da verir; buradan kullanıcının küpü adım adım nasıl çevirdiği ve taramadan sonraki tutuşu çıkar. Sonuç o tutuşa göre döner, böylece çözüm doğrudan kullanıcının yönleriyle söylenir.

Testler gerçek bir küpü benzetir: küpü kullanıcı gibi çevirir, kameranın göreceği dokuz kareyi alır ve kurulan küpü gerçek son durumla karşılaştırır. Kullanıcı istenenden farklı çevirse de (ters yöne topaç, ters yöne yatırma) sonuç doğru olmalıdır.

**Files:**
- Create: `src/cube/assemble.ts`
- Test: `src/cube/assemble.test.ts`

**Interfaces:**
- Consumes: `FACES`, `Facelets` (`facelets.ts`); `composePermutations`, `CUBE_ROTATIONS`, `cubeRotation`, `invertPermutation`, `permute`, `rotateGrid`, `Permutation` (`rotate.ts`); `validateCube` (`validate.ts`)
- Produces:
  - `type AssembleResult = { ok: true; facelets: Facelets; deviations: number } | { ok: false; reason: 'unreadable' | 'ambiguous' }`
  - `assembleScan(faces: readonly (readonly number[])[]): AssembleResult` — girdi tarama sırasıyla altı yüz; her yüz kameranın gördüğü gibi dokuz renk numarası, k. yüzün merkezi k. `deviations`, kullanıcının istenen dönüşlerden kaç adımda ayrıldığıdır.

- [x] **Step 1: Başarısız testi yaz**

`src/cube/assemble.test.ts`:

```ts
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
    expect(assembleScan(faces)).toEqual({ ok: true, facelets: held, deviations: 0 });
  });

  it('çözülmüş küpü tanır', () => {
    const { faces } = scan(SOLVED, CAREFUL);
    expect(assembleScan(faces)).toEqual({ ok: true, facelets: SOLVED, deviations: 0 });
  });

  it('tek hamle uzaktaki küpü tanır', () => {
    const { faces, held } = scan(applyMoves(SOLVED, parseMoves('R')), CAREFUL);
    expect(assembleScan(faces)).toEqual({ ok: true, facelets: held, deviations: 0 });
  });

  it('küp topaç gibi ters yöne çevrildiyse yine doğru kurar', () => {
    const { faces, held } = scan(scrambled(2), { spin: 1, tilt: 1 });
    expect(assembleScan(faces)).toEqual({ ok: true, facelets: held, deviations: 3 });
  });

  it('küp ters yöne yatırıldıysa yine doğru kurar', () => {
    const { faces, held } = scan(scrambled(3), { spin: 3, tilt: 3 });
    expect(assembleScan(faces)).toEqual({ ok: true, facelets: held, deviations: 1 });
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
```

- [x] **Step 2: Testin başarısız olduğunu gör**

Run: `npx vitest run src/cube/assemble.test.ts`
Expected: FAIL — `./assemble` modülü bulunamaz.

- [x] **Step 3: `src/cube/assemble.ts` yaz**

`src/cube/assemble.ts`:

```ts
import { FACES, type Facelets } from './facelets';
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
  | { ok: true; facelets: Facelets; deviations: number }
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

/** Her rengi, merkezinin bulunduğu yüzün harfiyle adlandırır. */
function nameByCenters(colors: readonly string[]): Facelets {
  const names = new Map(FACES.map((face, index) => [colors[index * 9 + 4], face]));
  return colors.map((color) => names.get(color) ?? '?').join('');
}

interface Candidate {
  facelets: Facelets;
  deviations: number;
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
  return { facelets: nameByCenters(permute(cube, finalView)), deviations };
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
  return { ok: true, facelets: best.facelets, deviations: best.deviations };
}
```

- [x] **Step 4: Testin geçtiğini gör**

Run: `npx vitest run src/cube/assemble.test.ts`
Expected: PASS — 9 test, yaklaşık 3 saniye.

- [x] **Step 5: Tip denetimi ve commit**

Run: `npm run typecheck`
Expected: çıktı yok.

```bash
git add src/cube/assemble.ts src/cube/assemble.test.ts
git commit -m "feat: taranan yüzlerden küp durumu ve tutuş"
```

---

### Task 4: Görüntüden yüz okuma

Taslak bölüm 7.2. Hat dört adımdır: (1) bulanıklaştır ve renk kanallarında kenar bul; (2) kenarlarla çevrili düz bölgelerden kareye benzeyenleri seç; (3) kareleri 3×3 ızgaraya oturt, eksikleri ızgara düzeninden tamamla; (4) her hücrenin orta bölgesinden ortanca rengi al ve hizalama ölçümlerini çıkar.

Kareye benzerlik, bölgenin yayılımından ölçülür: bir karenin iki yöndeki yayılımı eşittir ve alanı, yayılımından hesaplanan alana yakındır. Bu ölçü eğik karede de çalışır. Izgara, bulunan kareler üç satıra ve üç sütuna yayılmışsa kabul edilir; yoksa ızgaranın nerede başladığı bilinemez.

Gerçek kamera olmadığı için testler yapay görüntü kullanır. `render.ts` bir küp yüzünü istenen yerde, boyda, eğiklikte, gürültüyle, örtülü veya parlayan karelerle çizer. Aynı çizici Task 11'deki yapay kamerada da kullanılır.

**Files:**
- Create: `src/vision/frame.ts`, `src/profile/profile.ts`, `src/profile/standard.ts`, `src/vision/render.ts`, `src/vision/squares.ts`, `src/vision/lattice.ts`, `src/vision/read-face.ts`
- Test: `src/vision/read-face.test.ts`

**Interfaces:**
- Consumes: `Rgb`, `rgbDistance` (`src/cube/colors.ts`); `seededRandom` (`src/testing/seeded-random.ts`, yalnızca testte)
- Produces:
  - `interface Frame { width: number; height: number; data: Uint8ClampedArray }` — satır satır RGBA
  - `interface Point { x: number; y: number }`
  - `interface VisionSettings { blurRadius: number; edgeThreshold: number; minSide: number; maxSide: number; minSquares: number; sampleFraction: number; glareLevel: number }`
  - `interface CubeProfile { name: string; vision: VisionSettings }`
  - `standardCube: CubeProfile`
  - `interface Scene { width; height; colors: readonly Rgb[]; center: Point; size: number; angle?; background?; body?; gap?; noise?; random?; covered?: readonly number[]; shine?: number }`
  - `renderFace(scene: Scene): Frame`
  - `interface Square { x: number; y: number; side: number }`
  - `findSquares(frame: Frame, settings: VisionSettings): Square[]`
  - `interface Lattice { origin: Point; u: Point; v: Point; matched: number }`
  - `fitLattice(squares: readonly Square[], minSquares: number): Lattice | null`
  - `interface FaceReading { samples: Rgb[]; center: Point; size: number; angle: number; brightness: number; glare: number; origin: Point; u: Point; v: Point }` — `center` görüntüye oranla 0–1, `size` kısa kenara oran, `angle` derece, hücre ortası = `origin + sütun·u + satır·v` (piksel)
  - `readFace(frame: Frame, settings: VisionSettings): FaceReading | null`

- [x] **Step 1: Tipleri ve profili yaz**

`src/vision/frame.ts`:

```ts
/** Kameradan gelen tek görüntü: satır satır RGBA, her kanal 0–255. */
export interface Frame {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

/** Görüntüde bir nokta ya da yön; x sağa, y aşağı doğru artar. */
export interface Point {
  x: number;
  y: number;
}
```

`src/profile/profile.ts`:

```ts
/** Görüntü işleme ayarları. Küpe ve ışığa göre değişir; koda gömülmez, profilde durur. */
export interface VisionSettings {
  /** Kenar aramadan önceki bulanıklaştırma yarıçapı (piksel). Kabartmalı küpte artırılır. */
  blurRadius: number;
  /** Komşu pikseller arasındaki fark bu değeri geçerse orası kenardır (0–510). */
  edgeThreshold: number;
  /** Bir karenin en küçük ve en büyük kenarı; görüntünün kısa kenarına oran. */
  minSide: number;
  maxSide: number;
  /** Izgarayı kabul etmek için bulunması gereken en az kare sayısı (dokuzda). */
  minSquares: number;
  /** Rengin alındığı orta bölgenin kenarı; hücre kenarına oran. */
  sampleFraction: number;
  /** Bütün kanalları bu değerin üstünde olan piksel parlamadır. */
  glareLevel: number;
}

/** Bir küpe özgü her şey (taslak bölüm 7.8). Uygulamanın geri kalanı hangi küple çalıştığını bilmez. */
export interface CubeProfile {
  name: string;
  vision: VisionSettings;
}
```

`src/profile/standard.ts`:

```ts
import type { CubeProfile } from './profile';

/** Siyah gövdeli, düz renkli standart küp. Değerler deney sayfasında gerçek küple ayarlanır. */
export const standardCube: CubeProfile = {
  name: 'standart',
  vision: {
    blurRadius: 1,
    edgeThreshold: 24,
    minSide: 0.04,
    maxSide: 0.3,
    minSquares: 6,
    sampleFraction: 0.35,
    glareLevel: 250,
  },
};
```

- [x] **Step 2: Yapay görüntü çiziciyi yaz**

`src/vision/render.ts`:

```ts
import type { Rgb } from '../cube/colors';
import type { Frame, Point } from './frame';

/** Yapay bir küp yüzü görüntüsünün tarifi. Testlerde ve yapay kamerada kullanılır. */
export interface Scene {
  width: number;
  height: number;
  /** Dokuz karenin rengi, satır satır. */
  colors: readonly Rgb[];
  /** Yüzün ortası (piksel). */
  center: Point;
  /** Yüzün kenarı (piksel). Sıfırsa görüntüde küp olmaz. */
  size: number;
  /** Saat yönünde eğiklik (derece). */
  angle?: number;
  background?: Rgb;
  body?: Rgb;
  /** Kareler arasındaki boşluk; hücre kenarına oran. */
  gap?: number;
  /** Her kanala eklenen rastgele sapmanın en büyük değeri. */
  noise?: number;
  random?: () => number;
  /** El gibi bir şeyle örtülen hücreler (0–8). */
  covered?: readonly number[];
  /** Sol yanı parlayan hücre (0–8). */
  shine?: number;
}

const SKIN: Rgb = [205, 160, 130];
const WHITE: Rgb = [255, 255, 255];

export function renderFace(scene: Scene): Frame {
  const { width, height, colors, center, size } = scene;
  const background = scene.background ?? [90, 100, 110];
  const body = scene.body ?? [15, 15, 15];
  const gap = scene.gap ?? 0.12;
  const noise = scene.noise ?? 0;
  const random = scene.random ?? Math.random;
  const radians = ((scene.angle ?? 0) * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  const cell = size / 3;
  const data = new Uint8ClampedArray(width * height * 4);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const dx = x + 0.5 - center.x;
      const dy = y + 0.5 - center.y;
      // Yüzün kendi eksenlerine çevir.
      const localX = dx * cos + dy * sin + size / 2;
      const localY = -dx * sin + dy * cos + size / 2;

      let color = background;
      if (localX >= 0 && localX < size && localY >= 0 && localY < size) {
        const col = Math.floor(localX / cell);
        const row = Math.floor(localY / cell);
        const index = row * 3 + col;
        const inCellX = localX / cell - col;
        const inCellY = localY / cell - row;
        const inside =
          inCellX > gap / 2 && inCellX < 1 - gap / 2 && inCellY > gap / 2 && inCellY < 1 - gap / 2;
        if (scene.covered?.includes(index)) color = SKIN;
        else if (!inside) color = body;
        else if (scene.shine === index && inCellX < 0.45) color = WHITE;
        else color = colors[index] ?? body;
      }

      const offset = (y * width + x) * 4;
      for (let channel = 0; channel < 3; channel++) {
        const jitter = noise > 0 ? (random() - 0.5) * 2 * noise : 0;
        data[offset + channel] = (color[channel] ?? 0) + jitter;
      }
      data[offset + 3] = 255;
    }
  }
  return { width, height, data };
}
```

- [x] **Step 3: Başarısız testi yaz**

`src/vision/read-face.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { rgbDistance, type Rgb } from '../cube/colors';
import { standardCube } from '../profile/standard';
import { seededRandom } from '../testing/seeded-random';
import { readFace } from './read-face';
import { renderFace, type Scene } from './render';

const WHITE: Rgb = [235, 235, 235];
const RED: Rgb = [190, 30, 35];
const GREEN: Rgb = [30, 160, 70];
const YELLOW: Rgb = [220, 210, 40];
const ORANGE: Rgb = [235, 105, 25];
const BLUE: Rgb = [25, 70, 170];
const COLORS: Rgb[] = [WHITE, RED, GREEN, YELLOW, ORANGE, BLUE, BLUE, WHITE, RED];

const settings = standardCube.vision;

function scene(overrides: Partial<Scene> = {}): Scene {
  return { width: 640, height: 480, colors: COLORS, center: { x: 320, y: 240 }, size: 240, ...overrides };
}

function expectColors(samples: readonly Rgb[], expected: readonly Rgb[], skip: readonly number[] = []) {
  expect(samples).toHaveLength(9);
  expected.forEach((color, index) => {
    if (skip.includes(index)) return;
    expect(rgbDistance(samples[index] ?? [0, 0, 0], color), `kare ${index}`).toBeLessThan(6);
  });
}

describe('readFace', () => {
  it('ortadaki düz yüzü okur ve ölçer', () => {
    const reading = readFace(renderFace(scene()), settings);
    expectColors(reading?.samples ?? [], COLORS);
    expect(reading?.center.x).toBeCloseTo(0.5, 1);
    expect(reading?.center.y).toBeCloseTo(0.5, 1);
    expect(reading?.size).toBeCloseTo(0.5, 1);
    expect(Math.abs(reading?.angle ?? 99)).toBeLessThan(2);
    expect(reading?.glare).toBe(0);
  });

  it('kenara kaymış küçük yüzün yerini ve boyunu ölçer', () => {
    const reading = readFace(renderFace(scene({ center: { x: 160, y: 330 }, size: 150 })), settings);
    expectColors(reading?.samples ?? [], COLORS);
    expect(reading?.center.x).toBeCloseTo(0.25, 1);
    expect(reading?.center.y).toBeCloseTo(0.69, 1);
    expect(reading?.size).toBeCloseTo(0.31, 1);
  });

  it('eğik yüzü okur ve eğikliği ölçer', () => {
    for (const angle of [12, -20]) {
      const reading = readFace(renderFace(scene({ angle })), settings);
      expectColors(reading?.samples ?? [], COLORS);
      expect(Math.abs((reading?.angle ?? 99) - angle), `açı ${angle}`).toBeLessThan(2);
    }
  });

  it('gürültülü görüntüde renkleri doğru okur', () => {
    const reading = readFace(renderFace(scene({ noise: 10, random: seededRandom(3) })), settings);
    expectColors(reading?.samples ?? [], COLORS);
  });

  it('bir karesi elle örtülmüş yüzü ızgara düzeninden tamamlar', () => {
    const reading = readFace(renderFace(scene({ covered: [6] })), settings);
    expectColors(reading?.samples ?? [], COLORS, [6]);
  });

  it('bir sırası tümüyle örtülmüş yüzü okumaz', () => {
    expect(readFace(renderFace(scene({ covered: [6, 7, 8] })), settings)).toBeNull();
  });

  it('küp yoksa null döner', () => {
    expect(readFace(renderFace(scene({ size: 0 })), settings)).toBeNull();
    const noisy = renderFace(scene({ size: 0, noise: 10, random: seededRandom(4) }));
    expect(readFace(noisy, settings)).toBeNull();
  });

  it('görüntüden taşan yüzü okumaz', () => {
    expect(readFace(renderFace(scene({ center: { x: 60, y: 240 } })), settings)).toBeNull();
  });

  it('karanlık yüzde düşük parlaklık ölçer', () => {
    const dim = COLORS.map((color): Rgb => [color[0] * 0.3, color[1] * 0.3, color[2] * 0.3]);
    const bright = readFace(renderFace(scene()), settings);
    const dark = readFace(renderFace(scene({ colors: dim, background: [60, 60, 70], body: [0, 0, 0] })), settings);
    expect(bright?.brightness).toBeGreaterThan(100);
    expect(dark?.brightness).toBeLessThan(40);
  });

  it('parlayan kareyi ölçer ama rengini yine doğru okur', () => {
    const reading = readFace(renderFace(scene({ shine: 4 })), settings);
    expect(reading?.glare).toBeGreaterThan(0.2);
    expectColors(reading?.samples ?? [], COLORS);
  });

  it('bembeyaz kareyi parlama saymaz', () => {
    const colors = COLORS.map((color, index): Rgb => (index === 0 ? [255, 255, 255] : color));
    expect(readFace(renderFace(scene({ colors })), settings)?.glare).toBe(0);
  });
});
```

- [x] **Step 4: Testin başarısız olduğunu gör**

Run: `npx vitest run src/vision/read-face.test.ts`
Expected: FAIL — `./read-face` modülü bulunamaz.

- [x] **Step 5: Kare bulucuyu yaz**

`src/vision/squares.ts`:

```ts
import type { VisionSettings } from '../profile/profile';
import type { Frame } from './frame';

/** Görüntüde kareye benzeyen düz renkli bir bölge. */
export interface Square {
  x: number;
  y: number;
  side: number;
}

/** Bir kanalı önce yatay, sonra dikey kutu ortalamasıyla bulanıklaştırır. */
function boxBlur(source: Uint8Array, width: number, height: number, radius: number): Uint8Array {
  if (radius <= 0) return source;
  const pass = (input: Uint8Array, length: number, lines: number, step: number, lineStep: number): Uint8Array => {
    const output = new Uint8Array(input.length);
    for (let line = 0; line < lines; line++) {
      const start = line * lineStep;
      for (let i = 0; i < length; i++) {
        let sum = 0;
        let count = 0;
        for (let k = Math.max(0, i - radius); k <= Math.min(length - 1, i + radius); k++) {
          sum += input[start + k * step] ?? 0;
          count++;
        }
        output[start + i * step] = sum / count;
      }
    }
    return output;
  };
  const horizontal = pass(source, width, height, 1, width);
  return pass(horizontal, height, width, width, 1);
}

/** Renk kanallarından herhangi birinde komşular arası fark büyükse o piksel kenardır. */
function findEdges(frame: Frame, settings: VisionSettings): Uint8Array {
  const { width, height, data } = frame;
  const count = width * height;
  const channels = [0, 1, 2].map((channel) => {
    const values = new Uint8Array(count);
    for (let i = 0; i < count; i++) values[i] = data[i * 4 + channel] ?? 0;
    return boxBlur(values, width, height, settings.blurRadius);
  });

  const edges = new Uint8Array(count);
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      let strength = 0;
      for (const values of channels) {
        const across = Math.abs((values[i + 1] ?? 0) - (values[i - 1] ?? 0));
        const down = Math.abs((values[i + width] ?? 0) - (values[i - width] ?? 0));
        strength = Math.max(strength, across + down);
      }
      if (strength >= settings.edgeThreshold) edges[i] = 1;
    }
  }
  return edges;
}

// Bir karenin iki yöndeki yayılımı eşittir; alanı da yayılımından hesaplanan alana yakındır.
const MIN_ROUNDNESS = 0.55;
const MIN_FILL = 0.8;
const MAX_FILL = 1.25;

/**
 * Kenarlarla çevrili düz bölgeleri bulur ve kareye benzeyenleri döner (taslak bölüm 7.2, adım 1–2).
 * Görüntünün kenarına değen bölgeler arka plan sayılır.
 */
export function findSquares(frame: Frame, settings: VisionSettings): Square[] {
  const { width, height } = frame;
  const visited = findEdges(frame, settings);
  const shortSide = Math.min(width, height);
  const minSide = settings.minSide * shortSide;
  const maxSide = settings.maxSide * shortSide;
  const stack = new Int32Array(width * height);
  const squares: Square[] = [];

  for (let seed = 0; seed < visited.length; seed++) {
    if (visited[seed] !== 0) continue;
    let top = 0;
    stack[top++] = seed;
    visited[seed] = 2;
    let area = 0;
    let sumX = 0;
    let sumY = 0;
    let sumXX = 0;
    let sumYY = 0;
    let sumXY = 0;
    let touchesBorder = false;

    while (top > 0) {
      const index = stack[--top] ?? 0;
      const x = index % width;
      const y = (index - x) / width;
      area++;
      sumX += x;
      sumY += y;
      sumXX += x * x;
      sumYY += y * y;
      sumXY += x * y;
      if (x === 0 || y === 0 || x === width - 1 || y === height - 1) touchesBorder = true;

      if (x > 0 && visited[index - 1] === 0) {
        visited[index - 1] = 2;
        stack[top++] = index - 1;
      }
      if (x < width - 1 && visited[index + 1] === 0) {
        visited[index + 1] = 2;
        stack[top++] = index + 1;
      }
      if (y > 0 && visited[index - width] === 0) {
        visited[index - width] = 2;
        stack[top++] = index - width;
      }
      if (y < height - 1 && visited[index + width] === 0) {
        visited[index + width] = 2;
        stack[top++] = index + width;
      }
    }

    if (touchesBorder) continue;
    const side = Math.sqrt(area);
    if (side < minSide || side > maxSide) continue;

    const meanX = sumX / area;
    const meanY = sumY / area;
    const spreadXX = sumXX / area - meanX * meanX;
    const spreadYY = sumYY / area - meanY * meanY;
    const spreadXY = sumXY / area - meanX * meanY;
    const half = (spreadXX + spreadYY) / 2;
    const root = Math.sqrt(Math.max(0, half * half - (spreadXX * spreadYY - spreadXY * spreadXY)));
    const wide = half + root;
    const narrow = half - root;
    if (narrow <= 0 || narrow / wide < MIN_ROUNDNESS) continue;
    const fill = area / (12 * Math.sqrt(wide * narrow));
    if (fill < MIN_FILL || fill > MAX_FILL) continue;

    squares.push({ x: meanX, y: meanY, side });
  }
  return squares;
}
```

- [x] **Step 6: Izgara kurucuyu yaz**

`src/vision/lattice.ts`:

```ts
import type { Point } from './frame';
import type { Square } from './squares';

/** 3×3 ızgara: (satır, sütun) hücresinin ortası = origin + sütun·u + satır·v. */
export interface Lattice {
  origin: Point;
  u: Point;
  v: Point;
  /** Dokuz hücreden kaçında kare bulundu. */
  matched: number;
}

interface Match {
  row: number;
  col: number;
  square: Square;
}

interface Fit {
  matches: Match[];
  error: number;
}

// İki komşu karenin ortaları arasındaki uzaklık, kare kenarının bu katları arasındadır.
const MIN_PITCH = 0.9;
const MAX_PITCH = 1.6;
// Komşu kareler birbirine yakın boydadır.
const MAX_SIDE_RATIO = 1.45;
// Bir kare, beklenen hücre ortasına adımın bu oranından yakınsa o hücreye sayılır.
const TOLERANCE = 0.3;

function matchCells(squares: readonly Square[], origin: Point, u: Point, v: Point, side: number): Fit {
  const reach = TOLERANCE * Math.hypot(u.x, u.y);
  const used = new Set<Square>();
  const matches: Match[] = [];
  let error = 0;
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      const x = origin.x + col * u.x + row * v.x;
      const y = origin.y + col * u.y + row * v.y;
      let best: Square | undefined;
      let bestDistance = reach;
      for (const square of squares) {
        if (used.has(square)) continue;
        if (square.side > side * MAX_SIDE_RATIO || side > square.side * MAX_SIDE_RATIO) continue;
        const distance = Math.hypot(square.x - x, square.y - y);
        if (distance <= bestDistance) {
          best = square;
          bestDistance = distance;
        }
      }
      if (best) {
        used.add(best);
        matches.push({ row, col, square: best });
        error += bestDistance;
      }
    }
  }
  return { matches, error };
}

/** sütun·p + satır·q + k = hedef denklemlerini en küçük karelerle çözer; [p, q, k] döner. */
function fitPlane(matches: readonly Match[], target: (square: Square) => number): [number, number, number] | null {
  let cc = 0;
  let cr = 0;
  let c1 = 0;
  let rr = 0;
  let r1 = 0;
  let ct = 0;
  let rt = 0;
  let t1 = 0;
  for (const { row, col, square } of matches) {
    const value = target(square);
    cc += col * col;
    cr += col * row;
    c1 += col;
    rr += row * row;
    r1 += row;
    ct += col * value;
    rt += row * value;
    t1 += value;
  }
  const n = matches.length;
  const det = cc * (rr * n - r1 * r1) - cr * (cr * n - r1 * c1) + c1 * (cr * r1 - rr * c1);
  if (Math.abs(det) < 1e-9) return null;
  const p = (ct * (rr * n - r1 * r1) - cr * (rt * n - r1 * t1) + c1 * (rt * r1 - rr * t1)) / det;
  const q = (cc * (rt * n - r1 * t1) - ct * (cr * n - r1 * c1) + c1 * (cr * t1 - rt * c1)) / det;
  const k = (cc * (rr * t1 - rt * r1) - cr * (cr * t1 - rt * c1) + ct * (cr * r1 - rr * c1)) / det;
  return [p, q, k];
}

/** Izgarayı, sütunlar görüntüde sağa ve satırlar aşağıya gidecek biçimde yeniden adlandırır. */
function upright(origin: Point, u: Point, v: Point, matched: number): Lattice {
  const middle = { x: origin.x + u.x + v.x, y: origin.y + u.y + v.y };
  const back = (point: Point): Point => ({ x: -point.x, y: -point.y });
  const turns: [Point, Point][] = [
    [u, v],
    [v, back(u)],
    [back(u), back(v)],
    [back(v), u],
  ];
  let best = turns[0] as [Point, Point];
  for (const turn of turns) if (turn[0].x > best[0].x) best = turn;
  const [right, down] = best;
  return {
    origin: { x: middle.x - right.x - down.x, y: middle.y - right.y - down.y },
    u: right,
    v: down,
    matched,
  };
}

/**
 * Karelerden 3×3 ızgarayı kurar (taslak bölüm 7.2, adım 3). Eksik kareler ızgara düzeninden
 * tamamlanır; ama bulunan kareler üç satıra ve üç sütuna yayılmış olmalıdır, yoksa ızgaranın
 * nerede başladığı bilinemez.
 */
export function fitLattice(squares: readonly Square[], minSquares: number): Lattice | null {
  let best: Fit | undefined;

  for (const a of squares) {
    for (const b of squares) {
      if (a === b) continue;
      const side = (a.side + b.side) / 2;
      if (a.side > b.side * MAX_SIDE_RATIO || b.side > a.side * MAX_SIDE_RATIO) continue;
      const u = { x: b.x - a.x, y: b.y - a.y };
      const pitch = Math.hypot(u.x, u.y);
      if (pitch < MIN_PITCH * side || pitch > MAX_PITCH * side) continue;
      const v = { x: -u.y, y: u.x };

      // a karesi (row, col) hücresinde, b onun sağındaki hücrede olsun.
      for (let row = 0; row < 3; row++) {
        for (let col = 0; col < 2; col++) {
          const origin = { x: a.x - col * u.x - row * v.x, y: a.y - col * u.y - row * v.y };
          const fit = matchCells(squares, origin, u, v, side);
          const better =
            !best ||
            fit.matches.length > best.matches.length ||
            (fit.matches.length === best.matches.length && fit.error < best.error);
          if (better) best = fit;
        }
      }
    }
  }

  if (!best || best.matches.length < minSquares) return null;
  const rows = new Set(best.matches.map((match) => match.row));
  const cols = new Set(best.matches.map((match) => match.col));
  if (rows.size < 3 || cols.size < 3) return null;

  const fitX = fitPlane(best.matches, (square) => square.x);
  const fitY = fitPlane(best.matches, (square) => square.y);
  if (!fitX || !fitY) return null;
  return upright(
    { x: fitX[2], y: fitY[2] },
    { x: fitX[0], y: fitY[0] },
    { x: fitX[1], y: fitY[1] },
    best.matches.length,
  );
}
```

- [x] **Step 7: Yüz okuyucuyu yaz**

`src/vision/read-face.ts`:

```ts
import type { Rgb } from '../cube/colors';
import type { VisionSettings } from '../profile/profile';
import type { Frame, Point } from './frame';
import { fitLattice } from './lattice';
import { findSquares } from './squares';

/** Kameranın gördüğü yüz: dokuz renk örneği ve hizalama ölçümleri. */
export interface FaceReading {
  /** Dokuz karenin rengi; kameranın gördüğü gibi, satır satır. */
  samples: Rgb[];
  /** Yüzün ortası; görüntünün enine ve boyuna oran (0–1). */
  center: Point;
  /** Yüzün kenarı; görüntünün kısa kenarına oran. */
  size: number;
  /** Saat yönünde eğiklik (derece, −45…45). */
  angle: number;
  /** Örneklerin ortalama parlaklığı (0–255). */
  brightness: number;
  /** En çok parlayan karede parlayan piksellerin oranı (0–1). */
  glare: number;
  /** Izgaranın görüntüdeki yeri (piksel): hücre ortası = origin + sütun·u + satır·v. */
  origin: Point;
  u: Point;
  v: Point;
}

function median(values: number[]): number {
  values.sort((a, b) => a - b);
  return values[Math.floor(values.length / 2)] ?? 0;
}

/**
 * Bir görüntüden küp yüzünü okur (taslak bölüm 7.2). Yüz bulunamazsa null döner.
 * Renk, her hücrenin orta bölgesinin ortanca değeridir; kenarlar ve parlamalar dışarıda kalır.
 */
export function readFace(frame: Frame, settings: VisionSettings): FaceReading | null {
  const lattice = fitLattice(findSquares(frame, settings), settings.minSquares);
  if (!lattice) return null;
  const { origin, u, v } = lattice;
  const { width, height, data } = frame;

  const step = Math.min(Math.hypot(u.x, u.y), Math.hypot(v.x, v.y));
  const reach = Math.max(1, Math.round((settings.sampleFraction * step) / 2));
  const samples: Rgb[] = [];
  let glare = 0;

  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      const centerX = Math.round(origin.x + col * u.x + row * v.x);
      const centerY = Math.round(origin.y + col * u.y + row * v.y);
      if (centerX - reach < 0 || centerY - reach < 0 || centerX + reach >= width || centerY + reach >= height) {
        return null;
      }
      const reds: number[] = [];
      const greens: number[] = [];
      const blues: number[] = [];
      let shining = 0;
      for (let y = centerY - reach; y <= centerY + reach; y++) {
        for (let x = centerX - reach; x <= centerX + reach; x++) {
          const offset = (y * width + x) * 4;
          const red = data[offset] ?? 0;
          const green = data[offset + 1] ?? 0;
          const blue = data[offset + 2] ?? 0;
          reds.push(red);
          greens.push(green);
          blues.push(blue);
          if (Math.min(red, green, blue) >= settings.glareLevel) shining++;
        }
      }
      const pixels = reds.length;
      const sample: Rgb = [median(reds), median(greens), median(blues)];
      samples.push(sample);
      // Ortancası da parlıyorsa kare beyazdır; parlama sayılmaz.
      if (Math.min(...sample) < settings.glareLevel) glare = Math.max(glare, shining / pixels);
    }
  }

  const brightness =
    samples.reduce((sum, [red, green, blue]) => sum + 0.299 * red + 0.587 * green + 0.114 * blue, 0) / samples.length;
  return {
    samples,
    center: { x: (origin.x + u.x + v.x) / width, y: (origin.y + u.y + v.y) / height },
    size: (1.5 * (Math.hypot(u.x, u.y) + Math.hypot(v.x, v.y))) / Math.min(width, height),
    angle: (Math.atan2(u.y, u.x) * 180) / Math.PI,
    brightness,
    glare,
    origin,
    u,
    v,
  };
}
```

- [x] **Step 8: Testin geçtiğini gör**

Run: `npx vitest run src/vision/read-face.test.ts`
Expected: PASS — 11 test.

- [x] **Step 9: Tip denetimi ve commit**

Run: `npm run typecheck`
Expected: çıktı yok.

```bash
git add src/vision src/profile
git commit -m "feat: görüntüden küp yüzü okuma"
```

---

### Task 5: Hizalama yönlendirmesi

Taslak bölüm 6.3'teki tablo. Ölçümlerden tek bir yönlendirme seçilir. Öncelik: küp yok → ışık → uzaklık → kayma → eğiklik. Kamera kullanıcıya baktığı için görüntünün solu kullanıcının sağıdır; bu çevirme yalnızca bu dosyada yapılır ve testle sabitlenir (taslak bölüm 7.2, "bilinen tuzak").

**Files:**
- Create: `src/scan/alignment.ts`
- Test: `src/scan/alignment.test.ts`

**Interfaces:**
- Consumes: `FaceReading` (`src/vision/read-face.ts`)
- Produces:
  - `type Hint = 'lost' | 'dark' | 'glare' | 'closer' | 'farther' | 'left' | 'right' | 'up' | 'down' | 'level' | 'ok'`
  - `interface AlignmentOptions { minBrightness?; maxGlare?; minSize?; maxSize?; maxOffset?; maxAngle? }` — varsayılanlar 45, 0.15, 0.3, 0.8, 0.2, 15
  - `alignmentHint(reading: FaceReading | null, options?: AlignmentOptions): Hint`
  - `closeness(reading: FaceReading, options?: AlignmentOptions): number` — 0 uzak, 1 yerinde

- [x] **Step 1: Başarısız testi yaz**

`src/scan/alignment.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import type { FaceReading } from '../vision/read-face';
import { alignmentHint, closeness } from './alignment';

function reading(overrides: Partial<FaceReading> = {}): FaceReading {
  return {
    samples: [],
    center: { x: 0.5, y: 0.5 },
    size: 0.55,
    angle: 0,
    brightness: 150,
    glare: 0,
    origin: { x: 0, y: 0 },
    u: { x: 1, y: 0 },
    v: { x: 0, y: 1 },
    ...overrides,
  };
}

describe('alignmentHint', () => {
  it('yüz yoksa lost, yerindeyse ok der', () => {
    expect(alignmentHint(null)).toBe('lost');
    expect(alignmentHint(reading())).toBe('ok');
  });

  it('görüntünün solundaki küp için kullanıcıya sola der', () => {
    expect(alignmentHint(reading({ center: { x: 0.2, y: 0.5 } }))).toBe('left');
    expect(alignmentHint(reading({ center: { x: 0.8, y: 0.5 } }))).toBe('right');
  });

  it('görüntünün üstündeki küp için aşağı, altındaki için yukarı der', () => {
    expect(alignmentHint(reading({ center: { x: 0.5, y: 0.2 } }))).toBe('down');
    expect(alignmentHint(reading({ center: { x: 0.5, y: 0.8 } }))).toBe('up');
  });

  it('iki yönde de kaymışsa büyük olanı söyler', () => {
    expect(alignmentHint(reading({ center: { x: 0.25, y: 0.1 } }))).toBe('down');
  });

  it('küçük yüz için yaklaş, büyük yüz için uzaklaş der', () => {
    expect(alignmentHint(reading({ size: 0.2 }))).toBe('closer');
    expect(alignmentHint(reading({ size: 0.9 }))).toBe('farther');
  });

  it('eğik yüz için düz tut der', () => {
    expect(alignmentHint(reading({ angle: 25 }))).toBe('level');
    expect(alignmentHint(reading({ angle: -25 }))).toBe('level');
    expect(alignmentHint(reading({ angle: 10 }))).toBe('ok');
  });

  it('ışık sorunu her şeyden önce gelir', () => {
    expect(alignmentHint(reading({ brightness: 20, size: 0.2 }))).toBe('dark');
    expect(alignmentHint(reading({ glare: 0.4, center: { x: 0.1, y: 0.5 } }))).toBe('glare');
  });

  it('sınırlar değiştirilebilir', () => {
    expect(alignmentHint(reading({ angle: 10 }), { maxAngle: 5 })).toBe('level');
  });
});

describe('closeness', () => {
  it('tam yerindeki yüz için 1, kenardaki için düşük değer verir', () => {
    expect(closeness(reading())).toBe(1);
    expect(closeness(reading({ center: { x: 0.1, y: 0.5 } }))).toBeCloseTo(0.2, 5);
  });

  it('küp yerine yaklaştıkça artar', () => {
    const far = closeness(reading({ center: { x: 0.15, y: 0.5 } }));
    const near = closeness(reading({ center: { x: 0.4, y: 0.5 } }));
    expect(near).toBeGreaterThan(far);
  });
});
```

- [x] **Step 2: Testin başarısız olduğunu gör**

Run: `npx vitest run src/scan/alignment.test.ts`
Expected: FAIL — `./alignment` modülü bulunamaz.

- [x] **Step 3: `src/scan/alignment.ts` yaz**

`src/scan/alignment.ts`:

```ts
import type { FaceReading } from '../vision/read-face';

/** Kullanıcıya söylenecek hizalama yönlendirmesi. 'ok' ise yüz okunmaya hazırdır. */
export type Hint =
  | 'lost'
  | 'dark'
  | 'glare'
  | 'closer'
  | 'farther'
  | 'left'
  | 'right'
  | 'up'
  | 'down'
  | 'level'
  | 'ok';

export interface AlignmentOptions {
  /** Bundan karanlık yüz okunmaz (0–255). */
  minBrightness?: number;
  /** Bir karede parlayan piksellerin oranı bunu geçerse yüz okunmaz. */
  maxGlare?: number;
  /** Yüzün kenarı, görüntünün kısa kenarına oranla bu aralıkta olmalıdır. */
  minSize?: number;
  maxSize?: number;
  /** Yüzün ortası, görüntünün ortasından en çok bu kadar uzak olabilir (0–0.5). */
  maxOffset?: number;
  /** En çok eğiklik (derece). */
  maxAngle?: number;
}

const DEFAULTS: Required<AlignmentOptions> = {
  minBrightness: 45,
  maxGlare: 0.15,
  minSize: 0.3,
  maxSize: 0.8,
  maxOffset: 0.2,
  maxAngle: 15,
};

/**
 * Ölçümlerden tek bir yönlendirme seçer (taslak bölüm 6.3).
 *
 * Yön çevirmesi yalnızca burada yapılır: kamera kullanıcıya baktığı için görüntünün solu
 * kullanıcının sağıdır. Küp görüntünün solundaysa kullanıcının sağındadır ve "biraz sola" denir.
 */
export function alignmentHint(reading: FaceReading | null, options: AlignmentOptions = {}): Hint {
  const limits = { ...DEFAULTS, ...options };
  if (!reading) return 'lost';
  if (reading.brightness < limits.minBrightness) return 'dark';
  if (reading.glare > limits.maxGlare) return 'glare';
  if (reading.size < limits.minSize) return 'closer';
  if (reading.size > limits.maxSize) return 'farther';

  const offsetX = reading.center.x - 0.5;
  const offsetY = reading.center.y - 0.5;
  if (Math.abs(offsetX) > limits.maxOffset || Math.abs(offsetY) > limits.maxOffset) {
    if (Math.abs(offsetX) >= Math.abs(offsetY)) return offsetX < 0 ? 'left' : 'right';
    return offsetY < 0 ? 'down' : 'up';
  }
  if (Math.abs(reading.angle) > limits.maxAngle) return 'level';
  return 'ok';
}

/** Küp doğru konuma ne kadar yakın: 0 uzak, 1 tam yerinde. Hizalama tonunun inceliğini belirler. */
export function closeness(reading: FaceReading, options: AlignmentOptions = {}): number {
  const limits = { ...DEFAULTS, ...options };
  const middle = (limits.minSize + limits.maxSize) / 2;
  const worst = Math.max(
    Math.abs(reading.center.x - 0.5) / 0.5,
    Math.abs(reading.center.y - 0.5) / 0.5,
    Math.abs(reading.size - middle) / middle,
    Math.abs(reading.angle) / 45,
  );
  return Math.max(0, Math.min(1, 1 - worst));
}
```

- [x] **Step 4: Testin geçtiğini gör**

Run: `npx vitest run src/scan/alignment.test.ts`
Expected: PASS — 10 test.

- [x] **Step 5: Tip denetimi ve commit**

Run: `npm run typecheck`
Expected: çıktı yok.

```bash
git add src/scan/alignment.ts src/scan/alignment.test.ts
git commit -m "feat: hizalama yönlendirmesi"
```

---

### Task 6: Kararlı yüzü kaydetme

Taslak bölüm 6.3: yüz yaklaşık yarım saniye boyunca aynı okunursa kendiliğinden kaydedilir; kullanıcı bir tuşa basmaz. Aynı dosya, daha önce okunmuş bir yüzün yeniden gösterildiğini de tanır; yüz dönük gösterilmiş olabileceği için dört yön denenir.

**Files:**
- Create: `src/scan/stabilizer.ts`
- Test: `src/scan/stabilizer.test.ts`

**Interfaces:**
- Consumes: `averageRgb`, `rgbDistance`, `Rgb` (`src/cube/colors.ts`); `rotateGrid` (`src/cube/rotate.ts`)
- Produces:
  - `interface StabilizerOptions { stableMs?: number; tolerance?: number }` — varsayılanlar 500 ve 12
  - `facesMatch(a: readonly Rgb[], b: readonly Rgb[], tolerance?: number): boolean`
  - `class FaceStabilizer`
    - `constructor(options?: StabilizerOptions)`
    - `reset(): void`
    - `push(samples: readonly Rgb[], now: number): Rgb[] | null` — yüz kararlıysa okumaların ortalamasını döner ve baştan sayar

- [x] **Step 1: Başarısız testi yaz**

`src/scan/stabilizer.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import type { Rgb } from '../cube/colors';
import { rotateGrid } from '../cube/rotate';
import { facesMatch, FaceStabilizer } from './stabilizer';

const RED: Rgb = [190, 30, 35];
const BLUE: Rgb = [25, 70, 170];
const WHITE: Rgb = [235, 235, 235];
const FACE: Rgb[] = [RED, RED, BLUE, WHITE, RED, BLUE, WHITE, WHITE, BLUE];
const OTHER: Rgb[] = [BLUE, WHITE, RED, RED, BLUE, WHITE, RED, BLUE, WHITE];

function shifted(face: readonly Rgb[], amount: number): Rgb[] {
  return face.map((color): Rgb => [color[0] + amount, color[1] + amount, color[2] + amount]);
}

describe('FaceStabilizer', () => {
  it('yarım saniye aynı okunan yüzü kaydeder', () => {
    const stabilizer = new FaceStabilizer();
    expect(stabilizer.push(FACE, 0)).toBeNull();
    expect(stabilizer.push(FACE, 200)).toBeNull();
    expect(stabilizer.push(FACE, 400)).toBeNull();
    expect(stabilizer.push(FACE, 500)).toEqual(FACE);
  });

  it('okumaların ortalamasını döner', () => {
    const stabilizer = new FaceStabilizer();
    stabilizer.push(FACE, 0);
    const result = stabilizer.push(shifted(FACE, 4), 600);
    expect(result?.[0]).toEqual([192, 32, 37]);
  });

  it('yüz değişince süreyi baştan başlatır', () => {
    const stabilizer = new FaceStabilizer();
    stabilizer.push(FACE, 0);
    expect(stabilizer.push(OTHER, 400)).toBeNull();
    expect(stabilizer.push(OTHER, 800)).toBeNull();
    expect(stabilizer.push(OTHER, 900)).toEqual(OTHER);
  });

  it('reset bekleyen okumaları siler', () => {
    const stabilizer = new FaceStabilizer();
    stabilizer.push(FACE, 0);
    stabilizer.reset();
    expect(stabilizer.push(FACE, 600)).toBeNull();
  });

  it('kaydettikten sonra yeniden sayar', () => {
    const stabilizer = new FaceStabilizer({ stableMs: 300 });
    stabilizer.push(FACE, 0);
    expect(stabilizer.push(FACE, 300)).not.toBeNull();
    expect(stabilizer.push(FACE, 400)).toBeNull();
  });
});

describe('facesMatch', () => {
  it('aynı yüzü, dönük gösterilse de tanır', () => {
    expect(facesMatch(FACE, shifted(FACE, 3))).toBe(true);
    expect(facesMatch(FACE, rotateGrid(FACE, 1))).toBe(true);
    expect(facesMatch(FACE, rotateGrid(FACE, 2))).toBe(true);
  });

  it('farklı yüzü ayırır', () => {
    expect(facesMatch(FACE, OTHER)).toBe(false);
  });
});
```

- [x] **Step 2: Testin başarısız olduğunu gör**

Run: `npx vitest run src/scan/stabilizer.test.ts`
Expected: FAIL — `./stabilizer` modülü bulunamaz.

- [x] **Step 3: `src/scan/stabilizer.ts` yaz**

`src/scan/stabilizer.ts`:

```ts
import { averageRgb, rgbDistance, type Rgb } from '../cube/colors';
import { rotateGrid } from '../cube/rotate';

export interface StabilizerOptions {
  /** Yüz bu süre boyunca aynı okunursa kaydedilir (milisaniye). */
  stableMs?: number;
  /** İki okuma arasındaki ortalama renk farkı bunu geçmezse aynı sayılır. */
  tolerance?: number;
}

function averageDistance(a: readonly Rgb[], b: readonly Rgb[]): number {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += rgbDistance(a[i] as Rgb, b[i] ?? [0, 0, 0]);
  return sum / Math.max(a.length, 1);
}

/** İki okuma aynı yüzün mü? Yüz dönük gösterilmiş olabilir; dört yön de denenir. */
export function facesMatch(a: readonly Rgb[], b: readonly Rgb[], tolerance = 12): boolean {
  return [0, 1, 2, 3].some((turns) => averageDistance(a, rotateGrid(b, turns)) < tolerance);
}

/** Art arda gelen okumalar yeterince uzun süre aynıysa yüzü kaydeder (taslak bölüm 6.3). */
export class FaceStabilizer {
  private readonly stableMs: number;
  private readonly tolerance: number;
  private readings: (readonly Rgb[])[] = [];
  private since = 0;

  constructor({ stableMs = 500, tolerance = 12 }: StabilizerOptions = {}) {
    this.stableMs = stableMs;
    this.tolerance = tolerance;
  }

  reset(): void {
    this.readings = [];
  }

  /** Yeni okumayı ekler. Yüz kararlıysa ortalama renkleri döner, değilse null. */
  push(samples: readonly Rgb[], now: number): Rgb[] | null {
    const first = this.readings[0];
    if (!first || averageDistance(first, samples) >= this.tolerance) {
      this.readings = [samples];
      this.since = now;
      return null;
    }
    this.readings.push(samples);
    if (now - this.since < this.stableMs) return null;

    const readings = this.readings;
    this.reset();
    return samples.map((_, cell) => averageRgb(readings.map((reading) => reading[cell] as Rgb)));
  }
}
```

- [x] **Step 4: Testin geçtiğini gör**

Run: `npx vitest run src/scan/stabilizer.test.ts`
Expected: PASS — 7 test.

- [x] **Step 5: Tip denetimi ve commit**

Run: `npm run typecheck`
Expected: çıktı yok.

```bash
git add src/scan/stabilizer.ts src/scan/stabilizer.test.ts
git commit -m "feat: kararlı yüzü kaydetme ve aynı yüzü tanıma"
```

---

### Task 7: Tarama cümleleri ve tarama oturumu

Taslak bölüm 6.3. Oturum altı yüzü sırayla ister. Her okumada hizalama tonunu günceller; yüz yerindeyse ve yarım saniye durduysa kaydeder, onay sesi çalar ve sıradaki yüzü ister. Yerinde değilse sözle yönlendirir.

Konuşma kuralları: bir cümle söylenirken ve bittikten sonraki iki saniye içinde yönlendirme verilmez; aynı yönlendirme beş saniyeden önce yinelenmez. Yüz, konuşma sürerken de kaydedilebilir; yalnızca söz kısıtlanır. Daha önce okunmuş yüz yeniden gösterilirse kaydedilmez.

**Files:**
- Modify: `src/guide/phrases.tr.ts` (sonuna ekleme; var olan `tr` nesnesine dokunulmaz)
- Create: `src/guide/phrases.test.ts`, `src/scan/session.ts`
- Test: `src/scan/session.test.ts`

**Interfaces:**
- Consumes: `Rgb` (`colors.ts`); `FaceReading` (`read-face.ts`); `alignmentHint`, `closeness`, `AlignmentOptions`, `Hint` (`alignment.ts`); `facesMatch`, `FaceStabilizer`, `StabilizerOptions` (`stabilizer.ts`)
- Produces:
  - `trScan` — alanlar: `welcome`, `setup`, `faces` (altı cümle), `waiting(face: number)`, `hints` (`lost`, `dark`, `glare`, `closer`, `farther`, `left`, `right`, `up`, `down`, `level`, `duplicate`), `recognized`, `returnHold`, `plan(total: number)`, `rescan`, `alreadySolved`, `noCamera`
  - `type ScanPhrases = typeof trScan`
  - `interface ScanDeps { say(text: string): Promise<void>; ding(): void; tone(score: number | null): void; now(): number }`
  - `interface ScanOptions { alignment?: AlignmentOptions; stabilizer?: StabilizerOptions; quietMs?: number; repeatMs?: number }` — varsayılanlar 2000 ve 5000
  - `type ScanEvent = 'none' | 'captured' | 'complete'`
  - `class ScanSession`
    - `constructor(deps: ScanDeps, options?: ScanOptions)`
    - `readonly faces: Rgb[][]` — okunan yüzler, tarama sırasıyla
    - `get complete(): boolean`
    - `get faceNumber(): number` — beklenen yüz, 1–6
    - `prompt(): string`
    - `start(intro?: string): Promise<void>`
    - `repeat(): Promise<void>`
    - `whereAmI(): Promise<void>`
    - `handle(reading: FaceReading | null): ScanEvent`

- [x] **Step 1: Tarama cümlelerini ekle**

Aşağıdaki bloğu olduğu gibi dosyanın sonuna ekle. Dosyadaki `tr` nesnesi ve Plan 1'den sonra elle düzeltilmiş cümleler olduğu gibi kalır.

`src/guide/phrases.tr.ts` dosyasının sonuna ekle:

```ts
/** Tarama ve kameralı çözüm cümleleri (taslak bölüm 6.1, 6.3, 6.4). */
export const trScan = {
  welcome: 'Merhaba! Birlikte küp çözeceğiz. Başlamak için ekrana bir kez dokun.',
  setup: 'Cihazı sabit bir yere koy. Kamera sana baksın. Küpü iki elinle yanlarından tut.',

  /** Altı yüzün sırayla istenişi. */
  faces: [
    'Küpün bir yüzünü kameraya göster.',
    'Küpü topaç gibi sağa çevir. Yeni yüz kameraya baksın.',
    'Küpü topaç gibi sağa çevir. Yeni yüz kameraya baksın.',
    'Küpü topaç gibi sağa çevir. Yeni yüz kameraya baksın.',
    'Şimdi küpü öne doğru yatır. Üst yüz kameraya baksın.',
    'Küpü ters yöne iki kez yatır. Alt yüz kameraya baksın.',
  ],
  waiting: (face: number) => `${face}. yüzü bekliyorum.`,

  hints: {
    lost: 'Küpü göremiyorum. Kameranın önünde tut.',
    dark: 'Burası karanlık, ışığa dön.',
    glare: 'Işık parlıyor, küpü biraz eğ.',
    closer: 'Biraz yaklaş.',
    farther: 'Biraz uzaklaş.',
    left: 'Biraz sola.',
    right: 'Biraz sağa.',
    up: 'Biraz yukarı.',
    down: 'Biraz aşağı.',
    level: 'Küpü düz tut.',
    duplicate: 'Bu yüzü okumuştum. Küpü çevir.',
  },

  recognized: 'Harika, küpü tanıdım.',
  returnHold: 'Küpü öne doğru bir kez yatır. Hazır olunca ekrana iki kez dokun.',
  plan: (total: number) => `${total} hamlede çözeceğiz.`,
  rescan: 'Bir daha bakalım. Küpü baştan tarayalım.',
  alreadySolved: 'Bu küp zaten çözülmüş. Yeniden başlamak için ekrana dokun.',
  noCamera: 'Kamerayı açamadım. Kamera iznini ver, sonra ekrana dokun.',
};

export type ScanPhrases = typeof trScan;
```

- [x] **Step 2: Dil kuralı testini yaz ve çalıştır**

Bu test hem Plan 1'in hem bu planın cümlelerini denetler; cümleler zaten yazıldığı için doğrudan geçer.

`src/guide/phrases.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { tr, trScan } from './phrases.tr';

/** Bir cümle nesnesindeki bütün metinleri toplar; işlevleri örnek sayılarla çağırır. */
function collect(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (typeof value === 'function') return collect((value as (...numbers: number[]) => unknown)(3, 12));
  if (value && typeof value === 'object') return Object.values(value).flatMap(collect);
  return [];
}

const texts = [...collect(tr), ...collect(trScan)];
const sentences = texts.flatMap((text) => text.split(/(?<=[.!?])\s+/)).filter((sentence) => sentence.length > 0);

describe('Türkçe cümleler', () => {
  it('hiçbir cümle on iki sözcüğü geçmez', () => {
    for (const sentence of sentences) {
      expect(sentence.split(/\s+/).length, sentence).toBeLessThanOrEqual(12);
    }
  });

  it('hata dili kullanmaz', () => {
    for (const text of texts) {
      expect(text.toLocaleLowerCase('tr'), text).not.toMatch(/yanlış|olmadı|hata/);
    }
  });

  it('altı yüzün her biri için bir tarama cümlesi vardır', () => {
    expect(trScan.faces).toHaveLength(6);
  });
});
```

Run: `npx vitest run src/guide/phrases.test.ts`
Expected: PASS — 3 test.

- [x] **Step 3: Başarısız oturum testini yaz**

`src/scan/session.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import type { Rgb } from '../cube/colors';
import { trScan } from '../guide/phrases.tr';
import type { FaceReading } from '../vision/read-face';
import { ScanSession } from './session';

const SHADES: Rgb[] = [
  [235, 235, 235],
  [190, 30, 35],
  [30, 160, 70],
  [220, 210, 40],
  [235, 105, 25],
  [25, 70, 170],
];

/** Tek renkli bir yüz okuması. */
function face(color: number, overrides: Partial<FaceReading> = {}): FaceReading {
  return {
    samples: Array.from({ length: 9 }, () => SHADES[color] as Rgb),
    center: { x: 0.5, y: 0.5 },
    size: 0.55,
    angle: 0,
    brightness: 150,
    glare: 0,
    origin: { x: 0, y: 0 },
    u: { x: 1, y: 0 },
    v: { x: 0, y: 1 },
    ...overrides,
  };
}

function setup() {
  const said: string[] = [];
  const tones: (number | null)[] = [];
  let dings = 0;
  let clock = 0;
  const session = new ScanSession({
    say: async (text) => {
      said.push(text);
    },
    ding: () => {
      dings++;
    },
    tone: (score) => {
      tones.push(score);
    },
    now: () => clock,
  });
  /** Zamanı ilerletir ve bekleyen konuşmaların bitmesine izin verir. */
  const wait = async (ms: number) => {
    clock += ms;
    await Promise.resolve();
    await Promise.resolve();
  };
  /** Aynı okumayı yarım saniyeden uzun gösterir. */
  const show = async (reading: FaceReading | null) => {
    let event = session.handle(reading);
    for (let i = 0; i < 6 && event === 'none'; i++) {
      await wait(100);
      event = session.handle(reading);
    }
    return event;
  };
  return { session, said, tones, dings: () => dings, wait, show, last: () => said[said.length - 1] };
}

describe('ScanSession', () => {
  it('ilk yüzü ister', async () => {
    const { session, said } = setup();
    await session.start(trScan.setup);
    expect(said).toEqual([`${trScan.setup} ${trScan.faces[0]}`]);
    expect(session.faceNumber).toBe(1);
  });

  it('yarım saniye duran yüzü kaydeder, ding çalar ve sıradaki yüzü ister', async () => {
    const { session, show, dings, last, wait } = setup();
    await session.start();
    expect(await show(face(0))).toBe('captured');
    await wait(0);
    expect(dings()).toBe(1);
    expect(session.faces).toHaveLength(1);
    expect(session.faceNumber).toBe(2);
    expect(last()).toBe(trScan.faces[1]);
  });

  it('altı yüz okununca biter', async () => {
    const { session, show, dings } = setup();
    await session.start();
    for (let color = 0; color < 5; color++) expect(await show(face(color))).toBe('captured');
    expect(await show(face(5))).toBe('complete');
    expect(session.complete).toBe(true);
    expect(dings()).toBe(6);
    expect(session.handle(face(0))).toBe('none');
  });

  it('aynı yüz yeniden gösterilirse kaydetmez ve küpü çevirmesini söyler', async () => {
    const { session, show, wait, last } = setup();
    await session.start();
    await show(face(0));
    await wait(2500);
    expect(await show(face(0))).toBe('none');
    await wait(0);
    expect(session.faces).toHaveLength(1);
    expect(last()).toBe(trScan.hints.duplicate);
  });

  it('küp görünmüyorsa söyler ama konuşmanın hemen ardından söylemez', async () => {
    const { session, said, wait } = setup();
    await session.start();
    await wait(500);
    session.handle(null);
    expect(said).toHaveLength(1);
    await wait(2000);
    session.handle(null);
    expect(said[1]).toBe(trScan.hints.lost);
  });

  it('aynı yönlendirmeyi beş saniyeden önce yinelemez, yenisini söyler', async () => {
    const { session, said, wait } = setup();
    await session.start();
    await wait(2500);
    session.handle(face(0, { center: { x: 0.2, y: 0.5 } }));
    await wait(2500);
    session.handle(face(0, { center: { x: 0.2, y: 0.5 } }));
    expect(said.slice(1)).toEqual([trScan.hints.left]);
    await wait(2000);
    session.handle(face(0, { size: 0.2 }));
    expect(said.slice(1)).toEqual([trScan.hints.left, trScan.hints.closer]);
    await wait(100);
    await wait(5000);
    session.handle(face(0, { size: 0.2 }));
    expect(said.slice(1)).toEqual([trScan.hints.left, trScan.hints.closer, trScan.hints.closer]);
  });

  it('yerinde olmayan yüzü kaydetmez', async () => {
    const { session, show } = setup();
    await session.start();
    expect(await show(face(0, { angle: 30 }))).toBe('none');
    expect(session.faces).toHaveLength(0);
  });

  it('hizalama tonunu küp görünürken çalar, konuşurken ve küp yokken susturur', async () => {
    const { session, tones, wait } = setup();
    const speaking = session.start();
    session.handle(face(0));
    expect(tones[tones.length - 1]).toBeNull();
    await speaking;
    await wait(100);
    session.handle(face(0));
    expect(tones[tones.length - 1]).toBe(1);
    session.handle(null);
    expect(tones[tones.length - 1]).toBeNull();
  });

  it('tekrar ve neredeyim cümlelerini söyler', async () => {
    const { session, show, last, wait } = setup();
    await session.start();
    await show(face(0));
    await wait(0);
    await session.repeat();
    expect(last()).toBe(trScan.faces[1]);
    await session.whereAmI();
    expect(last()).toBe(`${trScan.waiting(2)} ${trScan.faces[1]}`);
  });
});
```

- [x] **Step 4: Testin başarısız olduğunu gör**

Run: `npx vitest run src/scan/session.test.ts`
Expected: FAIL — `./session` modülü bulunamaz.

- [x] **Step 5: `src/scan/session.ts` yaz**

`src/scan/session.ts`:

```ts
import type { Rgb } from '../cube/colors';
import { trScan } from '../guide/phrases.tr';
import type { FaceReading } from '../vision/read-face';
import { alignmentHint, closeness, type AlignmentOptions, type Hint } from './alignment';
import { facesMatch, FaceStabilizer, type StabilizerOptions } from './stabilizer';

export interface ScanDeps {
  say(text: string): Promise<void>;
  /** Yüz okununca çalan onay sesi. */
  ding(): void;
  /** Hizalama tonu: 0 uzak, 1 yerinde; null sessiz. */
  tone(score: number | null): void;
  /** Şu anki zaman (milisaniye). */
  now(): number;
}

export interface ScanOptions {
  alignment?: AlignmentOptions;
  stabilizer?: StabilizerOptions;
  /** Bir konuşma bittikten sonra yönlendirme için beklenen süre (milisaniye). */
  quietMs?: number;
  /** Aynı yönlendirme bu süreden önce yinelenmez (milisaniye). */
  repeatMs?: number;
}

export type ScanEvent = 'none' | 'captured' | 'complete';

const FACE_COUNT = 6;
type Guidance = Exclude<Hint, 'ok'> | 'duplicate';

/** Altı yüzün sesli yönlendirmeyle taranması (taslak bölüm 6.3). */
export class ScanSession {
  /** Okunan yüzler, tarama sırasıyla; her biri dokuz renk örneği. */
  readonly faces: Rgb[][] = [];
  private readonly stabilizer: FaceStabilizer;
  private readonly quietMs: number;
  private readonly repeatMs: number;
  private speaking = false;
  private speechTurn = 0;
  private quietSince = 0;
  private lastGuidance: Guidance | undefined;
  private lastGuidanceAt = 0;

  constructor(
    private readonly deps: ScanDeps,
    private readonly options: ScanOptions = {},
  ) {
    this.stabilizer = new FaceStabilizer(options.stabilizer);
    this.quietMs = options.quietMs ?? 2000;
    this.repeatMs = options.repeatMs ?? 5000;
  }

  get complete(): boolean {
    return this.faces.length >= FACE_COUNT;
  }

  /** Beklenen yüzün 1'den başlayan sırası. */
  get faceNumber(): number {
    return Math.min(this.faces.length + 1, FACE_COUNT);
  }

  /** Beklenen yüz için söylenen cümle. */
  prompt(): string {
    return trScan.faces[this.faceNumber - 1] ?? '';
  }

  start(intro = ''): Promise<void> {
    return this.speak(intro ? `${intro} ${this.prompt()}` : this.prompt());
  }

  repeat(): Promise<void> {
    return this.speak(this.prompt());
  }

  whereAmI(): Promise<void> {
    return this.speak(`${trScan.waiting(this.faceNumber)} ${this.prompt()}`);
  }

  /** Kameradan gelen her okuma buraya verilir. */
  handle(reading: FaceReading | null): ScanEvent {
    if (this.complete) return 'none';
    const hint = alignmentHint(reading, this.options.alignment);
    this.deps.tone(reading && !this.speaking ? closeness(reading, this.options.alignment) : null);

    if (!reading || hint !== 'ok') {
      this.stabilizer.reset();
      if (hint !== 'ok') this.guide(hint);
      return 'none';
    }

    const samples = this.stabilizer.push(reading.samples, this.deps.now());
    if (!samples) return 'none';
    if (this.faces.some((face) => facesMatch(face, samples))) {
      this.guide('duplicate');
      return 'none';
    }

    this.faces.push(samples);
    this.deps.ding();
    this.lastGuidance = undefined;
    if (this.complete) {
      this.deps.tone(null);
      return 'complete';
    }
    void this.speak(this.prompt());
    return 'captured';
  }

  /** Sözlü yönlendirme: konuşma sürerken ve hemen ardından susar, aynı sözü sık yinelemez. */
  private guide(guidance: Guidance): void {
    const now = this.deps.now();
    if (this.speaking || now - this.quietSince < this.quietMs) return;
    if (guidance === this.lastGuidance && now - this.lastGuidanceAt < this.repeatMs) return;
    this.lastGuidance = guidance;
    this.lastGuidanceAt = now;
    void this.speak(trScan.hints[guidance]);
  }

  private async speak(text: string): Promise<void> {
    const turn = ++this.speechTurn;
    this.speaking = true;
    this.deps.tone(null);
    await this.deps.say(text);
    // Araya yeni bir konuşma girdiyse o bitene kadar konuşuyor sayılır.
    if (turn !== this.speechTurn) return;
    this.speaking = false;
    this.quietSince = this.deps.now();
  }
}
```

- [x] **Step 6: Testin geçtiğini gör**

Run: `npx vitest run src/scan/session.test.ts`
Expected: PASS — 9 test.

- [x] **Step 7: Tip denetimi ve commit**

Run: `npm run typecheck`
Expected: çıktı yok.

```bash
git add src/guide/phrases.tr.ts src/guide/phrases.test.ts src/scan/session.ts src/scan/session.test.ts
git commit -m "feat: sesli yönlendirmeli tarama oturumu"
```

---

### Task 8: Çözümü hamle hamle söyleme

Plan 1'deki demo, çözümü söyleme mantığını kendi içinde tutuyordu. Çöz modu da aynı işi yapacağı için bu mantık ayrı bir sınıfa alınır. Demo sınıfına dokunulmaz; demo kamerasız bir ara üründür ve kendi kopyasıyla kalır.

**Files:**
- Create: `src/guide/walkthrough.ts`
- Test: `src/guide/walkthrough.test.ts`

**Interfaces:**
- Consumes: `Move`, `parseMoves` (`moves.ts`); `tr` (`phrases.tr.ts`); `buildSteps`, `GuideSession` (`src/guide/session.ts`)
- Produces:
  - `class Walkthrough`
    - `constructor(moves: readonly Move[], say: (text: string) => Promise<void>)`
    - `get total(): number`
    - `begin(intro: string): Promise<void>` — girişi ve ilk hamleyi söyler
    - `repeat(): Promise<void>`
    - `whereAmI(): Promise<void>`
    - `next(): Promise<boolean>` — sıradaki hamleyi söyler; hamle kalmadıysa hiçbir şey söylemez ve `false` döner

- [x] **Step 1: Başarısız testi yaz**

`src/guide/walkthrough.test.ts`:

```ts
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
    expect(last()).toBe('Başlıyoruz. Sağ katmanı ileri çevir. Bir tık.');
  });

  it('tekrar ve neredeyim cümlelerini söyler', async () => {
    const { walkthrough, last } = setup('R U');
    await walkthrough.repeat();
    expect(last()).toBe('Sağ katmanı ileri çevir. Bir tık.');
    await walkthrough.next();
    await walkthrough.whereAmI();
    expect(last()).toBe(`${tr.whereAmI(2, 2)} Üst katmanı sola çevir. Bir tık.`);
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
    expect(said[0]).toBe('Üst katmanı sola çevir. Bir tık.');
    expect(said[4]).toBe(`${tr.remaining(7)} Üst katmanı sola çevir. Bir tık.`);
    expect(said[5]).toBe(`${tr.halfway} Sağ katmanı kendine çevir. Bir tık.`);
    expect(said[9]).toBe(`${tr.remaining(2)} Sağ katmanı kendine çevir. Bir tık.`);
  });

  it('boş çözümde yalnızca girişi söyler', async () => {
    const { walkthrough, last } = setup('');
    await walkthrough.begin('Başlıyoruz.');
    expect(last()).toBe('Başlıyoruz.');
    expect(await walkthrough.next()).toBe(false);
  });
});
```

- [x] **Step 2: Testin başarısız olduğunu gör**

Run: `npx vitest run src/guide/walkthrough.test.ts`
Expected: FAIL — `./walkthrough` modülü bulunamaz.

- [x] **Step 3: `src/guide/walkthrough.ts` yaz**

`src/guide/walkthrough.ts`:

```ts
import type { Move } from '../cube/moves';
import { tr } from './phrases.tr';
import { buildSteps, GuideSession } from './session';

/** Bir çözümü hamle hamle söyler; ilerlemeyi de bildirir (taslak bölüm 6.5). */
export class Walkthrough {
  private readonly session: GuideSession;

  constructor(
    moves: readonly Move[],
    private readonly say: (text: string) => Promise<void>,
  ) {
    this.session = new GuideSession(buildSteps(moves));
  }

  get total(): number {
    return this.session.total;
  }

  /** Giriş cümlesini ve ilk hamleyi söyler. */
  begin(intro: string): Promise<void> {
    const first = this.session.current();
    return this.say(first ? `${intro} ${first.text}` : intro);
  }

  /** Şu anki hamleyi yeniden söyler. */
  async repeat(): Promise<void> {
    const step = this.session.current();
    if (step) await this.say(step.text);
  }

  /** Hamle numarasını ve hamleyi söyler. */
  async whereAmI(): Promise<void> {
    const step = this.session.current();
    if (step) await this.say(`${tr.whereAmI(this.session.stepNumber, this.session.total)} ${step.text}`);
  }

  /** Sıradaki hamleye geçip onu söyler. Hamle kalmadıysa hiçbir şey söylemez ve false döner. */
  async next(): Promise<boolean> {
    const step = this.session.advance();
    if (!step) return false;
    const note = this.progressNote();
    await this.say(note ? `${note} ${step.text}` : step.text);
    return true;
  }

  private progressNote(): string {
    const completed = this.session.stepNumber - 1;
    const total = this.session.total;
    if (completed === Math.ceil(total / 2)) return tr.halfway;
    if (completed % 5 === 0) return tr.remaining(total - completed);
    return '';
  }
}
```

- [x] **Step 4: Testin geçtiğini gör**

Run: `npx vitest run src/guide/walkthrough.test.ts`
Expected: PASS — 5 test.

- [x] **Step 5: Tip denetimi ve commit**

Run: `npm run typecheck`
Expected: çıktı yok.

```bash
git add src/guide/walkthrough.ts src/guide/walkthrough.test.ts
git commit -m "feat: çözümü hamle hamle söyleyen rehber"
```

---

### Task 9: Uyarı sesleri

Taslak bölüm 7.7. Onay sesi ("ding") ve hizalama tonu Web Audio ile üretilir; ses dosyası yoktur. Hizalama tonu tek bir sürekli sestir: küp yerine yaklaştıkça incelir, küp görünmeyince susar. Ses bağlamı dışarıdan verilir; böylece test sahte bir bağlamla tarayıcısız çalışır.

**Files:**
- Create: `src/speech/tones.ts`
- Test: `src/speech/tones.test.ts`

**Interfaces:**
- Consumes: yok (tarayıcı tipleri `AudioContext`, `OscillatorNode`, `GainNode`)
- Produces:
  - `alignmentPitch(score: number): number` — 0 için 220, 1 için 880 Hz
  - `class Tones`
    - `constructor(createContext: () => AudioContext)`
    - `unlock(): void` — ilk dokunuşta çağrılır
    - `ding(): void`
    - `align(score: number | null): void`

- [x] **Step 1: Başarısız testi yaz**

`src/speech/tones.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { alignmentPitch, Tones } from './tones';

interface FakeParam {
  value: number;
  targets: number[];
  setValueAtTime(value: number): void;
  exponentialRampToValueAtTime(value: number): void;
  setTargetAtTime(value: number): void;
}

function param(): FakeParam {
  return {
    value: 0,
    targets: [],
    setValueAtTime(value) {
      this.value = value;
    },
    exponentialRampToValueAtTime() {},
    setTargetAtTime(value) {
      this.targets.push(value);
    },
  };
}

function setup() {
  const oscillators: { frequency: FakeParam; started: number; stopped: number }[] = [];
  const gains: { gain: FakeParam }[] = [];
  let resumed = 0;
  let created = 0;
  const context = {
    currentTime: 0,
    state: 'suspended',
    destination: {},
    resume: async () => {
      resumed++;
    },
    createOscillator: () => {
      const oscillator = {
        frequency: param(),
        started: 0,
        stopped: 0,
        connect() {},
        start() {
          oscillator.started++;
        },
        stop() {
          oscillator.stopped++;
        },
      };
      oscillators.push(oscillator);
      return oscillator;
    },
    createGain: () => {
      const gain = { gain: param(), connect() {} };
      gains.push(gain);
      return gain;
    },
  };
  const tones = new Tones(() => {
    created++;
    return context as unknown as AudioContext;
  });
  return { tones, oscillators, gains, resumed: () => resumed, created: () => created };
}

describe('alignmentPitch', () => {
  it('küp yerine yaklaştıkça incelir', () => {
    expect(alignmentPitch(0)).toBe(220);
    expect(alignmentPitch(1)).toBe(880);
    expect(alignmentPitch(0.5)).toBe(550);
  });

  it('aralık dışındaki değerleri sınırlar', () => {
    expect(alignmentPitch(-1)).toBe(220);
    expect(alignmentPitch(2)).toBe(880);
  });
});

describe('Tones', () => {
  it('unlock askıdaki sesi açar ve bağlamı bir kez kurar', () => {
    const { tones, resumed, created } = setup();
    tones.unlock();
    tones.unlock();
    expect(resumed()).toBe(2);
    expect(created()).toBe(1);
  });

  it('ding iki kısa nota çalar', () => {
    const { tones, oscillators } = setup();
    tones.ding();
    expect(oscillators.map((oscillator) => oscillator.frequency.value)).toEqual([880, 1320]);
    expect(oscillators.every((oscillator) => oscillator.started === 1 && oscillator.stopped === 1)).toBe(true);
  });

  it('hizalama tonu tek bir sürekli ses kullanır; null gelince susar', () => {
    const { tones, oscillators, gains } = setup();
    tones.align(0.5);
    tones.align(1);
    tones.align(null);
    expect(oscillators).toHaveLength(1);
    expect(oscillators[0]?.frequency.targets).toEqual([550, 880]);
    expect(gains[0]?.gain.targets).toEqual([0.04, 0.04, 0]);
  });
});
```

- [x] **Step 2: Testin başarısız olduğunu gör**

Run: `npx vitest run src/speech/tones.test.ts`
Expected: FAIL — `./tones` modülü bulunamaz.

- [x] **Step 3: `src/speech/tones.ts` yaz**

`src/speech/tones.ts`:

```ts
const LOW_PITCH = 220;
const HIGH_PITCH = 880;
const TONE_VOLUME = 0.04;
const DING_VOLUME = 0.25;

/** Hizalama tonunun inceliği: küp yerine yaklaştıkça ton incelir (taslak bölüm 6.3). */
export function alignmentPitch(score: number): number {
  const clamped = Math.max(0, Math.min(1, score));
  return LOW_PITCH + (HIGH_PITCH - LOW_PITCH) * clamped;
}

/** Uyarı sesleri. Web Audio ile üretilir; ses dosyası gerekmez (taslak bölüm 7.7). */
export class Tones {
  private context: AudioContext | undefined;
  private toneGain: GainNode | undefined;
  private toneOscillator: OscillatorNode | undefined;

  constructor(private readonly createContext: () => AudioContext) {}

  /** Tarayıcılar sesi ilk dokunuşta açar. İlk dokunuşta çağrılır. */
  unlock(): void {
    const context = this.ensureContext();
    if (context.state === 'suspended') void context.resume();
  }

  /** Onay sesi: kısa, yükselen iki nota. */
  ding(): void {
    const context = this.ensureContext();
    const start = context.currentTime;
    [880, 1320].forEach((pitch, index) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      const at = start + index * 0.09;
      oscillator.frequency.value = pitch;
      gain.gain.setValueAtTime(DING_VOLUME, at);
      gain.gain.exponentialRampToValueAtTime(0.001, at + 0.25);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start(at);
      oscillator.stop(at + 0.25);
    });
  }

  /** Hizalama tonu: 0 uzak (kalın), 1 yerinde (ince); null sessiz. */
  align(score: number | null): void {
    const context = this.ensureContext();
    if (!this.toneGain || !this.toneOscillator) {
      this.toneOscillator = context.createOscillator();
      this.toneGain = context.createGain();
      this.toneGain.gain.value = 0;
      this.toneOscillator.connect(this.toneGain);
      this.toneGain.connect(context.destination);
      this.toneOscillator.start();
    }
    const now = context.currentTime;
    this.toneGain.gain.setTargetAtTime(score === null ? 0 : TONE_VOLUME, now, 0.05);
    if (score !== null) this.toneOscillator.frequency.setTargetAtTime(alignmentPitch(score), now, 0.05);
  }

  private ensureContext(): AudioContext {
    this.context ??= this.createContext();
    return this.context;
  }
}
```

- [x] **Step 4: Testin geçtiğini gör**

Run: `npx vitest run src/speech/tones.test.ts`
Expected: PASS — 5 test.

- [x] **Step 5: Tip denetimi ve commit**

Run: `npm run typecheck`
Expected: çıktı yok.

```bash
git add src/speech/tones.ts src/speech/tones.test.ts
git commit -m "feat: onay sesi ve hizalama tonu"
```

---

### Task 10: Görüntü worker'ı ve istemcisi

Görüntü işleme ana iş parçacığında yapılırsa ses ve dokunma takılır. Worker bunu arka planda yapar. İstemci, Plan 1'deki çözücü istemcisiyle aynı kalıptadır; görüntünün baytları worker'a kopyalanmadan devredilir.

**Files:**
- Create: `src/vision/client.ts`, `src/vision/vision.worker.ts`
- Test: `src/vision/client.test.ts`

**Interfaces:**
- Consumes: `Frame` (`frame.ts`); `FaceReading`, `readFace` (`read-face.ts`); `standardCube` (`src/profile/standard.ts`)
- Produces:
  - `interface VisionRequest { id: number; width: number; height: number; buffer: ArrayBufferLike }`
  - `interface VisionResponse { id: number; reading: FaceReading | null }`
  - `interface VisionClient { read(frame: Frame): Promise<FaceReading | null>; receive(response: VisionResponse): void }`
  - `createVisionClient(post: (request: VisionRequest, transfer: Transferable[]) => void): VisionClient`
  - Worker protokolü: `VisionRequest` alır, aynı `id` ile `VisionResponse` gönderir. `read` çağrısından sonra görüntünün baytları kullanılamaz.

- [x] **Step 1: Başarısız testi yaz**

`src/vision/client.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { createVisionClient, type VisionRequest } from './client';
import type { Frame } from './frame';
import type { FaceReading } from './read-face';

function frame(): Frame {
  return { width: 2, height: 1, data: new Uint8ClampedArray(8) };
}

const READING = { size: 0.5 } as FaceReading;

describe('createVisionClient', () => {
  it('görüntüyü numaralayıp baytlarını devrederek gönderir', async () => {
    const sent: { request: VisionRequest; transfer: Transferable[] }[] = [];
    const client = createVisionClient((request, transfer) => sent.push({ request, transfer }));
    const image = frame();
    const promise = client.read(image);
    expect(sent[0]?.request).toEqual({ id: 1, width: 2, height: 1, buffer: image.data.buffer });
    expect(sent[0]?.transfer).toEqual([image.data.buffer]);
    client.receive({ id: 1, reading: READING });
    await expect(promise).resolves.toBe(READING);
  });

  it('yanıtları numarasına göre eşler', async () => {
    const client = createVisionClient(() => {});
    const first = client.read(frame());
    const second = client.read(frame());
    client.receive({ id: 2, reading: READING });
    client.receive({ id: 1, reading: null });
    await expect(first).resolves.toBeNull();
    await expect(second).resolves.toBe(READING);
  });

  it('bilinmeyen numaralı yanıtı yok sayar', () => {
    const client = createVisionClient(() => {});
    expect(() => client.receive({ id: 9, reading: null })).not.toThrow();
  });
});
```

- [x] **Step 2: Testin başarısız olduğunu gör**

Run: `npx vitest run src/vision/client.test.ts`
Expected: FAIL — `./client` modülü bulunamaz.

- [x] **Step 3: `src/vision/client.ts` yaz**

`src/vision/client.ts`:

```ts
import type { Frame } from './frame';
import type { FaceReading } from './read-face';

export interface VisionRequest {
  id: number;
  width: number;
  height: number;
  /** Görüntünün RGBA baytları. Worker'a kopyalanmadan devredilir. */
  buffer: ArrayBufferLike;
}

export interface VisionResponse {
  id: number;
  reading: FaceReading | null;
}

export interface VisionClient {
  /** Görüntüyü worker'a yollar. Görüntünün baytları devredilir; çağrıdan sonra kullanılamaz. */
  read(frame: Frame): Promise<FaceReading | null>;
  /** Worker'dan gelen her yanıt buraya verilir. */
  receive(response: VisionResponse): void;
}

/** Görüntü worker'ı ile konuşmayı söz (Promise) tabanlı bir arayüze çevirir. */
export function createVisionClient(
  post: (request: VisionRequest, transfer: Transferable[]) => void,
): VisionClient {
  let nextId = 1;
  const pending = new Map<number, (reading: FaceReading | null) => void>();

  return {
    read(frame) {
      const id = nextId++;
      return new Promise((resolve) => {
        pending.set(id, resolve);
        const buffer = frame.data.buffer;
        post({ id, width: frame.width, height: frame.height, buffer }, [buffer as ArrayBuffer]);
      });
    },
    receive(response) {
      const resolve = pending.get(response.id);
      if (!resolve) return;
      pending.delete(response.id);
      resolve(response.reading);
    },
  };
}
```

- [x] **Step 4: Testin geçtiğini gör**

Run: `npx vitest run src/vision/client.test.ts`
Expected: PASS — 3 test.

- [x] **Step 5: Worker'ı yaz**

Worker'ın birim testi yoktur; içindeki mantık (`readFace`) Task 4'te sınandı. Kendisi Task 12'de tarayıcıda sınanır.

`src/vision/vision.worker.ts`:

```ts
import { standardCube } from '../profile/standard';
import type { VisionRequest, VisionResponse } from './client';
import { readFace } from './read-face';

// Görüntü işleme arka planda çalışır; ana iş parçacığındaki ses ve dokunma takılmaz.
self.onmessage = (event: MessageEvent<VisionRequest>) => {
  const { id, width, height, buffer } = event.data;
  const frame = { width, height, data: new Uint8ClampedArray(buffer) };
  const response: VisionResponse = { id, reading: readFace(frame, standardCube.vision) };
  self.postMessage(response);
};
```

- [x] **Step 6: Tip denetimi ve commit**

Run: `npm run typecheck`
Expected: çıktı yok.

```bash
git add src/vision/client.ts src/vision/client.test.ts src/vision/vision.worker.ts
git commit -m "feat: görüntü worker'ı ve istemcisi"
```

---

### Task 11: Çöz modu

Çöz modunun durum makinesi. Aşamalar: `idle` → `scan` → `thinking` → `ready` → `solve` → `done`.

| Aşama | Tek dokunuş | Çift dokunuş | Uzun basış |
|---|---|---|---|
| `idle`, `done` | Taramayı başlat | Taramayı başlat | Karşılama cümlesi |
| `scan` | İstenen yüzü yinele | İstenen yüzü yinele | Yüz sırası + istenen yüz |
| `thinking` | Hiçbir şey | Hiçbir şey | "Bir saniye, düşünüyorum." |
| `ready` | Geri yatırma cümlesini yinele | Çözümü başlat | Geri yatırma cümlesini yinele |
| `solve` | Hamleyi yinele | Sıradaki hamle; bitince kutla | Hamle numarası + hamle |

Tarama bitince renkler sınıflandırılır ve küp kurulur. Kurulamazsa tarama baştan başlar. Küp zaten çözülmüşse bunu söyler. Değilse çözüm hesaplanır ve kullanıcıdan küpü bir kez öne yatırması istenir (`ready`); kullanıcı çift dokununca çözüm söylenmeye başlar.

Testler gerçek kamera yerine yapay küp kullanır: `SyntheticSource` gerçek bir küp durumunu tutar, kameranın göreceği görüntüyü çizer ve her okumadan sonra söylenen dönüşü yapar. En önemli test, uygulamanın söylediği hamlelerin o küpü gerçekten çözdüğünü denetler; bu, görüntü işlemeden hamle diline kadar bütün zinciri sınar (taslak bölüm 10, uçtan uca test).

**Files:**
- Create: `src/camera/source.ts`, `src/camera/synthetic.ts`, `src/app/solve.ts`
- Test: `src/app/solve.test.ts`

**Interfaces:**
- Consumes: `assembleScan` (`assemble.ts`); `classifyStickers`, `Rgb` (`colors.ts`); `SOLVED`, `Face`, `Facelets` (`facelets.ts`); `Move` (`moves.ts`); `rotateCube`, `Axis` (`rotate.ts`); `tr`, `trScan` (`phrases.tr.ts`); `Walkthrough` (`walkthrough.ts`); `ScanSession`, `ScanOptions` (`src/scan/session.ts`); `Frame` (`frame.ts`); `FaceReading`, `readFace` (`read-face.ts`); `renderFace` (`render.ts`)
- Produces:
  - `interface FrameSource { start(): Promise<void>; grab(): Frame | null; stop(): void }`
  - `SYNTHETIC_COLORS: Record<Face, Rgb>`
  - `interface SyntheticOptions { width?: number; height?: number; noise?: number; random?: () => number }`
  - `class SyntheticSource implements FrameSource`
    - `constructor(start: Facelets, options?: SyntheticOptions)`
    - `cube: string`
    - `turn(axis: Axis, turns: number): void`
    - `follow(captured: number): void` — `captured` yüz okunduktan sonra söylenen dönüşü yapar; 6 için taramadan sonraki geri yatırmayı yapar
  - `type SolvePhase = 'idle' | 'scan' | 'thinking' | 'ready' | 'solve' | 'done'`
  - `interface SolveDeps { say(text: string): Promise<void>; solve(facelets: Facelets): Promise<Move[]>; ding(): void; tone(score: number | null): void; now(): number; captured?(faces: number): void }`
  - `class SolveApp`
    - `constructor(deps: SolveDeps, options?: ScanOptions)`
    - `phase: SolvePhase`
    - `tap(): Promise<void>`, `doubleTap(): Promise<void>`, `longPress(): Promise<void>`
    - `frame(reading: FaceReading | null): void`

- [x] **Step 1: Görüntü kaynağı arayüzünü ve yapay kamerayı yaz**

`src/camera/source.ts`:

```ts
import type { Frame } from '../vision/frame';

/** Görüntü kaynağı: gerçek kamera ya da yapay kamera. */
export interface FrameSource {
  /** Kaynağı açar. Kamera izni verilmezse reddeder. */
  start(): Promise<void>;
  /** Şu anki görüntü; henüz görüntü yoksa null. */
  grab(): Frame | null;
  stop(): void;
}
```

`src/camera/synthetic.ts`:

```ts
import type { Rgb } from '../cube/colors';
import type { Face, Facelets } from '../cube/facelets';
import { rotateCube, type Axis } from '../cube/rotate';
import type { Frame } from '../vision/frame';
import { renderFace } from '../vision/render';
import type { FrameSource } from './source';

/** Yapay küpün renkleri. Yalnızca yapay kamerada kullanılır; gerçek küpün renkleri okunarak bulunur. */
export const SYNTHETIC_COLORS: Record<Face, Rgb> = {
  U: [235, 235, 235],
  R: [190, 30, 35],
  F: [30, 160, 70],
  D: [220, 210, 40],
  L: [235, 105, 25],
  B: [25, 70, 170],
};

// Her yüz okunduktan sonra kullanıcıdan istenen dönüş; sonuncusu taramadan sonraki geri yatırmadır.
const INSTRUCTIONS: readonly { axis: Axis; turns: number }[] = [
  { axis: 'y', turns: 3 },
  { axis: 'y', turns: 3 },
  { axis: 'y', turns: 3 },
  { axis: 'x', turns: 1 },
  { axis: 'x', turns: 2 },
  { axis: 'x', turns: 1 },
];

export interface SyntheticOptions {
  width?: number;
  height?: number;
  noise?: number;
  random?: () => number;
}

/**
 * Kamera yerine geçen yapay küp. Gerçek küp ve kamera olmadan taramayı baştan sona
 * denemek için kullanılır: testlerde ve sayfanın `?yapay` kipinde.
 */
export class SyntheticSource implements FrameSource {
  /** Küpün şu anki durumu; harfler kareyle birlikte döner. */
  cube: string;

  constructor(
    start: Facelets,
    private readonly options: SyntheticOptions = {},
  ) {
    this.cube = start;
  }

  async start(): Promise<void> {}

  stop(): void {}

  /** Küpü elde bütün olarak döndürür. */
  turn(axis: Axis, turns: number): void {
    this.cube = rotateCube(this.cube, axis, turns);
  }

  /** `captured` yüz okunduktan sonra söylenen dönüşü yapar. */
  follow(captured: number): void {
    const instruction = INSTRUCTIONS[captured - 1];
    if (instruction) this.turn(instruction.axis, instruction.turns);
  }

  grab(): Frame {
    const width = this.options.width ?? 640;
    const height = this.options.height ?? 480;
    // Kamera, kameraya bakan yüzü (B) dışarıdan görür.
    const colors = [...this.cube.slice(45, 54)].map((letter) => SYNTHETIC_COLORS[letter as Face]);
    return renderFace({
      width,
      height,
      colors,
      center: { x: width / 2, y: height / 2 },
      size: Math.min(width, height) / 2,
      noise: this.options.noise ?? 6,
      ...(this.options.random ? { random: this.options.random } : {}),
    });
  }
}
```

- [x] **Step 2: Başarısız testi yaz**

`src/app/solve.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { SyntheticSource } from '../camera/synthetic';
import { FACES, SOLVED, type Facelets } from '../cube/facelets';
import { applyMoves, parseMoves, type Move } from '../cube/moves';
import { randomScramble } from '../cube/scramble';
import { moveToPhrase } from '../guide/phrase';
import { tr, trScan } from '../guide/phrases.tr';
import { standardCube } from '../profile/standard';
import { solve } from '../solver/solve';
import { seededRandom } from '../testing/seeded-random';
import { readFace } from '../vision/read-face';
import { SolveApp } from './solve';

const ALL_MOVES = parseMoves("U U2 U' R R2 R' F F2 F' D D2 D' L L2 L' B B2 B'");

/** Söylenen cümlenin sonundaki hamleyi bulur. */
function spokenMove(text: string): Move | undefined {
  return ALL_MOVES.find((move) => text.endsWith(moveToPhrase(move)));
}

/** Her rengi, merkezinin bulunduğu yüzün harfiyle adlandırır. */
function nameByCenters(cube: string): Facelets {
  const names = new Map(FACES.map((face, index) => [cube[index * 9 + 4], face]));
  return [...cube].map((color) => names.get(color) ?? '?').join('');
}

function setup(start: Facelets, options: { failSolve?: boolean } = {}) {
  const said: string[] = [];
  let clock = 0;
  let dings = 0;
  let turnAfter = 0;
  const source = new SyntheticSource(start, { width: 320, height: 240, random: seededRandom(9) });
  const app = new SolveApp({
    say: async (text) => {
      said.push(text);
    },
    solve: async (facelets) => {
      if (options.failSolve) throw new Error('boom');
      return solve(facelets);
    },
    ding: () => {
      dings++;
    },
    tone: () => {},
    now: () => clock,
    captured: (faces) => {
      turnAfter = faces;
    },
  });
  /** Kamerayı `ms` boyunca çalıştırır; yapay kullanıcı her okumadan sonra küpü söylendiği gibi çevirir. */
  const run = async (ms: number) => {
    for (let elapsed = 0; elapsed < ms; elapsed += 100) {
      if (turnAfter > 0) {
        source.follow(turnAfter);
        turnAfter = 0;
      }
      app.frame(readFace(source.grab(), standardCube.vision));
      clock += 100;
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    }
  };
  return { app, source, said, dings: () => dings, run, last: () => said[said.length - 1] };
}

const SCRAMBLED = applyMoves(SOLVED, randomScramble(20, seededRandom(11)));

describe('SolveApp', () => {
  it('ilk dokunuşta kurulumu anlatır ve ilk yüzü ister', async () => {
    const { app, said } = setup(SCRAMBLED);
    expect(app.phase).toBe('idle');
    await app.tap();
    expect(app.phase).toBe('scan');
    expect(said).toEqual([`${trScan.setup} ${trScan.faces[0]}`]);
  });

  it('başlamadan uzun basışta karşılama cümlesini söyler', async () => {
    const { app, last } = setup(SCRAMBLED);
    await app.longPress();
    expect(last()).toBe(trScan.welcome);
  });

  it('altı yüzü tarar, küpü tanır ve geri yatırmayı ister', async () => {
    const { app, said, dings, run, last } = setup(SCRAMBLED);
    await app.tap();
    await run(8000);
    expect(dings()).toBe(6);
    expect(app.phase).toBe('ready');
    expect(said.slice(1, 6)).toEqual(trScan.faces.slice(1));
    expect(last()).toBe(`${trScan.recognized} ${trScan.returnHold}`);
  });

  it('taramada tek dokunuş istenen yüzü yineler, uzun basış sırasını söyler', async () => {
    const { app, last } = setup(SCRAMBLED);
    await app.tap();
    await app.tap();
    expect(last()).toBe(trScan.faces[0]);
    await app.longPress();
    expect(last()).toBe(`${trScan.waiting(1)} ${trScan.faces[0]}`);
  });

  it('söylediği hamleler gerçek küpü çözer', async () => {
    const { app, source, said, run, last } = setup(SCRAMBLED);
    await app.tap();
    await run(8000);
    await run(100); // yapay kullanıcı küpü geri yatırır
    const held = nameByCenters(source.cube);

    await app.doubleTap();
    expect(app.phase).toBe('solve');
    const first = said.length - 1;
    expect(said[first]).toMatch(new RegExp(`^\\d+ hamlede çözeceğiz\\. ${tr.controls} `));
    for (let i = 0; i < 30 && app.phase === 'solve'; i++) await app.doubleTap();

    expect(app.phase).toBe('done');
    expect(last()).toBe(tr.done);
    const moves = said.slice(first, -1).map((text) => spokenMove(text));
    expect(moves.every((move) => move !== undefined)).toBe(true);
    expect(moves.length).toBeLessThanOrEqual(22);
    expect(applyMoves(held, moves as Move[])).toBe(SOLVED);
  });

  it('çözümde tek dokunuş hamleyi yineler, uzun basış numarasını söyler', async () => {
    const { app, run, last } = setup(SCRAMBLED);
    await app.tap();
    await run(8100);
    await app.tap();
    expect(last()).toBe(trScan.returnHold);
    await app.doubleTap();
    await app.tap();
    expect(spokenMove(last() ?? '')).toBeDefined();
    await app.longPress();
    expect(last()).toMatch(/^Hamle 1\. Toplam \d+ hamle\. /);
  });

  it('çözülmüş küpü tarayınca çözülmüş olduğunu söyler', async () => {
    const { app, run, last } = setup(SOLVED);
    await app.tap();
    await run(8000);
    expect(app.phase).toBe('done');
    expect(last()).toBe(trScan.alreadySolved);
  });

  it('çözücü yanıt veremezse taramayı baştan başlatır', async () => {
    const { app, said, run } = setup(SCRAMBLED, { failSolve: true });
    await app.tap();
    await run(8000);
    expect(app.phase).toBe('scan');
    expect(said).toContain(`${trScan.rescan} ${trScan.faces[0]}`);
  });
});
```

- [x] **Step 3: Testin başarısız olduğunu gör**

Run: `npx vitest run src/app/solve.test.ts`
Expected: FAIL — `./solve` modülü bulunamaz.

- [x] **Step 4: `src/app/solve.ts` yaz**

`src/app/solve.ts`:

```ts
import { assembleScan } from '../cube/assemble';
import { classifyStickers } from '../cube/colors';
import { SOLVED, type Facelets } from '../cube/facelets';
import type { Move } from '../cube/moves';
import { tr, trScan } from '../guide/phrases.tr';
import { Walkthrough } from '../guide/walkthrough';
import { ScanSession, type ScanOptions } from '../scan/session';
import type { FaceReading } from '../vision/read-face';

export type SolvePhase = 'idle' | 'scan' | 'thinking' | 'ready' | 'solve' | 'done';

export interface SolveDeps {
  say(text: string): Promise<void>;
  solve(facelets: Facelets): Promise<Move[]>;
  ding(): void;
  tone(score: number | null): void;
  now(): number;
  /** Bir yüz okununca haber verir; `faces` o ana kadar okunan yüz sayısıdır. */
  captured?(faces: number): void;
}

/**
 * Çöz modu: küpü kamerayla tarar, çözümü hesaplar ve hamle hamle söyler.
 * Tek dokunuş tekrar söyler, çift dokunuş ilerletir, uzun basış yeri söyler.
 */
export class SolveApp {
  phase: SolvePhase = 'idle';
  private scan: ScanSession;
  private walkthrough: Walkthrough | undefined;

  constructor(
    private readonly deps: SolveDeps,
    private readonly options: ScanOptions = {},
  ) {
    this.scan = new ScanSession(deps, options);
  }

  async tap(): Promise<void> {
    if (this.phase === 'idle' || this.phase === 'done') return this.start(trScan.setup);
    if (this.phase === 'scan') return this.scan.repeat();
    if (this.phase === 'ready') return this.deps.say(trScan.returnHold);
    if (this.phase === 'solve') return this.walkthrough?.repeat();
  }

  async doubleTap(): Promise<void> {
    if (this.phase === 'idle' || this.phase === 'done') return this.start(trScan.setup);
    if (this.phase === 'scan') return this.scan.repeat();
    if (this.phase === 'ready') {
      this.phase = 'solve';
      return this.walkthrough?.begin(`${trScan.plan(this.walkthrough.total)} ${tr.controls}`);
    }
    if (this.phase === 'solve' && this.walkthrough && !(await this.walkthrough.next())) {
      this.phase = 'done';
      await this.deps.say(tr.done);
    }
  }

  async longPress(): Promise<void> {
    if (this.phase === 'scan') return this.scan.whereAmI();
    if (this.phase === 'thinking') return this.deps.say(tr.wait);
    if (this.phase === 'ready') return this.deps.say(trScan.returnHold);
    if (this.phase === 'solve') return this.walkthrough?.whereAmI();
    await this.deps.say(trScan.welcome);
  }

  /** Kameradan gelen her okuma buraya verilir. */
  frame(reading: FaceReading | null): void {
    if (this.phase !== 'scan') return;
    const event = this.scan.handle(reading);
    if (event === 'none') return;
    this.deps.captured?.(this.scan.faces.length);
    if (event === 'complete') void this.recognize();
  }

  private start(intro: string): Promise<void> {
    this.scan = new ScanSession(this.deps, this.options);
    this.walkthrough = undefined;
    this.phase = 'scan';
    return this.scan.start(intro);
  }

  /** Okunan altı yüzden küpü tanır ve çözümü hazırlar (taslak bölüm 6.4). */
  private async recognize(): Promise<void> {
    this.phase = 'thinking';
    const labels = classifyStickers(this.scan.faces.flat());
    const faces = this.scan.faces.map((_, face) => labels.slice(face * 9, face * 9 + 9));
    const result = assembleScan(faces);
    if (!result.ok) return this.start(trScan.rescan);
    if (result.facelets === SOLVED) {
      this.phase = 'done';
      return this.deps.say(trScan.alreadySolved);
    }

    let moves: Move[];
    try {
      moves = await this.deps.solve(result.facelets);
    } catch {
      return this.start(trScan.rescan);
    }
    this.walkthrough = new Walkthrough(moves, this.deps.say);
    this.phase = 'ready';
    await this.deps.say(`${trScan.recognized} ${trScan.returnHold}`);
  }
}
```

- [x] **Step 5: Testin geçtiğini gör**

Run: `npx vitest run src/app/solve.test.ts`
Expected: PASS — 8 test, yaklaşık 6 saniye.

- [x] **Step 6: Bütün testler, tip denetimi ve commit**

Run: `npm test`
Expected: PASS — 23 dosya, 169 test.

Run: `npm run typecheck`
Expected: çıktı yok.

```bash
git add src/camera/source.ts src/camera/synthetic.ts src/app/solve.ts src/app/solve.test.ts
git commit -m "feat: Çöz modu durum makinesi ve yapay kamera"
```

---

### Task 12: Sayfa, deney sayfası ve doğrulama

Parçaları sayfada birleştirir. Sayfanın dört kipi vardır ve adresle seçilir:

| Adres | Kip |
|---|---|
| `/` | Çöz modu: gerçek kamerayla tara, sesle çöz |
| `/?yapay` | Çöz modu, kamera yerine yapay küp. Kamerasız ve küpsüz deneme içindir |
| `/?deney` | Deney sayfası (Faz 0): konuşmaz; görüntüyü, bulunan ızgarayı ve ölçümleri gösterir. `S` tuşu görüntüyü PNG olarak indirir. `/?deney&yapay` yapay küple açar |
| `/?demo` | Plan 1'deki kamerasız demo |

Ekranda artık bir eşlikçi görünümü vardır (taslak bölüm 9): kameranın gördüğü, bulunan ızgara ve okunan renkler. Altında söylenen cümle yazar.

**Files:**
- Create: `src/camera/camera.ts`, `src/ui/overlay.ts`, `src/app/page.ts`, `src/app/watch.ts`, `src/app/run-demo.ts`, `src/app/run-solve.ts`, `src/app/run-lab.ts`
- Modify: `src/app/main.ts` (tümü), `index.html` (tümü), `src/app/style.css` (sonuna ekleme)

**Interfaces:**
- Consumes: önceki görevlerin tümü; Plan 1'den `Speaker`, `createTapRecognizer`, `Demo`, `createSolverClient`, `SolverClient`, `SolveResponse`, `randomScramble`, `applyMoves`, `SOLVED`
- Produces:
  - `class CameraSource implements FrameSource` — kullanıcıya bakan kamera, 640×480
  - `drawFrame(canvas: HTMLCanvasElement, frame: Frame): void`
  - `drawReading(canvas: HTMLCanvasElement, reading: FaceReading | null): void`
  - `interface PageHandlers { tap(): void; doubleTap(): void; longPress(): void; unlock?(): void }`
  - `interface Page { caption: HTMLElement; view: HTMLCanvasElement; say(text: string): Promise<void>; bind(handlers: PageHandlers): void }`
  - `createPage(): Page`
  - `watch(source: FrameSource, view: HTMLCanvasElement, onReading: (reading: FaceReading | null, frame: Frame) => void): void`
  - `runDemo(page: Page, solver: SolverClient): void`
  - `runSolve(page: Page, solver: SolverClient, source: FrameSource, synthetic?: SyntheticSource): void`
  - `runLab(page: Page, source: FrameSource): void`
  - Sayfada `#surface` (düğme), `#view` (canvas) ve `#caption` (cümle yazısı) bulunur.

- [x] **Step 1: Kamera kaynağını yaz**

`src/camera/camera.ts`:

```ts
import type { Frame } from '../vision/frame';
import type { FrameSource } from './source';

const WIDTH = 640;
const HEIGHT = 480;

/** Cihazın kullanıcıya bakan kamerası. Görüntü 640×480'e küçültülür ve cihazdan çıkmaz. */
export class CameraSource implements FrameSource {
  private readonly video = document.createElement('video');
  private readonly canvas = document.createElement('canvas');
  private stream: MediaStream | undefined;

  async start(): Promise<void> {
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: 'user', width: { ideal: WIDTH }, height: { ideal: HEIGHT } },
    });
    this.video.muted = true;
    this.video.playsInline = true;
    this.video.srcObject = this.stream;
    await this.video.play();
    this.canvas.width = WIDTH;
    this.canvas.height = HEIGHT;
  }

  grab(): Frame | null {
    if (this.video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return null;
    const context = this.canvas.getContext('2d', { willReadFrequently: true });
    if (!context) return null;
    // Görüntü aynalanmaz: kamera yüze dışarıdan bakar, küp modeli de yüzleri dışarıdan tarif eder.
    context.drawImage(this.video, 0, 0, WIDTH, HEIGHT);
    const image = context.getImageData(0, 0, WIDTH, HEIGHT);
    return { width: WIDTH, height: HEIGHT, data: image.data };
  }

  stop(): void {
    this.stream?.getTracks().forEach((track) => track.stop());
    this.stream = undefined;
  }
}
```

- [x] **Step 2: Eşlikçi görünümü çizimini yaz**

`src/ui/overlay.ts`:

```ts
import type { Frame } from '../vision/frame';
import type { FaceReading } from '../vision/read-face';

/** Kamera görüntüsünü eşlikçi görünümüne çizer (taslak bölüm 9). */
export function drawFrame(canvas: HTMLCanvasElement, frame: Frame): void {
  if (canvas.width !== frame.width) canvas.width = frame.width;
  if (canvas.height !== frame.height) canvas.height = frame.height;
  const image = new ImageData(frame.width, frame.height);
  image.data.set(frame.data);
  canvas.getContext('2d')?.putImageData(image, 0, 0);
}

/** Bulunan ızgarayı ve okunan renkleri görüntünün üstüne çizer. */
export function drawReading(canvas: HTMLCanvasElement, reading: FaceReading | null): void {
  const context = canvas.getContext('2d');
  if (!context || !reading) return;
  const { origin, u, v, samples } = reading;
  const corner = (col: number, row: number) => ({
    x: origin.x + (col - 0.5) * u.x + (row - 0.5) * v.x,
    y: origin.y + (col - 0.5) * u.y + (row - 0.5) * v.y,
  });

  context.lineWidth = 3;
  context.strokeStyle = '#ffffff';
  context.beginPath();
  for (let line = 0; line <= 3; line++) {
    const rowStart = corner(0, line);
    const rowEnd = corner(3, line);
    context.moveTo(rowStart.x, rowStart.y);
    context.lineTo(rowEnd.x, rowEnd.y);
    const colStart = corner(line, 0);
    const colEnd = corner(line, 3);
    context.moveTo(colStart.x, colStart.y);
    context.lineTo(colEnd.x, colEnd.y);
  }
  context.stroke();

  const dot = Math.hypot(u.x, u.y) / 6;
  samples.forEach(([red, green, blue], index) => {
    const x = origin.x + (index % 3) * u.x + Math.floor(index / 3) * v.x;
    const y = origin.y + (index % 3) * u.y + Math.floor(index / 3) * v.y;
    context.fillStyle = `rgb(${Math.round(red)}, ${Math.round(green)}, ${Math.round(blue)})`;
    context.beginPath();
    context.arc(x, y, dot, 0, Math.PI * 2);
    context.fill();
    context.stroke();
  });
}
```

- [x] **Step 3: Sayfanın ortak parçalarını ve görüntü döngüsünü yaz**

`src/app/page.ts`:

```ts
import { Speaker } from '../speech/speaker';
import { createTapRecognizer } from '../ui/gestures';

export interface PageHandlers {
  tap(): void;
  doubleTap(): void;
  longPress(): void;
  /** İlk dokunuşta bir kez çağrılır; tarayıcılar sesi ancak dokunuş içinde açar. */
  unlock?(): void;
}

export interface Page {
  caption: HTMLElement;
  view: HTMLCanvasElement;
  /** Cümleyi ekrana yazar ve söyler. */
  say(text: string): Promise<void>;
  /** Dokunma ve klavyeyi bağlar: tek dokunuş/R, çift dokunuş/boşluk/Enter, uzun basış/N. */
  bind(handlers: PageHandlers): void;
}

/** Sayfadaki ortak parçalar: dokunma alanı, yazı, kamera görünümü, konuşma. */
export function createPage(): Page {
  const surface = document.querySelector<HTMLButtonElement>('#surface');
  const caption = document.querySelector<HTMLElement>('#caption');
  const view = document.querySelector<HTMLCanvasElement>('#view');
  if (!surface || !caption || !view) throw new Error('page elements missing');

  const speaker = new Speaker(window.speechSynthesis, (text) => new SpeechSynthesisUtterance(text));

  return {
    caption,
    view,
    say: async (text) => {
      caption.textContent = text;
      await speaker.say(text);
    },
    bind(handlers) {
      let unlocked = false;
      const unlock = () => {
        if (unlocked) return;
        unlocked = true;
        speaker.unlock();
        handlers.unlock?.();
      };
      const taps = createTapRecognizer({
        onTap: handlers.tap,
        onDoubleTap: handlers.doubleTap,
        onLongPress: handlers.longPress,
      });

      surface.addEventListener('pointerdown', () => {
        unlock();
        taps.down();
      });
      surface.addEventListener('pointerup', () => taps.up());
      surface.addEventListener('pointercancel', () => taps.cancel());
      surface.addEventListener('contextmenu', (event) => event.preventDefault());

      window.addEventListener('keydown', (event) => {
        if (event.repeat) return;
        const key = event.key.toLowerCase();
        if (key !== ' ' && key !== 'enter' && key !== 'r' && key !== 'n') return;
        event.preventDefault();
        unlock();
        if (key === 'r') handlers.tap();
        else if (key === 'n') handlers.longPress();
        else handlers.doubleTap();
      });
    },
  };
}
```

`src/app/watch.ts`:

```ts
import type { FrameSource } from '../camera/source';
import { drawFrame, drawReading } from '../ui/overlay';
import { createVisionClient, type VisionResponse } from '../vision/client';
import type { Frame } from '../vision/frame';
import type { FaceReading } from '../vision/read-face';

const FRAME_INTERVAL_MS = 80;

/**
 * Kaynaktan görüntü alır, görüntü worker'ına okutur, eşlikçi görünümüne çizer ve her okumayı
 * `onReading` ile bildirir. Bir okuma bitmeden yenisi başlamaz; saniyede en çok 12 görüntü işlenir.
 */
export function watch(
  source: FrameSource,
  view: HTMLCanvasElement,
  onReading: (reading: FaceReading | null, frame: Frame) => void,
): void {
  const worker = new Worker(new URL('../vision/vision.worker.ts', import.meta.url), { type: 'module' });
  const vision = createVisionClient((request, transfer) => worker.postMessage(request, transfer));
  worker.onmessage = (event: MessageEvent<VisionResponse>) => vision.receive(event.data);

  const tick = async (): Promise<void> => {
    const frame = source.grab();
    if (frame) {
      drawFrame(view, frame);
      // Baytlar worker'a devredilir; geri bildirim için bir kopya tutulur.
      const copy: Frame = { ...frame, data: new Uint8ClampedArray(frame.data) };
      const reading = await vision.read(frame);
      drawReading(view, reading);
      onReading(reading, copy);
    }
    setTimeout(() => void tick(), FRAME_INTERVAL_MS);
  };
  void tick();
}
```

- [x] **Step 4: Üç kipi yaz**

`src/app/run-demo.ts`:

```ts
import { randomScramble } from '../cube/scramble';
import { tr } from '../guide/phrases.tr';
import type { SolverClient } from '../solver/client';
import { Demo } from './demo';
import type { Page } from './page';

const SCRAMBLE_LENGTH = 12;

/** Kamerasız demo: çözülmüş küpü sesle karıştırtır, sonra sesle çözdürür. Adres: `?demo`. */
export function runDemo(page: Page, solver: SolverClient): void {
  const demo = new Demo({
    say: page.say,
    solve: (facelets) => solver.solve(facelets),
    scramble: () => randomScramble(SCRAMBLE_LENGTH),
  });
  page.bind({
    tap: () => void demo.tap(),
    doubleTap: () => void demo.doubleTap(),
    longPress: () => void demo.longPress(),
  });
  page.caption.textContent = tr.idle;
}
```

`src/app/run-solve.ts`:

```ts
import type { FrameSource } from '../camera/source';
import type { SyntheticSource } from '../camera/synthetic';
import { trScan } from '../guide/phrases.tr';
import type { SolverClient } from '../solver/client';
import { Tones } from '../speech/tones';
import type { Page } from './page';
import { SolveApp } from './solve';
import { watch } from './watch';

// Yapay kullanıcı, söyleneni duyup küpü çevirene kadar bu kadar bekler.
const SYNTHETIC_DELAY_MS = 1500;

/** Çöz modu: kamerayla tara, sesle çöz. `synthetic` verilirse küpü yapay kullanıcı çevirir. */
export function runSolve(page: Page, solver: SolverClient, source: FrameSource, synthetic?: SyntheticSource): void {
  const tones = new Tones(() => new AudioContext());
  const app = new SolveApp({
    say: page.say,
    solve: (facelets) => solver.solve(facelets),
    ding: () => tones.ding(),
    tone: (score) => tones.align(score),
    now: () => performance.now(),
    captured: (faces) => {
      if (synthetic) setTimeout(() => synthetic.follow(faces), SYNTHETIC_DELAY_MS);
    },
  });

  let watching = false;
  /** Kamera ilk dokunuşta açılır; tarayıcılar kamera iznini ancak dokunuş içinde sorar. */
  const withCamera = (action: () => Promise<void>) => async () => {
    if (!watching) {
      try {
        await source.start();
      } catch {
        await page.say(trScan.noCamera);
        return;
      }
      watching = true;
      watch(source, page.view, (reading) => app.frame(reading));
    }
    await action();
  };

  page.bind({
    tap: () => void withCamera(() => app.tap())(),
    doubleTap: () => void withCamera(() => app.doubleTap())(),
    longPress: () => void app.longPress(),
    unlock: () => tones.unlock(),
  });
  page.caption.textContent = trScan.welcome;
}
```

`src/app/run-lab.ts`:

```ts
import type { FrameSource } from '../camera/source';
import { alignmentHint } from '../scan/alignment';
import { drawFrame } from '../ui/overlay';
import type { Frame } from '../vision/frame';
import type { Page } from './page';
import { watch } from './watch';

/**
 * Deney sayfası (taslak Faz 0). Adres: `?deney`. Konuşmaz; kameranın gördüğünü, bulunan ızgarayı
 * ve ölçümleri gösterir. S tuşu o anki görüntüyü fotoğraf seti için PNG olarak indirir.
 */
export function runLab(page: Page, source: FrameSource): void {
  let latest: Frame | undefined;
  let saved = 0;

  const save = () => {
    if (!latest) return;
    const canvas = document.createElement('canvas');
    drawFrame(canvas, latest);
    const link = document.createElement('a');
    link.download = `kup-${String(++saved).padStart(3, '0')}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  const begin = async () => {
    try {
      await source.start();
    } catch (error) {
      page.caption.textContent = String(error);
      return;
    }
    watch(source, page.view, (reading, frame) => {
      latest = frame;
      const numbers = reading
        ? [reading.size.toFixed(2), `${reading.angle.toFixed(0)}°`, reading.brightness.toFixed(0), reading.glare.toFixed(2)]
        : [];
      page.caption.textContent = [alignmentHint(reading), ...numbers].join(' · ');
    });
  };

  let started = false;
  page.bind({
    tap: () => {},
    doubleTap: () => {},
    longPress: () => {},
    unlock: () => {
      if (started) return;
      started = true;
      void begin();
    },
  });
  window.addEventListener('keydown', (event) => {
    if (event.key.toLowerCase() === 's') save();
  });
  page.caption.textContent = '?deney';
}
```

- [x] **Step 5: `src/app/main.ts` dosyasının tamamını değiştir**

Eski içerik (demo bağlantısı) `run-demo.ts` ve `page.ts` dosyalarına taşındı.

`src/app/main.ts`:

```ts
import { CameraSource } from '../camera/camera';
import { SyntheticSource } from '../camera/synthetic';
import { SOLVED } from '../cube/facelets';
import { applyMoves } from '../cube/moves';
import { randomScramble } from '../cube/scramble';
import { createSolverClient, type SolveResponse } from '../solver/client';
import { createPage } from './page';
import { runDemo } from './run-demo';
import { runLab } from './run-lab';
import { runSolve } from './run-solve';
import './style.css';

// Adres kipleri: (yok) kamerayla çöz · ?demo kamerasız demo · ?deney deney sayfası
// ?yapay kamera yerine yapay küp (kamerasız ve küpsüz deneme için; ?deney ile birlikte de olur)
const params = new URLSearchParams(window.location.search);
const page = createPage();

const worker = new Worker(new URL('../solver/solver.worker.ts', import.meta.url), { type: 'module' });
const solver = createSolverClient((request) => worker.postMessage(request));
worker.onmessage = (event: MessageEvent<SolveResponse>) => solver.receive(event.data);

const synthetic = params.has('yapay') ? new SyntheticSource(applyMoves(SOLVED, randomScramble(20))) : undefined;
const source = synthetic ?? new CameraSource();

if (params.has('demo')) runDemo(page, solver);
else if (params.has('deney')) runLab(page, source);
else runSolve(page, solver, source, synthetic);
```

- [x] **Step 6: `index.html` dosyasının tamamını değiştir**

Tek fark, düğmenin içine eklenen `#view` canvas'ıdır.

`index.html`:

```html
<!doctype html>
<html lang="tr">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <meta name="theme-color" content="#000000" />
    <title>Sesli Küp</title>
  </head>
  <body>
    <button id="surface" type="button" aria-label="Sesli Küp. Başlamak için dokun.">
      <canvas id="view" width="640" height="480" aria-hidden="true"></canvas>
      <span id="caption" aria-hidden="true"></span>
    </button>
    <script type="module" src="/src/app/main.ts"></script>
  </body>
</html>
```

- [x] **Step 7: Stili ekle**

Aşağıdaki bloğu olduğu gibi dosyanın sonuna ekle.

`src/app/style.css` dosyasının sonuna ekle:

```css
#surface {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 24px;
}

/* Eşlikçi görünümü: kameranın gördüğü ve bulunan ızgara. */
#view {
  max-width: 100%;
  max-height: 50vh;
  border: 2px solid var(--text);
  pointer-events: none;
}
```

- [x] **Step 8: Derleme**

Run: `npm run build`
Expected: tip hatası yok; `dist/assets/` içinde `index-*.js`, `index-*.css`, `solver.worker-*.js` ve `vision.worker-*.js` oluşur.

- [x] **Step 9: Tarayıcıda yapay kamerayla doğrula**

Sunucuyu başlat (`npm run dev`) ve sırayla denetle:

1. `http://localhost:5173/?yapay` adresini aç. Ekranda "Merhaba! Birlikte küp çözeceğiz. Başlamak için ekrana bir kez dokun." yazar. Konsolda hata yoktur.
2. `R` tuşuna bas. Yazı "Cihazı sabit bir yere koy." ile başlar ve "Küpün bir yüzünü kameraya göster." ile biter. Üstteki görünümde bir küp yüzü, üzerinde beyaz ızgara ve dokuz renk noktası görünür.
3. Bekle. Yaklaşık 15 saniye içinde yazı sırayla üç kez "Küpü topaç gibi sağa çevir. Yeni yüz kameraya baksın.", sonra "Şimdi küpü öne doğru yatır. Üst yüz kameraya baksın.", sonra "Küpü ters yöne iki kez yatır. Alt yüz kameraya baksın." olur; görünümdeki yüz her seferinde değişir.
4. Sonunda yazı "Harika, küpü tanıdım. Küpü öne doğru bir kez yatır. Hazır olunca ekrana iki kez dokun." olur. Bu, iki worker'ın da (görüntü ve çözücü) tarayıcıda çalıştığını gösterir.
5. Boşluk tuşuna bas. Yazı "N hamlede çözeceğiz." ile başlar; N en çok 22'dir.
6. `N` tuşuna bas. Yazı "Hamle 1. Toplam N hamle." ile başlar.
7. Çözüm bitene kadar boşluk tuşuna bas. Sonunda "Başardın! Küp çözüldü. Yeniden oynamak için ekrana dokun." yazar.
8. `http://localhost:5173/?deney&yapay` adresini aç, `R` tuşuna bas. Yazı `ok · 0.50 · 0° · …` biçiminde ölçümleri gösterir. `S` tuşu `kup-001.png` dosyasını indirir.
9. `http://localhost:5173/?demo` adresini aç, boşluk tuşuna bas. Plan 1'deki demo "Çözülmüş bir küp al." ile başlar.
10. Hiçbir adımda konsolda hata yoktur.

Adım 4'e gelinmiyorsa konsoldaki worker hatasını oku. Plan 1'de çözücü worker'ı böyle bir hata vermişti; nedeni ve düzeltmesi o planın Task 12 notundadır.

- [x] **Step 10: Commit**

```bash
git add src/camera/camera.ts src/ui/overlay.ts src/app index.html
git commit -m "feat: kameralı Çöz modu sayfası ve deney sayfası"
```

- [ ] **Step 11: Gerçek kamera ve gerçek küple deney (insan yapar)**

Bu adımı bir ajan yapamaz; kullanıcı yapar ve sonucu bildirir. Taslaktaki Faz 0 deneyleri bunlardır ve görüntü işlemenin gerçek dünyada çalışıp çalışmadığını ilk kez burada görürüz.

1. `/?deney` adresini aç, ekrana dokun, kamera iznini ver. Küpün bir yüzünü kameraya göster. Görünümde ızgara dokuz karenin üstüne oturuyor ve noktalar karelerin rengini taşıyor mu? Yazıdaki ilk sözcük `ok` oluyor mu?
2. Üç yerleşimi dene: dik yaslanmış telefon, dizüstü kamerası, masada yatan telefon. Hangisinde ızgara en kolay bulunuyor? En kolayı varsayılan yerleşim olacak.
3. Üç ışıkta dene: gün ışığı, tavan lambası, loş oda. Izgaranın bulunmadığı veya renklerin kaydığı durumları not et.
4. Izgara hiç bulunmuyorsa `src/profile/standard.ts` içindeki `edgeThreshold` değerini düşür (örneğin 16); çok fazla sahte kare bulunuyorsa yükselt (örneğin 32). Kabartmalı ön örnek küpte `blurRadius` değerini 2 veya 3 yap. Her değişiklikten sonra `npm test` yine geçmelidir.
5. Zor durumlarda `S` tuşuyla görüntü kaydet ve `photos/` klasöründe sakla. Bu görüntüler sonraki plandaki otomatik ölçümün fotoğraf seti olacak.
6. Kırmızı ile turuncunun, beyaz ile sarının noktaları gözle ayırt edilebiliyor mu?

- [ ] **Step 12: Baştan sona sesli deneme (insan yapar)**

1. `/` adresini hoparlörü açık bir cihazda aç. Küpü karıştır. Ekrana dokun ve söylenenleri izle.
2. Altı yüz taranabiliyor mu? Her yüzden sonra onay sesi duyuluyor mu? Hizalama tonu küp ortaya geldikçe inceliyor mu?
3. "Biraz sola" denince küpü kendi soluna götürmek tonu inceltiyor mu? İnceltmiyorsa kamera görüntüsü aynalı geliyordur; cihazı ve tarayıcıyı not et.
4. "Harika, küpü tanıdım." deniyor mu, yoksa "Bir daha bakalım." mı? Kaç denemede tanıdı?
5. Küpü öne yatır, çift dokun ve hamleleri yap. **Sonunda küp çözülmüş olmalı.**
6. Aynı denemeyi gözlerin kapalı yap. Takıldığın cümleleri ve anları not et. Cümleler yalnızca `src/guide/phrases.tr.ts` içinde düzeltilir.

---

## Taslak karşılığı

| Taslak bölümü | Bu planda | Nerede |
|---|---|---|
| 6.1 Karşılama, ilk dokunuşta ses ve kamera | Var | Task 7, 12 |
| 6.3 Altı yüz sırası ve cümleleri | Var | Task 7 |
| 6.3 Hizalama ölçümleri ve yönlendirme | Var | Task 4, 5 |
| 6.3 İki saniyede bir söz, sıcak-soğuk tonu | Var | Task 7, 9 |
| 6.3 Yarım saniyede kendiliğinden kayıt | Var | Task 6 |
| 6.3 "Bu yüzü okumuştum" | Var | Task 6, 7 |
| 6.4 Doğrulama ve yeniden tarama | Var; şüpheli yüz yerine bütün tarama yinelenir | Task 3, 11 |
| 6.5 Hamle hamle sesli rehber, ilerleme, dokunma denetimleri | Var | Task 8, 11 |
| 7.1 `vision` ve `camera` modülleri, görüntü worker'ı | Var; OpenCV.js yerine kendi kodumuz | Task 4, 10, 12 |
| 7.2 Görüntü işleme hattı | Var | Task 4 |
| 7.2 Ayna tuzağının tek yerde çözülmesi | Var | Task 5 |
| 7.3 Toplu renk sınıflandırma, eşit sayı kısıtı | Var | Task 2 |
| 7.3 Geçerlilik denetimi ve yön düzeltme | Var; arama iki yerleşimi de kapsar | Task 3 |
| 7.4 Tutuş yönü | Kısmen: taramadan sonraki tutuş hesaplanır | Task 3 |
| 7.7 Onay sesi ve hizalama tonu | Var | Task 9 |
| 7.8 Küp profili yapısı | Kısmen: görüntü ayarları profilde; doku alanları Plan 4'te | Task 4 |
| 9 Eşlikçi görünümü | Kısmen: görüntü, ızgara, renkler, cümle. Küp açılımı yok | Task 12 |
| 10 Uçtan uca test (kamera yerine kayıtlı görüntü) | Var; yapay görüntüyle | Task 11 |
| 11 Faz 0 deneyleri | Deney sayfası var; deneyleri insan yapar | Task 12 |
| 6.2 Mod seçimi, alıştırma | Yok | Plan 5 |
| 6.5 Hamle denetimi, 7.6 toparlanma | Yok | Plan 3 |
| 6.6 Kutlamanın kamerayla doğrulanması, zafer melodisi | Yok | Plan 3 |
| 10 Fotoğraf setiyle otomatik ölçüm | Yok; fotoğraflar bu planda toplanır | Plan 3 |

## Bilinen sınırlar

- **Görüntü işleme gerçek fotoğrafla sınanmadı.** Yapay görüntüler temizdir; gerçek dünyada el, arka plan, gölge ve kamera gürültüsü vardır. Ayarlar Task 12, Adım 11'de çıkar. Yetersiz kalırsa `readFace` işlevinin içi değişir, dışı değişmez.
- **Boşluksuz (stickersız) küpte aynı renkli komşu kareler birleşir.** Kareler arasında koyu boşluk olan küp varsayılır. Birleşen kareler kare sayılmaz; ızgara diğer karelerden tamamlanır, ama çözülmeye yakın boşluksuz küpte yeterli kare kalmayabilir.
- **Bir sırası tümüyle örtülen yüz okunmaz.** Kullanıcı küpü yanlarından tutmalıdır; kurulum cümlesi bunu söyler.
- **Çözüm sırasında tutuş izlenmez.** Küp, kullanıcının taramadan sonraki tutuşuna göre kurulur; sonrasında kullanıcı küpü elinde döndürürse uygulama fark etmez (Plan 3).
- **Taramadan sonraki geri yatırma görülmez.** Uygulama, kullanıcının "öne doğru yatır" sözünü beşinci yüzden önce nasıl anladıysa yine öyle anlayacağını varsayar.
- **Tarama sırasında küp yan yatarsa** dört yan yüz yerine üst veya alt yüz araya girer; küp kurulamaz ve tarama baştan istenir.
- **Parlama ölçüsü kabadır.** Tümüyle parlayan bir kare beyaz sayılır. Eşikler gerçek ışıkta ayarlanmalıdır.
- **Kamera izni penceresi görseldir.** İlk kurulumda yardım gerekebilir (taslak bölüm 8).
- **Ekran okuyucu açıkken çift dokunuş** ve **iOS'ta ilk ses** Plan 1'deki gibi gerçek cihazda sınanmadı.
