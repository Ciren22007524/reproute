/**
 * 完整備份下載與備份提醒。完成訓練後若太久沒備份，通知一行並提供「下載備份」，
 * 按一下就直接下載，不另外開選單。
 */
import { exportFile, useQuasar } from 'quasar';
import { exportBackup } from '@/db/backup';
import { getLastBackupAt, markBackedUp } from '@/db/backupMeta';
import { MAX_BACKUP_BYTES, parseBackup } from '@/utils/backup';
import { BACKUP_REMINDER_DAYS, shouldRemindBackup } from '@/utils/backupReminder';

/** 下載完整備份 JSON；成功後記錄備份時間，失敗時丟出錯誤。 */
export async function downloadFullBackup(): Promise<void> {
  const backup = parseBackup(JSON.stringify(await exportBackup()));
  const filename = `reproute-backup-${new Date().toLocaleDateString('sv-SE')}.json`;
  const json = JSON.stringify(backup, null, 2);
  if (new TextEncoder().encode(json).byteLength > MAX_BACKUP_BYTES)
    throw new Error('Backup too large');
  if (exportFile(filename, json, { mimeType: 'application/json' }) !== true)
    throw new Error('Download blocked');
  markBackedUp();
}

/** 完成訓練後呼叫，依條件提醒備份。 */
export function useBackupReminder() {
  const $q = useQuasar();

  function remindAfterFinish(completedWorkouts: number) {
    if (!shouldRemindBackup(getLastBackupAt(), completedWorkouts, Date.now())) return;
    $q.notify({
      type: 'warning',
      message: `已超過 ${BACKUP_REMINDER_DAYS} 天沒有備份，資料只存在這台手機`,
      timeout: 10000,
      actions: [
        {
          label: '下載備份',
          color: 'dark',
          handler: () => {
            downloadFullBackup().then(
              () => $q.notify({ type: 'positive', message: '已下載完整備份' }),
              () =>
                $q.notify({
                  type: 'negative',
                  message: '下載失敗，請到「備份與還原」重試',
                }),
            );
          },
        },
      ],
    });
  }

  return { remindAfterFinish };
}
