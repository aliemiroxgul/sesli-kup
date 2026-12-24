import { describe, expect, it } from 'vitest';
import { COMMAND_NAMES, nameAfterOkay, parseCommand, parseYesNo, type Command } from './commands';

describe('parseCommand', () => {
  it('her komutu kendi adıyla tanır', () => {
    for (const [command, name] of Object.entries(COMMAND_NAMES)) expect(parseCommand(name), name).toBe(command as Command);
  });

  it.each([
    ['BAŞLA!', 'basla'], ['hadi başlayalım', 'basla'], ['yüzeyleri tanıt', 'yuzey-tanit'], ['tekrar eder misin', 'tekrar'],
    ['ip ucu ver', 'ipucu'], ['İPUCU VER', 'ipucu'], ['daha yavaş oku', 'yavas'], ['hızlı oku', 'hizli'], ['dur', 'duraklat'],
    ['devam edelim', 'devam'], ['tamamdır', 'tamam'], ['yaptım', 'tamam'], ['oyunu bitir', 'bitir'], ['bu ne', 'yuzey-oku'], ['ön kamera', 'kamera'],
  ])('"%s" → %s', (text, command) => expect(parseCommand(text)).toBe(command));

  it('komut olmayan ve uzun konuşmaları komut saymaz', () => {
    expect(parseCommand('bugün hava güzel')).toBeUndefined();
    expect(parseCommand('annem dedi ki okul başlayınca oraya gideceğiz hep birlikte')).toBeUndefined();
  });
});

it('evet ve hayırı ayırır', () => {
  expect(parseYesNo('Evet.')).toBe('yes');
  expect(parseYesNo('hayır değil')).toBe('no');
  expect(parseYesNo('Ayşe Yılmaz')).toBeUndefined();
});

it('"tamam"dan sonra söylenen yüzey adını alır', () => {
  expect(nameAfterOkay('Tamam, keçe.')).toBe('keçe');
  expect(nameAfterOkay('tamam zımpara kağıdı')).toBe('zımpara kağıdı');
  expect(nameAfterOkay('tamam')).toBeUndefined();
  expect(nameAfterOkay('tamam devam et')).toBeUndefined();
});
