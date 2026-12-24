/** 自動儲存的延遲、合併與不重疊寫入。 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AUTOSAVE_DELAY_MS, createAutosave } from './autosave';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

/** 記錄同時進行的寫入數；每次寫入花 100 毫秒。 */
function fixture() {
  const state = { dirty: true, active: 0, overlap: false, saves: 0 };
  const autosave = createAutosave(
    () => state.dirty,
    async () => {
      state.active++;
      state.overlap ||= state.active > 1;
      state.dirty = false;
      await new Promise((resolve) => setTimeout(resolve, 100));
      state.active--;
      state.saves++;
    },
  );
  return { state, autosave };
}

describe('自動儲存', () => {
  it('連續輸入只在停下來後儲存一次', async () => {
    const { state, autosave } = fixture();
    autosave.schedule();
    await vi.advanceTimersByTimeAsync(AUTOSAVE_DELAY_MS - 1);
    autosave.schedule();
    await vi.advanceTimersByTimeAsync(AUTOSAVE_DELAY_MS - 1);
    expect(state.saves).toBe(0);
    await vi.advanceTimersByTimeAsync(200);
    expect(state.saves).toBe(1);
  });

  it('沒有可儲存的內容時不寫入', async () => {
    const { state, autosave } = fixture();
    state.dirty = false;
    await autosave.flush();
    expect(state.saves).toBe(0);
  });

  it('同時要求儲存時不重疊，寫入期間的新修改會再存一次', async () => {
    const { state, autosave } = fixture();
    const both = [autosave.flush(), autosave.flush()];
    await vi.advanceTimersByTimeAsync(50);
    state.dirty = true;
    await vi.advanceTimersByTimeAsync(300);
    await Promise.all(both);
    expect(state).toMatchObject({ overlap: false, saves: 2, dirty: false });
  });

  it('settle 等進行中的寫入結束，並取消還沒開始的', async () => {
    const { state, autosave } = fixture();
    void autosave.flush();
    await vi.advanceTimersByTimeAsync(0);
    state.dirty = true;
    autosave.schedule();
    const settled = autosave.settle();
    await vi.advanceTimersByTimeAsync(2000);
    await settled;
    expect(state).toMatchObject({ active: 0, saves: 1, dirty: true });
  });
});
