/** 訓練快照、輸入界限與統計正確性測試。 */
import { describe, expect, it } from 'vitest';
import { newPlan, newPlanDay, newPlanExercise } from './plans';
import {
  MAX_WORKOUT_SETS,
  addWorkoutSet,
  completionLabel,
  completionValues,
  removeWorkoutSet,
  newWorkout,
  reusableSetValues,
  tracksEffort,
  updateSetWeight,
  updateWorkoutSet,
  workoutError,
  workoutSetError,
  workoutSummary,
} from './workouts';
import type { WorkoutExercise, WorkoutSet } from '../types/workout';

function fixture() {
  const plan = newPlan('全身', 'single');
  const day = plan.days[0]!;
  day.exercises = [
    { ...newPlanExercise('push-up'), sets: 2 },
    { ...newPlanExercise('plank'), sets: 1, target: 30, targetUnit: 'seconds' },
  ];
  return { plan, day };
}
function set(patch: Partial<WorkoutSet> = {}): WorkoutSet {
  return {
    id: 'set',
    weightKg: null,
    actual: null,
    effortKind: 'rir',
    effort: null,
    completed: false,
    ...patch,
  };
}

describe('訓練快照', () => {
  it('建立獨立實際紀錄，不因之後改課表而變更', () => {
    const { plan, day } = fixture();
    const workout = newWorkout(plan, day.id, null);
    day.exercises[0]!.target = 99;
    plan.name = '新課表';
    expect(workout.planName).toBe('全身');
    expect(workout.exercises[0]?.target).toBe(10);
    expect(workout.exercises[0]?.sets).toHaveLength(2);
    expect(workout.exercises[1]?.targetUnit).toBe('seconds');
    expect(workoutSummary(workout)).toEqual({ completed: 0, total: 3, volumeKg: 0 });
    expect(new Set(workout.exercises.flatMap((item) => item.sets.map((row) => row.id))).size).toBe(
      3,
    );
    expect(workoutError(workout)).toBeUndefined();
  });
  it('只複製選定的多日訓練日，保留廠區名稱快照', () => {
    const { plan } = fixture();
    plan.mode = 'multi';
    const day = { ...newPlanDay('拉'), exercises: [newPlanExercise('pull-up')] };
    plan.days.push(day);
    const gym = { id: 'gym', name: '廠區', inventory: {}, createdAt: 1, updatedAt: 1 };
    const workout = newWorkout(plan, day.id, gym);
    gym.name = '改名';
    expect(workout.dayName).toBe('拉');
    expect(workout.exercises.map((item) => item.exerciseId)).toEqual(['pull-up']);
    expect(workout.gymName).toBe('廠區');
  });
  it('拒絕不存在的訓練日與超大課表，避免大量配置組數', () => {
    const { plan, day } = fixture();
    expect(() => newWorkout(plan, 'missing', null)).toThrow();
    day.exercises[0]!.sets = MAX_WORKOUT_SETS + 1;
    expect(() => newWorkout(plan, day.id, null)).toThrow('500');
  });
});

