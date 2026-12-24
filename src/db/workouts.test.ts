/** 訓練的刪除、放棄、結束與各自的復原，以及唯一進行中訓練的限制。 */
import { beforeEach, describe, expect, it } from 'vitest';
import type { Workout } from '@/types/workout';
import { CREATED_AT, resetDb, sampleGym, samplePlan, sampleWorkout } from './test-helpers';
import { deleteGym } from './gyms';
import { db } from './index';
import {
  ActiveWorkoutError,
  closeForgottenWorkout,
  deleteWorkout,
  FORGOTTEN_AFTER_MS,
  getActiveWorkout,
  getWorkout,
  listWorkouts,
  reopenWorkout,
  restoreDiscardedWorkout,
  restoreWorkout,
  saveWorkout,
  startQuickWorkout,
  startWorkout,
  updateWorkoutRecord,
  WorkoutConflictError,
  WorkoutPreviewConflictError,
} from './workouts';

beforeEach(resetDb);

/** 模擬其他分頁在之後又改過這筆資料。 */
async function touch(workout: Workout): Promise<Workout> {
  const changed = { ...workout, dayName: '改過', updatedAt: workout.updatedAt + 1 };
  await db.workouts.put(changed);
  return changed;
}

describe('刪除與復原歷史紀錄', () => {
  beforeEach(() => db.workouts.add(sampleWorkout('completed')));

  it('刪除後清單與單筆讀取都找不到', async () => {
    await deleteWorkout(sampleWorkout('completed'));
    expect(await listWorkouts()).toEqual([]);
    expect(await getWorkout('workout')).toBeUndefined();
  });

  it('復原後內容完整回來，仍是已完成', async () => {
    const deleted = await deleteWorkout(sampleWorkout('completed'));
    await restoreWorkout(deleted);
    const [restored] = await listWorkouts();
    expect(restored).toEqual({ ...sampleWorkout('completed'), updatedAt: restored?.updatedAt });
    expect(restored?.updatedAt).toBeGreaterThan(deleted.updatedAt);
  });

  it('刪除後又被改過時拒絕復原，資料維持不變', async () => {
    const deleted = await deleteWorkout(sampleWorkout('completed'));
    const changed = await touch(deleted);
    await expect(restoreWorkout(deleted)).rejects.toBeInstanceOf(WorkoutConflictError);
    expect(await db.workouts.get('workout')).toEqual(changed);
  });
});

describe('放棄與復原訓練', () => {
  beforeEach(() => db.workouts.add(sampleWorkout('active')));

  it('放棄後沒有進行中的訓練，也不列入歷史', async () => {
    await deleteWorkout(sampleWorkout('active'));
    expect(await getActiveWorkout()).toBeUndefined();
    expect(await listWorkouts()).toEqual([]);
  });

  it('復原後回到進行中，還沒儲存的輸入一起回來', async () => {
    const discarded = await deleteWorkout(sampleWorkout('active'));
    const draft = structuredClone(discarded.exercises);
    draft[0]!.sets[1]!.actual = 8;
    await restoreDiscardedWorkout(discarded, draft);
    const restored = await getActiveWorkout();
    expect(restored?.exercises).toEqual(draft);
    expect(restored).not.toHaveProperty('deletedAt');
    expect(restored?.updatedAt).toBeGreaterThan(discarded.updatedAt);
  });

  it('已開始另一堂時拒絕復原，兩堂都不變', async () => {
    const discarded = await deleteWorkout(sampleWorkout('active'));
    await db.workouts.add(sampleWorkout('active', 'other'));
    await expect(restoreDiscardedWorkout(discarded, discarded.exercises)).rejects.toBeInstanceOf(
      ActiveWorkoutError,
    );
    expect(await db.workouts.get('workout')).toEqual(discarded);
    expect(await getActiveWorkout()).toEqual(sampleWorkout('active', 'other'));
  });

  it('放棄後又被改過時拒絕復原', async () => {
    const discarded = await deleteWorkout(sampleWorkout('active'));
    await touch(discarded);
    await expect(restoreDiscardedWorkout(discarded, discarded.exercises)).rejects.toBeInstanceOf(
      WorkoutConflictError,
    );
  });
});

describe('結束與復原訓練', () => {
  /** 結束範例訓練，回傳保存後的版本。 */
  async function finish(): Promise<Workout> {
    await db.workouts.add(sampleWorkout('active'));
    return saveWorkout(sampleWorkout('active'), CREATED_AT, true);
  }

  it('復原後回到進行中，結束時間清空，內容不變', async () => {
    const finished = await finish();
    expect(finished.endedAt).not.toBeNull();
    await reopenWorkout(finished);
    const restored = await getActiveWorkout();
    expect(restored).toEqual({ ...sampleWorkout('active'), updatedAt: restored?.updatedAt });
    expect(await listWorkouts()).toEqual([]);
  });

  it('已開始另一堂時拒絕復原，紀錄保留', async () => {
    const finished = await finish();
    await db.workouts.add(sampleWorkout('active', 'other'));
    await expect(reopenWorkout(finished)).rejects.toBeInstanceOf(ActiveWorkoutError);
    expect(await listWorkouts()).toEqual([finished]);
  });

  it('結束後紀錄又被刪除時拒絕復原', async () => {
    const finished = await finish();
    await deleteWorkout(finished);
    await expect(reopenWorkout(finished)).rejects.toBeInstanceOf(WorkoutConflictError);
    expect(await getActiveWorkout()).toBeUndefined();
  });
});

