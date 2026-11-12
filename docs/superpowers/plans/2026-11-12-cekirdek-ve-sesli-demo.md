# Sesli Küp — Çekirdek ve Sesli Çözüm Demosu Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Küp mantığını, çözücüyü ve Türkçe hamle dilini kurmak; kamerasız çalışan, çözülmüş bir küpü sesle karıştırtıp sesle geri çözdüren bir demo sayfası çıkarmak.

**Architecture:** Sunucusuz tek sayfalık web uygulaması. Küp mantığı (`cube`) bağımlılıksız saf işlevlerdir; çözücü (`solver`) hazır iki aşamalı algoritmayı sarar ve tarayıcıda bir Web Worker içinde çalışır; hamle dili (`guide`) hamleleri beden yönüne göre Türkçe cümleye çevirir; konuşma (`speech`) ve dokunma (`ui`) tarayıcı API'lerini ince bir katmanla sarar; `app` bunları bir durum makinesiyle bağlar.

**Tech Stack:** TypeScript 7, Vite 8, Vitest 5, `cubejs` 1.3.2 (MIT, iki aşamalı çözücü), Web Speech API, Web Worker. Node 24, npm 11.

**Spec:** `docs/superpowers/specs/2026-11-12-sesli-rubik-kup-design.md`

## Kapsam

Bu plan, taslaktaki Alt proje 1'in (Çekirdek ve Çöz modu) **ilk dilimidir**: Faz 1'in tamamı ve Faz 3'ün kamera gerektirmeyen kısmı. Sonunda elde gerçek bir küple denenebilen, baştan sona sesli bir demo olur.

Bu planda **yok**, sonraki planlarda var:

| Sonraki plan | İçerik | Taslaktaki yeri |
|---|---|---|
| Plan 2: Kamera ve tarama | Görüntü denemesi, ızgara bulma, renk sınıflandırma, sesli hizalama, yön düzeltme | Faz 0, Faz 2 |
| Plan 3: Kamera doğrulama | Hamle denetimi, tutuş yönü, üç basamaklı toparlanma | Faz 4 |
| Plan 4: Dokulu küp | Küp profili, doku cümleleri | Faz 5 |
| Plan 5–6: Öğren modu | Ders motoru, katman katman çözücü, dersler | Faz 6–7 |

**Sıra notu:** Taslak, risk kırıcı görüntü denemesini (Faz 0) en başa koyar. Bu plan çekirdeği öne aldı, çünkü çekirdek her şeyin temelidir ve kamerasız, küpsüz, tümüyle testle doğrulanabilir. Görüntü denemesi Plan 2'nin ilk işidir ve gerçek küp ile gerçek kamera gerektirir.

**Bu plandaki bütün kod, yazılmadan önce geçici bir klasörde çalıştırılıp doğrulandı:** 78 test geçti, tip denetimi ve derleme temiz, 1000 rastgele karışıklık çözüldü. Doğrulanmayan tek şey tarayıcıdaki canlı davranıştır (ses, dokunma, worker); Task 12 bunu elle sınar.

## Global Constraints

- Uygulamanın söylediği her şey Türkçedir ve yalnızca `src/guide/phrases.tr.ts` dosyasında durur. Başka hiçbir dosyada kullanıcıya söylenen metin yazılmaz.
- Hamle cümlelerinde renk adı, doku adı, "saat yönü", "algoritma" veya harf gösterimi ("R hamlesi") geçmez. Hamleler beden yönüyle söylenir.
- Bir cümlede tek iş; cümle en çok on iki sözcük.
- Kullanıcıya söylenen metinde "yanlış", "olmadı", "hata" sözcükleri geçmez.
- Sunucu yok; tüm işlem cihazda yapılır. Ağ isteği atan kod eklenmez.
- `src/cube/` içindeki kod başka hiçbir modüle ve hiçbir pakete bağlı değildir (testler hariç).
- Renk değerleri ve görüntü ayarları koda gömülmez. Bu planda renk yoktur; kareler yüz harfleriyle (`U R F D L B`) gösterilir.
- Çözüm en çok 22 hamledir.
- TypeScript `strict` ve `noUncheckedIndexedAccess` açıktır; `any` kullanılmaz.
- Klavye ve dokunma eşlemesi: tek dokunuş veya `R` = tekrar söyle; çift dokunuş, boşluk veya Enter = sıradaki hamle; uzun basış veya `N` = neredeyim.
- Her commit iletisi şu satırla biter: `Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>`
- Komutlar proje kökünde (`RUBİKKÜP` klasörü) çalıştırılır.

## Dosya yapısı

```
package.json                  betikler ve bağımlılıklar
tsconfig.json                 TypeScript ayarları
vite.config.ts                Vite ve Vitest ayarları
index.html                    tek sayfa: tam ekran dokunma alanı
src/
  types/cubejs.d.ts           cubejs paketinin tip bildirimi
  testing/seeded-random.ts    testler için tekrarlanabilir rastgele sayı
  cube/
    facelets.ts               54 karelik küp gösterimi, yüz adları
    moves.ts                  hamle tipi, hamle uygulama, gösterim çevirisi
    validate.ts               küp gerçekten var olabilir mi denetimi
    scramble.ts               rastgele karıştırma dizisi
  solver/
    solve.ts                  cubejs sarmalayıcısı: küp durumu → hamle listesi
    client.ts                 worker ile söz (Promise) tabanlı konuşma
    solver.worker.ts          çözücüyü arka planda çalıştıran worker
  guide/
    phrases.tr.ts             bütün Türkçe cümleler
    phrase.ts                 hamle → cümle
    session.ts                bir hamle dizisinde ilerleme
  speech/
    speaker.ts                tarayıcı konuşma motoru sarmalayıcısı
  ui/
    gestures.ts               tek dokunuş / çift dokunuş / uzun basış ayırıcı
  app/
    demo.ts                   demo durum makinesi
    main.ts                   sayfayı parçalara bağlar
    style.css                 yüksek karşıtlıklı tam ekran görünüm
```

Her kaynak dosyanın testi yanında durur (`moves.ts` → `moves.test.ts`). `solver.worker.ts`, `main.ts` ve `style.css` birim testsizdir; Task 12'de tarayıcıda sınanır.

**Küp gösterimi (bütün görevler bunu kullanır):** Küp 54 karakterlik bir metindir. Yüz sırası `U R F D L B` (üst, sağ, ön, alt, sol, arka); her yüz satır satır dokuz karedir. Karakter, o karenin hangi yüzün rengini taşıdığını söyler. Çözülmüş küp: `UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB`. Kare numaraları açılımda şöyle dizilir:

```
             U1 U2 U3
             U4 U5 U6
             U7 U8 U9
L1 L2 L3     F1 F2 F3     R1 R2 R3     B1 B2 B3
L4 L5 L6     F4 F5 F6     R4 R5 R6     B4 B5 B6
L7 L8 L9     F7 F8 F9     R7 R8 R9     B7 B8 B9
             D1 D2 D3
             D4 D5 D6
             D7 D8 D9
```

`F` kullanıcıya bakan yüzdür, `B` kameraya bakan yüzdür.

---

### Task 1: Proje iskeleti ve küp gösterimi

**Files:**
- Create: `.gitignore`, `package.json`, `tsconfig.json`, `vite.config.ts`
- Create: `src/cube/facelets.ts`
- Test: `src/cube/facelets.test.ts`

**Interfaces:**
- Consumes: yok
- Produces:
  - `FACES: readonly ['U', 'R', 'F', 'D', 'L', 'B']`
  - `type Face = 'U' | 'R' | 'F' | 'D' | 'L' | 'B'`
  - `type Facelets = string`
  - `SOLVED: Facelets`
  - `isFace(value: string): value is Face`
  - npm betikleri: `npm test`, `npm run test:slow`, `npm run typecheck`, `npm run build`, `npm run dev`

- [x] **Step 1: Git deposunu başlat ve `.gitignore` yaz**

Run: `git init`

`.gitignore`:

```
node_modules/
dist/
```

- [x] **Step 2: `package.json` yaz**

```json
{
  "name": "sesli-kup",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc --noEmit && vite build",
    "preview": "vite preview",
    "typecheck": "tsc --noEmit",
    "test": "vitest run",
    "test:slow": "vitest run src/solver/solve.test.ts"
  },
  "dependencies": {
    "cubejs": "^1.3.2"
  },
  "devDependencies": {
    "@types/node": "^26.6.6",
    "typescript": "^7.0.2",
    "vite": "^8.3.8",
    "vitest": "^5.1.0"
  }
}
```

- [x] **Step 3: Bağımlılıkları kur**

Run: `npm install`
Expected: hata yok; `node_modules/` ve `package-lock.json` oluşur.

- [x] **Step 4: `tsconfig.json` ve `vite.config.ts` yaz**

`tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "noEmit": true,
    "skipLibCheck": true,
    "types": ["vite/client", "node"]
  },
  "include": ["src", "vite.config.ts"]
}
```

`vite.config.ts`:

```ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: './',
  optimizeDeps: { include: ['cubejs'] },
  worker: { format: 'es' },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
```

- [x] **Step 5: Başarısız testi yaz**

`src/cube/facelets.test.ts`:

```ts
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
```

- [x] **Step 6: Testin başarısız olduğunu gör**

Run: `npx vitest run src/cube/facelets.test.ts`
Expected: FAIL — `./facelets` modülü bulunamaz.

- [x] **Step 7: `src/cube/facelets.ts` yaz**

```ts
export const FACES = ['U', 'R', 'F', 'D', 'L', 'B'] as const;
export type Face = (typeof FACES)[number];

/** 54 karakter, yüz sırası U R F D L B, her yüz satır satır 9 kare. */
export type Facelets = string;

export const SOLVED: Facelets = FACES.map((face) => face.repeat(9)).join('');

export function isFace(value: string): value is Face {
  return (FACES as readonly string[]).includes(value);
}
```

- [x] **Step 8: Testin geçtiğini gör**

Run: `npx vitest run src/cube/facelets.test.ts`
Expected: PASS — 3 test.

- [x] **Step 9: Tip denetimi**

Run: `npm run typecheck`
Expected: çıktı yok, çıkış kodu 0.

- [x] **Step 10: Commit**

```bash
git add .gitignore package.json package-lock.json tsconfig.json vite.config.ts src docs
git commit -m "chore: proje iskeleti ve küp gösterimi"
```

---

### Task 2: Hamleler

Hamle permütasyonları elle yazılmaz; her karenin 3B konumundan ve baktığı yönden hesaplanır. Doğruluk iki yolla sınanır: bilinen küp gerçekleri (dört çeyrek tur = başa dönüş) ve `cubejs` ile birebir karşılaştırma.

