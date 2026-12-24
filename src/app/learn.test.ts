import { describe, expect, it } from 'vitest';
import { summarize, type StatEvent } from '../stats/summary';
import { SyntheticSource } from '../camera/synthetic';
import { FACES, SOLVED, type Facelets } from '../cube/facelets';
import { applyMove, applyMoves, parseMoves, type Move } from '../cube/moves';
import { randomScramble } from '../cube/scramble';
import { rotateCube } from '../cube/rotate';
import { stageGoal, type Stage } from '../cube/goals';
import { nextStep, solveStage } from '../solver/lbl';
import { moveToPhrase } from '../guide/phrase';
import { trLearn, trScan } from '../guide/phrases.tr';
import { standardCube } from '../profile/standard';
import { seededRandom } from '../testing/seeded-random';
import { readFace } from '../vision/read-face';
import { LearnApp, lessonScramble } from './learn';
import { LESSONS, lessonTarget, type Lesson } from '../lessons/types';
import { solve } from '../solver/solve';

const ALL_MOVES = parseMoves("U U2 U' R R2 R' F F2 F' D D2 D' L L2 L' B B2 B'");

/** Söylenen cümledeki hamleyi bulur. */
function spokenMove(text: string): Move | undefined {
  return ALL_MOVES.find((move) => text.includes(moveToPhrase(move)));
}

/** Her rengi, merkezinin bulunduğu yüzün harfiyle adlandırır. */
function nameByCenters(cube: string): Facelets {
  const names = new Map(FACES.map((face, index) => [cube[index * 9 + 4], face]));
  return [...cube].map((color) => names.get(color) ?? '?').join('');
}

const STORE_KEY = 'ogren-ilerleme';

function fakeStorage(passed: number[]): Storage {
  const data = new Map<string, string>([[STORE_KEY, JSON.stringify({ passed, lastLevel: {} })]]);
  return {
    get length() { return data.size; },
    clear: () => data.clear(),
    getItem: (key) => data.get(key) ?? null,
    key: (index) => [...data.keys()][index] ?? null,
    removeItem: (key) => { data.delete(key); },
    setItem: (key, value) => { data.set(key, String(value)); },
  };
}

function setup(start: Facelets, passed: number[], withSolver = false) {
  const said: string[] = [];
  const logged: StatEvent[] = [];
  let clock = 0;
  let turnAfter = 0;
  const source = new SyntheticSource(start, { width: 320, height: 240, random: seededRandom(9) });
  const storage = fakeStorage(passed);
  const app = new LearnApp(
    {
      say: async (text) => { said.push(text); },
      ding: () => {},
      tone: () => {},
      now: () => clock,
      captured: (faces) => { turnAfter = faces; },
      log: (type, detail = {}) => {
        logged.push({ time: clock, participant: 'T1', session: 's1', mode: 'learn', cube: 'standart', type, ...detail });
      },
      ...(withSolver ? { solve: async (facelets: Facelets) => solve(facelets) } : {}),
    },
    { profile: standardCube, storage, random: seededRandom(21) },
  );
  const run = async (steps = 3) => {
    for (let i = 0; i < steps; i++) {
      if (turnAfter > 0) {
        source.follow(turnAfter);
        turnAfter = 0;
      }
      app.frame(readFace(source.grab(), standardCube.vision));
      clock += 100;
      for (let j = 0; j < 6; j++) await Promise.resolve();
    }
  };
  const last = () => said[said.length - 1] ?? '';
  /** Yapay kullanıcı son söylenen hamleyi küpte yapar; topaçta beklenen dönüşü yapar. */
  const perform = async (): Promise<boolean> => {
    const text = last();
    // Topaç dönüşü yalnızca söylenen cümleden anlaşılır; gerçek kullanıcı da yalnızca onu duyar.
    const spin = app.mode === 'stage' ? ([1, 2, 3] as const).find((turns) => text.endsWith(trLearn.spin[turns])) : undefined;
    if (spin !== undefined) {
      source.cube = rotateCube(source.cube, 'y', spin);
      for (let wait = 0; wait < 20 && last() === text; wait++) await run(1);
      return true;
    }
    const blind = text.endsWith(trScan.cannotSee);
    const move = spokenMove(text);
    if (!move) return false;
    source.cube = applyMove(source.cube, move);
    if (blind) await app.doubleTap();
    const heard = last();
    for (let wait = 0; wait < 20 && last() === heard; wait++) await run(1);
    return true;
  };
  /** Guided çalışırken söylenen her eylemi yapar; mod değişene dek döner. */
  const act = async (until: (text: string) => boolean, limit = 400): Promise<void> => {
    for (let i = 0; i < limit; i++) {
      if (until(last())) return;
      const acted = await perform();
      if (!acted) await run(3);
    }
  };
  return { app, source, said, run, last, perform, act, logged };
}

