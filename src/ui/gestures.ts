export interface TapHandlers {
  onTap(): void;
  onDoubleTap(): void;
  onLongPress(): void;
}

export interface TapOptions {
  doubleTapMs?: number;
  longPressMs?: number;
}

export interface TapRecognizer {
  down(): void;
  up(): void;
  cancel(): void;
}

/** Basma ve bırakma olaylarından tek dokunuş, çift dokunuş ve uzun basışı ayırt eder. */
export function createTapRecognizer(
  handlers: TapHandlers,
  { doubleTapMs = 350, longPressMs = 700 }: TapOptions = {},
): TapRecognizer {
  let pressTimer: ReturnType<typeof setTimeout> | undefined;
  let tapTimer: ReturnType<typeof setTimeout> | undefined;
  let longPressed = false;

  function clearTap(): void {
    clearTimeout(tapTimer);
    tapTimer = undefined;
  }

  return {
    down() {
      longPressed = false;
      clearTimeout(pressTimer);
      pressTimer = setTimeout(() => {
        longPressed = true;
        clearTap();
        handlers.onLongPress();
      }, longPressMs);
    },
    up() {
      clearTimeout(pressTimer);
      if (longPressed) return;
      if (tapTimer !== undefined) {
        clearTap();
        handlers.onDoubleTap();
        return;
      }
      tapTimer = setTimeout(() => {
        tapTimer = undefined;
        handlers.onTap();
      }, doubleTapMs);
    },
    cancel() {
      clearTimeout(pressTimer);
      clearTap();
      longPressed = false;
    },
  };
}