**Files:**
- Create: `src/types/cubejs.d.ts`, `src/cube/moves.ts`
- Test: `src/cube/moves.test.ts`

**Interfaces:**
- Consumes: `FACES`, `isFace`, `Face`, `Facelets`, `SOLVED` (`src/cube/facelets.ts`)
- Produces:
  - `type Turns = 1 | 2 | 3` (1 = saat yönünde çeyrek tur, 2 = yarım tur, 3 = ters yönde çeyrek tur)
  - `interface Move { face: Face; turns: Turns }`
  - `applyMove(facelets: Facelets, move: Move): Facelets`
  - `applyMoves(facelets: Facelets, moves: readonly Move[]): Facelets`
  - `parseMoves(text: string): Move[]` — `"R U' F2"` biçimini okur; bilinmeyen hamlede `Error('unknown move: <hamle>')` fırlatır
  - `formatMoves(moves: readonly Move[]): string`
  - `invertMoves(moves: readonly Move[]): Move[]`
  - `cubejs` modülünün tip bildirimi (varsayılan dışa aktarım `Cube` sınıfı)

- [x] **Step 1: `cubejs` tip bildirimini yaz**

`cubejs` paketi tip bildirimi içermez. `src/types/cubejs.d.ts`:

```ts
declare module 'cubejs' {
  export default class Cube {
    constructor(state?: unknown);
    static fromString(facelets: string): Cube;
    static initSolver(): void;
    move(algorithm: string): this;
    asString(): string;
    solve(maxDepth?: number): string;
  }
}
```

- [x] **Step 2: Başarısız testi yaz**

`src/cube/moves.test.ts`:

```ts
import Cube from 'cubejs';
import { describe, expect, it } from 'vitest';
import { FACES, SOLVED } from './facelets';
import { applyMove, applyMoves, formatMoves, invertMoves, parseMoves } from './moves';

describe('parseMoves / formatMoves', () => {
  it('gösterimi hamle listesine çevirir', () => {
    expect(parseMoves("R U' F2")).toEqual([
      { face: 'R', turns: 1 },
      { face: 'U', turns: 3 },
      { face: 'F', turns: 2 },
    ]);
  });

  it('boş metin için boş liste döner', () => {
    expect(parseMoves('  ')).toEqual([]);
  });

  it('bilinmeyen hamlede hata verir', () => {
    expect(() => parseMoves('R X')).toThrow('unknown move: X');
    expect(() => parseMoves('R3')).toThrow('unknown move: R3');
  });

  it('formatMoves, parseMoves işlemini geri alır', () => {
    expect(formatMoves(parseMoves("R U' F2 D L' B2"))).toBe("R U' F2 D L' B2");
  });
});

describe('applyMove', () => {
  it('U hamlesi ön yüzün üst sırasını sola taşır', () => {
    const after = applyMove(SOLVED, { face: 'U', turns: 1 });
    expect(after.slice(36, 39)).toBe('FFF'); // sol yüzün üst sırası
    expect(after.slice(18, 21)).toBe('RRR'); // ön yüzün üst sırası
  });

  it('her yüzde dört çeyrek tur küpü başa döndürür', () => {
    for (const face of FACES) {
      let state = SOLVED;
      for (let i = 0; i < 4; i++) state = applyMove(state, { face, turns: 1 });
      expect(state, face).toBe(SOLVED);
    }
  });

  it('yarım tur iki çeyrek tura eşittir', () => {
    const twice = applyMoves(SOLVED, parseMoves('R R'));
    expect(applyMove(SOLVED, { face: 'R', turns: 2 })).toBe(twice);
  });

  it("altı kez R U R' U' küpü başa döndürür", () => {
    const sequence = parseMoves("R U R' U'");
    let state = SOLVED;
    for (let i = 0; i < 6; i++) state = applyMoves(state, sequence);
    expect(state).toBe(SOLVED);
  });

  it('her tekil hamlede cubejs ile aynı sonucu verir', () => {
    for (const face of FACES) {
      for (const suffix of ['', '2', "'"]) {
        const text = `${face}${suffix}`;
        expect(applyMoves(SOLVED, parseMoves(text)), text).toBe(new Cube().move(text).asString());
      }
    }
  });

  it('uzun bir dizide cubejs ile aynı sonucu verir', () => {
    const text = "D2 B' R' B L' B U2 F D R2 L' U F2 B D' R U' L2 F' D";
    expect(applyMoves(SOLVED, parseMoves(text))).toBe(new Cube().move(text).asString());
  });
});

describe('invertMoves', () => {
  it('diziyi geri alır', () => {
    const moves = parseMoves("R U' F2 D L' B2");
    const scrambled = applyMoves(SOLVED, moves);
    expect(scrambled).not.toBe(SOLVED);
    expect(applyMoves(scrambled, invertMoves(moves))).toBe(SOLVED);
  });
});
```

- [x] **Step 3: Testin başarısız olduğunu gör**

Run: `npx vitest run src/cube/moves.test.ts`
Expected: FAIL — `./moves` modülü bulunamaz.

- [x] **Step 4: `src/cube/moves.ts` yaz**

```ts
import { FACES, isFace, type Face, type Facelets } from './facelets';

export type Turns = 1 | 2 | 3;

export interface Move {
  face: Face;
  /** 1 = saat yönünde çeyrek tur, 2 = yarım tur, 3 = saat yönünün tersine çeyrek tur. */
  turns: Turns;
}

type Vec = readonly [number, number, number];

interface Frame {
  normal: Vec;
  right: Vec;
  down: Vec;
}

// x sağa, y yukarı, z kullanıcıya doğru. "right" sütunun, "down" satırın arttığı yön.
const FRAMES: Record<Face, Frame> = {
  U: { normal: [0, 1, 0], right: [1, 0, 0], down: [0, 0, 1] },
  R: { normal: [1, 0, 0], right: [0, 0, -1], down: [0, -1, 0] },
  F: { normal: [0, 0, 1], right: [1, 0, 0], down: [0, -1, 0] },
  D: { normal: [0, -1, 0], right: [1, 0, 0], down: [0, 0, -1] },
  L: { normal: [-1, 0, 0], right: [0, 0, 1], down: [0, -1, 0] },
  B: { normal: [0, 0, -1], right: [-1, 0, 0], down: [0, -1, 0] },
};

interface Sticker {
  position: Vec;
  normal: Vec;
}

function addScaled(a: Vec, b: Vec, scale: number): Vec {
  return [a[0] + b[0] * scale, a[1] + b[1] * scale, a[2] + b[2] * scale];
}

function dot(a: Vec, b: Vec): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function cross(a: Vec, b: Vec): Vec {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

/** Eksenin ucundan bakınca saat yönünde 90 derece döndürür. */
function rotateClockwise(v: Vec, axis: Vec): Vec {
  const along = dot(axis, v);
  const c = cross(axis, v);
  return [axis[0] * along - c[0], axis[1] * along - c[1], axis[2] * along - c[2]];
}

function stickerKey(sticker: Sticker): string {
  return `${sticker.position.join(',')}|${sticker.normal.join(',')}`;
}

const STICKERS: Sticker[] = FACES.flatMap((face) => {
  const frame = FRAMES[face];
  return Array.from({ length: 9 }, (_, k) => {
    const row = Math.floor(k / 3);
    const col = k % 3;
    const position = addScaled(addScaled(frame.normal, frame.right, col - 1), frame.down, row - 1);
    return { position, normal: frame.normal };
  });
});

const INDEX_BY_KEY = new Map(STICKERS.map((sticker, index) => [stickerKey(sticker), index]));

/** permutation[hedef] = kaynak */
function buildQuarterTurn(face: Face): number[] {
  const axis = FRAMES[face].normal;
  const permutation = STICKERS.map((_, index) => index);
  STICKERS.forEach((sticker, source) => {
    if (dot(sticker.position, axis) !== 1) return;
    const moved: Sticker = {
      position: rotateClockwise(sticker.position, axis),
      normal: rotateClockwise(sticker.normal, axis),
    };
    const target = INDEX_BY_KEY.get(stickerKey(moved));
    if (target === undefined) throw new Error(`sticker not found: ${stickerKey(moved)}`);
    permutation[target] = source;
  });
  return permutation;
}

const QUARTER_TURNS = Object.fromEntries(
  FACES.map((face) => [face, buildQuarterTurn(face)]),
) as Record<Face, number[]>;

export function applyMove(facelets: Facelets, move: Move): Facelets {
  const permutation = QUARTER_TURNS[move.face];
  let current = facelets;
  for (let i = 0; i < move.turns; i++) {
    const before = current;
    current = permutation.map((source) => before[source]).join('');
  }
  return current;
}

export function applyMoves(facelets: Facelets, moves: readonly Move[]): Facelets {
  return moves.reduce(applyMove, facelets);
}

export function parseMoves(text: string): Move[] {
  return text
    .trim()
    .split(/\s+/)
    .filter((token) => token.length > 0)
    .map((token): Move => {
      const face = token[0] ?? '';
      const suffix = token.slice(1);
      if (!isFace(face)) throw new Error(`unknown move: ${token}`);
      if (suffix === '') return { face, turns: 1 };
      if (suffix === '2') return { face, turns: 2 };
      if (suffix === "'") return { face, turns: 3 };
      throw new Error(`unknown move: ${token}`);
    });
}

const SUFFIX: Record<Turns, string> = { 1: '', 2: '2', 3: "'" };

export function formatMoves(moves: readonly Move[]): string {
  return moves.map((move) => `${move.face}${SUFFIX[move.turns]}`).join(' ');
}

export function invertMoves(moves: readonly Move[]): Move[] {
  return [...moves].reverse().map((move) => ({ face: move.face, turns: (4 - move.turns) as Turns }));
}
```

- [x] **Step 5: Testin geçtiğini gör**

Run: `npx vitest run src/cube/moves.test.ts`
Expected: PASS — 11 test.

- [x] **Step 6: Tip denetimi ve commit**

Run: `npm run typecheck`
Expected: çıktı yok.

```bash
git add src/types/cubejs.d.ts src/cube/moves.ts src/cube/moves.test.ts
git commit -m "feat: hamle uygulama ve gösterim çevirisi"
```

---

### Task 3: Küp doğrulayıcı

Okunan bir küp durumunun gerçekten var olabilecek bir küp olup olmadığını denetler (taslak bölüm 7.3). Tarama planı bunu yanlış okunan yüzleri yakalamak için kullanacak; çözücü de geçersiz küpü reddetmek için kullanır.

**Files:**
- Create: `src/cube/validate.ts`
- Test: `src/cube/validate.test.ts`

