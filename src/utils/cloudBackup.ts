/** 自家雲端備份傳輸（/api/backup），token 只放在這次請求的標頭。 */
import { CLOUD_BACKUP_MAX_BYTES, type CloudBackupResponse } from '../../shared/backup';

/** 失敗原因，畫面依此顯示訊息。 */
export type CloudBackupErrorCode =
  'unauthorized' | 'not_configured' | 'too_large' | 'not_found' | 'failed';

/** 雲端備份失敗。 */
export class CloudBackupError extends Error {
  constructor(readonly code: CloudBackupErrorCode) {
    super(`Cloud backup failed: ${code}`);
  }
}

function errorFor(status: number): CloudBackupError {
  if (status === 401) return new CloudBackupError('unauthorized');
  if (status === 503) return new CloudBackupError('not_configured');
  if (status === 413) return new CloudBackupError('too_large');
  if (status === 404) return new CloudBackupError('not_found');
  return new CloudBackupError('failed');
}

/** 上傳並覆蓋自己的雲端備份，回傳伺服器記錄的時間。 */
export async function uploadCloudBackup(token: string, json: string): Promise<number> {
  // 先在本機擋下超過雲端上限的備份，不必送出才被拒絕
  if (new TextEncoder().encode(json).byteLength > CLOUD_BACKUP_MAX_BYTES)
    throw new CloudBackupError('too_large');
  const response = await fetch('/api/backup', {
    method: 'PUT',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: json,
  });
  if (!response.ok) throw errorFor(response.status);
  return ((await response.json()) as { updatedAt: number }).updatedAt;
}

/** 讀取自己的雲端備份，回傳 JSON 字串給 parseBackup 驗證；沒有備份時回傳 null。 */
export async function loadCloudBackup(token: string): Promise<string | null> {
  const response = await fetch('/api/backup', {
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
  });
  if (response.status === 404) return null;
  if (!response.ok) throw errorFor(response.status);
  return JSON.stringify(((await response.json()) as CloudBackupResponse).backup);
}
