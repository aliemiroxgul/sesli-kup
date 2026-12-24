import { describe, expect, it } from 'vitest';
import { loadProgress, recordPass, type LessonProgress } from './progress';

function fakeStorage(initial: Record<string, string> = {}): Storage {
  const data = new Map(Object.entries(initial));
  return {
    get length() { return data.size; },
    clear: () => data.clear(),
    getItem: (key) => data.get(key) ?? null,
    key: (index) => [...data.keys()][index] ?? null,
    removeItem: (key) => { data.delete(key); },
    setItem: (key, value) => { data.set(key, String(value)); },
  };
}

describe('learn/progress', () => {
  it('deposuz okuma boş ilerleme döner', () => {
    expect(loadProgress(undefined)).toEqual({ passed: [], lastLevel: {} });
  });

  it('ilerlemeyi yazar ve okur', () => {
    const storage = fakeStorage();
    const progress: LessonProgress = { passed: [0, 1], lastLevel: { 1: 'hint' } };
    recordPass(progress, 2, 'hint', storage);
    expect(loadProgress(storage)).toEqual({ passed: [0, 1, 2], lastLevel: { 1: 'hint', 2: 'hint' } });
  });

  it('aynı dersi ikinci kez geçmek kopya eklemez', () => {
    const storage = fakeStorage();
    const after = recordPass({ passed: [2], lastLevel: {} }, 2, 'alone', storage);
    expect(after.passed).toEqual([2]);
  });

  it('bozuk kayıt boş ilerleme sayılır', () => {
    expect(loadProgress(fakeStorage({ 'ogren-ilerleme': '{bozuk' }))).toEqual({ passed: [], lastLevel: {} });
    expect(loadProgress(fakeStorage({ 'ogren-ilerleme': '["dizi"]' }))).toEqual({ passed: [], lastLevel: {} });
  });

  it('atamalar hata verirse kayıt yapılmaz, uygulama çalışır', () => {
    const throwing: Storage = {
      ...fakeStorage(),
      setItem: () => { throw new Error('quota'); },
    };
    expect(() => recordPass({ passed: [], lastLevel: {} }, 0, 'together', throwing)).not.toThrow();
  });
});