**Interfaces:**
- Consumes: `FACES`, `isFace`, `Face`, `Facelets`, `SOLVED` (`facelets.ts`); `applyMoves`, `parseMoves` (`moves.ts`, yalnızca testte)
- Produces:
  - `type ValidationReason = 'length' | 'symbols' | 'counts' | 'centers' | 'corner-piece' | 'edge-piece' | 'duplicate-piece' | 'corner-twist' | 'edge-flip' | 'parity'`
  - `type ValidationResult = { ok: true } | { ok: false; reason: ValidationReason }`
  - `validateCube(facelets: Facelets): ValidationResult`

Denetim sırası ve anlamı:

| Neden | Anlamı |
|---|---|
| `length` | Metin 54 karakter değil |
| `symbols` | `U R F D L B` dışında karakter var |
| `counts` | Bir renkten dokuzdan farklı sayıda kare var |
| `centers` | Bir yüzün merkezi kendi harfini taşımıyor |
| `corner-piece` | Küpte bulunmayan bir köşe parçası |
| `edge-piece` | Küpte bulunmayan bir kenar parçası |
| `duplicate-piece` | Aynı parça iki kez geçiyor |
| `corner-twist` | Köşe dönmelerinin toplamı 3'e bölünmüyor |
| `edge-flip` | Kenar çevrilmelerinin toplamı 2'ye bölünmüyor |
| `parity` | Köşe ve kenar yer değişimlerinin tekliği-çiftliği farklı |

- [x] **Step 1: Başarısız testi yaz**

`src/cube/validate.test.ts`:

```ts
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
```

- [x] **Step 2: Testin başarısız olduğunu gör**

Run: `npx vitest run src/cube/validate.test.ts`
Expected: FAIL — `./validate` modülü bulunamaz.

- [x] **Step 3: `src/cube/validate.ts` yaz**

```ts
import { FACES, isFace, type Face, type Facelets } from './facelets';

export type ValidationReason =
  | 'length'
  | 'symbols'
  | 'counts'
  | 'centers'
  | 'corner-piece'
  | 'edge-piece'
  | 'duplicate-piece'
  | 'corner-twist'
  | 'edge-flip'
  | 'parity';

export type ValidationResult = { ok: true } | { ok: false; reason: ValidationReason };

/** Yüz harfi ve 1–9 arası kare numarasından dizideki sırayı verir. */
function at(face: Face, number: number): number {
  return FACES.indexOf(face) * 9 + number - 1;
}

// Her köşe yuvasının üç karesi: önce U/D karesi, sonra saat yönünde diğer ikisi.
const CORNER_SLOTS: readonly (readonly [number, number, number])[] = [
  [at('U', 9), at('R', 1), at('F', 3)],
  [at('U', 7), at('F', 1), at('L', 3)],
  [at('U', 1), at('L', 1), at('B', 3)],
  [at('U', 3), at('B', 1), at('R', 3)],
  [at('D', 3), at('F', 9), at('R', 7)],
  [at('D', 1), at('L', 9), at('F', 7)],
  [at('D', 7), at('B', 9), at('L', 7)],
  [at('D', 9), at('R', 9), at('B', 7)],
];

const CORNER_PIECES: readonly string[] = ['URF', 'UFL', 'ULB', 'UBR', 'DFR', 'DLF', 'DBL', 'DRB'];

const EDGE_SLOTS: readonly (readonly [number, number])[] = [
  [at('U', 6), at('R', 2)],
  [at('U', 8), at('F', 2)],
  [at('U', 4), at('L', 2)],
  [at('U', 2), at('B', 2)],
  [at('D', 6), at('R', 8)],
  [at('D', 2), at('F', 8)],
  [at('D', 4), at('L', 8)],
  [at('D', 8), at('B', 8)],
  [at('F', 6), at('R', 4)],
  [at('F', 4), at('L', 6)],
  [at('B', 6), at('L', 4)],
  [at('B', 4), at('R', 6)],
];

const EDGE_PIECES: readonly string[] = [
  'UR', 'UF', 'UL', 'UB', 'DR', 'DF', 'DL', 'DB', 'FR', 'FL', 'BL', 'BR',
];

function isOddPermutation(permutation: readonly number[]): boolean {
  let inversions = 0;
  for (let i = 0; i < permutation.length; i++) {
    for (let j = i + 1; j < permutation.length; j++) {
      if ((permutation[i] ?? 0) > (permutation[j] ?? 0)) inversions++;
    }
  }
  return inversions % 2 === 1;
}

function fail(reason: ValidationReason): ValidationResult {
  return { ok: false, reason };
}

export function validateCube(facelets: Facelets): ValidationResult {
  if (facelets.length !== 54) return fail('length');
  if (![...facelets].every(isFace)) return fail('symbols');
  for (const face of FACES) {
    if ([...facelets].filter((c) => c === face).length !== 9) return fail('counts');
  }
  for (const face of FACES) {
    if (facelets[at(face, 5)] !== face) return fail('centers');
  }

  const cornerPermutation: number[] = [];
  let twist = 0;
  for (const slot of CORNER_SLOTS) {
    const colors = slot.map((index) => facelets[index] ?? '');
    const orientation = colors.findIndex((c) => c === 'U' || c === 'D');
    if (orientation === -1) return fail('corner-piece');
    const name = [0, 1, 2].map((k) => colors[(orientation + k) % 3]).join('');
    const piece = CORNER_PIECES.indexOf(name);
    if (piece === -1) return fail('corner-piece');
    cornerPermutation.push(piece);
    twist += orientation;
  }
  if (new Set(cornerPermutation).size !== 8) return fail('duplicate-piece');

  const edgePermutation: number[] = [];
  let flip = 0;
  for (const slot of EDGE_SLOTS) {
    const name = slot.map((index) => facelets[index] ?? '').join('');
    const straight = EDGE_PIECES.indexOf(name);
    const flipped = EDGE_PIECES.indexOf(`${name[1] ?? ''}${name[0] ?? ''}`);
    if (straight === -1 && flipped === -1) return fail('edge-piece');
    edgePermutation.push(straight !== -1 ? straight : flipped);
    if (straight === -1) flip++;
  }
  if (new Set(edgePermutation).size !== 12) return fail('duplicate-piece');

  if (twist % 3 !== 0) return fail('corner-twist');
  if (flip % 2 !== 0) return fail('edge-flip');
  if (isOddPermutation(cornerPermutation) !== isOddPermutation(edgePermutation)) return fail('parity');
  return { ok: true };
}
```

- [x] **Step 4: Testin geçtiğini gör**

Run: `npx vitest run src/cube/validate.test.ts`
Expected: PASS — 11 test.

- [x] **Step 5: Tip denetimi ve commit**

Run: `npm run typecheck`
Expected: çıktı yok.

```bash
git add src/cube/validate.ts src/cube/validate.test.ts
git commit -m "feat: küp geçerlilik denetimi"
```

---

### Task 4: Karıştırma üreteci

**Files:**
- Create: `src/testing/seeded-random.ts`, `src/cube/scramble.ts`
- Test: `src/cube/scramble.test.ts`

**Interfaces:**
- Consumes: `FACES`, `Face` (`facelets.ts`); `Move`, `Turns` (`moves.ts`)
- Produces:
  - `randomScramble(length: number, random?: () => number): Move[]` — `random` verilmezse `Math.random` kullanılır
  - `seededRandom(seed: number): () => number` — yalnızca testlerde kullanılır

- [x] **Step 1: Test yardımcısını yaz**

`src/testing/seeded-random.ts`:

```ts
/** Tekrarlanabilir sözde rastgele sayı üreteci (mulberry32). Yalnızca testlerde kullanılır. */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
```

- [x] **Step 2: Başarısız testi yaz**

`src/cube/scramble.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { seededRandom } from '../testing/seeded-random';
import { randomScramble } from './scramble';

describe('randomScramble', () => {
  it('istenen uzunlukta dizi üretir', () => {
    expect(randomScramble(20, seededRandom(1))).toHaveLength(20);
    expect(randomScramble(0, seededRandom(1))).toEqual([]);
  });

  it('aynı tohumla aynı diziyi üretir', () => {
    expect(randomScramble(20, seededRandom(7))).toEqual(randomScramble(20, seededRandom(7)));
  });

  it('aynı yüzü art arda çevirmez', () => {
    const moves = randomScramble(500, seededRandom(3));
    for (let i = 1; i < moves.length; i++) {
      expect(moves[i]?.face).not.toBe(moves[i - 1]?.face);
    }
  });

  it('karşı yüzden sonra ilk yüze geri dönmez', () => {
    const opposite: Record<string, string> = { U: 'D', D: 'U', R: 'L', L: 'R', F: 'B', B: 'F' };
    const moves = randomScramble(500, seededRandom(5));
    for (let i = 2; i < moves.length; i++) {
      const a = moves[i - 2]?.face ?? '';
      const b = moves[i - 1]?.face ?? '';
      const c = moves[i]?.face ?? '';
      expect(a === c && opposite[a] === b, `${a} ${b} ${c}`).toBe(false);
    }
  });
});
```

- [x] **Step 3: Testin başarısız olduğunu gör**

Run: `npx vitest run src/cube/scramble.test.ts`
Expected: FAIL — `./scramble` modülü bulunamaz.

- [x] **Step 4: `src/cube/scramble.ts` yaz**

```ts
import { FACES, type Face } from './facelets';
import type { Move, Turns } from './moves';

const OPPOSITE: Record<Face, Face> = { U: 'D', D: 'U', R: 'L', L: 'R', F: 'B', B: 'F' };

/**
 * Rastgele karıştırma dizisi üretir. Aynı yüz art arda gelmez;
 * karşılıklı iki yüzden sonra ilk yüze geri dönülmez (R L R gibi).
 */
export function randomScramble(length: number, random: () => number = Math.random): Move[] {
  const moves: Move[] = [];
  while (moves.length < length) {
    const face = FACES[Math.floor(random() * FACES.length)] ?? 'U';
    const last = moves[moves.length - 1];
    const beforeLast = moves[moves.length - 2];
    if (last?.face === face) continue;
    if (last?.face === OPPOSITE[face] && beforeLast?.face === face) continue;
    const turns = (Math.floor(random() * 3) + 1) as Turns;
    moves.push({ face, turns });
  }
  return moves;
}
```

- [x] **Step 5: Testin geçtiğini gör**

Run: `npx vitest run src/cube/scramble.test.ts`
Expected: PASS — 4 test.

- [x] **Step 6: Tip denetimi ve commit**

Run: `npm run typecheck`
Expected: çıktı yok.

```bash
git add src/testing/seeded-random.ts src/cube/scramble.ts src/cube/scramble.test.ts
git commit -m "feat: rastgele karıştırma üreteci"
```

