/** 刪除後的一行通知與「復原」；紀錄與課表共用，取代刪除前的確認視窗。 */
import { useQuasar } from 'quasar';

/** 通知停留時間（毫秒）；比一般通知久，誤刪時來得及按復原。 */
const UNDO_TIMEOUT_MS = 10_000;

/** 提供刪除完成的通知。 */
export function useDeleteNotice() {
  const $q = useQuasar();

  /** 通知已刪除；按「復原」時執行 restore，失敗時說明原因。 */
  function notifyDeleted(name: string, restore: () => Promise<void>) {
    $q.notify({
      message: `已刪除「${name}」`,
      type: 'info',
      timeout: UNDO_TIMEOUT_MS,
      // 同名資料連續刪除時各自保留復原，不讓 Quasar 合併成一則
      group: false,
      actions: [
        {
          label: '復原',
          color: 'white',
          class: 'tap-target',
          handler: () => {
            restore().then(
              () => $q.notify({ message: '已復原', type: 'info' }),
              () =>
                $q.notify({
                  message: '無法復原，資料可能已在其他分頁修改，請重新載入後查看',
                  type: 'negative',
                }),
            );
          },
        },
      ],
    });
  }

  return { notifyDeleted };
}
