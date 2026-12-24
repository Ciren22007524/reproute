/** 刪除或放棄後的一行通知與「復原」；取代事前的確認視窗。 */
import { useQuasar } from 'quasar';

/** 通知停留時間（毫秒）；比一般通知久，誤刪時來得及按復原。 */
export const UNDO_TIMEOUT_MS = 10_000;

/** 復原失敗的一般說明。 */
const UNDO_FAILED = '無法復原，資料可能已在其他分頁修改，請重新載入後查看';

/** 提供刪除、放棄完成的通知。 */
export function useDeleteNotice() {
  const $q = useQuasar();

  /**
   * 通知已完成的動作；按「復原」時執行 restore，失敗時用 describeError 說明原因。
   * @returns 提前關閉通知的函式，供復原只在目前頁面有效時使用
   */
  function notifyUndoable(
    message: string,
    restore: () => Promise<void>,
    describeError: (cause: unknown) => string = () => UNDO_FAILED,
  ): () => void {
    return $q.notify({
      message,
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
              (cause: unknown) => $q.notify({ message: describeError(cause), type: 'negative' }),
            );
          },
        },
      ],
    });
  }

  /** 通知已刪除指定名稱的資料。 */
  function notifyDeleted(name: string, restore: () => Promise<void>) {
    notifyUndoable(`已刪除「${name}」`, restore);
  }

  return { notifyDeleted, notifyUndoable, UNDO_FAILED };
}