---

### Task 5: Çözücü

`cubejs` paketinin iki aşamalı çözücüsünü sarar. Tabloların ilk hazırlanması birkaç saniye sürer; bu yüzden tarayıcıda worker içinde çalışacak (Task 10). Bu görev yalnızca saf sarmalayıcıyı yazar.

**Files:**
- Create: `src/solver/solve.ts`
- Test: `src/solver/solve.test.ts`

**Interfaces:**
- Consumes: `SOLVED`, `Facelets` (`facelets.ts`); `parseMoves`, `applyMoves`, `Move` (`moves.ts`); `validateCube` (`validate.ts`); `randomScramble` (`scramble.ts`); `seededRandom` (`testing/seeded-random.ts`); `Cube` (`cubejs`)
- Produces:
  - `initSolver(): void` — tabloları hazırlar; ikinci çağrı hiçbir şey yapmaz
  - `solve(facelets: Facelets): Move[]` — çözülmüş küpte `[]` döner; geçersiz küpte `Error('invalid cube: <neden>')` fırlatır

- [x] **Step 1: Başarısız testi yaz**

`src/solver/solve.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { SOLVED } from '../cube/facelets';
import { applyMoves, parseMoves } from '../cube/moves';
import { randomScramble } from '../cube/scramble';
import { seededRandom } from '../testing/seeded-random';
import { solve } from './solve';

// `npm test` 50, `npm run test:slow` 1000 karışıklık dener.
// npm, çalışan betiğin adını npm_lifecycle_event değişkenine yazar.
const SCRAMBLE_COUNT = process.env.npm_lifecycle_event === 'test:slow' ? 1000 : 50;

describe('solve', () => {
  it('çözülmüş küp için boş liste döner', () => {
    expect(solve(SOLVED)).toEqual([]);
  });

  it('geçersiz küpte hata verir', () => {
    expect(() => solve(`R${SOLVED.slice(1)}`)).toThrow('invalid cube: counts');
  });

  it('tek hamlelik karışıklığı çözer', () => {
    const scrambled = applyMoves(SOLVED, parseMoves('R'));
    expect(applyMoves(scrambled, solve(scrambled))).toBe(SOLVED);
  });

  it(`rastgele ${SCRAMBLE_COUNT} karışıklığı en çok 22 hamlede çözer`, () => {
    const random = seededRandom(2026);
    for (let i = 0; i < SCRAMBLE_COUNT; i++) {
      const scrambled = applyMoves(SOLVED, randomScramble(25, random));
      const solution = solve(scrambled);
      expect(solution.length, `karışıklık ${i}`).toBeLessThanOrEqual(22);
      expect(applyMoves(scrambled, solution), `karışıklık ${i}`).toBe(SOLVED);
    }
  }, 300_000);
});
```

- [x] **Step 2: Testin başarısız olduğunu gör**

Run: `npx vitest run src/solver/solve.test.ts`
Expected: FAIL — `./solve` modülü bulunamaz.

- [x] **Step 3: `src/solver/solve.ts` yaz**

```ts
import Cube from 'cubejs';
import { SOLVED, type Facelets } from '../cube/facelets';
import { parseMoves, type Move } from '../cube/moves';
import { validateCube } from '../cube/validate';

let ready = false;

/** Çözücü tablolarını hazırlar. Birkaç saniye sürer; bir kez çalışır. */
export function initSolver(): void {
  if (ready) return;
  Cube.initSolver();
  ready = true;
}

export function solve(facelets: Facelets): Move[] {
  const validation = validateCube(facelets);
  if (!validation.ok) throw new Error(`invalid cube: ${validation.reason}`);
  if (facelets === SOLVED) return [];
  initSolver();
  return parseMoves(Cube.fromString(facelets).solve());
}
```

- [x] **Step 4: Testin geçtiğini gör**

Run: `npx vitest run src/solver/solve.test.ts`
Expected: PASS — 4 test, yaklaşık 5 saniye.

- [x] **Step 5: 1000 karışıklık testini çalıştır**

Run: `npm run test:slow`
Expected: PASS — 4 test, yaklaşık 1 dakika. Test adı "rastgele 1000 karışıklığı en çok 22 hamlede çözer" olmalı.

- [x] **Step 6: Tip denetimi ve commit**

Run: `npm run typecheck`
Expected: çıktı yok.

```bash
git add src/solver/solve.ts src/solver/solve.test.ts
git commit -m "feat: iki aşamalı çözücü sarmalayıcısı"
```

---

### Task 6: Hamle dili

Taslak bölüm 7.5'teki tablo. Dönüş yönü saat yönüyle değil, elin gittiği yönle söylenir. Çeyrek tur "bir tık", yarım tur "iki tık"tır.

**Files:**
- Create: `src/guide/phrases.tr.ts`, `src/guide/phrase.ts`
- Test: `src/guide/phrase.test.ts`

**Interfaces:**
- Consumes: `Face` (`facelets.ts`); `Move`, `parseMoves` (`moves.ts`)
- Produces:
  - `tr` — bütün cümleler. Alanlar: `layer`, `quarter`, `oneClick`, `half`, `hold`, `controls`, `scrambleIntro`, `solveIntro(total: number)`, `halfway`, `remaining(count: number)`, `whereAmI(step: number, total: number)`, `wait`, `done`, `idle`, `error`
  - `type Phrases = typeof tr`
  - `moveToPhrase(move: Move, phrases?: Phrases): string`

- [x] **Step 1: Başarısız testi yaz**

`src/guide/phrase.test.ts`:

```ts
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
    ['U', 'Üst katmanı sola çevir. Bir tık.'],
    ["U'", 'Üst katmanı sağa çevir. Bir tık.'],
    ['D', 'Alt katmanı sağa çevir. Bir tık.'],
    ["D'", 'Alt katmanı sola çevir. Bir tık.'],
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
```

- [x] **Step 2: Testin başarısız olduğunu gör**

Run: `npx vitest run src/guide/phrase.test.ts`
Expected: FAIL — `./phrase` modülü bulunamaz.

- [x] **Step 3: `src/guide/phrases.tr.ts` yaz**

```ts
import type { Face } from '../cube/facelets';

/** Uygulamanın söylediği bütün Türkçe cümleler. Metin düzeltmeleri yalnızca bu dosyada yapılır. */
export const tr = {
  layer: {
    U: 'Üst katmanı',
    D: 'Alt katmanı',
    R: 'Sağ katmanı',
    L: 'Sol katmanı',
    F: 'Sana bakan yüzü',
    B: 'Kameraya bakan yüzü',
  } satisfies Record<Face, string>,

  /** 1 = saat yönünde çeyrek tur, 3 = ters yönde çeyrek tur. */
  quarter: {
    R: { 1: 'ileri çevir', 3: 'kendine çevir' },
    L: { 1: 'kendine çevir', 3: 'ileri çevir' },
    U: { 1: 'sola çevir', 3: 'sağa çevir' },
    D: { 1: 'sağa çevir', 3: 'sola çevir' },
    F: { 1: 'sağa yatır', 3: 'sola yatır' },
    B: { 1: 'sola yatır', 3: 'sağa yatır' },
  } satisfies Record<Face, { 1: string; 3: string }>,

  oneClick: 'Bir tık.',
  half: 'iki tık çevir.',

  hold: 'Çözülmüş bir küp al. İki elinle tut ve küpü elinde hiç döndürme. Kameraya bakan yüz, senden uzaktaki yüzdür.',
  controls: 'Hamleyi yapınca ekrana iki kez dokun. Tekrar duymak için bir kez dokun.',
  scrambleIntro: 'Önce küpü birlikte karıştıralım.',
  solveIntro: (total: number) => `Küp karıştı. Şimdi çözelim. ${total} hamle var.`,
  halfway: 'Yarısını geçtik!',
  remaining: (count: number) => `${count} hamle kaldı.`,
  whereAmI: (step: number, total: number) => `Hamle ${step}. Toplam ${total} hamle.`,
  wait: 'Bir saniye, düşünüyorum.',
  done: 'Başardın! Küp çözüldü. Yeniden oynamak için ekrana dokun.',
  idle: 'Başlamak için ekrana dokun.',
  error: 'Bir sorun oldu. Yeniden başlamak için ekrana dokun.',
};

export type Phrases = typeof tr;
```

- [x] **Step 4: `src/guide/phrase.ts` yaz**

```ts
import type { Move } from '../cube/moves';
import { tr, type Phrases } from './phrases.tr';

/** Bir hamleyi, kullanıcının beden yönüne göre söylenen cümleye çevirir. */
export function moveToPhrase(move: Move, phrases: Phrases = tr): string {
  const layer = phrases.layer[move.face];
  if (move.turns === 2) return `${layer} ${phrases.half}`;
  return `${layer} ${phrases.quarter[move.face][move.turns]}. ${phrases.oneClick}`;
}
```

- [x] **Step 5: Testin geçtiğini gör**

Run: `npx vitest run src/guide/phrase.test.ts`
Expected: PASS — 16 test.

- [x] **Step 6: Tip denetimi ve commit**

Run: `npm run typecheck`
Expected: çıktı yok.

```bash
git add src/guide/phrases.tr.ts src/guide/phrase.ts src/guide/phrase.test.ts
git commit -m "feat: Türkçe hamle dili"
```

---

### Task 7: Rehber oturumu

**Files:**
- Create: `src/guide/session.ts`
- Test: `src/guide/session.test.ts`

**Interfaces:**
- Consumes: `Move`, `parseMoves` (`moves.ts`); `moveToPhrase` (`phrase.ts`)
- Produces:
  - `interface Step { move: Move; text: string }`
  - `buildSteps(moves: readonly Move[]): Step[]`
  - `class GuideSession`
    - `constructor(steps: readonly Step[])`
    - `get total(): number`
    - `get stepNumber(): number` — 1'den başlar; dizi bitince `total + 1`
    - `get finished(): boolean`
    - `current(): Step | undefined`
    - `advance(): Step | undefined` — sıradaki adıma geçer; dizi bittiyse `undefined`

- [x] **Step 1: Başarısız testi yaz**

