/**
 * 新版部署後，舊頁面要載入的分頁程式檔（chunk）可能已被新的 Service Worker 清掉。
 * 這裡判斷是不是這種錯誤，並避免重新載入後又失敗時無限重整。
 */

/** 瀏覽器載入動態 import 失敗時的錯誤訊息（Chrome、Safari、Firefox）。 */
const CHUNK_ERROR =
  /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module/i;

/** 同一個網址在這段時間內已重新載入過就不再重來（毫秒）。 */
export const RELOAD_GUARD_MS = 10_000;

/** 是否為載入分頁程式檔失敗。 */
export function isChunkLoadError(error: unknown): boolean {
  return error instanceof Error && CHUNK_ERROR.test(error.message);
}

/** 上次為同一個網址重新載入的紀錄。 */
export interface ReloadMark {
  /** 目標網址。 */
  path: string;
  /** 重新載入的時間（毫秒）。 */
  at: number;
}

/** 這次是否應該整頁重新載入：同一網址剛重新載入過就不要，避免卡在無限重整。 */
export function shouldReload(path: string, last: ReloadMark | null, now: number): boolean {
  return !last || last.path !== path || now - last.at > RELOAD_GUARD_MS;
}
