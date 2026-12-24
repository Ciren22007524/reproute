/** 延遲自動儲存：停止輸入一下才寫入，而且同時只有一次寫入，避免自己和自己版本衝突。 */

/** 停止輸入多久後儲存（毫秒）。 */
export const AUTOSAVE_DELAY_MS = 800;

/** 自動儲存的操作。 */
export interface Autosave {
  /** 內容有變動，重新計時。 */
  schedule: () => void;
  /** 立刻儲存還沒存的內容，等到寫入結束。 */
  flush: () => Promise<void>;
  /** 取消排程並等進行中的寫入結束；手動儲存前使用。 */
  settle: () => Promise<void>;
}

/**
 * @param ready 目前有需要儲存、而且可以儲存的內容
 * @param save 寫入一次；失敗由它自己處理，不可拋出例外
 */
export function createAutosave(ready: () => boolean, save: () => Promise<void>): Autosave {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let running: Promise<void> | null = null;

  async function settle() {
    clearTimeout(timer);
    while (running) await running;
  }
  async function flush() {
    clearTimeout(timer);
    while (running) await running;
    // 檢查與開始寫入之間不能有 await，否則兩次 flush 會同時寫入
    if (!ready()) return;
    running = save().finally(() => {
      running = null;
    });
    await running;
  }
  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(() => void flush(), AUTOSAVE_DELAY_MS);
  }
  return { schedule, flush, settle };
}
