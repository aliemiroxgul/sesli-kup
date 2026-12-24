import { describe, expect, it } from 'vitest';
import { AccountStore } from '../account/accounts';
import { SyntheticSource } from '../camera/synthetic';
import { SOLVED, type Facelets } from '../cube/facelets';
import { applyMove, applyMoves, parseMoves, type Move } from '../cube/moves';
import { randomScramble } from '../cube/scramble';
import { moveToPhrase } from '../guide/phrase';
import { voice, voiceWording, type MediaProblem } from '../guide/phrases.voice';
import { texturedCube } from '../profile/textured';
import { solve } from '../solver/solve';
import { people, solveAttempts } from '../stats/analysis';
import { createLogger, loadEvents } from '../stats/recorder';
import { DEFAULT_SURFACES } from '../surfaces/signature';
import { memoryStorage } from '../testing/memory-storage';
import { seededRandom } from '../testing/seeded-random';
import type { FaceReading } from '../vision/read-face';
import { readFace } from '../vision/read-face';
import { Assistant } from './assistant';

const ALL_MOVES = parseMoves("U U2 U' R R2 R' F F2 F' D D2 D' L L2 L' B B2 B'");

function setup(cube: Facelets = SOLVED) {
  const said: string[] = [];
  const storage = memoryStorage();
  const accounts = new AccountStore(storage);
  const source = new SyntheticSource(cube, { width: 320, height: 240, random: seededRandom(5) });
  const world = { clock: 0, camera: undefined as MediaProblem | undefined, open: false, rate: 'normal', hearing: false, form: false, turnAfter: 0 };
  let session = 0;
  const assistant = new Assistant({
    say: async (text) => void said.push(text),
    setRate: (rate) => (world.rate = rate),
    openCamera: async () => {
      world.open = !world.camera;
      return world.camera;
    },
    closeCamera: () => (world.open = false),
    switchCamera: async () => 'front',
    solve: async (facelets) => solve(facelets),
    ding: () => {},
    tone: () => {},
    now: () => world.clock,
    hearing: () => world.hearing,
    accounts,
    openLog: ({ name }) => {
      const shared = { cube: 'dokulu', participant: name, session: `s${++session}`, storage, now: () => world.clock };
      return { assistant: createLogger({ ...shared, mode: 'assistant' })!, solve: createLogger({ ...shared, mode: 'solve' })! };
    },
    closeLog: () => {},
    events: () => loadEvents(storage),
    captured: (faces) => (world.turnAfter = faces),
    typeName: () => (world.form = true),
  });
  const settle = async () => {
    for (let i = 0; i < 12; i++) await Promise.resolve();
  };
  const last = () => said[said.length - 1] ?? '';
  return {
    assistant, said, last, world, accounts, storage, source, settle,
    hear: async (...texts: string[]) => {
      await assistant.hear(texts);
      await settle();
    },
    /** Kamerayı `ms` boyunca çalıştırır; yapay kullanıcı her okumadan sonra küpü istendiği gibi çevirir. */
    run: async (ms: number) => {
      for (let elapsed = 0; elapsed < ms; elapsed += 100) {
        if (world.turnAfter > 0) source.follow(world.turnAfter);
        world.turnAfter = 0;
        assistant.frame(readFace(source.grab(), texturedCube.vision));
        world.clock += 100;
        await settle();
      }
    },
  };
}

function face(index: number): FaceReading {
  const { color, texture } = DEFAULT_SURFACES[index]!;
  return {
    samples: Array.from({ length: 9 }, () => color), textures: Array.from({ length: 9 }, () => texture),
    center: { x: 0.5, y: 0.5 }, size: 0.5, angle: 0, brightness: 150, glare: 0,
    origin: { x: 0, y: 0 }, u: { x: 1, y: 0 }, v: { x: 0, y: 1 },
  };
}

async function login(t: ReturnType<typeof setup>, name = 'Ayşe Yılmaz') {
  await t.assistant.tap();
  await t.hear(name);
  await t.hear('evet');
}

