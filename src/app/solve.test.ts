import { describe, expect, it } from 'vitest';
import { SyntheticSource } from '../camera/synthetic';
import { FACES, SOLVED, type Facelets } from '../cube/facelets';
import { applyMove, applyMoves, parseMoves, type Move } from '../cube/moves';
import { randomScramble } from '../cube/scramble';
import { moveToPhrase } from '../guide/phrase';
import { tr, trScan } from '../guide/phrases.tr';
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
  return { app, source, said, dings: () => dings, run, scanAndBegin, turn, last: () => said[said.length - 1] ?? '' };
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
    const { app, source, said, scanAndBegin, turn, run, last } = setup(SCRAMBLED);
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
