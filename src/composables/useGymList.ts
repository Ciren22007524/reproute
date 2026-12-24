/**
 * 廠區清單頁的狀態：載入清單、新增、刪除。
 * 輸入名稱的對話框與刪除後的復原也放在這裡，頁面只需要呼叫 addGym / remove。
 */
import { onMounted, ref } from 'vue';
import { useQuasar } from 'quasar';
import { useRouter } from 'vue-router';
import { useDeleteNotice } from '@/composables/useDeleteNotice';
import { createGym, deleteGym, listGyms, restoreGym } from '@/db/gyms';
import type { Gym } from '@/types/domain';

export function useGymList() {
  const $q = useQuasar();
  const { notifyDeleted } = useDeleteNotice();
  const router = useRouter();

  /** 所有廠區，最近修改的在前 */
  const gyms = ref<Gym[]>([]);

  async function reload() {
    gyms.value = await listGyms();
  }

  onMounted(reload);

  /** 跳出輸入名稱的對話框；建立後直接進入清點頁 */
  function addGym() {
    $q.dialog({
      title: '新增廠區',
      message: '例如：健身工廠 XX 廠',
      prompt: { model: '', type: 'text', isValid: (v: string) => v.trim().length > 0 },
      cancel: true,
    }).onOk((name: string) => {
      // Quasar 的 onOk 不會等 Promise，用 void 明確表示不等待
      void createAndOpen(name);
    });
  }

  async function createAndOpen(name: string) {
    const gym = await createGym(name);
    await router.push(`/gyms/${gym.id}`);
  }

  /** 直接刪除並提供復原，不先跳確認；清點結果會一起復原 */
  async function remove(gym: Gym) {
    try {
      const deleted = await deleteGym(gym.id);
      notifyDeleted(gym.name, async () => {
        await restoreGym(deleted);
        await reload();
      });
    } catch {
      $q.notify({ type: 'negative', message: '刪除失敗，廠區可能已在其他分頁刪除' });
    }
    await reload();
  }

  return { gyms, addGym, remove, reload };
}