describe('giriş', () => {
  it('ilk dokunuşta karşılar, kamerayı açar ve adı sorar', async () => {
    const t = setup();
    await t.assistant.tap();
    expect(t.world.open).toBe(true);
    expect(t.said[0]).toContain(voice.permission);
    expect(t.last()).toBe(voice.askName);
  });

  it('"başla" sözü de aynı işi yapar; başka söz uygulamayı açmaz', async () => {
    const t = setup();
    await t.hear('merhaba');
    expect(t.assistant.state).toBe('off');
    await t.hear('başla');
    expect(t.last()).toBe(voice.askName);
  });

  it('yeni ada hesap açar, sonraki girişte aynı kişiyi "evet" ile tanır', async () => {
    const t = setup();
    await t.assistant.tap();
    await t.hear('benim adım ayşe yılmaz');
    expect(t.last()).toBe(voice.askCreate('Ayşe Yılmaz'));
    await t.hear('evet');
    expect(t.last()).toContain(voice.created('Ayşe Yılmaz'));
    await t.hear('bitir');
    expect(t.assistant.state).toBe('off');
    expect(t.world.open).toBe(false);
    await t.hear('başla');
    expect(t.last()).toContain(voice.askLast('Ayşe Yılmaz'));
    await t.hear('evet');
    expect(t.last()).toContain(voice.welcomeBack('Ayşe Yılmaz'));
    expect(t.accounts.list()).toHaveLength(1);
  });

  it('hesaba girmeden çözüm başlatmaz', async () => {
    const t = setup();
    await t.assistant.tap();
    await t.assistant.run('basla', 'voice');
    expect(t.assistant.state).toBe('name');
  });

  it('kamera izni yoksa nedenini söyler, "başla" denince yeniden dener', async () => {
    const t = setup();
    t.world.camera = 'denied';
    await login(t);
    expect(t.said.some((text) => text.includes(voice.camera.denied))).toBe(true);
    await t.hear('başla');
    expect(t.assistant.state).toBe('home');
    expect(t.last()).toBe(voice.camera.denied);
    t.world.camera = undefined;
    await t.hear('başla');
    expect(t.assistant.state).toBe('solve');
  });

  it('mikrofon yoksa ad formunu açar; dokunuşla kullanılır', async () => {
    const t = setup();
    await t.assistant.tap();
    await t.assistant.cannotListen('unsupported');
    expect(t.world.form).toBe(true);
    await t.assistant.loginAs('veli can');
    expect(t.last()).toContain(voice.menuTouch);
    await t.assistant.tap();
    expect(t.assistant.state).toBe('solve');
  });
});

describe('yüzey tanıtma', () => {
  it('altı yüzeyi "tamam" ile kaydeder, hesaba yazar ve yüzeyi adıyla okur', async () => {
    const t = setup();
    await login(t);
    await t.hear('yüzey tanıt');
    expect(t.last()).toContain(voice.calibrateFace(1));
    for (let i = 0; i < 6; i++) {
      for (let k = 0; k < 10; k++) {
        t.assistant.frame(face(i));
        t.world.clock += 100;
      }
      await t.hear(i === 3 ? 'tamam zımpara' : 'tamam');
      expect(t.last()).toContain(`${i + 1}. yüzey başarıyla kaydedildi`);
    }
    expect(t.last()).toContain(voice.calibrateDone(100));
    expect(t.accounts.find('Ayşe Yılmaz')?.account.surfaces?.[3]?.name).toBe('zımpara');
    expect(loadEvents(t.storage).filter((e) => e.type === 'calibration-face')).toHaveLength(6);

    t.assistant.frame(face(3));
    await t.hear('yüzeyi oku');
    expect(t.last()).toBe(voice.readWhole('zımpara'));
  });

  it('küp uzaktaysa ne yapılacağını söyler', async () => {
    const t = setup();
    await login(t);
    await t.hear('yüzey tanıt');
    t.world.clock += 20_000;
    t.assistant.frame({ ...face(0), size: 0.9 });
    await t.settle();
    expect(t.last()).toBe('Küpü biraz uzaklaştırın.');
  });
});