`src/guide/session.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { parseMoves } from '../cube/moves';
import { buildSteps, GuideSession } from './session';

describe('buildSteps', () => {
  it('her hamleye cümlesini ekler', () => {
    expect(buildSteps(parseMoves('R U2'))).toEqual([
      { move: { face: 'R', turns: 1 }, text: 'Sağ katmanı ileri çevir. Bir tık.' },
      { move: { face: 'U', turns: 2 }, text: 'Üst katmanı iki tık çevir.' },
    ]);
  });
});

describe('GuideSession', () => {
  it('ilk adımla başlar', () => {
    const session = new GuideSession(buildSteps(parseMoves('R U F')));
    expect(session.total).toBe(3);
    expect(session.stepNumber).toBe(1);
    expect(session.finished).toBe(false);
    expect(session.current()?.move).toEqual({ face: 'R', turns: 1 });
  });

  it('advance sıradaki adımı döner', () => {
    const session = new GuideSession(buildSteps(parseMoves('R U F')));
    expect(session.advance()?.move).toEqual({ face: 'U', turns: 1 });
    expect(session.stepNumber).toBe(2);
  });

  it('son adımdan sonra biter ve undefined döner', () => {
    const session = new GuideSession(buildSteps(parseMoves('R U')));
    session.advance();
    expect(session.advance()).toBeUndefined();
    expect(session.finished).toBe(true);
    expect(session.current()).toBeUndefined();
    expect(session.advance()).toBeUndefined();
    expect(session.stepNumber).toBe(3);
  });

  it('boş dizi baştan bitmiştir', () => {
    const session = new GuideSession([]);
    expect(session.finished).toBe(true);
    expect(session.current()).toBeUndefined();
  });
});
```

- [x] **Step 2: Testin başarısız olduğunu gör**

Run: `npx vitest run src/guide/session.test.ts`
Expected: FAIL — `./session` modülü bulunamaz.

- [x] **Step 3: `src/guide/session.ts` yaz**

```ts
import type { Move } from '../cube/moves';
import { moveToPhrase } from './phrase';

export interface Step {
  move: Move;
  text: string;
}

export function buildSteps(moves: readonly Move[]): Step[] {
  return moves.map((move) => ({ move, text: moveToPhrase(move) }));
}

/** Bir hamle dizisinde nerede olduğumuzu tutar. */
export class GuideSession {
  private position = 0;

  constructor(private readonly steps: readonly Step[]) {}

  get total(): number {
    return this.steps.length;
  }

  /** Şu anki adımın 1'den başlayan sırası; dizi bitince total + 1. */
  get stepNumber(): number {
    return this.position + 1;
  }

  get finished(): boolean {
    return this.position >= this.steps.length;
  }

  current(): Step | undefined {
    return this.steps[this.position];
  }

  /** Sıradaki adıma geçer ve onu döner; dizi bittiyse undefined döner. */
  advance(): Step | undefined {
    if (!this.finished) this.position++;
    return this.current();
  }
}
```

- [x] **Step 4: Testin geçtiğini gör**

Run: `npx vitest run src/guide/session.test.ts`
Expected: PASS — 5 test.

- [x] **Step 5: Tip denetimi ve commit**

Run: `npm run typecheck`
Expected: çıktı yok.

```bash
git add src/guide/session.ts src/guide/session.test.ts
git commit -m "feat: rehber oturumu"
```

---

### Task 8: Konuşma

Tarayıcının konuşma motorunu (Web Speech API) sarar. Motor ve cümle nesnesi dışarıdan verilir; böylece test, sahte bir motorla tarayıcısız çalışır.

**Files:**
- Create: `src/speech/speaker.ts`
- Test: `src/speech/speaker.test.ts`

**Interfaces:**
- Consumes: yok (tarayıcı tipleri `SpeechSynthesis`, `SpeechSynthesisUtterance`, `SpeechSynthesisVoice`)
- Produces:
  - `type SpeechRate = 'slow' | 'normal' | 'fast'` (hız değerleri 0.8, 1, 1.2)
  - `class Speaker`
    - `constructor(synth: SpeechSynthesis, createUtterance: (text: string) => SpeechSynthesisUtterance, language?: string)` — `language` varsayılanı `'tr-TR'`
    - `rate: SpeechRate` — varsayılan `'normal'`
    - `hasVoice(): boolean` — cihazda bu dilde ses var mı
    - `unlock(): void` — ilk dokunuşta çağrılır
    - `say(text: string): Promise<void>` — süren konuşmayı keser; konuşma bitince veya hata verince çözülür, hiç reddetmez

- [x] **Step 1: Başarısız testi yaz**

`src/speech/speaker.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { Speaker } from './speaker';

interface FakeUtterance {
  text: string;
  lang: string;
  rate: number;
  voice: unknown;
  onend: (() => void) | null;
  onerror: (() => void) | null;
}

function setup(voices: { lang: string; name: string }[] = [{ lang: 'tr-TR', name: 'Türkçe' }]) {
  const spoken: FakeUtterance[] = [];
  let cancelCount = 0;
  const synth = {
    speak: (utterance: FakeUtterance) => spoken.push(utterance),
    cancel: () => {
      cancelCount++;
    },
    getVoices: () => voices,
  };
  const createUtterance = (text: string): FakeUtterance => ({
    text,
    lang: '',
    rate: 1,
    voice: null,
    onend: null,
    onerror: null,
  });
  const speaker = new Speaker(
    synth as unknown as SpeechSynthesis,
    createUtterance as unknown as (text: string) => SpeechSynthesisUtterance,
  );
  return { speaker, spoken, cancelCount: () => cancelCount };
}

describe('Speaker', () => {
  it('cümleyi Türkçe ses ve normal hızla söyler', () => {
    const { speaker, spoken } = setup();
    void speaker.say('Merhaba');
    expect(spoken).toHaveLength(1);
    expect(spoken[0]?.text).toBe('Merhaba');
    expect(spoken[0]?.lang).toBe('tr-TR');
    expect(spoken[0]?.rate).toBe(1);
    expect(spoken[0]?.voice).toEqual({ lang: 'tr-TR', name: 'Türkçe' });
  });

  it('hız ayarını uygular', () => {
    const { speaker, spoken } = setup();
    speaker.rate = 'slow';
    void speaker.say('Yavaş');
    expect(spoken[0]?.rate).toBe(0.8);
  });

  it('yeni cümleden önce süren konuşmayı keser', () => {
    const { speaker, cancelCount } = setup();
    void speaker.say('Bir');
    void speaker.say('İki');
    expect(cancelCount()).toBe(2);
  });

  it('konuşma bitince çözülür', async () => {
    const { speaker, spoken } = setup();
    let finished = false;
    const promise = speaker.say('Bitti').then(() => {
      finished = true;
    });
    await Promise.resolve();
    expect(finished).toBe(false);
    spoken[0]?.onend?.();
    await promise;
    expect(finished).toBe(true);
  });

  it('konuşma hata verince de çözülür', async () => {
    const { speaker, spoken } = setup();
    const promise = speaker.say('Hata');
    spoken[0]?.onerror?.();
    await expect(promise).resolves.toBeUndefined();
  });

  it('Türkçe ses yoksa sesi boş bırakır ve hasVoice false döner', () => {
    const { speaker, spoken } = setup([{ lang: 'en-US', name: 'English' }]);
    expect(speaker.hasVoice()).toBe(false);
    void speaker.say('Merhaba');
    expect(spoken[0]?.voice).toBeNull();
    expect(spoken[0]?.lang).toBe('tr-TR');
  });

  it('unlock boş bir cümle söyler', () => {
    const { speaker, spoken } = setup();
    speaker.unlock();
    expect(spoken[0]?.text).toBe('');
  });
});
```

- [x] **Step 2: Testin başarısız olduğunu gör**

Run: `npx vitest run src/speech/speaker.test.ts`
Expected: FAIL — `./speaker` modülü bulunamaz.

- [x] **Step 3: `src/speech/speaker.ts` yaz**

```ts
export type SpeechRate = 'slow' | 'normal' | 'fast';

const RATE_VALUE: Record<SpeechRate, number> = { slow: 0.8, normal: 1, fast: 1.2 };

/** Tarayıcının konuşma motorunu sarar. Yeni cümle, süren cümleyi keser. */
export class Speaker {
  rate: SpeechRate = 'normal';

  constructor(
    private readonly synth: SpeechSynthesis,
    private readonly createUtterance: (text: string) => SpeechSynthesisUtterance,
    private readonly language = 'tr-TR',
  ) {}

  private findVoice(): SpeechSynthesisVoice | undefined {
    const prefix = this.language.slice(0, 2).toLowerCase();
    return this.synth.getVoices().find((voice) => voice.lang.toLowerCase().startsWith(prefix));
  }

  hasVoice(): boolean {
    return this.findVoice() !== undefined;
  }

  /** Bazı tarayıcılar ilk konuşmayı doğrudan bir dokunuş içinde ister. İlk dokunuşta çağrılır. */
  unlock(): void {
    this.synth.speak(this.createUtterance(''));
  }

  /** Cümleyi söyler; konuşma bitince, kesilince veya hata verince çözülür. */
  say(text: string): Promise<void> {
    this.synth.cancel();
    return new Promise((resolve) => {
      const utterance = this.createUtterance(text);
      utterance.lang = this.language;
      utterance.rate = RATE_VALUE[this.rate];
      const voice = this.findVoice();
      if (voice) utterance.voice = voice;
      utterance.onend = () => resolve();
      utterance.onerror = () => resolve();
      this.synth.speak(utterance);
    });
  }
}
```

- [x] **Step 4: Testin geçtiğini gör**

Run: `npx vitest run src/speech/speaker.test.ts`
Expected: PASS — 7 test.

- [x] **Step 5: Tip denetimi ve commit**

Run: `npm run typecheck`
Expected: çıktı yok.

```bash
git add src/speech/speaker.ts src/speech/speaker.test.ts
git commit -m "feat: konuşma sarmalayıcısı"
```

---

### Task 9: Dokunma hareketleri

Tek dokunuş, çift dokunuş ve uzun basışı ayırır. Tek dokunuş, ikinci dokunuşun gelmediği kesinleşince (350 ms sonra) bildirilir.

**Files:**
- Create: `src/ui/gestures.ts`
- Test: `src/ui/gestures.test.ts`

**Interfaces:**
- Consumes: yok
- Produces:
  - `interface TapHandlers { onTap(): void; onDoubleTap(): void; onLongPress(): void }`
  - `interface TapOptions { doubleTapMs?: number; longPressMs?: number }` — varsayılanlar 350 ve 700
  - `interface TapRecognizer { down(): void; up(): void; cancel(): void }`
  - `createTapRecognizer(handlers: TapHandlers, options?: TapOptions): TapRecognizer`

- [x] **Step 1: Başarısız testi yaz**

`src/ui/gestures.test.ts`:

