/** 完整備份檔案操作與預覽，可選用 Google Drive 或自家雲端備份。 */
import { onMounted, ref, shallowRef } from 'vue';
import { exportFile, useQuasar } from 'quasar';
import { BackupActiveWorkoutError, exportBackup, importBackup } from '@/db/backup';
import {
  authorizeDrive,
  loadLatestDriveBackup,
  prepareDriveAuthorization,
  uploadDriveBackup,
} from '@/utils/driveBackup';
import { MAX_BACKUP_BYTES, parseBackup, type AppBackup } from '@/utils/backup';
import {
  CloudBackupError,
  loadCloudBackup,
  uploadCloudBackup,
  type CloudBackupErrorCode,
} from '@/utils/cloudBackup';
import { useLogin } from '@/composables/useLogin';

const CLOUD_ERRORS: Record<CloudBackupErrorCode, string> = {
  unauthorized: '登入已過期，請再按一次重新登入。',
  not_configured: '自家雲端備份尚未設定，請改用下載或 Google Drive。',
  too_large: '備份超過雲端上限（約 1.9 MB），請改用下載或 Google Drive。',
  not_found: '自家雲端還沒有備份。',
  failed: '自家雲端操作未完成，請確認網路後重試。',
};

/** 提供下載、選檔預覽及新增副本還原。 */
export function useBackup() {
  const $q = useQuasar();
  const file = shallowRef<File | null>(null);
  const preview = shallowRef<AppBackup | null>(null);
  const busy = ref(false);
  const error = ref('');
  const driveClientId = ref('');
  const driveStatus = ref('正在檢查 Google Drive 設定…');
  const login = useLogin();

  async function prepareDrive() {
    try {
      const response = await fetch('/api/drive-config');
      if (!response.ok) throw new Error('Drive config unavailable');
      const config = (await response.json()) as { clientId?: string | null };
      if (!config.clientId) {
        driveStatus.value = 'Google Drive 尚未設定。';
        return;
      }
      await prepareDriveAuthorization();
      driveClientId.value = config.clientId;
      driveStatus.value = '';
    } catch {
      driveStatus.value = '目前無法連接 Google Drive。';
    }
  }
  onMounted(prepareDrive);

  async function drive(mode: 'upload' | 'restore') {
    if (!driveClientId.value || busy.value) return;
    busy.value = true;
    error.value = '';
    if (mode === 'restore') {
      file.value = null;
      preview.value = null;
    }
    try {
      const token = await authorizeDrive(driveClientId.value);
      if (mode === 'upload') {
        const json = JSON.stringify(await exportBackup());
        parseBackup(json);
        await uploadDriveBackup(token, json);
        $q.notify({ type: 'positive', message: '完整備份已存到 Google Drive' });
      } else {
        const json = await loadLatestDriveBackup(token);
        if (json === null) error.value = 'Google Drive 中沒有 RepRoute 備份。';
        else preview.value = parseBackup(json);
      }
    } catch {
      error.value = 'Google Drive 操作未完成，請確認網路、授權與備份格式後重試。';
    } finally {
      busy.value = false;
    }
  }
  /** 自家雲端備份；沒登入或登入過期時直接導去登入，回來後再按一次即可。 */
  async function cloud(mode: 'upload' | 'restore') {
    if (busy.value) return;
    const token = login.accessToken();
    if (!token) {
      try {
        await login.login('/backup');
      } catch {
        error.value = '無法連到登入服務，請確認網路後再試。';
      }
      return;
    }
    busy.value = true;
    error.value = '';
    if (mode === 'restore') {
      file.value = null;
      preview.value = null;
    }
    try {
      if (mode === 'upload') {
        const json = JSON.stringify(await exportBackup());
        parseBackup(json);
        await uploadCloudBackup(token, json);
        $q.notify({ type: 'positive', message: '完整備份已存到自家雲端' });
      } else {
        const json = await loadCloudBackup(token);
        if (json === null) error.value = CLOUD_ERRORS.not_found;
        else preview.value = parseBackup(json);
      }
    } catch (cause) {
      if (cause instanceof CloudBackupError) {
        // token 被拒就清掉，下一次按鈕會重新登入
        if (cause.code === 'unauthorized') login.logout();
        error.value = CLOUD_ERRORS[cause.code];
      } else error.value = '自家雲端的備份無法讀取，請確認版本與內容相容。';
    } finally {
      busy.value = false;
    }
  }
  async function download() {
    if (busy.value) return;
    busy.value = true;
    error.value = '';
    try {
      const backup = parseBackup(JSON.stringify(await exportBackup()));
      const filename = `reproute-backup-${new Date().toLocaleDateString('sv-SE')}.json`;
      const json = JSON.stringify(backup, null, 2);
      if (new TextEncoder().encode(json).byteLength > MAX_BACKUP_BYTES)
        throw new Error('Backup too large');
      if (exportFile(filename, json, { mimeType: 'application/json' }) !== true)
        throw new Error('Download blocked');
    } catch {
      error.value = '無法匯出，請確認瀏覽器允許下載、資料可讀取且備份不超過 10 MB。';
    } finally {
      busy.value = false;
    }
  }
  async function selectFile(value: File | null) {
    if (busy.value) return;
    file.value = value;
    preview.value = null;
    error.value = '';
    if (!value) return;
    if (value.size > MAX_BACKUP_BYTES) {
      error.value = '檔案太大，請選擇 10 MB 以內的完整備份。';
      return;
    }
    try {
      const backup = parseBackup(await value.text());
      if (file.value === value) preview.value = backup;
    } catch {
      if (file.value === value)
        error.value =
          '無法讀取備份，請選擇本 App 匯出的完整備份，並確認版本與內容相容。單一廠區 JSON 請到廠區清單匯入。';
    }
  }
  async function restore() {
    if (!preview.value || busy.value) return;
    busy.value = true;
    error.value = '';
    try {
      await importBackup(preview.value);
      preview.value = null;
      file.value = null;
      $q.notify({ type: 'positive', message: '完整備份已還原為新增副本，原有資料未變更' });
    } catch (cause) {
      error.value =
        cause instanceof BackupActiveWorkoutError
          ? '目前已有進行中訓練，請先結束或放棄，再匯入含進行中訓練的備份。'
          : '還原失敗，原有資料未變更。請確認儲存空間後重試。';
    } finally {
      busy.value = false;
    }
  }
  return {
    file,
    preview,
    busy,
    error,
    download,
    selectFile,
    restore,
    driveClientId,
    driveStatus,
    drive,
    cloudAvailable: login.available,
    cloudUser: login.user,
    cloud,
  };
}
