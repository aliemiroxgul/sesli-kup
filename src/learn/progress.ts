/** Öğren modu ilerlemesi: geçilen dersler ve her dersin son destek düzeyi. */
export interface LessonProgress {
  /** Geçilen derslerin numaraları. */
  passed: number[];
  /** Her ders için son kullanılan destek düzeyi. */
  lastLevel: Record<number, Level>;
}

export type Level = 'together' | 'hint' | 'alone';

export const LEVEL_LABELS: Record<Level, string> = {
  together: 'birlikte yap',
  hint: 'ipucuyla yap',
  alone: 'kendin yap',
};

const KEY = 'ogren-ilerleme';

function emptyProgress(): LessonProgress {
  return { passed: [], lastLevel: {} };
}

/** Kayıtlı ilerlemeyi okur; erişim hata verirse ilerleme boş sayılır. */
export function loadProgress(storage: Storage | undefined): LessonProgress {
  if (!storage) return emptyProgress();
  try {
    const raw = storage.getItem(KEY);
    if (!raw) return emptyProgress();
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return emptyProgress();
    const value = parsed as Partial<LessonProgress>;
    if (!Array.isArray(value.passed)) return emptyProgress();
    return {
      passed: value.passed.filter((id): id is number => typeof id === 'number'),
      lastLevel: typeof value.lastLevel === 'object' && value.lastLevel !== null ? (value.lastLevel as Record<number, Level>) : {},
    };
  } catch {
    return emptyProgress();
  }
}

/** İlerlemeyi yazar; erişim hata verirse kaydetmez, uygulama çalışmaya devam eder. */
export function saveProgress(storage: Storage | undefined, progress: LessonProgress): void {
  if (!storage) return;
  try {
    storage.setItem(KEY, JSON.stringify(progress));
  } catch {
    // Kayıt yapılamazsa sessizce geçilir.
  }
}

/** Dersi geçilmiş sayar ve düzeyini kaydeder; yeni ilerlemeyi döner. */
export function recordPass(
  progress: LessonProgress,
  lesson: number,
  level: Level,
  storage: Storage | undefined = globalThis.localStorage,
): LessonProgress {
  const passed = progress.passed.includes(lesson) ? progress.passed : [...progress.passed, lesson].sort((a, b) => a - b);
  const next: LessonProgress = {
    passed,
    lastLevel: { ...progress.lastLevel, [lesson]: level },
  };
  saveProgress(storage, next);
  return next;
}
