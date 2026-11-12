import { Speaker } from '../speech/speaker';
import { createTapRecognizer } from '../ui/gestures';

export interface PageHandlers {
  tap(): void;
  doubleTap(): void;
  longPress(): void;
  /** İlk dokunuşta bir kez çağrılır; tarayıcılar sesi ancak dokunuş içinde açar. */
  unlock?(): void;
}

export interface Page {
  caption: HTMLElement;
  view: HTMLCanvasElement;
  /** Cümleyi ekrana yazar ve söyler. */
  say(text: string): Promise<void>;
  /** Dokunma ve klavyeyi bağlar: tek dokunuş/R, çift dokunuş/boşluk/Enter, uzun basış/N. */
  bind(handlers: PageHandlers): void;
}

/** Sayfadaki ortak parçalar: dokunma alanı, yazı, kamera görünümü, konuşma. */
export function createPage(): Page {
  const surface = document.querySelector<HTMLButtonElement>('#surface');
  const caption = document.querySelector<HTMLElement>('#caption');
  const view = document.querySelector<HTMLCanvasElement>('#view');
  if (!surface || !caption || !view) throw new Error('page elements missing');

  const speaker = new Speaker(window.speechSynthesis, (text) => new SpeechSynthesisUtterance(text));

  return {
    caption,
    view,
    say: async (text) => {
      caption.textContent = text;
      await speaker.say(text);
    },
    bind(handlers) {
      let unlocked = false;
      const unlock = () => {
        if (unlocked) return;
        unlocked = true;
        speaker.unlock();
        handlers.unlock?.();
      };
      const taps = createTapRecognizer({
        onTap: handlers.tap,
        onDoubleTap: handlers.doubleTap,
        onLongPress: handlers.longPress,
      });

      surface.addEventListener('pointerdown', () => {
        unlock();
        taps.down();
      });
      surface.addEventListener('pointerup', () => taps.up());
      surface.addEventListener('pointercancel', () => taps.cancel());
      surface.addEventListener('contextmenu', (event) => event.preventDefault());

      window.addEventListener('keydown', (event) => {
        if (event.repeat) return;
        const key = event.key.toLowerCase();
        if (key !== ' ' && key !== 'enter' && key !== 'r' && key !== 'n') return;
        event.preventDefault();
        unlock();
        if (key === 'r') handlers.tap();
        else if (key === 'n') handlers.longPress();
        else handlers.doubleTap();
      });
    },
  };
}
