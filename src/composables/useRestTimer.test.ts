/** 組間倒數：跨頁面保留、換一堂訓練時停止。 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useRestTimer } from './useRestTimer';

const vibrate = vi.fn();

beforeEach(() => {
  vi.useFakeTimers();
  vibrate.mockClear();
  vi.stubGlobal('document', { addEventListener: vi.fn(), removeEventListener: vi.fn() });
  vi.stubGlobal('navigator', { vibrate });
});
afterEach(() => {
  useRestTimer().stop();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('組間倒數', () => {
  it('重新進入頁面時接著倒數，不重新開始', () => {
    useRestTimer().start(120, 'a');
    vi.advanceTimersByTime(20_000);
    const again = useRestTimer();
    again.keepFor('a');
    expect(again.seconds.value).toBe(100);
  });

  it('重新整理後依截止時間接續；已經過了就不倒數也不震動', () => {
    const rest = useRestTimer();
    const until = rest.start(120, 'a');
    rest.stop();
    vi.advanceTimersByTime(30_000);
    rest.resume(until, 'a');
    expect(rest.seconds.value).toBe(90);
    rest.stop();
    vi.advanceTimersByTime(100_000);
    rest.resume(until, 'a');
    vi.advanceTimersByTime(1000);
    expect(rest.seconds.value).toBe(0);
    expect(vibrate).not.toHaveBeenCalled();
  });

  it('時間到時震動一次並歸零', () => {
    const rest = useRestTimer();
    rest.start(60, 'a');
    vi.advanceTimersByTime(61_000);
    expect(rest.seconds.value).toBe(0);
    vi.advanceTimersByTime(60_000);
    expect(vibrate).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['換成另一堂', 'b'],
    ['沒有進行中的訓練', undefined],
  ])('%s時停止，之後不再震動', (_, id) => {
    const rest = useRestTimer();
    rest.start(60, 'a');
    rest.keepFor(id);
    expect(rest.seconds.value).toBe(0);
    vi.advanceTimersByTime(61_000);
    expect(vibrate).not.toHaveBeenCalled();
  });
});