describe('每組輸入', () => {
  it('只調整本堂空白組，保留已輸入組、完成組及每動作最後一組', () => {
    const { plan, day } = fixture();
    const workout = newWorkout(plan, day.id, null);
    const [row, other] = workout.exercises;
    const [first, second] = row!.sets;
    Object.assign(first!, { completed: true, actual: 10 });
    Object.assign(second!, { actual: 8 });
    const added = addWorkoutSet(workout, row!.id);
    const blank = added.exercises[0]!.sets[2]!;
    expect(blank).toMatchObject({ weightKg: null, actual: null, effort: null, completed: false });
    expect(removeWorkoutSet(added, row!.id, first!.id)).toBe(added);
    expect(removeWorkoutSet(added, row!.id, second!.id)).toBe(added);
    expect(removeWorkoutSet(added, other!.id, other!.sets[0]!.id)).toBe(added);
    expect(removeWorkoutSet(added, row!.id, blank.id)).toEqual(workout);
    expect(day.exercises[0]?.sets).toBe(2);
  });

  it('達到 500 組時不再建立空白組', () => {
    const { plan, day } = fixture();
    day.exercises[0]!.sets = MAX_WORKOUT_SETS - 1;
    const workout = newWorkout(plan, day.id, null);
    expect(addWorkoutSet(workout, workout.exercises[0]!.id)).toBe(workout);
  });

  it('只帶入同動作前面最近完成組的數值，保留強度與完成狀態', () => {
    const { plan, day } = fixture();
    day.exercises[0]!.sets = 5;
    const workout = newWorkout(plan, day.id, null);
    const [first, second, third, fourth, fifth] = workout.exercises[0]!.sets;
    Object.assign(first!, { completed: true, weightKg: 0, actual: 9 });
    Object.assign(third!, { completed: true, weightKg: 20, actual: 8 });
    Object.assign(fourth!, { completed: true, actual: null });
    Object.assign(fifth!, { effortKind: 'rpe', effort: 7 });
    const values = reusableSetValues(workout);
    expect([...values]).toEqual([
      [second!.id, { weightKg: 0, actual: 9 }],
      [fifth!.id, { weightKg: 20, actual: 8 }],
    ]);
    const updated = updateWorkoutSet(workout, fifth!.id, values.get(fifth!.id)!);
    expect(updated.exercises[0]!.sets[4]).toMatchObject({
      weightKg: 20,
      actual: 8,
      effortKind: 'rpe',
      effort: 7,
      completed: false,
    });
    expect(fifth!.weightKg).toBeNull();
  });

  it('允許草稿留白與徒手零重量，完成組必須填實際表現', () => {
    expect(workoutSetError(set())).toBeUndefined();
    expect(workoutSetError(set({ completed: true }))).toBeDefined();
    expect(workoutSetError(set({ completed: true, actual: 10, weightKg: 0 }))).toBeUndefined();
  });
  it.each([-1, NaN, Infinity])('拒絕不合法重量：%s', (weightKg) => {
    expect(workoutSetError(set({ weightKg }))).toBeDefined();
  });
  it.each([0, -1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1])(
    '拒絕不合法次數或秒數：%s',
    (actual) => {
      expect(workoutSetError(set({ actual }))).toBeDefined();
    },
  );
  it('RIR 為 0–10 整數，RPE 為 1–10 且允許半分', () => {
    for (const effort of [0, 5, 10]) expect(workoutSetError(set({ effort }))).toBeUndefined();
    for (const effort of [-1, 0.5, 11]) expect(workoutSetError(set({ effort }))).toBeDefined();
    for (const effort of [1, 8.5, 10])
      expect(workoutSetError(set({ effortKind: 'rpe', effort }))).toBeUndefined();
    for (const effort of [0, 8.3, 11, Infinity])
      expect(workoutSetError(set({ effortKind: 'rpe', effort }))).toBeDefined();
  });
});

describe('更新與統計', () => {
  it('只更新一組且不改動舊狀態，統計排除未完成組和計時動作', () => {
    const { plan, day } = fixture();
    const workout = newWorkout(plan, day.id, null);
    const first = workout.exercises[0]!.sets[0]!;
    const seconds = workout.exercises[1]!.sets[0]!;
    let updated = updateWorkoutSet(workout, first.id, {
      weightKg: 20,
      actual: 10,
      completed: true,
    });
    updated = updateWorkoutSet(updated, seconds.id, { weightKg: 30, actual: 45, completed: true });
    expect(first.completed).toBe(false);
    expect(workoutSummary(updated)).toEqual({ completed: 2, total: 3, volumeKg: 200 });
    expect(workoutError(updated)).toBeUndefined();
    expect(workoutError(updateWorkoutSet(updated, first.id, { actual: -1 }))).toContain('第 1 組');
  });
});