const SCRAMBLED = applyMoves(SOLVED, randomScramble(20, seededRandom(11)));

describe('LearnApp, Ders 2 (İlk artı)', () => {
  it('üç turu üç destek düzeyiyle baştan sona geçirir ve dersi geçer', async () => {
    const { app, source, said, act, last, run, logged } = setup(SCRAMBLED, [0, 1]);
    await app.tap();
    expect(last()).toContain('Ders 2, İlk artı');

    // Birlikte yap: hamleler kamerayla izlenir.
    await act((text) => text.includes(trLearn.auditStart) || text.includes(trLearn.auditPass('artı')));
    for (let i = 0; i < 40 && !said.includes(trLearn.auditPass('artı')); i++) await run(5);
    expect(said).toContain(trLearn.auditPass('artı'));

    // İpucuyla yap: karıştırma söylenir, kullanıcı aşamayı kendisi kurar, denetime gider.
    await act((text) => text.includes(trLearn.touchWhenDone), 200);
    source.cube = solveStage(source.cube, 'daisy').cube;
    source.cube = solveStage(source.cube, 'cross').cube;
    await app.doubleTap();
    await run(80);
    expect(said).toContain(trLearn.auditPass('artı'));

    // Kendin yap: denetim geçilirse ders tamamlanır.
    await act((text) => text.includes(trLearn.touchWhenDone), 200);
    source.cube = solveStage(source.cube, 'daisy').cube;
    source.cube = solveStage(source.cube, 'cross').cube;
    await app.doubleTap();
    await run(80);
    expect(said).toContain(`${trLearn.lessonDone('Ders 2, İlk artı')} ${trLearn.badge}`);

    // Denek kaydı: üç düzey, denetimler ve hamleler yazılır; özet "öğrendi" der.
    const types = logged.map((event) => event.type);
    expect(types[0]).toBe('lesson-start');
    expect(types.filter((type) => type === 'level-up')).toHaveLength(2);
    expect(types.filter((type) => type === 'audit-pass')).toHaveLength(3);
    expect(types.at(-1)).toBe('lesson-complete');
    const [lesson] = summarize(logged).lessons;
    expect(lesson).toMatchObject({ lesson: 2, completed: true, maxLevel: 'alone', verdict: 'öğrendi', wrong: 0 });
    expect(lesson?.correct).toBeGreaterThan(0);
  }, 120_000);

  it('denetimden geçemeyen kullanıcıya yerinde ve eksik parça söylenir', async () => {
    const { app, source, said, act, last, run } = setup(SCRAMBLED, [0, 1]);
    await app.tap();
    // Birlikte yap turunu tamamla.
    await act((text) => text.includes(trLearn.auditStart) || text.includes(trLearn.auditPass('artı')));
    for (let i = 0; i < 40 && !said.includes(trLearn.auditPass('artı')); i++) await run(5);

    // İpucuyla yap turunda hiçbir şey yapmadan denetime git.
    await act((text) => text.includes(trLearn.touchWhenDone), 200);
    await app.doubleTap();
    await run(80);
    // Denetim başarısız sözü söylenir; ardından ipucu akışı devam eder.
    expect(said.some((text) => /Henüz olmadı\. \d+ kenar yerinde\. .+ kenar kaldı\./.test(text))).toBe(true);

    // Üç başarısızlıktan sonra birlikte yapma önerisi gelir.
    for (let attempt = 0; attempt < 2; attempt++) {
      await act((text) => text.includes(trLearn.touchWhenDone), 200);
      await app.doubleTap();
      await run(80);
    }
    expect(said.some((text) => text.includes(trLearn.offerTogether))).toBe(true);
  }, 120_000);

  it('ipucuyla yap: parça parça ilerleyen kullanıcı başarısız sayılmaz ve geri söktürülmez', async () => {
    const { app, source, said, act, last, run } = setup(SCRAMBLED, [0, 1]);
    await app.tap();
    await act((text) => text.includes(trLearn.auditStart) || text.includes(trLearn.auditPass('artı')));
    for (let i = 0; i < 40 && !said.includes(trLearn.auditPass('artı')); i++) await run(5);
    await act((text) => text.includes(trLearn.touchWhenDone), 200);
    const hintStart = said.length;

    const score = (cube: Facelets) => 2 * stageGoal('cross')(cube).placed.length + stageGoal('daisy')(cube).placed.length;
    const stageOf = (cube: Facelets): Stage =>
      stageGoal('cross')(cube).placed.length > 0 || stageGoal('daisy')(cube).done ? 'cross' : 'daisy';
    /** Kullanıcı bir parçayı bir basamak ilerletir: papatyaya çıkarır ya da artıya indirir. */
    const advance = () => {
      const before = score(source.cube);
      for (let i = 0; i < 20 && score(source.cube) <= before; i++) {
        const step = nextStep(source.cube, stageOf(source.cube));
        if (!step) return;
        source.cube = applyMoves(source.cube, step.moves);
      }
    };
    /** İki kez dokunur ve denetimin sonucunu (yeni ipucu ya da tur geçişi) bekler. */
    const check = async () => {
      const before = said.length;
      await app.doubleTap();
      for (let i = 0; i < 80; i++) {
        const fresh = said.slice(before);
        if (fresh.some((text) => text.includes(trLearn.touchWhenDone) || text.includes(trLearn.auditPass('artı')))) return;
        await run(3);
      }
    };

    // Kullanıcı papatyayı bitirip iki kenarı artıya indirir, sonra denetletir.
    source.cube = solveStage(source.cube, 'daisy').cube;
    advance();
    advance();
    expect(stageGoal('cross')(source.cube).placed.length).toBe(2);
    await check();
    // Sıradaki ipucu yerindeki bir kenarı göstermez: yerindeki kenarlar alt kattadır.
    expect(last()).toContain('üst katta');

    // Kalan kenarları birer birer indirir; her seferinde denetletir.
    for (let i = 0; i < 6 && !stageGoal('cross')(source.cube).done; i++) {
      advance();
      await check();
    }
    const hintTurn = said.slice(hintStart);
    expect(hintTurn.filter((text) => text.includes('Henüz olmadı'))).toEqual([]);
    expect(hintTurn.some((text) => text.includes(trLearn.offerTogether))).toBe(false);
    expect(hintTurn).toContain(trLearn.hintProgress);
    expect(said.filter((text) => text === trLearn.auditPass('artı')).length).toBe(2);
  }, 120_000);

  it('renk adları küpün tutuluşuna göre değil gerçek renge göre söylenir', async () => {
    // Küp baş aşağı: beyaz altta. İlk katın rengi beyazdır; her parça cümlesinde beyaz geçer.
    const { app, said, act } = setup(rotateCube(SCRAMBLED, 'x', 2), [0, 1]);
    await app.tap();
    const isIntro = (text: string) => /^Şimdi .+ kenar yerine koyacağız\./.test(text);
    await act(isIntro);
    const intro = said.find(isIntro) ?? '';
    expect(intro).toContain('beyaz');
    expect(intro).not.toContain('sarı');
  }, 120_000);
});

