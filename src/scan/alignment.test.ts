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