describe('一鍵完成本組', () => {
  const set = { effortKind: 'rir' as const, effort: null, completed: false };
  const row: WorkoutExercise = {
    id: 'row',
    exerciseId: 'dumbbell-row',
    name: '啞鈴划船',
    target: 10,
    targetUnit: 'reps',
    sets: [
      { ...set, id: 'a', weightKg: 20, actual: 9, completed: true },
      { ...set, id: 'b', weightKg: null, actual: null },
      { ...set, id: 'c', weightKg: 22.5, actual: 8 },
    ],
  };
  it('沒填時用目標次數與前面完成組的重量', () => {
    expect(completionValues(row, row.sets[1]!)).toEqual({ weightKg: 20, actual: 10 });
    expect(completionLabel(row, row.sets[1]!)).toBe('完成本組（20 kg × 10 次）');
  });
  it('已填的數值不覆蓋', () => {
    expect(completionValues(row, row.sets[2]!)).toEqual({ weightKg: 22.5, actual: 8 });
  });
  it('第一組沒有重量可參考時留白，填零不當成沒填', () => {
    const first = { ...row, sets: [row.sets[1]!] };
    expect(completionValues(first, first.sets[0]!)).toEqual({ weightKg: null, actual: 10 });
    const zero = { ...row.sets[1]!, weightKg: 0 };
    expect(completionValues({ ...row, sets: [row.sets[0]!, zero] }, zero).weightKg).toBe(0);
  });
  it('計時動作用秒數', () => {
    const plank = { ...row, target: 30, targetUnit: 'seconds' as const, sets: [row.sets[1]!] };
    expect(completionLabel(plank, plank.sets[0]!)).toBe('完成本組（30 秒）');
  });
});

describe('修改一組的重量', () => {
  function weights(values: [number | null, Partial<WorkoutSet>?][]) {
    const { plan, day } = fixture();
    day.exercises[0]!.sets = values.length;
    const workout = newWorkout(plan, day.id, null);
    workout.exercises[0]!.sets = values.map(([weightKg, patch], index) =>
      set({ id: `s${index}`, weightKg, ...patch }),
    );
    return workout;
  }
  const result = (workout: ReturnType<typeof weights>, id: string, value: number | null) =>
    updateSetWeight(workout, id, value).exercises[0]!.sets.map((item) => item.weightKg);

  it('後面還沒做、重量相同的組跟著改，前面的不動', () => {
    expect(result(weights([[60], [60], [60]]), 's1', 62.5)).toEqual([60, 62.5, 62.5]);
    expect(result(weights([[null], [null]]), 's0', 20)).toEqual([20, 20]);
  });
  it('重量不同、已完成或已填次數的組不更動', () => {
    const workout = weights([
      [60],
      [65],
      [60, { completed: true, actual: 10 }],
      [60, { actual: 8 }],
    ]);
    expect(result(workout, 's0', 70)).toEqual([70, 65, 60, 60]);
  });
  it('不影響其他動作與原本的訓練', () => {
    const workout = weights([[60]]);
    expect(updateSetWeight(workout, 's0', 70).exercises[1]).toBe(workout.exercises[1]);
    expect(workout.exercises[0]!.sets[0]!.weightKg).toBe(60);
  });
  it('只帶入重量、還沒做的組可以移除', () => {
    const workout = weights([[60], [60]]);
    const row = workout.exercises[0]!;
    expect(removeWorkoutSet(workout, row.id, 's1').exercises[0]!.sets).toHaveLength(1);
  });
});

describe('精簡每組欄位', () => {
  it('和直接完成的數值相同時，不提供沿用上一組', () => {
    const { plan, day } = fixture();
    const workout = newWorkout(plan, day.id, null);
    Object.assign(workout.exercises[0]!.sets[0]!, { completed: true, actual: 10, weightKg: 20 });
    expect(reusableSetValues(workout).size).toBe(0);
    workout.exercises[0]!.sets[0]!.actual = 8;
    expect(reusableSetValues(workout).size).toBe(1);
  });
  it('最近五堂有記過 RIR／RPE 才算有在記，填 0 也算', () => {
    const { plan, day } = fixture();
    const blank = newWorkout(plan, day.id, null);
    const tracked = newWorkout(plan, day.id, null);
    tracked.exercises[0]!.sets[0]!.effort = 0;
    expect(tracksEffort([])).toBe(false);
    expect(tracksEffort([blank, tracked])).toBe(true);
    expect(tracksEffort([blank, blank, blank, blank, blank, tracked])).toBe(false);
  });
});
