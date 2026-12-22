/** 備份提醒的條件：資料只在手機上，清除瀏覽器資料就會遺失，所以定期提醒。 */

/** 距離上次備份超過幾天就提醒。 */
export const BACKUP_REMINDER_DAYS = 7;

/** 至少有幾筆完成的訓練才提醒，剛開始用時不打擾。 */
export const BACKUP_REMINDER_MIN_WORKOUTS = 3;

/** 完成訓練後是否提醒備份。 */
export function shouldRemindBackup(
  lastBackupAt: number | null,
  completedWorkouts: number,
  now: number,
): boolean {
  if (completedWorkouts < BACKUP_REMINDER_MIN_WORKOUTS) return false;
  return lastBackupAt === null || now - lastBackupAt > BACKUP_REMINDER_DAYS * 86_400_000;
}
