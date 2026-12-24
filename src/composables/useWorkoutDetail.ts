/** 歷史詳細頁：依 id 載入紀錄、修正打錯的數值並自動儲存；忽略過期的非同步回應。 */
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue';
import { onBeforeRouteLeave, onBeforeRouteUpdate, useRouter } from 'vue-router';
import { useQuasar } from 'quasar';
import { getWorkout, listWorkouts, saveQuickWorkoutPlan, updateWorkoutRecord } from '@/db/workouts';
import { createAutosave } from '@/utils/autosave';
import { personalRecords } from '@/utils/personalRecords';
import {
  setPatch,
  tracksEffort,
  updateWorkoutSet,
  workoutError,
  type SetField,
} from '@/utils/workouts';
import type { Workout } from '@/types/workout';
import { UNDO_TIMEOUT_MS, useDeleteNotice } from './useDeleteNotice';

/** 查詢與修正已完成紀錄。 */
export function useWorkoutDetail(id: () => string) {
  const $q = useQuasar();
  const router = useRouter();
  const { notifyUndoable } = useDeleteNotice();
  const savingPlan = ref(false);
  /** 畫面上的內容，包含還沒存的修改。 */
  const workout = shallowRef<Workout | null>(null);
  /** 資料庫裡的版本；個人紀錄依它計算，打到一半的數字不列入。 */
  const saved = shallowRef<Workout | null>(null);
  const history = shallowRef<Workout[]>([]);
  const records = computed(() => (saved.value ? personalRecords(saved.value, history.value) : []));
  /** 這堂有記 RIR／RPE 才顯示欄位；載入時決定，清空重填時欄位不會消失。 */
  const trackEffort = ref(false);
  const recordsFailed = ref(false);
  const loading = ref(true);
  const error = ref('');
  let generation = 0;
  /** 目前的復原通知：連續修改共用一則，復原時回到第一次修改前。 */
  let undo: { from: Workout; until: number; dismiss: () => void } | undefined;
  const dirty = computed(
    () =>
      !!workout.value &&
      JSON.stringify(workout.value.exercises) !== JSON.stringify(saved.value?.exercises),
  );

  async function load() {
    const current = ++generation;
    loading.value = true;
    workout.value = null;
    saved.value = null;
    history.value = [];
    recordsFailed.value = false;
    error.value = '';
    try {
      const value = await getWorkout(id());
      if (current !== generation || value?.status !== 'completed') return;
      workout.value = value;
      saved.value = value;
      trackEffort.value = tracksEffort([value]);
      try {
        const items = await listWorkouts();
        if (current === generation) history.value = items;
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
      void load();
    },
    { immediate: true },
  );

  const autosave = createAutosave(
    () => !!workout.value && dirty.value && !error.value && !workoutError(workout.value),
    async () => {
      const draft = workout.value;
      const before = saved.value;
      if (!draft || !before) return;
      try {
        const after = await updateWorkoutRecord(draft, before.updatedAt);
        if (workout.value?.id === after.id) saved.value = after;
        notifyEdited(before, after);
      } catch {
        error.value = '無法儲存修改，紀錄可能已在其他分頁變更，請重新載入後再改。';
      }
    },
  );
  /** 清空、停一下再重填會存兩次，復原要回到原本的數字，不是中間的空白。 */
  function notifyEdited(before: Workout, after: Workout) {
    const ongoing = undo && undo.until > Date.now() && undo.from.id === before.id;
    const from = ongoing && undo ? undo.from : before;
    undo?.dismiss();
    const dismiss = notifyUndoable('已修改紀錄', async () => {
      undo = undefined;
      await autosave.settle();
      const restored = await updateWorkoutRecord(from, after.updatedAt);
      if (workout.value?.id !== restored.id) return;
      workout.value = restored;
      saved.value = restored;
    });
    undo = { from, until: Date.now() + UNDO_TIMEOUT_MS, dismiss };
  }
  function edit(setId: string, field: SetField, value: string | number | null) {
    if (!workout.value) return;
    workout.value = updateWorkoutSet(workout.value, setId, setPatch(field, value));
    autosave.schedule();
  }

  /** 離開前先存好；數值不正確或存不進去時才詢問。 */
  async function confirmLeave(): Promise<boolean> {
    await autosave.flush();
    if (!dirty.value || !workout.value) return true;
    const reason = workoutError(workout.value) ?? error.value;
    return new Promise((resolve) => {
      $q.dialog({
        title: '尚未儲存',
        message: `${reason}要捨棄這次修改嗎？`,
        cancel: { label: '繼續編輯' },
        ok: { label: '捨棄修改', color: 'negative' },
      })
        .onOk(() => resolve(true))
        .onCancel(() => resolve(false))
        .onDismiss(() => resolve(false));
    });
  }
  async function reload() {
    if (await confirmLeave()) await load();
  }
  onBeforeRouteLeave(confirmLeave);
  onBeforeRouteUpdate(confirmLeave);
  /** 切到其他 App 時系統可能直接關掉頁面，先存起來。 */
  function saveWhenHidden() {
    if (document.visibilityState === 'hidden') void autosave.flush();
  }
  function beforeUnload(event: BeforeUnloadEvent) {
    if (!dirty.value) return;
    event.preventDefault();
    event.returnValue = '';
  }

  async function savePlan() {
    if (!workout.value?.quick || savingPlan.value) return;
    const workoutId = workout.value.id;
    const current = generation;
    savingPlan.value = true;
    error.value = '';
    try {
      const planId = await saveQuickWorkoutPlan(workoutId);
      if (current === generation) await router.push(`/plans/${planId}`);
    } catch {
      if (current === generation) error.value = '無法儲存課表，請確認儲存空間及原課表狀態。';
    } finally {
      savingPlan.value = false;
    }
  }
  onMounted(() => {
    document.addEventListener('visibilitychange', saveWhenHidden);
    window.addEventListener('beforeunload', beforeUnload);
  });
  onBeforeUnmount(() => {
    generation++;
    document.removeEventListener('visibilitychange', saveWhenHidden);
    window.removeEventListener('beforeunload', beforeUnload);
  });
  return {
    workout,
    records,
    recordsFailed,
    trackEffort,
    loading,
    error,
    reload,
    edit,
    savingPlan,
    savePlan,
  };
}
