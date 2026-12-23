/** 新版部署後載入舊分頁檔失敗時的重新載入判斷。 */
import { describe, expect, it } from 'vitest';
import { isChunkLoadError, RELOAD_GUARD_MS, shouldReload } from './chunkReload';

describe('分頁程式檔載入失敗', () => {
  it('辨識各瀏覽器的動態 import 失敗訊息', () => {
    expect(
      isChunkLoadError(new TypeError('Failed to fetch dynamically imported module: /assets/a.js')),
    ).toBe(true);
    expect(isChunkLoadError(new TypeError('Importing a module script failed.'))).toBe(true);
    expect(isChunkLoadError(new Error('error loading dynamically imported module'))).toBe(true);
  });

  it('其他錯誤不算', () => {
    expect(isChunkLoadError(new Error('Network error'))).toBe(false);
    expect(isChunkLoadError('Failed to fetch dynamically imported module')).toBe(false);
  });
});

describe('是否重新載入', () => {
  it('沒有紀錄或不同網址時重新載入', () => {
    expect(shouldReload('/history', null, 1000)).toBe(true);
    expect(shouldReload('/history', { path: '/plans', at: 1000 }, 1000)).toBe(true);
  });

  it('同一網址剛重新載入過就不再重來，避免無限重整', () => {
    expect(shouldReload('/history', { path: '/history', at: 1000 }, 1000 + RELOAD_GUARD_MS)).toBe(
      false,
    );
    expect(shouldReload('/history', { path: '/history', at: 1000 }, 1001 + RELOAD_GUARD_MS)).toBe(
      true,
    );
  });
});
