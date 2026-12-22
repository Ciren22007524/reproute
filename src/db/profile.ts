/**
 * 個人設定（目前只有體重）。只存在這台裝置的 localStorage，不進 IndexedDB 與備份：
 * 體重只用來粗估熱量，遺失時重新輸入即可。
 */
import { validBodyWeight } from '@/utils/calories';

const BODY_WEIGHT_KEY = 'reproute.bodyWeightKg';

/** 讀取體重；沒設定、格式錯誤或瀏覽器不允許儲存時回傳 null。 */
export function getBodyWeight(): number | null {
  try {
    const value = Number(localStorage.getItem(BODY_WEIGHT_KEY));
    return validBodyWeight(value) ? value : null;
  } catch {
    return null;
  }
}

/** 儲存體重；超出合理範圍或無法儲存時回傳 false。 */
export function setBodyWeight(value: number): boolean {
  if (!validBodyWeight(value)) return false;
  try {
    localStorage.setItem(BODY_WEIGHT_KEY, String(value));
    return true;
  } catch {
    return false;
  }
}
