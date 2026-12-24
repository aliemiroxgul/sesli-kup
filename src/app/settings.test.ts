import { describe, expect, it } from 'vitest';
import { readSettings, saveSettings, modeHref, DEFAULT_SETTINGS } from './settings';

const storage = (raw: string | null) => ({ getItem: () => raw, setItem: (_key: string, value: string) => { raw = value; } });

describe('menu settings', () => {
  it('keeps speech on and the standard cube when no preferences exist', () => {
    expect(readSettings(storage(null))).toEqual(DEFAULT_SETTINGS);
  });
  it('recovers from corrupt or inaccessible storage', () => {
    expect(readSettings(storage('{broken'))).toEqual(DEFAULT_SETTINGS);
    expect(readSettings({ getItem() { throw new Error('denied'); } })).toEqual(DEFAULT_SETTINGS);
    expect(readSettings(storage('null'))).toEqual(DEFAULT_SETTINGS);
  });
  it('accepts only known settings with correct types', () => {
    expect(readSettings(storage('{"speech":false,"largeText":"yes","reducedMotion":true,"profile":"other"}'))).toEqual({ ...DEFAULT_SETTINGS, speech: false, reducedMotion: true });
  });
  it('persists preferences and reports storage failure', () => {
    const store = storage(null);
    const settings = { ...DEFAULT_SETTINGS, profile: 'textured' as const, speech: false };
    expect(saveSettings(settings, store)).toBe(true);
    expect(readSettings(store)).toEqual(settings);
    expect(saveSettings(settings, { setItem() { throw new Error('full'); } })).toBe(false);
  });
  it('preserves synthetic input without turning saved preferences into permanent URL overrides', () => {
    const href = modeHref('ogren', new URLSearchParams('yapay&demo'));
    const query = new URL(href, 'https://example.test/').searchParams;
    expect(query.has('ogren')).toBe(true);
    expect(query.has('demo')).toBe(false);
    expect(query.has('yapay')).toBe(true);
    expect(query.has('dokulu')).toBe(false);
  });
  it('honors an explicit textured profile even when the saved profile is standard', () => {
    expect(new URL(modeHref('coz', new URLSearchParams('dokulu')), 'https://example.test/').searchParams.has('dokulu')).toBe(true);
  });
});
