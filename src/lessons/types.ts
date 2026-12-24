import type { Stage } from '../cube/goals';
import { parseMoves, type Move } from '../cube/moves';
import { CORNER_CYCLE, LEFT_INSERT, RIGHT_INSERT, SUNE, TOP_CROSS, TWIST } from '../solver/lbl-last';

/** Bir dersin öğrettiği hareket dizisi: çocukça adı ve hamleleri; tekerleme hamlelerden üretilir. */
export interface LessonAlgorithm {
  name: string;
  moves: readonly Move[];
}

/** Bir dersin içeriği; ders akışı bu veriyle çalışır (Faz 6 tasarımı, bölüm 3; ana taslak 6.7). */
export interface Lesson {
  id: number;
  /** Kısa ad: "Küpü tanı". */
  title: string;
  /** Dersin başında söylenen hedef cümlesi. */
  goal: string;
  /** Sırayla kurulan aşamalar; son aşama dersin geçme koşuludur. Ders 0 ve 1'de boş. */
  stages: readonly Stage[];
  /** Derste yeni öğretilen hareket dizileri; ders başında tekerlemesiyle söylenir. */
  algorithms?: readonly LessonAlgorithm[];
  /**
   * Tur hazırlığındaki karıştırmanın yapı taşları. Bunlar önceki derslerin kurduğu kısmı
   * bozmaz; böylece karıştırma yalnızca bu dersin işini bozar. Yoksa rastgele karıştırılır.
   */
  scramble?: readonly (readonly Move[])[];
}

const SEXY = parseMoves("R U R' U'");
/** İki köşeyi ters yönlere çevirir, gerisini bozmaz: karıştırma için. */
const TWIST_PAIR = [...TWIST, ...TWIST, ...parseMoves('U'), ...TWIST, ...TWIST, ...TWIST, ...TWIST, ...parseMoves("U'")];

export const LESSONS: readonly Lesson[] = [
  { id: 0, title: 'Küpü tanı', goal: 'Bu derste küpün renklerini ve parçalarını tanıyacaksın.', stages: [] },
  { id: 1, title: 'Hamleler', goal: 'Bu derste küpün altı yüzünü çevirmeyi öğreneceksin.', stages: [] },
  { id: 2, title: 'İlk artı', goal: 'Bu dersin sonunda alt yüzde bir artı hissedeceksin.', stages: ['daisy', 'cross'] },
  {
    id: 3,
    title: 'İlk kat',
    goal: 'Bu dersin sonunda alt kat tamamen bitmiş olacak.',
    stages: ['corners'],
    scramble: [SEXY],
  },
  {
    id: 4,
    title: 'Orta kat',
    goal: 'Bu dersin sonunda alttaki iki kat bitmiş olacak.',
    stages: ['middle'],
    algorithms: [
      { name: 'sağa takma', moves: RIGHT_INSERT },
      { name: 'sola takma', moves: LEFT_INSERT },
    ],
    scramble: [RIGHT_INSERT, LEFT_INSERT],
  },
  {
    id: 5,
    title: 'Son yüzde artı',
    goal: 'Bu dersin sonunda üst yüzde bir artı olacak.',
    stages: ['topCross'],
    algorithms: [{ name: 'direksiyonlu dörtlü', moves: TOP_CROSS }],
    scramble: [TOP_CROSS],
  },
  {
    id: 6,
    title: 'Son katın kenarları',
    goal: 'Bu dersin sonunda üst kattaki dört kenar yerinde olacak.',
    stages: ['topEdges'],
    algorithms: [{ name: 'kuğu', moves: SUNE }],
    scramble: [SUNE],
  },
  {
    id: 7,
    title: 'Son katın köşeleri ve bitiş',
    goal: 'Bu dersin sonunda küp tamamen çözülmüş olacak.',
    stages: ['topCorners', 'topTwist'],
    algorithms: [
      { name: 'köşe çarkı', moves: CORNER_CYCLE },
      { name: 'köşe burgusu', moves: TWIST },
    ],
    scramble: [CORNER_CYCLE, TWIST_PAIR],
  },
];

export const STAGE_LABELS: Record<Stage, string> = {
  daisy: 'papatya',
  cross: 'artı',
  corners: 'ilk kat',
  middle: 'orta kat',
  topCross: 'üst artı',
  topEdges: 'üst kenarlar',
  topCorners: 'üst köşelerin yeri',
  topTwist: 'üst köşelerin yönü',
};

/** Dersin geçme koşulu olan son aşama. */
export function lessonTarget(lesson: Lesson): Stage | undefined {
  return lesson.stages[lesson.stages.length - 1];
}

/** Cümlelerde kullanılan tam ad: "Ders 2, İlk artı". */
export function lessonLabel(lesson: Lesson): string {
  return `Ders ${lesson.id}, ${lesson.title}`;
}
