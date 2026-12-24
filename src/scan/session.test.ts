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
    expect(last()).toBe(`${trScan.hints.duplicate} ${trScan.faces[1]}`);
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

  it('aynı yön üst üste gelince cümleyi artırır: biraz sola → biraz daha sola', async () => {
    const { session, said, wait } = setup();
    await session.start();
    await wait(2500);
    session.handle(face(0, { center: { x: 0.2, y: 0.5 } }));
    await wait(100);
    await wait(5100);
    session.handle(face(0, { center: { x: 0.2, y: 0.5 } }));
    expect(said.slice(1)).toEqual([trScan.hints.left, trScan.hintsMore.left]);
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
