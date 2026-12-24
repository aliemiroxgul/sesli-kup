import { describe, expect, it } from 'vitest';
import { summarize, type StatEvent } from '../stats/summary';
import { SyntheticSource } from '../camera/synthetic';
import { FACES, SOLVED, type Facelets } from '../cube/facelets';
import { applyMove, applyMoves, parseMoves, type Move } from '../cube/moves';
import { randomScramble } from '../cube/scramble';
import { moveToPhrase } from '../guide/phrase';
import { tr, trScan, trTouch } from '../guide/phrases.tr';
import { texturedCube } from '../profile/textured';
import { standardCube } from '../profile/standard';
import { solve } from '../solver/solve';
import { seededRandom } from '../testing/seeded-random';
import { readFace } from '../vision/read-face';
import { SolveApp } from './solve';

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

function setup(start: Facelets, options: { failSolve?: boolean; textured?: boolean } = {}) {
  const said: string[] = [];
  let clock = 0;
  let dings = 0;
  let turnAfter = 0;
  const logged: StatEvent[] = [];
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
    log: (type, detail = {}) => {
      logged.push({ time: clock, participant: 'T1', session: 's1', mode: 'solve', cube: 'standart', type, ...detail });
    },
  }, {}, options.textured ? texturedCube : undefined);
  /** Kamerayı `ms` boyunca çalıştırır; yapay kullanıcı her okumadan sonra küpü söylendiği gibi çevirir. */
  const run = async (ms: number) => {
    for (let elapsed = 0; elapsed < ms; elapsed += 100) {
      if (turnAfter > 0) {
        source.follow(turnAfter);
        turnAfter = 0;
      }
      app.frame(readFace(source.grab(), standardCube.vision));
      clock += 100;
      for (let i = 0; i < 6; i++) await Promise.resolve();
    }
  };
  /** Taramayı bitirir ve çözümün başlamasını bekler. */
  const scanAndBegin = async () => {
    await app.tap();
    for (let i = 0; i < 150 && app.phase !== 'solve' && app.phase !== 'done'; i++) await run(100);
  };
  /** Yapay kullanıcı son söylenen hamleyi (ya da verilen hamleyi) küpte yapar. */
  const turn = (move = spokenMove(said[said.length - 1] ?? '')) => {
    if (move) source.cube = applyMove(source.cube, move);
  };
  return { app, source, said, dings: () => dings, run, scanAndBegin, turn, last: () => said[said.length - 1] ?? '', logged };
}

const SCRAMBLED = applyMoves(SOLVED, randomScramble(20, seededRandom(11)));

