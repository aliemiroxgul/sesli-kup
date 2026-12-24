export interface AppSettings {
  speech: boolean;
  largeText: boolean;
  reducedMotion: boolean;
  profile: 'standard' | 'textured';
}

export const DEFAULT_SETTINGS: AppSettings = {
  speech: true, largeText: false, reducedMotion: false, profile: 'standard',
};
const KEY = 'sesli-kup-settings';

export function readSettings(storage?: Pick<Storage, 'getItem'>): AppSettings {
  try {
    const value: unknown = JSON.parse((storage ?? globalThis.localStorage)?.getItem(KEY) ?? 'null');
    if (!value || typeof value !== 'object') return { ...DEFAULT_SETTINGS };
    const saved = value as Partial<AppSettings>;
    return {
      speech: typeof saved.speech === 'boolean' ? saved.speech : true,
      largeText: typeof saved.largeText === 'boolean' ? saved.largeText : false,
      reducedMotion: typeof saved.reducedMotion === 'boolean' ? saved.reducedMotion : false,
      profile: saved.profile === 'textured' ? 'textured' : 'standard',
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: AppSettings, storage?: Pick<Storage, 'setItem'>): boolean {
  try {
    const target = storage ?? globalThis.localStorage;
    if (!target) return false;
    target.setItem(KEY, JSON.stringify(settings));
    return true;
  } catch {
    return false;
  }
}

export function applySettings(settings: AppSettings): void {
  document.documentElement.dataset.largeText = String(settings.largeText);
  document.documentElement.dataset.reducedMotion = String(settings.reducedMotion);
}

export type AppMode = 'coz' | 'ogren' | 'demo' | 'deney' | 'sanal';

/** Preserve explicit input/profile flags, discard all previous session modes. */
export function modeHref(mode: AppMode, params: URLSearchParams): string {
  const next = new URLSearchParams();
  next.set(mode, '');
  if (params.has('yapay')) next.set('yapay', '');
  if (params.has('dokulu')) next.set('dokulu', '');
  return `?${next.toString()}`;
}