```ts
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createTapRecognizer } from './gestures';

function setup() {
  const events: string[] = [];
  const recognizer = createTapRecognizer({
    onTap: () => events.push('tap'),
    onDoubleTap: () => events.push('double'),
    onLongPress: () => events.push('long'),
  });
  const press = (holdMs = 50) => {
    recognizer.down();
    vi.advanceTimersByTime(holdMs);
    recognizer.up();
  };
  return { events, recognizer, press };
}

describe('createTapRecognizer', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('tek dokunuşu bekleme süresi dolunca bildirir', () => {
    const { events, press } = setup();
    press();
    expect(events).toEqual([]);
    vi.advanceTimersByTime(350);
    expect(events).toEqual(['tap']);
  });

  it('hızlı iki dokunuşu çift dokunuş sayar', () => {
    const { events, press } = setup();
    press();
    vi.advanceTimersByTime(100);
    press();
    vi.advanceTimersByTime(1000);
    expect(events).toEqual(['double']);
  });

  it('aralıklı iki dokunuşu iki tek dokunuş sayar', () => {
    const { events, press } = setup();
    press();
    vi.advanceTimersByTime(400);
    press();
    vi.advanceTimersByTime(400);
    expect(events).toEqual(['tap', 'tap']);
  });

  it('uzun basışı parmak kalkmadan bildirir ve dokunuş saymaz', () => {
    const { events, recognizer } = setup();
    recognizer.down();
    vi.advanceTimersByTime(700);
    expect(events).toEqual(['long']);
    recognizer.up();
    vi.advanceTimersByTime(1000);
    expect(events).toEqual(['long']);
  });

  it('cancel bekleyen her şeyi siler', () => {
    const { events, recognizer, press } = setup();
    press();
    recognizer.down();
    recognizer.cancel();
    vi.advanceTimersByTime(2000);
    expect(events).toEqual([]);
  });
});
```

- [x] **Step 2: Testin başarısız olduğunu gör**

Run: `npx vitest run src/ui/gestures.test.ts`
Expected: FAIL — `./gestures` modülü bulunamaz.

- [x] **Step 3: `src/ui/gestures.ts` yaz**

```ts
export interface TapHandlers {
  onTap(): void;
  onDoubleTap(): void;
  onLongPress(): void;
}

export interface TapOptions {
  doubleTapMs?: number;
  longPressMs?: number;
}

export interface TapRecognizer {
  down(): void;
  up(): void;
  cancel(): void;
}

/** Basma ve bırakma olaylarından tek dokunuş, çift dokunuş ve uzun basışı ayırt eder. */
export function createTapRecognizer(
  handlers: TapHandlers,
  { doubleTapMs = 350, longPressMs = 700 }: TapOptions = {},
): TapRecognizer {
  let pressTimer: ReturnType<typeof setTimeout> | undefined;
  let tapTimer: ReturnType<typeof setTimeout> | undefined;
  let longPressed = false;

  function clearTap(): void {
    clearTimeout(tapTimer);
    tapTimer = undefined;
  }

  return {
    down() {
      longPressed = false;
      clearTimeout(pressTimer);
      pressTimer = setTimeout(() => {
        longPressed = true;
        clearTap();
        handlers.onLongPress();
      }, longPressMs);
    },
    up() {
      clearTimeout(pressTimer);
      if (longPressed) return;
      if (tapTimer !== undefined) {
        clearTap();
        handlers.onDoubleTap();
        return;
      }
      tapTimer = setTimeout(() => {
        tapTimer = undefined;
        handlers.onTap();
      }, doubleTapMs);
    },
    cancel() {
      clearTimeout(pressTimer);
      clearTap();
      longPressed = false;
    },
  };
}
```

- [x] **Step 4: Testin geçtiğini gör**

Run: `npx vitest run src/ui/gestures.test.ts`
Expected: PASS — 5 test.

- [x] **Step 5: Tip denetimi ve commit**

Run: `npm run typecheck`
Expected: çıktı yok.

```bash
git add src/ui/gestures.ts src/ui/gestures.test.ts
git commit -m "feat: dokunma hareketi ayırıcı"
```

---

### Task 10: Çözücü istemcisi ve worker

Çözücü tabloları birkaç saniyede hazırlanır; ana iş parçacığında yapılırsa sayfa donar ve ses kesilir. Worker bunu arka planda yapar. İstemci, worker ile mesajlaşmayı `Promise` döndüren tek bir işleve çevirir ve `postMessage` dışarıdan verildiği için worker'sız test edilir.

**Files:**
- Create: `src/solver/client.ts`, `src/solver/solver.worker.ts`
- Test: `src/solver/client.test.ts`

**Interfaces:**
- Consumes: `Facelets`, `SOLVED` (`facelets.ts`); `Move` (`moves.ts`); `initSolver`, `solve` (`solve.ts`)
- Produces:
  - `interface SolveRequest { id: number; facelets: Facelets }`
  - `type SolveResponse = { id: number; moves: Move[] } | { id: number; error: string }`
  - `interface SolverClient { solve(facelets: Facelets): Promise<Move[]>; receive(response: SolveResponse): void }`
  - `createSolverClient(post: (request: SolveRequest) => void): SolverClient`
  - Worker protokolü: `SolveRequest` alır, aynı `id` ile `SolveResponse` gönderir. Tablolar worker açılırken hazırlanır.

- [x] **Step 1: Başarısız testi yaz**

`src/solver/client.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { SOLVED } from '../cube/facelets';
import { createSolverClient, type SolveRequest } from './client';

describe('createSolverClient', () => {
  it('isteği numaralayıp gönderir ve yanıtla çözülür', async () => {
    const sent: SolveRequest[] = [];
    const client = createSolverClient((request) => sent.push(request));
    const promise = client.solve(SOLVED);
    expect(sent).toEqual([{ id: 1, facelets: SOLVED }]);
    client.receive({ id: 1, moves: [{ face: 'R', turns: 1 }] });
    await expect(promise).resolves.toEqual([{ face: 'R', turns: 1 }]);
  });

  it('yanıtları numarasına göre eşler', async () => {
    const client = createSolverClient(() => {});
    const first = client.solve(SOLVED);
    const second = client.solve(SOLVED);
    client.receive({ id: 2, moves: [{ face: 'U', turns: 2 }] });
    client.receive({ id: 1, moves: [] });
    await expect(first).resolves.toEqual([]);
    await expect(second).resolves.toEqual([{ face: 'U', turns: 2 }]);
  });

  it('hata yanıtında reddeder', async () => {
    const client = createSolverClient(() => {});
    const promise = client.solve(SOLVED);
    client.receive({ id: 1, error: 'invalid cube: counts' });
    await expect(promise).rejects.toThrow('invalid cube: counts');
  });

  it('bilinmeyen numaralı yanıtı yok sayar', () => {
    const client = createSolverClient(() => {});
    expect(() => client.receive({ id: 99, moves: [] })).not.toThrow();
  });
});
```

- [x] **Step 2: Testin başarısız olduğunu gör**

Run: `npx vitest run src/solver/client.test.ts`
Expected: FAIL — `./client` modülü bulunamaz.

- [x] **Step 3: `src/solver/client.ts` yaz**

```ts
import type { Facelets } from '../cube/facelets';
import type { Move } from '../cube/moves';

export interface SolveRequest {
  id: number;
  facelets: Facelets;
}

export type SolveResponse = { id: number; moves: Move[] } | { id: number; error: string };

export interface SolverClient {
  solve(facelets: Facelets): Promise<Move[]>;
  /** Worker'dan gelen her yanıt buraya verilir. */
  receive(response: SolveResponse): void;
}

/** Worker ile konuşmayı söz (Promise) tabanlı bir arayüze çevirir. */
export function createSolverClient(post: (request: SolveRequest) => void): SolverClient {
  let nextId = 1;
  const pending = new Map<number, { resolve: (moves: Move[]) => void; reject: (error: Error) => void }>();

  return {
    solve(facelets) {
      const id = nextId++;
      return new Promise<Move[]>((resolve, reject) => {
        pending.set(id, { resolve, reject });
        post({ id, facelets });
      });
    },
    receive(response) {
      const waiting = pending.get(response.id);
      if (!waiting) return;
      pending.delete(response.id);
      if ('error' in response) waiting.reject(new Error(response.error));
      else waiting.resolve(response.moves);
    },
  };
}
```

- [x] **Step 4: Testin geçtiğini gör**

Run: `npx vitest run src/solver/client.test.ts`
Expected: PASS — 4 test.

- [x] **Step 5: `src/solver/solver.worker.ts` yaz**

Worker'ın birim testi yoktur; içindeki mantık (`solve`) Task 5'te sınandı. Kendisi Task 12'de tarayıcıda sınanır.

```ts
import type { SolveRequest, SolveResponse } from './client';
import { initSolver, solve } from './solve';

// Tablolar worker açılır açılmaz hazırlanır; kullanıcı girişi dinlerken iş biter.
initSolver();

self.onmessage = (event: MessageEvent<SolveRequest>) => {
  const { id, facelets } = event.data;
  let response: SolveResponse;
  try {
    response = { id, moves: solve(facelets) };
  } catch (error) {
    response = { id, error: error instanceof Error ? error.message : String(error) };
  }
  self.postMessage(response);
};
```

- [x] **Step 6: Tip denetimi ve commit**

Run: `npm run typecheck`
Expected: çıktı yok.

```bash
git add src/solver/client.ts src/solver/client.test.ts src/solver/solver.worker.ts
git commit -m "feat: çözücü worker ve istemcisi"
```

---

### Task 11: Demo durum makinesi

Kamerasız demo: uygulama çözülmüş bir küpü sesle karıştırtır, sonra sesle geri çözdürür. Küpün durumu baştan bilindiği için kamera gerekmez; hamle dili gerçek küple ve gerçek kullanıcılarla şimdiden denenebilir.

Aşamalar: `idle` → `scramble` → `thinking` → `solve` → `done`.

| Aşama | Tek dokunuş | Çift dokunuş | Uzun basış |
|---|---|---|---|
| `idle`, `done` | Başlat | Başlat | "Başlamak için ekrana dokun." |
| `scramble` | Hamleyi tekrar söyle | Sıradaki karıştırma hamlesi; bitince çözüme geç | Hamle numarası + hamle |
| `thinking` | Hiçbir şey | Hiçbir şey | "Bir saniye, düşünüyorum." |
| `solve` | Hamleyi tekrar söyle | Sıradaki çözüm hamlesi; bitince kutla | Hamle numarası + hamle |

İlerleme: çözümün yarısı bitince "Yarısını geçtik!", ayrıca biten her beş hamlede "N hamle kaldı." söylenir ve sıradaki hamle cümlesinin önüne eklenir.

**Files:**
- Create: `src/app/demo.ts`
- Test: `src/app/demo.test.ts`