// F'siz çözüm birkaç hamle uzundur; yapay kamera her hamlede yeniden çizer. Paralel koşuda 5 saniyeyi aşabilir.
describe('SolveApp', { timeout: 20_000 }, () => {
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

  it('taramada tek dokunuş istenen yüzü yineler, uzun basış sırasını söyler', async () => {
    const { app, last } = setup(SCRAMBLED);
    await app.tap();
    await app.tap();
    expect(last()).toBe(trScan.faces[0]);
    await app.longPress();
    expect(last()).toBe(`${trScan.waiting(1)} ${trScan.faces[0]}`);
  });

  it('altı yüzü tarar, küpü tanır; küp geri yatırılınca çözümü kendisi başlatır', async () => {
    const { app, said, scanAndBegin, last } = setup(SCRAMBLED);
    await scanAndBegin();
    expect(app.phase).toBe('solve');
    expect(said.slice(1, 6)).toEqual(trScan.faces.slice(1));
    expect(said).toContain(`${trScan.recognized} ${trScan.returnHold}`);
    expect(last()).toMatch(new RegExp(`^\\d+ hamlede çözeceğiz\\. ${trScan.showAfter} `));
    expect(spokenMove(last())).toBeDefined();
  });

  it('kamera her hamleyi görür ve kendisi ilerler; küp çözülür', async () => {
    const { app, source, scanAndBegin, turn, run, last } = setup(SCRAMBLED);
    await scanAndBegin();
    let taps = 0;
    for (let i = 0; i < 40 && app.phase === 'solve'; i++) {
      const blind = last().endsWith(trScan.cannotSee);
      turn();
      if (blind) {
        // Kameranın göremediği hamle: kullanıcı yapınca çift dokunur.
        taps++;
        await app.doubleTap();
      } else {
        const heard = last();
        for (let wait = 0; wait < 20 && last() === heard; wait++) await run(100);
      }
    }
    expect(app.phase).toBe('done');
    expect(last()).toBe(tr.done);
    expect(nameByCenters(source.cube)).toBe(SOLVED);
    expect(taps).toBeLessThan(10);
  });

  it('başka bir hamle yapılınca çözümü yeniden hesaplar ve yine çözdürür', async () => {
    const { app, source, said, scanAndBegin, turn, run, last, logged } = setup(SCRAMBLED);
    await scanAndBegin();
    const asked = spokenMove(last());
    const other = ALL_MOVES.find((move) => move.face === 'U' && asked?.face !== 'U') ?? ALL_MOVES[3];
    turn(other);
    for (let wait = 0; wait < 30 && !last().startsWith(trScan.adjusted); wait++) await run(100);
    expect(last().startsWith(trScan.adjusted)).toBe(true);

    for (let i = 0; i < 40 && app.phase === 'solve'; i++) {
      const blind = last().endsWith(trScan.cannotSee);
      turn();
      if (blind) await app.doubleTap();
      else {
        const heard = last();
        for (let wait = 0; wait < 20 && last() === heard; wait++) await run(100);
      }
    }
    expect(app.phase).toBe('done');
    expect(nameByCenters(source.cube)).toBe(SOLVED);
    expect(said.filter((text) => text.startsWith(trScan.adjusted))).toHaveLength(1);

    // Denek kaydı: bir yanlış hamle, çözüm tamamlandı.
    const [stats] = summarize(logged).solves;
    expect(stats).toMatchObject({ attempts: 1, completed: 1, wrong: 1 });
    expect(stats?.correct).toBeGreaterThan(0);
  });

  it('çözümde tek dokunuş hamleyi yineler, uzun basış numarasını söyler', async () => {
    const { app, scanAndBegin, last } = setup(SCRAMBLED);
    await scanAndBegin();
    await app.tap();
    expect(spokenMove(last())).toBeDefined();
    await app.longPress();
    expect(last()).toMatch(/^Hamle 1\. Toplam \d+ hamle\. /);
  });

  it('çözülmüş küpü tarayınca çözülmüş olduğunu söyler', async () => {
    const { app, scanAndBegin, last } = setup(SOLVED);
    await scanAndBegin();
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

describe('SolveApp, dokulu küp', { timeout: 60_000 }, () => {
  it('tutuşu dokuyla söyler, yeri sorulunca parmakla denetim ipucu verir, bitişi dokundurur', async () => {
    const { app, said, scanAndBegin, run, turn, last } = setup(SCRAMBLED, { textured: true });
    await scanAndBegin();
    // Üst yüz taramada hep üstte kalır: beyaz (düz). Sana bakan orta tutuşa göre değişir.
    const hold = said.map((text) => /parmağınla bul: (\S+) orta üstte, (\S+) orta sana baksın/.exec(text)).find(Boolean);
    expect(hold?.[1]).toBe('düz');
    const front = hold?.[2] as string;
    expect(['tüylü', 'zımparalı', 'simli', 'süngerli']).toContain(front);
    await app.longPress();
    expect(last()).toBe(trTouch.check('düz', front));
    // Tek dokunuş hamleyi yineler; yapay kullanıcı oradan devam eder.
    await app.tap();
    for (let i = 0; i < 80 && app.phase !== 'done'; i++) {
      const before = said.length;
      turn();
      if (last().endsWith(trScan.cannotSee)) await app.doubleTap();
      for (let wait = 0; wait < 20 && said.length === before; wait++) await run(100);
    }
    expect(app.phase).toBe('done');
    expect(last()).toBe(`${tr.done} ${trTouch.finish}`);
  });

  it('standart küpte doku cümlesi söylenmez', async () => {
    const { app, said, scanAndBegin, last } = setup(SCRAMBLED);
    await scanAndBegin();
    await app.longPress();
    expect(said.some((text) => text.includes('Tutuşu parmağınla'))).toBe(false);
    expect(last()).not.toContain('Parmağınla dene');
  });
});
