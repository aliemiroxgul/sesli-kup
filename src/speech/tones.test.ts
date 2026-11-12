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
