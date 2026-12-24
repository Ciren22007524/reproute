/** 跨廠區預覽比對器材，套用僅寫入本堂訓練快照。 */
import { describe, expect, it } from 'vitest';
import { exerciseById } from '../data/exercises';
import { gymAdjustments } from './gymAdjustments';
import { newPlan, newPlanExercise } from './plans';
import { newWorkout } from './workouts';

describe('跨廠區訓練', () => {
  it('依動作列替換並保留找不到替代的動作與原課表', () => {
    const plan = newPlan('跨廠區', 'single');
    const day = plan.days[0]!;
    const bench = newPlanExercise('dumbbell-bench-press');
    const curl = newPlanExercise('dumbbell-curl');
    const duplicate = newPlanExercise('dumbbell-bench-press');
    const plank = newPlanExercise('plank');
    day.exercises = [bench, curl, duplicate, plank];
    const adjustments = gymAdjustments(day, exerciseById, { treadmill: { count: 1 } });
    expect(adjustments.map(({ rowId, replacement }) => [rowId, replacement?.id])).toEqual([
      [bench.id, 'push-up'],
      [curl.id, undefined],
      [duplicate.id, 'push-up'],
    ]);
    const result = newWorkout(plan, day.id, null, exerciseById, adjustments);
    expect(result.exercises.map((row) => row.exerciseId)).toEqual([
      'push-up',
      'dumbbell-curl',
      'push-up',
      'plank',
    ]);
    expect(result.exercises[0]?.replacedFrom?.exerciseId).toBe(bench.exerciseId);
    expect(result.exercises[0]?.sets).toHaveLength(bench.sets);
    expect(day.exercises[0]?.exerciseId).toBe('dumbbell-bench-press');
  });

  it('廠區還沒清點過時不替換，也不當成器材不足', () => {
    const day = newPlan('新廠區', 'single').days[0]!;
    day.exercises = [newPlanExercise('dumbbell-bench-press')];
    expect(gymAdjustments(day, exerciseById, {})).toEqual([]);
    expect(gymAdjustments(day, exerciseById, { dumbbell: { count: 0 } })).toEqual([]);
  });

  it('器材可用時保留原動作', () => {
    const plan = newPlan('可用廠區', 'single');
    const day = plan.days[0]!;
    day.exercises = [newPlanExercise('dumbbell-bench-press')];
    expect(
      gymAdjustments(day, exerciseById, {
        dumbbell: { count: 2 },
        'flat-bench': { count: 1 },
      }),
    ).toEqual([]);
  });
});