describe('修正已完成的紀錄', () => {
  /** 把第一組改成指定內容。 */
  function changed(patch: Partial<Workout['exercises'][0]['sets'][0]>, extra = {}): Workout {
    const workout = { ...sampleWorkout('completed'), ...extra };
    Object.assign(workout.exercises[0]!.sets[0]!, patch);
    return workout;
  }

  it('只寫入已完成組的數值，時間、名稱、組數與完成狀態都不變', async () => {
    await db.workouts.add(sampleWorkout('completed'));
    const draft = changed({ weightKg: 20, actual: 8, effort: 1 }, { endedAt: 1, planName: '亂改' });
    Object.assign(draft.exercises[0]!.sets[1]!, { actual: 99, completed: true });
    draft.exercises[0]!.sets.push({ ...draft.exercises[0]!.sets[0]!, id: 's3' });
    const saved = await updateWorkoutRecord(draft, CREATED_AT);
    const expected = changed({ weightKg: 20, actual: 8, effort: 1 });
    expect(saved).toEqual({ ...expected, updatedAt: saved.updatedAt });
    expect(await getWorkout('workout')).toEqual(saved);
  });

  it('數值不正確時拒絕，紀錄不變', async () => {
    await db.workouts.add(sampleWorkout('completed'));
    for (const patch of [{ actual: null }, { actual: 0 }, { weightKg: -1 }])
      await expect(updateWorkoutRecord(changed(patch), CREATED_AT)).rejects.toThrow();
    expect(await getWorkout('workout')).toEqual(sampleWorkout('completed'));
  });

  it('版本不同、已刪除或還在進行中時拒絕', async () => {
    await db.workouts.add(sampleWorkout('completed'));
    const draft = changed({ actual: 8 });
    await expect(updateWorkoutRecord(draft, CREATED_AT - 1)).rejects.toThrow(WorkoutConflictError);
    const deleted = await deleteWorkout(sampleWorkout('completed'));
    await expect(updateWorkoutRecord(draft, deleted.updatedAt)).rejects.toThrow(
      WorkoutConflictError,
    );
    await db.workouts.put(sampleWorkout('active'));
    await expect(updateWorkoutRecord(draft, CREATED_AT)).rejects.toThrow(WorkoutConflictError);
  });

  it('修正後仍可復原結束，修正的數值一起保留', async () => {
    await db.workouts.add(sampleWorkout('completed'));
    await updateWorkoutRecord(changed({ actual: 8 }), CREATED_AT);
    await reopenWorkout(sampleWorkout('completed'));
    const active = await getActiveWorkout();
    expect(active?.exercises[0]?.sets[0]?.actual).toBe(8);
  });
});

describe('忘記結束的訓練', () => {
  const LATER = CREATED_AT + FORGOTTEN_AFTER_MS;

  it('還沒超過時間、或沒有進行中的訓練時不處理', async () => {
    expect(await closeForgottenWorkout(LATER)).toBeUndefined();
    await db.workouts.add(sampleWorkout('active'));
    expect(await closeForgottenWorkout(LATER - 1)).toBeUndefined();
    expect(await getActiveWorkout()).toEqual(sampleWorkout('active'));
  });

  it('有完成的組時保存，結束時間是最後一次紀錄的時間', async () => {
    const lastSaved = CREATED_AT + 3_600_000;
    await db.workouts.add({ ...sampleWorkout('active'), updatedAt: lastSaved });
    await closeForgottenWorkout(lastSaved + 86_400_000);
    expect(await getActiveWorkout()).toBeUndefined();
    expect(await listWorkouts()).toMatchObject([{ status: 'completed', endedAt: lastSaved }]);
  });

  it('一組都沒完成時放棄，不列入歷史', async () => {
    const workout = sampleWorkout('active');
    workout.exercises[0]!.sets[0]!.completed = false;
    await db.workouts.add(workout);
    expect(await closeForgottenWorkout(LATER)).toMatchObject({ status: 'discarded' });
    expect(await getActiveWorkout()).toBeUndefined();
    expect(await listWorkouts()).toEqual([]);
  });

  it('復原後回到進行中，不會馬上又被結束', async () => {
    await db.workouts.add(sampleWorkout('active'));
    const closed = await closeForgottenWorkout();
    await reopenWorkout(closed!);
    expect(await closeForgottenWorkout()).toBeUndefined();
    expect(await getActiveWorkout()).toMatchObject({ id: 'workout', endedAt: null });
  });
});

describe('已刪除的廠區不能用來開始訓練', () => {
  beforeEach(async () => {
    await db.gyms.add(sampleGym());
    await db.plans.add(samplePlan());
  });

  it('依課表開始時拒絕，即使版本相同', async () => {
    const deleted = await deleteGym('gym');
    const preview = { planVersion: CREATED_AT, gymVersion: deleted.updatedAt, adjustments: [] };
    await expect(startWorkout('plan', 'day', 'gym', preview)).rejects.toBeInstanceOf(
      WorkoutPreviewConflictError,
    );
  });

  it('快速開練時拒絕', async () => {
    await deleteGym('gym');
    await expect(startQuickWorkout('push-up', 'gym')).rejects.toBeInstanceOf(
      WorkoutPreviewConflictError,
    );
    expect(await getActiveWorkout()).toBeUndefined();
  });
});
