import { FACES } from '../cube/facelets';
import type { Move } from '../cube/moves';
import { moveToPhrase, rhymeOf } from '../guide/phrase';
import { tr, trLearn, trScan, trTouch } from '../guide/phrases.tr';
import { pieceName } from '../guide/pieces';
import { LESSONS, lessonLabel, STAGE_LABELS } from '../lessons/types';
import { LEVEL_LABELS } from '../learn/progress';
import { spokenName } from '../profile/profile';
import { standardCube } from '../profile/standard';
import { texturedCube } from '../profile/textured';
import { splitSentences } from './sentences';

/** Sayı geçen cümlelerde önceden seslendirilen en büyük sayı (çözümler 30 hamleyi nadiren geçer). */
const MAX_COUNT = 40;

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

/** Bir nesnedeki bütün sabit metinler, iç içe nesnelere ve dizilere inerek. */
function strings(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.flatMap(strings);
  if (value && typeof value === 'object') return Object.values(value).flatMap(strings);
  return [];
}

function allMoves(): Move[] {
  return FACES.flatMap((face) => ([1, 2, 3] as const).map((turns) => ({ face, turns })));
}

/** İki ve üç farklı adın sıralı bütün dizilişleri (kenar ve köşe adları için). */
function arrangements(names: readonly string[], size: number): string[][] {
  if (size === 0) return [[]];
  return names.flatMap((name) =>
    arrangements(names.filter((other) => other !== name), size - 1).map((rest) => [name, ...rest]),
  );
}

/**
 * Uygulamanın söyleyebileceği sabit cümleler: ses paketi bunlardan üretilir. Yalnızca adı ve
 * sayısı belli olanlar listelenir; ipucundaki "parça + yer" gibi sonsuz birleşimler telefonda
 * modelle seslendirilir.
 */
export function allPhrases(): string[] {
  const texts: string[] = [
    // Hamle cümlelerinin parçaları (katman adı, yön) tek başına söylenmez; tam hamleler aşağıda.
    ...strings({ ...tr, layer: {}, quarter: {}, short: {}, half: '', oneClick: '' }),
    ...strings(trScan),
    ...strings(trLearn),
    ...strings(trTouch),
    ...allMoves().map((move) => moveToPhrase(move)),
    ...Object.values(STAGE_LABELS).flatMap((label) => [trLearn.auditPass(label), trLearn.rebuildStage(label)]),
    ...range(1, MAX_COUNT).flatMap((n) => [
      tr.solveIntro(n),
      tr.remaining(n),
      trScan.plan(n),
      trLearn.bridgeIntro(n),
      tr.whereAmI(n, n),
    ]),
    trLearn.auditFail(''),
    ...range(1, 6).map((face) => trScan.waiting(face)),
  ];

  for (const [index, lesson] of LESSONS.entries()) {
    const label = lessonLabel(lesson);
    texts.push(
      label,
      lesson.goal,
      trLearn.lessonDone(label),
      trLearn.suggest(label),
      trLearn.chooseLesson(label, index + 1, LESSONS.length),
      ...(lesson.algorithms ?? []).map((algorithm) => trLearn.newMove(algorithm.name, rhymeOf(algorithm.moves))),
    );
    for (const level of Object.values(LEVEL_LABELS)) {
      for (const n of range(0, 4)) {
        for (const word of ['kenar', 'köşe']) texts.push(trLearn.whereAmI(label, level, n, word));
      }
    }
  }

  for (const profile of [standardCube, texturedCube]) {
    const names = Object.values(profile.pieceNames).map(spokenName);
    texts.push(...names.flatMap((name) => [trLearn.faceCenter(name), trTouch.faceCenter(name)]));
    const namer = (letter: string) => letter;
    for (const [size, kind] of [[2, 'edge'], [3, 'corner']] as const) {
      for (const letters of arrangements(names, size)) {
        const piece = pieceName(namer, letters, kind);
        texts.push(trLearn.pieceIntro(piece), `${piece} kaldı.`);
      }
    }
    for (const [top, front] of arrangements(names, 2)) {
      texts.push(trTouch.hold(top as string, front as string), trTouch.check(top as string, front as string));
    }
  }
  texts.push(...range(0, 4).flatMap((n) => [`${n} kenar yerinde.`, `${n} köşe yerinde.`]));

  return [...new Set(texts.flatMap(splitSentences))];
}
