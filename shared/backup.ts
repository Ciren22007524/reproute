/**
 * 前端與 Worker 共用的雲端備份設定。
 * 這個資料夾只放型別與純資料，不能 import 瀏覽器或 Worker 專屬的東西。
 */

/** 雲端備份單份上限（位元組）；D1 單一值最大約 2 MB，留一點餘裕。 */
export const CLOUD_BACKUP_MAX_BYTES = 1_900_000;

/** GET /api/backup 成功時的回應。 */
export interface CloudBackupResponse {
  /** 上傳時間（毫秒）。 */
  updatedAt: number;
  /** 備份內容，前端用 parseBackup 完整驗證後才還原。 */
  backup: unknown;
}