describe('LearnApp, Ders 0 (Küpü tanı)', () => {
  it('her yüzün rengini sıradaki talimatla birlikte söyler', async () => {
    const { app, said, run } = setup(SCRAMBLED, []);
    await app.tap();
    for (let i = 0; i < 60 && !said.includes(`${trLearn.lessonDone('Ders 0, Küpü tanı')} ${trLearn.badge}`); i++) await run(5);
    expect(said).toContain(`${trLearn.lessonDone('Ders 0, Küpü tanı')} ${trLearn.badge}`);

    const colors = said.filter((text) => text.includes('Bu yüzün ortası'));
    expect(colors.length).toBe(6);
    // İlk beş yüzde renk, sıradaki yüzün talimatını kesmez: aynı cümlede söylenir.
    colors.slice(0, 5).forEach((text, index) => expect(text).toContain(trScan.faces[index + 1]));
    // Altı yüzün altı ayrı rengi söylenir.
    const named = colors.map((text) => /Bu yüzün ortası (\S+)\./.exec(text)?.[1]);
    expect(new Set(named).size).toBe(6);
  }, 120_000);
});

describe('LearnApp, Ders 3 (İlk kat)', () => {
  it('birlikte yap: topaç dönüşleri söylenen cümleyle yapılınca ilk kat kurulur', async () => {
    const crossed = solveStage(solveStage(SCRAMBLED, 'daisy').cube, 'cross').cube;
    const { app, said, act, last, run } = setup(crossed, [0, 1, 2]);
    await app.tap();
    expect(last()).toContain('Ders 3, İlk kat');

    await act((text) => text.includes(trLearn.auditStart) || text.includes(trLearn.auditPass('ilk kat')), 600);
    for (let i = 0; i < 40 && !said.includes(trLearn.auditPass('ilk kat')); i++) await run(5);
    expect(said).toContain(trLearn.auditPass('ilk kat'));
    // Üç ayrı dönüş cümlesinden en az ikisi kullanılmış olmalı; tek cümle yetmez.
    const spins = ([1, 2, 3] as const).filter((turns) => said.some((text) => text.endsWith(trLearn.spin[turns])));
    expect(spins.length).toBeGreaterThanOrEqual(2);
  }, 180_000);
});