describe('komutlar', () => {
  it('okuma hızını değiştirir ve hesapta saklar', async () => {
    const t = setup();
    await login(t);
    const before = t.last();
    await t.hear('yavaş oku');
    expect(t.world.rate).toBe('slow');
    expect(t.last()).toBe(`${voice.slow} ${before}`);
    expect(t.accounts.last()?.rate).toBe('slow');
    await t.hear('tekrar et');
    expect(t.last()).toBe(before);
  });

  it('kullanıcı konuşurken yönlendirmeyle araya girmez', async () => {
    const t = setup();
    await login(t);
    await t.hear('yüzey tanıt');
    const count = t.said.length;
    t.world.clock += 20_000;
    t.world.hearing = true;
    t.assistant.frame(null);
    await t.settle();
    expect(t.said).toHaveLength(count);
  });

  it('tanımadığı kısa sözü bir kez sorar, sürekli yanıt vermez', async () => {
    const t = setup();
    await login(t);
    await t.hear('elma armut');
    expect(t.last()).toBe(voice.notUnderstood);
    const count = t.said.length;
    await t.hear('kiraz');
    expect(t.said).toHaveLength(count);
  });
});

describe('yalnızca sesle çözüm', { timeout: 60_000 }, () => {
  it('girişten bitişe kadar ekrana bir kez dokunarak küpü çözdürür ve süreyi kaydeder', async () => {
    const t = setup(applyMoves(SOLVED, randomScramble(20, seededRandom(11))));
    await login(t);
    await t.hear('başla');
    expect(t.last()).toContain('Birinci yüzeyi kameraya gösterin.');
    const spokenMove = (): Move | undefined => ALL_MOVES.find((move) => t.last().includes(moveToPhrase(move, voiceWording.guide)));
    for (let i = 0; i < 200 && !spokenMove(); i++) await t.run(100);
    expect(spokenMove()).toBeDefined();

    // Duraklatınca kamera okumaları ve süre durur.
    await t.hear('duraklat');
    const paused = t.said.length;
    await t.run(10_000);
    expect(t.said).toHaveLength(paused);
    await t.hear('devam et');
    expect(spokenMove()).toBeDefined();
    await t.hear('ipucu ver');
    expect(t.last()).toMatch(/Hamle 1/);
    for (let i = 1; i <= 5; i++) expect(t.said.some((text) => text.includes(`${i}. yüzey başarıyla kaydedildi.`))).toBe(true);

    for (let i = 0; i < 45 && t.assistant.state === 'solve'; i++) {
      const move = spokenMove();
      expect(move, t.last()).toBeDefined();
      t.source.cube = applyMove(t.source.cube, move!);
      const heard = t.last();
      if (heard.includes(voiceWording.scan.cannotSee)) await t.hear('tamam');
      else for (let wait = 0; wait < 20 && t.last() === heard; wait++) await t.run(100);
    }
    expect(t.assistant.state).toBe('home');
    expect(t.said.some((text) => text.includes(voiceWording.guide.done))).toBe(true);
    expect(t.last()).toMatch(/^Süreniz .* saniye\./);

    await t.hear('bitir');
    expect(t.last()).toContain('Bu oturumda 1 küp çözdünüz.');
    const events = loadEvents(t.storage);
    const [attempt] = solveAttempts(events);
    expect(attempt).toMatchObject({ completed: true, wrong: 0, hints: 1 });
    expect(attempt!.durationMs).toBeLessThan(t.world.clock - 9000);
    expect(people(events)[0]).toMatchObject({ participant: 'Ayşe Yılmaz', sessions: 1, completed: 1 });
    expect(events.find((e) => e.type === 'recognized')).toMatchObject({ total: 48 });
  });
});
