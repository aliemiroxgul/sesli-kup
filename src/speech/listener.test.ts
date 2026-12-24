import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Listener, type RecognitionLike } from './listener';

function setup() {
  const heard: string[][] = [];
  const problems: string[] = [];
  let starts = 0;
  const recognition = { start: () => { starts++; }, abort: () => recognition.onend?.() } as unknown as RecognitionLike;
  const listener = new Listener({ create: () => recognition, heard: (t) => heard.push(t), problem: (p) => problems.push(p) });
  const result = (text: string, isFinal = true) =>
    recognition.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: text }], { isFinal })] });
  return { listener, recognition, heard, problems, result, starts: () => starts };
}

describe('Listener', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it('Türkçe dinler ve tarayıcı kapatınca yeniden açar', () => {
    const { listener, recognition, result, heard, starts } = setup();
    listener.start();
    expect(recognition.lang).toBe('tr-TR');
    result('başla');
    recognition.onend?.();
    vi.advanceTimersByTime(300);
    expect(starts()).toBe(2);
    expect(heard).toEqual([['başla']]);
  });

  it('asistan konuşurken dinlemez, susunca sürdürür', () => {
    const { listener, result, heard, starts } = setup();
    listener.start();
    listener.hold();
    listener.hold();
    result('başla deyin');
    listener.release();
    vi.advanceTimersByTime(5000);
    expect(starts()).toBe(1);
    listener.release();
    expect(starts()).toBe(2);
    expect(heard).toEqual([]);
  });

  it('kullanıcı konuşurken bunu bildirir', () => {
    const { listener, result } = setup();
    listener.start();
    result('yüz', false);
    expect(listener.hearing).toBe(true);
    vi.advanceTimersByTime(4100);
    expect(listener.hearing).toBe(false);
  });

  it('izin yoksa nedenini bildirir ve denemeyi bırakır', () => {
    const { listener, recognition, problems, starts } = setup();
    listener.start();
    recognition.onerror?.({ error: 'not-allowed' });
    recognition.onend?.();
    vi.advanceTimersByTime(10_000);
    expect(problems).toEqual(['denied']);
    expect(starts()).toBe(1);
  });

  it('ağ hatasını bir kez, ancak yinelenince söyler', () => {
    const { listener, recognition, problems } = setup();
    listener.start();
    for (let i = 0; i < 6; i++) {
      recognition.onerror?.({ error: 'network' });
      recognition.onend?.();
      vi.advanceTimersByTime(5000);
    }
    expect(problems).toEqual(['offline']);
  });

  it('tarayıcı desteklemiyorsa bildirir', () => {
    const problems: string[] = [];
    new Listener({ create: () => undefined, heard: () => {}, problem: (p) => problems.push(p) }).start();
    expect(problems).toEqual(['unsupported']);
  });
});