describe('LearnApp, ders seçimi', () => {
  it('kimlik ve geçiş: ders seçimi sıradaki dersi önerir', async () => {
    const { app, last } = setup(SCRAMBLED, [0]);
    expect(app.suggested.id).toBe(1);
    const { app: other } = setup(SCRAMBLED, [0, 1, 2, 3]);
    expect(other.suggested.id).toBe(4);
    const { app: all } = setup(SCRAMBLED, [0, 1, 2, 3, 4, 5, 6, 7]);
    expect(all.suggested.id).toBe(7);
  });
});

describe('lessonScramble', () => {
  it('Ders 3–7: önceki derslerin kısmını bozmadan yalnızca dersin hedefini bozar', () => {
    for (const lesson of LESSONS.filter((item) => item.id >= 3)) {
      const target = lessonTarget(lesson) as Stage;
      const before = STAGES_BEFORE(lesson);
      for (let seed = 1; seed <= 15; seed++) {
        const moves = lessonScramble(SOLVED, lesson, seededRandom(seed));
        expect(moves, `ders ${lesson.id}`).toBeDefined();
        const cube = applyMoves(SOLVED, moves ?? []);
        expect(stageGoal(target)(cube).done).toBe(false);
        expect(stageGoal(before)(cube).done).toBe(true);
      }
    }
  });
});

function STAGES_BEFORE(lesson: Lesson): Stage {
  const order: Stage[] = ['daisy', 'cross', 'corners', 'middle', 'topCross', 'topEdges', 'topCorners', 'topTwist'];
  return order[order.indexOf(lesson.stages[0] as Stage) - 1] as Stage;
}

/** Dersin önceki aşamaları bitmiş, kendi işi karışık bir küp. */
function lessonStart(id: number, seed: number): Facelets {
  const lesson = LESSONS[id] as Lesson;
  return applyMoves(SOLVED, lessonScramble(SOLVED, lesson, seededRandom(seed)) ?? []);
}

describe('LearnApp, Ders 4–7', () => {
  for (const id of [4, 5, 6, 7]) {
    it(`Ders ${id}: yeni hareket tekerlemesiyle tanıtılır ve birlikte yap turu geçilir`, async () => {
      const lesson = LESSONS[id] as Lesson;
      const label = STAGE_LABELS_OF(lesson);
      const { app, said, act, run } = setup(lessonStart(id, id), LESSONS.slice(0, id).map((item) => item.id));
      await app.tap();
      expect(said.some((text) => text.includes(`Ders ${id}, ${lesson.title}`) && text.includes('Tekerlemesi:'))).toBe(true);
      await act((text) => text.includes(trLearn.auditStart) || text.includes(trLearn.auditPass(label)), 1500);
      for (let i = 0; i < 40 && !said.includes(trLearn.auditPass(label)); i++) await run(5);
      expect(said).toContain(trLearn.auditPass(label));
    }, 300_000);
  }

  it('Ders 4 ipucuyla yap: karıştırma ilk katı bozmaz; kullanıcı orta katı kurunca tur geçilir', async () => {
    const { app, source, said, act, run } = setup(lessonStart(4, 4), [0, 1, 2, 3]);
    await app.tap();
    await act((text) => text.includes(trLearn.auditStart) || text.includes(trLearn.auditPass('orta kat')), 1500);
    for (let i = 0; i < 40 && !said.includes(trLearn.auditPass('orta kat')); i++) await run(5);
    await act((text) => text.includes(trLearn.touchWhenDone), 400);
    expect(stageGoal('corners')(source.cube).done).toBe(true);
    expect(said.some((text) => text.startsWith('Karıştırma'))).toBe(false);
    source.cube = solveStage(source.cube, 'middle').cube;
    await app.doubleTap();
    await run(80);
    expect(said.filter((text) => text === trLearn.auditPass('orta kat')).length).toBe(2);
  }, 300_000);
});

function STAGE_LABELS_OF(lesson: Lesson): string {
  const labels: Record<string, string> = {
    middle: 'orta kat', topCross: 'üst artı', topEdges: 'üst kenarlar', topTwist: 'üst köşelerin yönü',
  };
  return labels[lessonTarget(lesson) as string] as string;
}

describe('LearnApp, köprü', () => {
  it('ders bitince uzun basış küpü kısa çözümle birlikte bitirtir', async () => {
    const { app, source, said, run, act } = setup(SCRAMBLED, [], true);
    void run;
    await app.tap();
    for (let i = 0; i < 60 && !said.includes(`${trLearn.lessonDone('Ders 0, Küpü tanı')} ${trLearn.badge}`); i++) await run(5);
    expect(said.some((text) => text.includes(trLearn.bridgeOffer))).toBe(true);
    await app.longPress();
    await act((text) => text.includes(trLearn.bridgeDone), 400);
    expect(said.some((text) => text.includes(trLearn.bridgeDone))).toBe(true);
    expect(nameByCenters(source.cube)).toBe(SOLVED);
  }, 300_000);
});
