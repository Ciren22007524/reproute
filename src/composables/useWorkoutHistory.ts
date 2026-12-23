/** 讀取與刪除本機已完成訓練，不依賴登入或遠端 API。 */
import { computed, onMounted, ref, shallowRef } from 'vue';
import { useDeleteNotice } from '@/composables/useDeleteNotice';
import { deleteWorkout, listWorkouts, restoreWorkout } from '@/db/workouts';
import type { Workout } from '@/types/workout';
import { weeklyStats } from '@/utils/weeklyStats';

/** 歷史清單與刪除、復原。 */
export function useWorkoutHistory() {
  const { notifyDeleted } = useDeleteNotice();
  const workouts = shallowRef<Workout[]>([]);
  const loading = ref(true);
  const busy = ref(false);
  const error = ref('');
  /** 本週摘要；以載入清單時的時間計算。 */
  const weekly = computed(() => weeklyStats(workouts.value, Date.now()));
  async function reload() {
    loading.value = true;
    error.value = '';
    try {
      workouts.value = await listWorkouts();
    } catch {
      error.value = '無法讀取訓練紀錄，請稍後重試。';
    } finally {
      loading.value = false;
    }
  }
  onMounted(reload);
  /** 直接刪除並提供復原，不先跳確認。 */
  async function remove(workout: Workout) {
    if (busy.value) return;
    busy.value = true;
    try {
      const deleted = await deleteWorkout(workout);
      notifyDeleted(`${workout.planName}／${workout.dayName}`, async () => {
        await restoreWorkout(deleted);
        await reload();
      });
      await reload();
    } catch {
      error.value = '刪除失敗，紀錄可能已在其他分頁修改，請重新載入後重試。';
    } finally {
      busy.value = false;
    }
  }
  return { workouts, weekly, loading, busy, error, reload, remove };
}
