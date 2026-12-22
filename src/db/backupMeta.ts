/**
 * 上次備份的時間，只存在這台裝置的 localStorage，用來決定要不要提醒備份。
 * 無法儲存時視為沒有紀錄，只會多提醒，不會漏掉。
 */
const LAST_BACKUP_KEY = 'reproute.lastBackupAt';

/** 讀取上次備份時間（毫秒）；沒有紀錄時回傳 null。 */
export function getLastBackupAt(): number | null {
  try {
    const value = Number(localStorage.getItem(LAST_BACKUP_KEY));
    return Number.isFinite(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
}

/** 下載、Google Drive 或自家雲端備份成功後記錄時間。 */
export function markBackedUp(now = Date.now()) {
  try {
    localStorage.setItem(LAST_BACKUP_KEY, String(now));
  } catch {
    // 無法記錄時下次仍會提醒
  }
}
