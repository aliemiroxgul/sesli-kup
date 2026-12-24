import { describe, expect, it, vi } from 'vitest';
import { splitSentences } from './sentences';
import { Voice, type VoiceDeps } from './voice';
import { allPhrases } from './phrase-list';

describe('splitSentences', () => {
  it('splits on sentence ends and drops empties', () => {
    expect(splitSentences('Bir. İki! Üç?  ')).toEqual(['Bir.', 'İki!', 'Üç?']);
    expect(splitSentences('   ')).toEqual([]);
    expect(splitSentences('Tek cümle')).toEqual(['Tek cümle']);
  });
});

function setup(packedSet: string[] = [], options: { synth?: boolean } = {}) {
  const log: string[] = [];
  let finishPlay: (() => void) | undefined;
  const deps: VoiceDeps = {
    packed: vi.fn(async (s: string) => (packedSet.includes(s) ? `pack:${s}` : undefined)),
    synthesize: vi.fn(async (s: string) => (options.synth ? `synth:${s}` : undefined)),
    play: vi.fn(async (clip: unknown) => {
      log.push(`play ${String(clip)}`);
    }),
    stop: vi.fn(() => {
      log.push('stop');
      finishPlay?.();
    }),
    pause: vi.fn(async () => {}),
    fallback: {
      say: vi.fn(async (text: string) => {
        log.push(`fallback ${text}`);
      }),
      unlock: vi.fn(),
      cancel: vi.fn(),
    },
  };
  return { voice: new Voice(deps, 3), deps, log, hold: (fn: () => void) => (finishPlay = fn) };
}

describe('Voice', () => {
  it('plays packed sentences in order with a gap', async () => {
    const { voice, deps, log } = setup(['Bir.', 'İki.']);
    await voice.say('Bir. İki.');
    expect(log).toEqual(['stop', 'play pack:Bir.', 'play pack:İki.']);
    expect(deps.pause).toHaveBeenCalledTimes(1);
  });

  it('synthesizes what is not packed', async () => {
    const { voice, log } = setup(['Bir.'], { synth: true });
    await voice.say('Bir. Yeni.');
    expect(log).toEqual(['stop', 'play pack:Bir.', 'play synth:Yeni.']);
  });

  it('falls back to device voice for the rest', async () => {
    const { voice, log } = setup(['Bir.']);
    await voice.say('Bir. Yok. Üç.');
    expect(log).toEqual(['stop', 'play pack:Bir.', 'fallback Yok. Üç.']);
  });

  it('a new say interrupts the old one', async () => {
    const { voice, deps, log } = setup(['Bir.', 'İki.', 'Üç.']);
    const first = voice.say('Bir. İki.');
    const second = voice.say('Üç.');
    await Promise.all([first, second]);
    expect(log).toEqual(['stop', 'stop', 'play pack:Üç.']);
    expect(deps.fallback.cancel).toHaveBeenCalledTimes(2);
  });

  it('remembers clips, retries failed ones, evicts oldest', async () => {
    const { voice, deps } = setup(['A.', 'B.', 'C.', 'D.']);
    await voice.say('A.');
    await voice.say('A.');
    expect(deps.packed).toHaveBeenCalledTimes(1);
    await voice.say('Yok.');
    await voice.say('Yok.');
    expect(deps.synthesize).toHaveBeenCalledTimes(2);
    await voice.say('B. C. D.');
    await voice.say('A.');
    expect(deps.packed).toHaveBeenCalledWith('A.');
    expect(vi.mocked(deps.packed).mock.calls.filter(([s]) => s === 'A.')).toHaveLength(2);
  });
});

describe('allPhrases', () => {
  it('dokulu küpün altı ortasını ve parça adlarını içerir', () => {
    const phrases = allPhrases();
    for (const name of ['düz', 'emojili', 'tüylü', 'zımparalı', 'simli', 'süngerli']) {
      expect(phrases).toContain(`Bu yüzün ortası ${name}.`);
    }
    expect(phrases).toContain('düz–simli kenar kaldı.');
  });

  it('lists unique, single, non-empty sentences', () => {
    const phrases = allPhrases();
    expect(phrases.length).toBeGreaterThan(500);
    expect(new Set(phrases).size).toBe(phrases.length);
    for (const phrase of phrases) {
      expect(phrase.trim()).toBe(phrase);
      expect(splitSentences(phrase)).toEqual([phrase]);
    }
  });
});
