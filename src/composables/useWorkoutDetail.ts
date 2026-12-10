/** 歷史詳細頁依 id 載入唯讀快照，忽略過期的非同步回應。 */
import { onBeforeUnmount, ref, shallowRef, watch } from 'vue';
import { useRouter } from 'vue-router';
import { getWorkout, listWorkouts, saveQuickWorkoutPlan } from '@/db/workouts';
import { personalRecords, type PersonalRecord } from '@/utils/personalRecords';
import type { Workout } from '@/types/workout';

/** 查詢已完成紀錄。 */
export function useWorkoutDetail(id: () => string) {
  const router = useRouter();
  const savingPlan = ref(false);
  const workout = shallowRef<Workout | null>(null);
  const records = shallowRef<PersonalRecord[]>([]);
  const recordsFailed = ref(false);
  const loading = ref(true);
  const error = ref('');
  let generation = 0;
  async function reload() {
    const current = ++generation;
    loading.value = true;
    workout.value = null;
    records.value = [];
    recordsFailed.value = false;
    error.value = '';
    try {
      const value = await getWorkout(id());
      if (current !== generation || value?.status !== 'completed') return;
      workout.value = value;
      try {
        const history = await listWorkouts();
        if (current === generation) records.value = personalRecords(value, history);
      } catch {
        if (current === generation) recordsFailed.value = true;
      }
    } catch {
      if (current === generation) error.value = '無法讀取紀錄，請稍後重試。';
    } finally {
      if (current === generation) loading.value = false;
    }
  }
  watch(
    id,
    () => {
      void reload();
    },
    { immediate: true },
  );
  async function savePlan() {
    const value = workout.value;
    if (!value?.quick || savingPlan.value) return;
    const current = generation;
    savingPlan.value = true;
    error.value = '';
    try {
      const planId = await saveQuickWorkoutPlan(value.id);
      if (current === generation) await router.push(`/plans/${planId}`);
    } catch {
      if (current === generation) error.value = '無法儲存課表，請確認儲存空間及原課表狀態。';
    } finally {
      savingPlan.value = false;
    }
  }
  onBeforeUnmount(() => {
    generation++;
  });
  return { workout, records, recordsFailed, loading, error, reload, savingPlan, savePlan };
}
