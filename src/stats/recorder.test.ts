import { describe, expect, it } from 'vitest';
import { clearEvents, createLogger, loadEvents, rememberParticipant, currentParticipant } from './recorder';

function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (key) => data.get(key) ?? null,
    key: (index) => [...data.keys()][index] ?? null,
    removeItem: (key) => void data.delete(key),
    setItem: (key, value) => void data.set(key, value),
  };
}

describe('denek kodu', () => {
  it('?denek=D01 kodu saklar, boş ?denek= kaydı durdurur', () => {
    const storage = memoryStorage();
    expect(currentParticipant(storage)).toBeUndefined();
    rememberParticipant(new URLSearchParams('denek=D01'), storage);
    expect(currentParticipant(storage)).toBe('D01');
    rememberParticipant(new URLSearchParams('coz'), storage);
    expect(currentParticipant(storage)).toBe('D01');
    rememberParticipant(new URLSearchParams('denek='), storage);
    expect(currentParticipant(storage)).toBeUndefined();
  });

  it('kodu kısaltır ve boşlukları temizler', () => {
    const storage = memoryStorage();
    rememberParticipant(new URLSearchParams(`denek=${encodeURIComponent('  D 07 ')}`), storage);
    expect(currentParticipant(storage)).toBe('D 07');
  });
});

describe('createLogger', () => {
  it('denek yoksa kayıt tutmaz', () => {
    expect(createLogger({ mode: 'learn', cube: 'dokulu', storage: memoryStorage() })).toBeUndefined();
  });

  it('olayları bağlamıyla birlikte sırayla saklar', () => {
    const storage = memoryStorage();
    rememberParticipant(new URLSearchParams('denek=D01'), storage);
    let time = 100;
    const log = createLogger({ mode: 'learn', cube: 'dokulu', storage, now: () => time++, session: 'abc' });
    log?.('lesson-start', { lesson: 2, level: 'together' });
    log?.('move-correct', { lesson: 2, move: 'R', phase: 'lesson' });
    expect(loadEvents(storage)).toEqual([
      { time: 100, participant: 'D01', session: 'abc', mode: 'learn', cube: 'dokulu', type: 'lesson-start', lesson: 2, level: 'together' },
      { time: 101, participant: 'D01', session: 'abc', mode: 'learn', cube: 'dokulu', type: 'move-correct', lesson: 2, move: 'R', phase: 'lesson' },
    ]);
    clearEvents(storage);
    expect(loadEvents(storage)).toEqual([]);
  });

  it('depo hata verirse uygulamayı durdurmaz', () => {
    const storage = memoryStorage();
    rememberParticipant(new URLSearchParams('denek=D01'), storage);
    const log = createLogger({ mode: 'solve', cube: 'standart', storage });
    storage.setItem = () => {
      throw new Error('dolu');
    };
    expect(() => log?.('solve-start')).not.toThrow();
  });

  it('bozuk kaydı boş sayar', () => {
    const storage = memoryStorage();
    storage.setItem('denek-istatistik', '{bozuk');
    expect(loadEvents(storage)).toEqual([]);
  });
});
