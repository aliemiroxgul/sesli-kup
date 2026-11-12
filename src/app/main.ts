import { randomScramble } from '../cube/scramble';
import { tr } from '../guide/phrases.tr';
import { createSolverClient, type SolveResponse } from '../solver/client';
import { Speaker } from '../speech/speaker';
import { createTapRecognizer } from '../ui/gestures';
import { Demo } from './demo';
import './style.css';

const SCRAMBLE_LENGTH = 12;

const surface = document.querySelector<HTMLButtonElement>('#surface');
const caption = document.querySelector<HTMLElement>('#caption');
if (!surface || !caption) throw new Error('page elements missing');

const worker = new Worker(new URL('../solver/solver.worker.ts', import.meta.url), { type: 'module' });
const client = createSolverClient((request) => worker.postMessage(request));
worker.onmessage = (event: MessageEvent<SolveResponse>) => client.receive(event.data);

const speaker = new Speaker(window.speechSynthesis, (text) => new SpeechSynthesisUtterance(text));

const demo = new Demo({
  say: async (text) => {
    caption.textContent = text;
    await speaker.say(text);
  },
  solve: (facelets) => client.solve(facelets),
  scramble: () => randomScramble(SCRAMBLE_LENGTH),
});

const taps = createTapRecognizer({
  onTap: () => void demo.tap(),
  onDoubleTap: () => void demo.doubleTap(),
  onLongPress: () => void demo.longPress(),
});

let unlocked = false;
surface.addEventListener('pointerdown', () => {
  if (!unlocked) {
    speaker.unlock();
    unlocked = true;
  }
  taps.down();
});
surface.addEventListener('pointerup', () => taps.up());
surface.addEventListener('pointercancel', () => taps.cancel());
surface.addEventListener('contextmenu', (event) => event.preventDefault());

// Klavye: boşluk veya Enter = sıradaki hamle, R = tekrar, N = neredeyim.
window.addEventListener('keydown', (event) => {
  if (event.repeat) return;
  if (event.key === ' ' || event.key === 'Enter') {
    event.preventDefault();
    void demo.doubleTap();
  } else if (event.key.toLowerCase() === 'r') {
    void demo.tap();
  } else if (event.key.toLowerCase() === 'n') {
    void demo.longPress();
  }
});

caption.textContent = tr.idle;
