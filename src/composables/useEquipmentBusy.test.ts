/** 器材被占用：查歷史紀錄期間訓練內容有變動時的處理。 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { computed, shallowRef } from 'vue';
import { exercises, exerciseById } from '@/data/exercises';
import type { Workout } from '@/types/workout';
import { newPlan, newPlanExercise } from '@/utils/plans';
import { newWorkout } from '@/utils/workouts';
import { useEquipmentBusy } from './useEquipmentBusy';

const notify = vi.fn();
vi.mock('quasar', () => ({ useQuasar: () => ({ notify }) }));

/** 查歷史紀錄期間要發生的事。 */
let whileLoading: () => void = () => undefined;
vi.mock('@/db/workouts', () => ({
  listWorkouts: () => {
    whileLoading();
    return Promise.resolve([]);
  },
}));

/** 只有一個動作，回報占用時一定會找替代動作。 */
function fixture() {
  const plan = newPlan('課表', 'single');
  const day = plan.days[0]!;
  day.exercises = [newPlanExercise('dumbbell-bench-press')];
  const workout = shallowRef<Workout | null>({ ...newWorkout(plan, day.id, null), updatedAt: 1 });
  const apply = vi.fn((next: Workout) => {
    workout.value = next;
    return Promise.resolve(true);
  });
  const { report } = useEquipmentBusy(
    workout,
    computed(() => undefined),
    apply,
    shallowRef(exercises),
    computed(() => exerciseById),
  );
  return { workout, apply, report: () => report(workout.value!.exercises[0]!.id) };
}

beforeEach(() => {
  notify.mockClear();
  whileLoading = () => undefined;
});

describe('回報器材被占用', () => {
  it('期間剛好自動儲存完成時照樣替換，並沿用最新版本與輸入', async () => {
    const { workout, apply, report } = fixture();
    whileLoading = () => {
      const [row] = workout.value!.exercises;
      const sets = row!.sets.map((set, index) => (index ? set : { ...set, weightKg: 22 }));
      workout.value = { ...workout.value!, updatedAt: 2, exercises: [{ ...row!, sets }] };
    };
    const before = workout.value!.exercises[0]!.exerciseId;
    await report();
    expect(apply).toHaveBeenCalledTimes(1);
    expect(workout.value).toMatchObject({ updatedAt: 2 });
    expect(workout.value!.exercises[0]!.exerciseId).not.toBe(before);
    expect(notify).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['訓練已結束', () => null],
    ['換成另一堂', (value: Workout) => ({ ...value, id: 'other' })],
  ])('期間%s時不處理', async (_, change) => {
    const { workout, apply, report } = fixture();
    whileLoading = () => {
      workout.value = change(workout.value!);
    };
    await report();
    expect(apply).not.toHaveBeenCalled();
    expect(notify).not.toHaveBeenCalled();
  });
});