**Interfaces:**
- Consumes: `SOLVED`, `Facelets` (`facelets.ts`); `applyMoves`, `parseMoves`, `Move` (`moves.ts`); `tr` (`phrases.tr.ts`); `buildSteps`, `GuideSession` (`session.ts`)
- Produces:
  - `type DemoPhase = 'idle' | 'scramble' | 'thinking' | 'solve' | 'done'`
  - `interface DemoDeps { say(text: string): Promise<void>; solve(facelets: Facelets): Promise<Move[]>; scramble(): Move[] }`
  - `class Demo`
    - `constructor(deps: DemoDeps)`
    - `phase: DemoPhase`
    - `tap(): Promise<void>`
    - `doubleTap(): Promise<void>`
    - `longPress(): Promise<void>`

- [x] **Step 1: Başarısız testi yaz**

`src/app/demo.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { parseMoves, type Move } from '../cube/moves';
import { tr } from '../guide/phrases.tr';
import { Demo } from './demo';

function setup(options: { scramble?: string; solution?: string; failSolve?: boolean } = {}) {
  const said: string[] = [];
  const solveCalls: string[] = [];
  let release: (moves: Move[]) => void = () => {};
  let fail: (error: Error) => void = () => {};
  const demo = new Demo({
    say: async (text) => {
      said.push(text);
    },
    solve: (facelets) => {
      solveCalls.push(facelets);
      return new Promise<Move[]>((resolve, reject) => {
        release = resolve;
        fail = reject;
      });
    },
    scramble: () => parseMoves(options.scramble ?? 'R U'),
  });
  const finishSolve = async () => {
    if (options.failSolve) fail(new Error('boom'));
    else release(parseMoves(options.solution ?? "U' R'"));
    await Promise.resolve();
    await Promise.resolve();
  };
  return { demo, said, solveCalls, finishSolve, last: () => said[said.length - 1] };
}

describe('Demo', () => {
  it('ilk dokunuşta tutuşu anlatır ve ilk karıştırma hamlesini söyler', async () => {
    const { demo, said, solveCalls } = setup();
    expect(demo.phase).toBe('idle');
    await demo.tap();
    expect(demo.phase).toBe('scramble');
    expect(said).toEqual([
      `${tr.hold} ${tr.scrambleIntro} ${tr.controls} Sağ katmanı ileri çevir. Bir tık.`,
    ]);
    expect(solveCalls).toHaveLength(1);
  });

  it('tek dokunuş hamleyi tekrar söyler, çift dokunuş sıradakine geçer', async () => {
    const { demo, last } = setup();
    await demo.tap();
    await demo.tap();
    expect(last()).toBe('Sağ katmanı ileri çevir. Bir tık.');
    await demo.doubleTap();
    expect(last()).toBe('Üst katmanı sola çevir. Bir tık.');
  });

  it('karıştırma bitince çözümü anlatmaya başlar', async () => {
    const { demo, last, finishSolve } = setup();
    await demo.tap();
    await finishSolve();
    await demo.doubleTap();
    await demo.doubleTap();
    expect(demo.phase).toBe('solve');
    expect(last()).toBe(`${tr.solveIntro(2)} Üst katmanı sağa çevir. Bir tık.`);
  });

  it('çözüm hazır değilse beklediğini söyler, hazır olunca devam eder', async () => {
    const { demo, said, finishSolve } = setup();
    await demo.tap();
    await demo.doubleTap();
    const pending = demo.doubleTap();
    await Promise.resolve();
    expect(demo.phase).toBe('thinking');
    expect(said[said.length - 1]).toBe(tr.wait);
    await finishSolve();
    await pending;
    expect(demo.phase).toBe('solve');
  });

  it('son çözüm hamlesinden sonra kutlar ve yeniden başlatılabilir', async () => {
    const { demo, last, finishSolve } = setup();
    await demo.tap();
    await finishSolve();
    await demo.doubleTap();
    await demo.doubleTap();
    await demo.doubleTap();
    await demo.doubleTap();
    expect(demo.phase).toBe('done');
    expect(last()).toBe(tr.done);
    await demo.tap();
    expect(demo.phase).toBe('scramble');
  });

  it('uzun basış hamle numarasını ve hamleyi söyler', async () => {
    const { demo, last } = setup();
    await demo.longPress();
    expect(last()).toBe(tr.idle);
    await demo.tap();
    await demo.doubleTap();
    await demo.longPress();
    expect(last()).toBe(`${tr.whereAmI(2, 2)} Üst katmanı sola çevir. Bir tık.`);
  });

  it('yarıyı geçince ve her beş hamlede ilerlemeyi söyler', async () => {
    const solution = "R U R' U' R U R' U' R U R' U'"; // 12 hamle
    const { demo, said, finishSolve } = setup({ scramble: 'R', solution });
    await demo.tap();
    await finishSolve();
    await demo.doubleTap(); // çözüm başlar, 1. hamle
    const notes: string[] = [];
    for (let i = 0; i < 11; i++) {
      await demo.doubleTap();
      notes.push(said[said.length - 1] ?? '');
    }
    expect(notes[4]).toBe(`${tr.remaining(7)} Üst katmanı sola çevir. Bir tık.`); // 5 hamle bitti
    expect(notes[5]).toBe(`${tr.halfway} Sağ katmanı kendine çevir. Bir tık.`); // 6 hamle bitti
    expect(notes[9]).toBe(`${tr.remaining(2)} Sağ katmanı kendine çevir. Bir tık.`); // 10 hamle bitti
    expect(notes[0]).toBe('Üst katmanı sola çevir. Bir tık.');
  });

  it('çözücü hata verirse başa döner', async () => {
    const { demo, last, finishSolve } = setup({ failSolve: true });
    await demo.tap();
    await finishSolve();
    await demo.doubleTap();
    await demo.doubleTap();
    expect(demo.phase).toBe('idle');
    expect(last()).toBe(tr.error);
  });
});
```

- [x] **Step 2: Testin başarısız olduğunu gör**

Run: `npx vitest run src/app/demo.test.ts`
Expected: FAIL — `./demo` modülü bulunamaz.

- [x] **Step 3: `src/app/demo.ts` yaz**

```ts
import { SOLVED, type Facelets } from '../cube/facelets';
import { applyMoves, type Move } from '../cube/moves';
import { tr } from '../guide/phrases.tr';
import { buildSteps, GuideSession } from '../guide/session';

export type DemoPhase = 'idle' | 'scramble' | 'thinking' | 'solve' | 'done';

export interface DemoDeps {
  say(text: string): Promise<void>;
  solve(facelets: Facelets): Promise<Move[]>;
  scramble(): Move[];
}

/**
 * Kamerasız demo: çözülmüş küpü sesle karıştırtır, sonra sesle çözdürür.
 * Tek dokunuş tekrar söyler, çift dokunuş sıradaki hamleye geçer, uzun basış yeri söyler.
 */
export class Demo {
  phase: DemoPhase = 'idle';
  private session = new GuideSession([]);
  private solution: Promise<Move[]> = Promise.resolve([]);
  private solutionSettled = true;

  constructor(private readonly deps: DemoDeps) {}

  async tap(): Promise<void> {
    if (this.phase === 'idle' || this.phase === 'done') return this.start();
    const step = this.session.current();
    if (step) await this.deps.say(step.text);
  }

  async doubleTap(): Promise<void> {
    if (this.phase === 'idle' || this.phase === 'done') return this.start();
    if (this.phase === 'scramble') return this.nextScrambleStep();
    if (this.phase === 'solve') return this.nextSolveStep();
  }

  async longPress(): Promise<void> {
    if (this.phase === 'thinking') return this.deps.say(tr.wait);
    const step = this.session.current();
    if (!step) return this.deps.say(tr.idle);
    await this.deps.say(`${tr.whereAmI(this.session.stepNumber, this.session.total)} ${step.text}`);
  }

  private async start(): Promise<void> {
    const moves = this.deps.scramble();
    this.solutionSettled = false;
    this.solution = this.deps.solve(applyMoves(SOLVED, moves));
    const settle = () => {
      this.solutionSettled = true;
    };
    this.solution.then(settle, settle);
    this.session = new GuideSession(buildSteps(moves));
    const first = this.session.current();
    if (!first) return this.beginSolve();
    this.phase = 'scramble';
    await this.deps.say(`${tr.hold} ${tr.scrambleIntro} ${tr.controls} ${first.text}`);
  }

  private async nextScrambleStep(): Promise<void> {
    const step = this.session.advance();
    if (step) return this.deps.say(step.text);
    await this.beginSolve();
  }

  private async beginSolve(): Promise<void> {
    this.phase = 'thinking';
    this.session = new GuideSession([]);
    if (!this.solutionSettled) void this.deps.say(tr.wait);
    let moves: Move[];
    try {
      moves = await this.solution;
    } catch {
      this.phase = 'idle';
      await this.deps.say(tr.error);
      return;
    }
    this.session = new GuideSession(buildSteps(moves));
    const first = this.session.current();
    if (!first) {
      this.phase = 'done';
      await this.deps.say(tr.done);
      return;
    }
    this.phase = 'solve';
    await this.deps.say(`${tr.solveIntro(this.session.total)} ${first.text}`);
  }

  private async nextSolveStep(): Promise<void> {
    const step = this.session.advance();
    if (!step) {
      this.phase = 'done';
      await this.deps.say(tr.done);
      return;
    }
    const note = this.progressNote();
    await this.deps.say(note ? `${note} ${step.text}` : step.text);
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

Run: `npx vitest run src/app/demo.test.ts`
Expected: PASS — 8 test.

- [x] **Step 5: Bütün testler, tip denetimi ve commit**

Run: `npm test`
Expected: PASS — 11 dosya, 78 test.

Run: `npm run typecheck`
Expected: çıktı yok.

```bash
git add src/app/demo.ts src/app/demo.test.ts
git commit -m "feat: sesli demo durum makinesi"
```

---

### Task 12: Sayfa ve tarayıcıda doğrulama

Parçaları bir sayfada birleştirir. Ekran tek bir tam ekran düğmedir; son söylenen cümle büyük puntoyla üzerinde yazar (az gören kullanıcı ve eşlikçi için). Düğmenin `aria-label`'ı vardır, cümle yazısı ekran okuyucudan gizlenir (`aria-hidden`), çünkü uygulama kendi konuşur.

**Files:**
- Create: `index.html`, `src/app/style.css`, `src/app/main.ts`, `.claude/launch.json`

**Interfaces:**
- Consumes: `randomScramble` (`scramble.ts`); `tr` (`phrases.tr.ts`); `createSolverClient`, `SolveResponse` (`client.ts`); `Speaker` (`speaker.ts`); `createTapRecognizer` (`gestures.ts`); `Demo` (`demo.ts`); `src/solver/solver.worker.ts`
- Produces: çalışan sayfa. Sayfada `#surface` (düğme) ve `#caption` (cümle yazısı) bulunur. Karıştırma uzunluğu 12 hamledir.

