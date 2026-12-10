/** 個人紀錄比較同期廠區、先前訓練、實際完成組及動作識別。 */
import { describe, expect, it } from 'vitest';
import { personalRecords } from './personalRecords';
import { newPlan, newPlanExercise } from './plans';
import { newWorkout } from './workouts';

function session(
  endedAt: number,
  measurements: [weight: number, reps: number, completed?: boolean][],
) {
  const plan = newPlan('測試', 'single');
  const day = plan.days[0]!;
  day.exercises = [{ ...newPlanExercise('dumbbell-bench-press'), sets: measurements.length }];
  const workout = newWorkout(plan, day.id, null);
  const row = workout.exercises[0]!;
  row.sets = row.sets.map((set, i) => {
    const [weightKg, actual, completed = true] = measurements[i]!;
    return { ...set, weightKg, actual, completed };
  });
  return { ...workout, gymId: 'same-gym', status: 'completed' as const, endedAt };
}

describe('個人紀錄', () => {
  it('只比較同廠區較早的完成組，並分別找重量、次數及估算紀錄', () => {
    const older = session(1, [[20, 8]]);
    const prior = session(2, [
      [20, 9],
      [50, 8, false],
    ]);
    const current = session(3, [
      [20, 10],
      [22.5, 8],
      [100, 4, false],
    ]);
    const otherGym = { ...session(2, [[50, 12]]), gymId: 'other' };
    const later = session(4, [[60, 12]]);
    const deleted = { ...session(2, [[70, 12]]), deletedAt: 8 };
    expect(
      personalRecords(current, [older, prior, otherGym, later, deleted, current]),
    ).toMatchObject([
      { kind: 'weight', previous: 20, current: 22.5 },
      { kind: 'estimate', previous: 26, current: 28.5 },
      { kind: 'reps', previous: 9, current: 10, weightKg: 20 },
    ]);
  });

  it('沒有基準或持平時不報新紀錄，超過 12 次的組不估算 1RM', () => {
    const older = session(1, [
      [20, 12],
      [0, 14],
    ]);
    const current = session(2, [
      [20, 13],
      [0, 18],
    ]);
    expect(personalRecords(current, [])).toEqual([]);
    expect(personalRecords(current, [older])).toMatchObject([
      { kind: 'reps', previous: 14, current: 18, weightKg: 0 },
    ]);
    expect(
      personalRecords(
        session(3, [
          [20, 13],
          [0, 18],
        ]),
        [current],
      ),
    ).toEqual([]);
  });
});
