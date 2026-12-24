import type { FrameSource } from '../camera/source';
import { createLogger } from '../stats/recorder';
import type { SyntheticSource } from '../camera/synthetic';
import type { SolverClient } from '../solver/client';
import { trLearn } from '../guide/phrases.tr';
import { lessonLabel } from '../lessons/types';
import { standardCube } from '../profile/standard';
import type { CubeProfile } from '../profile/profile';
import { Tones } from '../speech/tones';
import type { Page } from './page';
import { LearnApp } from './learn';
import { watch } from './watch';

/** Öğren modu: dersleri çalıştırır. `synthetic` verilirse taramada yapay kullanıcı küpü çevirir. */
export function runLearn(
  page: Page,
  source: FrameSource,
  synthetic?: SyntheticSource,
  solver?: SolverClient,
  profile: CubeProfile = standardCube,
): void {
  const tones = new Tones(() => new AudioContext());
  const app = new LearnApp({
    say: page.say,
    ding: () => tones.ding(),
    tone: (score) => tones.align(score),
    now: () => performance.now(),
    show: (cube, palette) => page.showCube(cube, palette),
    log: createLogger({ mode: 'learn', cube: profile.name }),
    ...(solver ? { solve: (facelets: string) => solver.solve(facelets) } : {}),
    captured: (faces) => {
      if (synthetic) setTimeout(() => synthetic.follow(faces), 1500);
    },
  }, { profile });

  let watching = false;
  const withCamera = (action: () => Promise<void>) => async () => {
    if (!watching) {
      try {
        await source.start();
      } catch {
        await page.say(trLearn.noCamera);
        return;
      }
      watching = true;
      watch(source, page.view, (reading) => app.frame(reading), profile.vision);
    }
    await action();
  };

  page.bind({
    tap: () => void withCamera(() => app.tap())(),
    doubleTap: () => void withCamera(() => app.doubleTap())(),
    longPress: () => void app.longPress(),
    unlock: () => tones.unlock(),
  });
  // Sıradaki ders kayıtlı ilerlemeden gelir; geçilmiş dersler yeniden önerilmez.
  void page.say(`${trLearn.welcome} ${trLearn.suggest(lessonLabel(app.suggested))}`);
}
