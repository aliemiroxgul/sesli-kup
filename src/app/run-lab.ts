import type { FrameSource } from '../camera/source';
import { alignmentHint } from '../scan/alignment';
import { drawFrame } from '../ui/overlay';
import type { Frame } from '../vision/frame';
import type { Page } from './page';
import { watch } from './watch';

/**
 * Deney sayfası (taslak Faz 0). Adres: `?deney`. Konuşmaz; kameranın gördüğünü, bulunan ızgarayı
 * ve ölçümleri gösterir. S tuşu o anki görüntüyü fotoğraf seti için PNG olarak indirir.
 */
export function runLab(page: Page, source: FrameSource): void {
  let latest: Frame | undefined;
  let saved = 0;

  const save = () => {
    if (!latest) return;
    const canvas = document.createElement('canvas');
    drawFrame(canvas, latest);
    const link = document.createElement('a');
    link.download = `kup-${String(++saved).padStart(3, '0')}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  const begin = async () => {
    try {
      await source.start();
    } catch (error) {
      page.caption.textContent = String(error);
      return;
    }
    watch(source, page.view, (reading, frame) => {
      latest = frame;
      const numbers = reading
        ? [reading.size.toFixed(2), `${reading.angle.toFixed(0)}°`, reading.brightness.toFixed(0), reading.glare.toFixed(2)]
        : [];
      page.caption.textContent = [alignmentHint(reading), ...numbers].join(' · ');
    });
  };

  let started = false;
  page.bind({
    tap: () => {},
    doubleTap: () => {},
    longPress: () => {},
    unlock: () => {
      if (started) return;
      started = true;
      void begin();
    },
  });
  window.addEventListener('keydown', (event) => {
    if (event.key.toLowerCase() === 's') save();
  });
  page.caption.textContent = '?deney';
}
