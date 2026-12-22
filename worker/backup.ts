/**
 * 雲端備份：每位使用者在 D1 存一份 RepRoute 完整備份 JSON（後寫的覆蓋先寫的）。
 * 使用者只用 JWT 的 sub 區分，路由不接受由前端指定的使用者 id。
 */

/** 單份備份上限（位元組）；D1 單一值最大約 2 MB，留一點餘裕。 */
export const MAX_BACKUP_BYTES = 1_900_000;

/** 讀到的雲端備份。 */
export interface StoredBackup {
  /** 備份 JSON 原文。 */
  data: string;
  /** 上傳時間（毫秒）。 */
  updatedAt: number;
}

/** 檢查是 RepRoute 備份格式；內容細節由前端還原時再完整驗證。 */
export function isBackupJson(text: string): boolean {
  try {
    const value: unknown = JSON.parse(text);
    return (
      !!value &&
      typeof value === 'object' &&
      (value as Record<string, unknown>).format === 'reproute-backup' &&
      (value as Record<string, unknown>).version === 1
    );
  } catch {
    return false;
  }
}

/** 讀取這位使用者的備份；沒有時回傳 null。 */
export async function readBackup(db: D1Database, userId: string): Promise<StoredBackup | null> {
  const row = await db
    .prepare('SELECT data, updated_at FROM cloud_backups WHERE user_id = ?')
    .bind(userId)
    .first<{ data: string; updated_at: number }>();
  return row ? { data: row.data, updatedAt: row.updated_at } : null;
}

/** 新增或覆蓋這位使用者的備份。 */
export async function writeBackup(
  db: D1Database,
  userId: string,
  data: string,
  now: number,
): Promise<void> {
  await db
    .prepare(
      `INSERT INTO cloud_backups (user_id, data, size, updated_at) VALUES (?, ?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET data = excluded.data, size = excluded.size,
       updated_at = excluded.updated_at`,
    )
    .bind(userId, data, new TextEncoder().encode(data).byteLength, now)
    .run();
}