- [x] **Step 1: `index.html` yaz**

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
      <span id="caption" aria-hidden="true"></span>
    </button>
    <script type="module" src="/src/app/main.ts"></script>
  </body>
</html>
```

- [x] **Step 2: `src/app/style.css` yaz**

```css
:root {
  color-scheme: dark;
  --background: #000000;
  --text: #ffe600;
}

* {
  box-sizing: border-box;
}

html,
body {
  height: 100%;
  margin: 0;
  background: var(--background);
}

#surface {
  width: 100%;
  height: 100%;
  padding: 24px;
  border: 0;
  background: var(--background);
  color: var(--text);
  font: 700 clamp(28px, 6vw, 56px) / 1.3 system-ui, sans-serif;
  text-align: center;
  touch-action: manipulation;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
  cursor: pointer;
}

#surface:focus-visible {
  outline: 6px solid #ffffff;
  outline-offset: -6px;
}
```

- [x] **Step 3: `src/app/main.ts` yaz**

```ts
import { randomScramble } from '../cube/scramble';
import { tr } from '../guide/phrases.tr';
import { createSolverClient, type SolveResponse } from '../solver/client';
import { Speaker } from '../speech/speaker';
import { createTapRecognizer } from '../ui/gestures';
import { Demo } from './demo';
import './style.css';

const SCRAMBLE_LENGTH = 12;

const surface = document.querySelector<HTMLButtonElement>('#surface');
const caption = document.querySelector<HTMLElement>('#caption');
if (!surface || !caption) throw new Error('page elements missing');

const worker = new Worker(new URL('../solver/solver.worker.ts', import.meta.url), { type: 'module' });
const client = createSolverClient((request) => worker.postMessage(request));
worker.onmessage = (event: MessageEvent<SolveResponse>) => client.receive(event.data);

const speaker = new Speaker(window.speechSynthesis, (text) => new SpeechSynthesisUtterance(text));

const demo = new Demo({
  say: async (text) => {
    caption.textContent = text;
    await speaker.say(text);
  },
  solve: (facelets) => client.solve(facelets),
  scramble: () => randomScramble(SCRAMBLE_LENGTH),
});

const taps = createTapRecognizer({
  onTap: () => void demo.tap(),
  onDoubleTap: () => void demo.doubleTap(),
  onLongPress: () => void demo.longPress(),
});

let unlocked = false;
surface.addEventListener('pointerdown', () => {
  if (!unlocked) {
    speaker.unlock();
    unlocked = true;
  }
  taps.down();
});
surface.addEventListener('pointerup', () => taps.up());
surface.addEventListener('pointercancel', () => taps.cancel());
surface.addEventListener('contextmenu', (event) => event.preventDefault());

// Klavye: boşluk veya Enter = sıradaki hamle, R = tekrar, N = neredeyim.
window.addEventListener('keydown', (event) => {
  if (event.repeat) return;
  if (event.key === ' ' || event.key === 'Enter') {
    event.preventDefault();
    void demo.doubleTap();
  } else if (event.key.toLowerCase() === 'r') {
    void demo.tap();
  } else if (event.key.toLowerCase() === 'n') {
    void demo.longPress();
  }
});

caption.textContent = tr.idle;
```

- [x] **Step 4: Derleme**

Run: `npm run build`
Expected: tip hatası yok; `dist/index.html`, `dist/assets/index-*.js`, `dist/assets/index-*.css` ve `dist/assets/solver.worker-*.js` oluşur.

- [x] **Step 5: Geliştirme sunucusu ayarını yaz**

`.claude/launch.json`:

```json
{
  "version": "0.0.1",
  "configurations": [
    {
      "name": "sesli-kup",
      "runtimeExecutable": "npm",
      "runtimeArgs": ["run", "dev"],
      "port": 5173
    }
  ]
}
```

- [x] **Step 6: Tarayıcıda doğrula**

Sunucuyu başlat (`npm run dev`) ve `http://localhost:5173` adresini aç. Sırayla denetle:

1. Ekranda "Başlamak için ekrana dokun." yazar. Konsolda hata yoktur.
2. Boşluk tuşuna bas. Yazı, "Çözülmüş bir küp al." ile başlayan ve bir hamle cümlesiyle biten metne döner.
3. `R` tuşuna bas. Yazı yalnızca o hamle cümlesine döner (tekrar).
4. `N` tuşuna bas. Yazı "Hamle 1. Toplam 12 hamle." ile başlar.
5. Boşluk tuşuna 11 kez bas. Her basışta yeni bir hamle cümlesi gelir.
6. Boşluk tuşuna bir kez daha bas. Yazı "Küp karıştı. Şimdi çözelim. N hamle var." ile başlar ve N en çok 22'dir. Bu, worker'ın çözümü ürettiğini gösterir.
7. Çözüm bitene kadar boşluk tuşuna bas. Yolda "Yarısını geçtik!" ve "N hamle kaldı." görülür. Sonunda "Başardın! Küp çözüldü. Yeniden oynamak için ekrana dokun." yazar.
8. Fareyle ekrana bir kez tıkla: yeni tur başlar. Hızlı iki tıklama sıradaki hamleye geçer. Basılı tutmak (yaklaşık bir saniye) hamle numarasını söyler.
9. Konsolda hiçbir aşamada hata yoktur.

Adım 6'da çözüm hiç gelmiyorsa (yazı "Bir saniye, düşünüyorum."da kalıyorsa) konsoldaki worker hatasını oku; bu, planın tarayıcıda önceden doğrulanamayan tek parçasıdır.

**Uygulama notu (12 Kasım 2026):** Adım 6 ilk denemede worker hatası verdi: `Cannot read properties of undefined (reading 'Cube')`. Neden: `cubejs/lib/solve.js` CommonJS'teki üst düzey `this` değerine güvenir (`this.Cube || require('./cube')`); Vite 8'in derleyicisi (Rolldown) bu `this` değerini `undefined` yapar. Node'da görülmediği için testler bunu yakalamaz. Düzeltme `vite.config.ts` içindedir: `optimizeDeps.rolldownOptions` ve `worker.rolldownOptions` için `context: 'globalThis'`. Bu dosya artık Task 1'deki bloktan bu iki ayarla ayrılır. Düzeltmeden sonra dokuz denetimin hepsi geçti; ayrıca sayfanın söylediği 12 karıştırma ve 16 çözüm hamlesi küp modeline uygulanınca çözülmüş küp çıktı. Uzun basış, fare basılı tutulamadığı için yapay `pointerdown`/`pointerup` olaylarıyla denendi.

- [ ] **Step 7: Sesle ve gerçek küple doğrula (insan yapar)**

Bu adımı bir ajan yapamaz; kullanıcı yapar ve sonucu bildirir.

1. Sayfayı hoparlörü açık bir cihazda aç. İlk dokunuştan sonra Türkçe ses duyulmalı. Ses yoksa veya Türkçe değilse cihazın Türkçe konuşma sesi kurulu değildir; bunu not et (taslak bölüm 7.7'deki hazır ses paketi bu durumu çözecek).
2. Çözülmüş bir küp al. Uygulamanın söylediği 12 karıştırma hamlesini yap, sonra çözüm hamlelerini yap. **Sonunda küp çözülmüş olmalı.** Bu, hamle dilinin (taslak bölüm 7.5) gerçek küpte doğru olduğunun kanıtıdır.
3. Küp çözülmüş çıkmazsa hangi cümlenin kafa karıştırdığını not et. Cümleler yalnızca `src/guide/phrases.tr.ts` içinde düzeltilir.
4. Aynı denemeyi gözlerin kapalı yap. Takıldığın yerleri not et.

- [x] **Step 8: Commit**

```bash
git add index.html src/app/style.css src/app/main.ts .claude/launch.json
git commit -m "feat: sesli demo sayfası"
```

---

## Taslak karşılığı

| Taslak bölümü | Bu planda | Nerede |
|---|---|---|
| 5.2 İki aşamalı çözücü | Var | Task 5 |
| 6.5 Dokunma denetimleri (tek, çift, uzun) | Var | Task 9, 11, 12 |
| 6.5 İlerleme bildirimi | Var | Task 11 |
| 7.1 `cube`, `solver`, `guide`, `speech`, `ui`, `app` modülleri | Var | Task 1–12 |
| 7.1 Çözücünün worker'da çalışması | Var | Task 10, 12 |
| 7.3 Küp geçerlilik denetimi | Var | Task 3 |
| 7.5 Hamle dili tablosu ve dil kuralları | Var | Task 6 |
| 7.5 Cümlelerin tek dosyada durması | Var | Task 6 |
| 7.7 Konuşma, hız ayarı | Var (hız seçimi arayüzü yok, yalnızca `Speaker.rate`) | Task 8 |
| 9 Eşlikçi görünümü | Kısmen: yalnızca söylenen cümlenin yazısı | Task 12 |
| 10 Rastgele 1000 karışıklık testi | Var | Task 5 |
| 6.1, 6.3, 6.4, 7.2, 7.3 renk sınıflandırma ve yön düzeltme | Yok | Plan 2 |
| 6.2 Alıştırma | Yok | Plan 5 (Ders 1) |
| 7.4 Tutuş yönü, 7.6 Doğrulama ve toparlanma | Yok | Plan 3 |
| 7.7 Uyarı sesleri, titreşim, hazır ses paketi, sesli komut | Yok | Plan 3 ve cila |
| 7.8 Küp profili ve dokulu küp | Yok | Plan 4 |
| 6.7, 7.9 Öğren modu | Yok | Plan 5–6 |
| Çevrimdışı çalışma (Service Worker) | Yok | Cila |

## Bilinen sınırlar

- **Tutuş sabit varsayılır.** Demo, kullanıcının küpü elinde döndürmediğini varsayar. Döndürürse çözüm bozulur ve uygulama bunu fark edemez; fark etmek kamera gerektirir (Plan 3).
- **"Kameraya bakan yüz" kamerasız söylenir.** Demo girişinde "senden uzaktaki yüz" diye açıklanır.
- **Ekran okuyucu açıkken çift dokunuş.** TalkBack ve VoiceOver çift dokunuşu kendileri kullanır. Gerçek cihazda sınanmadı; gerekirse hareket eşlemesi Plan 3'te değişir.
- **iOS'ta ilk konuşma.** `Speaker.unlock()` ilk dokunuşta boş bir cümle söyleyerek sesi açar. Gerçek cihazda sınanmadı.
