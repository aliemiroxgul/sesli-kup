import { createBrowserVoice } from '../speech/browser-voice';
import { createTapRecognizer } from '../ui/gestures';
import { FACES, type Facelets } from '../cube/facelets';
import type { Rgb } from '../cube/colors';
import { DEFAULT_SETTINGS, type AppSettings } from './settings';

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
  /** Eşlikçi görünümünde küpün açılımını çizer; `colors` her harfin okunan rengidir. */
  showCube(cube: Facelets, colors: Readonly<Record<string, Rgb>>): void;
  /** Dokunma ve klavyeyi bağlar: tek dokunuş/R, çift dokunuş/boşluk/Enter, uzun basış/N. */
  bind(handlers: PageHandlers): void;
}

/** Sayfadaki ortak parçalar: dokunma alanı, yazı, kamera görünümü, konuşma. */
export function createPage(settings: AppSettings = DEFAULT_SETTINGS): Page {
  const surface = document.querySelector<HTMLButtonElement>('#surface');
  const caption = document.querySelector<HTMLElement>('#caption');
  const view = document.querySelector<HTMLCanvasElement>('#view');
  if (!surface || !caption || !view) throw new Error('page elements missing');

  const transcript = document.querySelector<HTMLElement>('#transcript');
  const transcriptLines = document.querySelector<HTMLElement>('#transcript-lines');
  if (transcript) transcript.hidden = settings.speech;

  const net = document.querySelector<HTMLElement>('#net');
  const showCube = buildNet(net);

  // Ahenk Cep sesi; olmazsa cihazın kendi sesi.
  let speaker: ReturnType<typeof createBrowserVoice> | undefined;
  const voice = () => (speaker ??= createBrowserVoice());

  return {
    caption,
    view,
    showCube,
    say: async (text) => {
      caption.textContent = text;
      surface.setAttribute('aria-description', text);
      if (settings.speech) await voice().say(text);
      else if (transcriptLines) {
        // Keep sequential lesson explanations readable when there is no audio delay.
        const line = document.createElement('p');
        line.textContent = text;
        transcriptLines.append(line);
      }
    },
    bind(handlers) {
      let unlocked = false;
      const unlock = () => {
        if (unlocked) return;
        unlocked = true;
        if (settings.speech) voice().unlock();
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
      surface.addEventListener('click', (event) => {
        // Screen-reader activation has no pointer sequence.
        if (event.detail === 0) { unlock(); handlers.tap(); }
      });

      document.querySelectorAll<HTMLButtonElement>('[data-gesture]').forEach((control) => {
        control.addEventListener('click', () => {
          unlock();
          const gesture = control.dataset.gesture;
          if (gesture === 'tap') handlers.tap();
          else if (gesture === 'doubleTap') handlers.doubleTap();
          else if (gesture === 'longPress') handlers.longPress();
        });
      });

      window.addEventListener('keydown', (event) => {
        if (event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
        if (event.target !== surface && event.target !== document.body) return;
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

/** Açılımda her yüzün sol üst köşesi (sütun, satır), 3×3 kare biriminde. */
const NET_ORIGIN: Record<string, [number, number]> = {
  U: [3, 0],
  L: [0, 3],
  F: [3, 3],
  R: [6, 3],
  B: [9, 3],
  D: [3, 6],
};

/** 54 kareyi bir kez kurar; her çağrıda yalnızca renkleri günceller. */
function buildNet(net: HTMLElement | null): Page['showCube'] {
  if (!net) return () => {};
  const cells = FACES.flatMap((face) =>
    Array.from({ length: 9 }, (_, index) => {
      const cell = document.createElement('span');
      cell.className = 'cell';
      const [column, row] = NET_ORIGIN[face] as [number, number];
      cell.style.gridColumn = String(column + (index % 3) + 1);
      cell.style.gridRow = String(row + Math.floor(index / 3) + 1);
      net.append(cell);
      return cell;
    }),
  );
  net.setAttribute('aria-hidden', 'true');
  return (cube, colors) => {
    [...cube].forEach((letter, index) => {
      const rgb = colors[letter];
      const cell = cells[index];
      if (cell && rgb) cell.style.background = `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`;
    });
    net.dataset.live = 'true';
  };
}
