/** 讀取與刪除本機已完成訓練，不依賴登入或遠端 API。 */
import { computed, onMounted, ref, shallowRef } from 'vue';
import { useDeleteNotice } from '@/composables/useDeleteNotice';
import { listExercises } from '@/db/exercises';
import { deleteWorkout, listWorkouts, restoreWorkout } from '@/db/workouts';
import type { Exercise } from '@/types/exercise';
import type { Workout } from '@/types/workout';
import { muscleSets } from '@/utils/muscleSets';
import { weeklyStats } from '@/utils/weeklyStats';

/** 歷史清單與刪除、復原。 */
export function useWorkoutHistory() {
  const { notifyDeleted } = useDeleteNotice();
  const workouts = shallowRef<Workout[]>([]);
  const catalog = shallowRef<ReadonlyMap<string, Exercise>>(new Map());
  const loading = ref(true);
  const busy = ref(false);
  const error = ref('');
  /** 本週摘要；以載入清單時的時間計算。 */
  const weekly = computed(() => weeklyStats(workouts.value, Date.now()));
  /** 本週各部位組數。 */
  const muscles = computed(() => muscleSets(workouts.value, catalog.value, Date.now()));
  async function reload() {
    loading.value = true;
    error.value = '';
    try {
      const [items, exercises] = await Promise.all([listWorkouts(), listExercises()]);
      catalog.value = new Map(exercises.map((item) => [item.id, item]));
      workouts.value = items;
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
  return { workouts, weekly, muscles, loading, busy, error, reload, remove };
}
