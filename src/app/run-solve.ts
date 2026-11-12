import type { FrameSource } from '../camera/source';
import type { SyntheticSource } from '../camera/synthetic';
import { trScan } from '../guide/phrases.tr';
import type { SolverClient } from '../solver/client';
import { Tones } from '../speech/tones';
import type { Page } from './page';
import { SolveApp } from './solve';
import { watch } from './watch';

// Yapay kullanıcı, söyleneni duyup küpü çevirene kadar bu kadar bekler.
const SYNTHETIC_DELAY_MS = 1500;

/** Çöz modu: kamerayla tara, sesle çöz. `synthetic` verilirse küpü yapay kullanıcı çevirir. */
export function runSolve(page: Page, solver: SolverClient, source: FrameSource, synthetic?: SyntheticSource): void {
  const tones = new Tones(() => new AudioContext());
  const app = new SolveApp({
    say: page.say,
    solve: (facelets) => solver.solve(facelets),
    ding: () => tones.ding(),
    tone: (score) => tones.align(score),
    now: () => performance.now(),
    captured: (faces) => {
      if (synthetic) setTimeout(() => synthetic.follow(faces), SYNTHETIC_DELAY_MS);
    },
  });

  let watching = false;
  /** Kamera ilk dokunuşta açılır; tarayıcılar kamera iznini ancak dokunuş içinde sorar. */
  const withCamera = (action: () => Promise<void>) => async () => {
    if (!watching) {
      try {
        await source.start();
      } catch {
        await page.say(trScan.noCamera);
        return;
      }
      watching = true;
      watch(source, page.view, (reading) => app.frame(reading));
    }
    await action();
  };

  page.bind({
    tap: () => void withCamera(() => app.tap())(),
    doubleTap: () => void withCamera(() => app.doubleTap())(),
    longPress: () => void app.longPress(),
    unlock: () => tones.unlock(),
  });
  page.caption.textContent = trScan.welcome;
}
