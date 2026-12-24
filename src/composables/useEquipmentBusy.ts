/** 訓練中一鍵回報器材被占用：自動往後排或換成替代動作，並提供復原。 */
import { computed, type ComputedRef, type ShallowRef } from 'vue';
import { useQuasar } from 'quasar';
import { listWorkouts } from '@/db/workouts';
import type { Exercise } from '@/types/exercise';
import type { GymInventory } from '@/types/domain';
import type { Workout } from '@/types/workout';
import { MAX_WORKOUT_SETS } from '@/utils/workouts';
import { handleBusy, isFinished, needsEquipment } from '@/utils/equipmentBusy';

/**
 * 依今日訓練狀態處理器材被占用；修改一律透過 apply 交回訓練流程儲存，
 * 這裡不直接碰資料庫。
 */
export function useEquipmentBusy(
  workout: ShallowRef<Workout | null>,
  inventory: ComputedRef<GymInventory | undefined>,
  apply: (next: Workout) => Promise<boolean>,
  exercises: ShallowRef<Exercise[]>,
  exerciseById: ComputedRef<Map<string, Exercise>>,
) {
  const $q = useQuasar();

  /** 需要器材且還沒做完的動作列，才顯示「器材被占用」。 */
  const reportable = computed(
    () =>
      workout.value?.exercises
        .filter((item) => {
          const exercise = exerciseById.value.get(item.exerciseId);
          return exercise !== undefined && needsEquipment(exercise) && !isFinished(item);
        })
        .map((item) => item.id) ?? [],
  );

  /**
   * 換回處理前的動作順序與內容；保留其他欄位，讓儲存時的版本檢查使用最新值。
   * 之後又改過紀錄就不復原，避免蓋掉新填的組。
   */
  async function undo(before: Workout, after: Workout) {
    if (!workout.value || workout.value.id !== before.id) return;
    if (
      JSON.stringify(workout.value.exercises) !== JSON.stringify(after.exercises) ||
      JSON.stringify(workout.value.busyReports) !== JSON.stringify(after.busyReports)
    ) {
      $q.notify({ message: '紀錄已經改過，無法復原', type: 'warning' });
      return;
    }
    if (
      await apply({
        ...workout.value,
        exercises: before.exercises,
        busyReports: before.busyReports ?? [],
      })
    )
      $q.notify({ message: '已復原', type: 'info' });
  }

  async function report(rowId: string) {
    let current = workout.value;
    const row = current?.exercises.find((item) => item.id === rowId);
    if (!current || !row || !reportable.value.includes(rowId)) return;
    let result = handleBusy(current, rowId, exerciseById.value, exercises.value, inventory.value);
    if (result.action === 'substituted') {
      const history = await listWorkouts().catch(() => []);
      // 等待期間自動儲存可能剛好完成，改用最新內容處理，不能讓這一下沒反應
      if (workout.value?.id !== current.id || !reportable.value.includes(rowId)) return;
      current = workout.value;
      result = handleBusy(
        current,
        rowId,
        exerciseById.value,
        exercises.value,
        inventory.value,
        history,
      );
    }
    const after = {
      ...result.workout,
      busyReports: [...(current.busyReports ?? []), Date.now()].slice(-MAX_WORKOUT_SETS),
    };
    const before = current;
    if (!(await apply(after))) return;
    $q.notify({
      type: 'info',
      message:
        result.action === 'none'
          ? '沒有可以替代的動作，等器材空出後再做'
          : result.action === 'postponed'
            ? `${row.name}往後排，先做${result.next.name}`
            : `${row.name}換成${result.substitute.name}`,
      actions: [{ label: '復原', color: 'white', handler: () => void undo(before, after) }],
    });
  }

  return { reportable, report };
}
