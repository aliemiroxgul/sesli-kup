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
