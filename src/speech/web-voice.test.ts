import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { spokenSentences, WebVoice } from './web-voice';

function setup(lang = 'tr-TR') {
  const spoken: { text: string; rate: number; onend?: () => void }[] = [];
  const synth = { speak: (u: never) => spoken.push(u), cancel: () => {}, getVoices: () => [{ lang }] } as unknown as SpeechSynthesis;
  const backup = { say: vi.fn(async () => {}), unlock: vi.fn() };
  const voice = new WebVoice(synth, (text) => ({ text, rate: 1 }) as SpeechSynthesisUtterance, () => backup);
  return { voice, spoken, backup };
}

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

it('sıra sayısındaki noktada cümleyi bölmez', () => {
  expect(spokenSentences('3. yüzey kaydedildi: keçe. 4. yüzeyi gösterin.')).toEqual(['3. yüzey kaydedildi: keçe.', '4. yüzeyi gösterin.']);
});

it('cümleleri sırayla, seçilen hızda söyler', async () => {
  const { voice, spoken } = setup();
  voice.rate = 'slow';
  const said = voice.say('Bir. İki.');
  spoken[0]?.onend?.();
  await vi.advanceTimersByTimeAsync(0);
  spoken[1]?.onend?.();
  await said;
  expect(spoken.map((u) => [u.text, u.rate])).toEqual([['Bir.', 0.8], ['İki.', 0.8]]);
});

it('yeni cümle eskisini keser; kesilen söz hemen çözülür', async () => {
  const { voice, spoken } = setup();
  const first = voice.say('Bir. İki.');
  void voice.say('Üç.');
  await first;
  expect(spoken.map((u) => u.text)).toEqual(['Bir.', 'Üç.']);
});

it('tarayıcı bitişi bildirmezse takılmaz', async () => {
  const { voice } = setup();
  const said = voice.say('Merhaba.');
  await vi.advanceTimersByTimeAsync(5000);
  await expect(said).resolves.toBeUndefined();
});

it('cihazda Türkçe ses yoksa uygulamanın sesine geçer', async () => {
  const { voice, spoken, backup } = setup('en-US');
  await voice.say('Merhaba.');
  expect(spoken).toHaveLength(0);
  expect(backup.say).toHaveBeenCalledWith('Merhaba.');
});
