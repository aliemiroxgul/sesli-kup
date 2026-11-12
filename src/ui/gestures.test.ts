import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createTapRecognizer } from './gestures';

function setup() {
  const events: string[] = [];
  const recognizer = createTapRecognizer({
    onTap: () => events.push('tap'),
    onDoubleTap: () => events.push('double'),
    onLongPress: () => events.push('long'),
  });
  const press = (holdMs = 50) => {
    recognizer.down();
    vi.advanceTimersByTime(holdMs);
    recognizer.up();
  };
  return { events, recognizer, press };
}

describe('createTapRecognizer', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('tek dokunuşu bekleme süresi dolunca bildirir', () => {
    const { events, press } = setup();
    press();
    expect(events).toEqual([]);
    vi.advanceTimersByTime(350);
    expect(events).toEqual(['tap']);
  });

  it('hızlı iki dokunuşu çift dokunuş sayar', () => {
    const { events, press } = setup();
    press();
    vi.advanceTimersByTime(100);
    press();
    vi.advanceTimersByTime(1000);
    expect(events).toEqual(['double']);
  });

  it('aralıklı iki dokunuşu iki tek dokunuş sayar', () => {
    const { events, press } = setup();
    press();
    vi.advanceTimersByTime(400);
    press();
    vi.advanceTimersByTime(400);
    expect(events).toEqual(['tap', 'tap']);
  });

  it('uzun basışı parmak kalkmadan bildirir ve dokunuş saymaz', () => {
    const { events, recognizer } = setup();
    recognizer.down();
    vi.advanceTimersByTime(700);
    expect(events).toEqual(['long']);
    recognizer.up();
    vi.advanceTimersByTime(1000);
    expect(events).toEqual(['long']);
  });

  it('cancel bekleyen her şeyi siler', () => {
    const { events, recognizer, press } = setup();
    press();
    recognizer.down();
    recognizer.cancel();
    vi.advanceTimersByTime(2000);
    expect(events).toEqual([]);
  });
});
