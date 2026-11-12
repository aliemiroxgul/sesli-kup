import { describe, expect, it } from 'vitest';
import { Speaker } from './speaker';

interface FakeUtterance {
  text: string;
  lang: string;
  rate: number;
  voice: unknown;
  onend: (() => void) | null;
  onerror: (() => void) | null;
}

function setup(voices: { lang: string; name: string }[] = [{ lang: 'tr-TR', name: 'Türkçe' }]) {
  const spoken: FakeUtterance[] = [];
  let cancelCount = 0;
  const synth = {
    speak: (utterance: FakeUtterance) => spoken.push(utterance),
    cancel: () => {
      cancelCount++;
    },
    getVoices: () => voices,
  };
  const createUtterance = (text: string): FakeUtterance => ({
    text,
    lang: '',
    rate: 1,
    voice: null,
    onend: null,
    onerror: null,
  });
  const speaker = new Speaker(
    synth as unknown as SpeechSynthesis,
    createUtterance as unknown as (text: string) => SpeechSynthesisUtterance,
  );
  return { speaker, spoken, cancelCount: () => cancelCount };
}

describe('Speaker', () => {
  it('cümleyi Türkçe ses ve normal hızla söyler', () => {
    const { speaker, spoken } = setup();
    void speaker.say('Merhaba');
    expect(spoken).toHaveLength(1);
    expect(spoken[0]?.text).toBe('Merhaba');
    expect(spoken[0]?.lang).toBe('tr-TR');
    expect(spoken[0]?.rate).toBe(1);
    expect(spoken[0]?.voice).toEqual({ lang: 'tr-TR', name: 'Türkçe' });
  });

  it('hız ayarını uygular', () => {
    const { speaker, spoken } = setup();
    speaker.rate = 'slow';
    void speaker.say('Yavaş');
    expect(spoken[0]?.rate).toBe(0.8);
  });

  it('yeni cümleden önce süren konuşmayı keser', () => {
    const { speaker, cancelCount } = setup();
    void speaker.say('Bir');
    void speaker.say('İki');
    expect(cancelCount()).toBe(2);
  });

  it('konuşma bitince çözülür', async () => {
    const { speaker, spoken } = setup();
    let finished = false;
    const promise = speaker.say('Bitti').then(() => {
      finished = true;
    });
    await Promise.resolve();
    expect(finished).toBe(false);
    spoken[0]?.onend?.();
    await promise;
    expect(finished).toBe(true);
  });

  it('konuşma hata verince de çözülür', async () => {
    const { speaker, spoken } = setup();
    const promise = speaker.say('Hata');
    spoken[0]?.onerror?.();
    await expect(promise).resolves.toBeUndefined();
  });

  it('Türkçe ses yoksa sesi boş bırakır ve hasVoice false döner', () => {
    const { speaker, spoken } = setup([{ lang: 'en-US', name: 'English' }]);
    expect(speaker.hasVoice()).toBe(false);
    void speaker.say('Merhaba');
    expect(spoken[0]?.voice).toBeNull();
    expect(spoken[0]?.lang).toBe('tr-TR');
  });

  it('unlock boş bir cümle söyler', () => {
    const { speaker, spoken } = setup();
    speaker.unlock();
    expect(spoken[0]?.text).toBe('');
  });
});
