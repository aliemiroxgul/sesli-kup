import { afterEach, describe, expect, it, vi } from 'vitest';
import { waitForNarration } from './bounded';

afterEach(() => vi.useRealTimers());
describe('bounded visual narration', () => {
  it('allows a visual move to commit if speech never resolves', async () => {
    vi.useFakeTimers();
    let canceled = 0;
    const pending = waitForNarration(new Promise<void>(() => {}), () => { canceled++; });
    await vi.advanceTimersByTimeAsync(10_000);
    await expect(pending).resolves.toBeUndefined();
    expect(canceled).toBe(1);
  });
  it('clears its deadline when speech finishes and tolerates rejected speech', async () => {
    vi.useFakeTimers();
    let canceled = 0;
    await waitForNarration(Promise.resolve(), () => { canceled++; });
    await waitForNarration(Promise.reject(new Error('voice failed')), () => { canceled++; });
    await vi.advanceTimersByTimeAsync(10_000);
    expect(canceled).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
  });
});
