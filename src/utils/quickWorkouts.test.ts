/** 臨時訓練的目標、離線備份及轉存課表規則。 */
import { describe, expect, it } from 'vitest';
import { exerciseById } from '../data/exercises';
import { parseBackup } from './backup';
import { planError } from './plans';
import { appendQuickExercise, newQuickWorkout, quickWorkoutPlan } from './quickWorkouts';
import { MAX_WORKOUT_SETS } from './workouts';

const push = exerciseById.get('push-up')!;
const plank = exerciseById.get('plank')!;

describe('臨時訓練', () => {
  it('可追加計時動作並在完整備份保留臨時訓練', () => {
    const workout = newQuickWorkout(push, null, exerciseById);
    const updated = appendQuickExercise(workout, plank, exerciseById)!;
    expect(workout.exercises).toHaveLength(1);
    expect(updated.exercises[1]).toMatchObject({
      exerciseId: plank.id,
      target: 30,
      targetUnit: 'seconds',
    });
    expect(
      parseBackup(
        JSON.stringify({
          format: 'reproute-backup',
          version: 1,
          exportedAt: Date.now(),
          gyms: [],
          plans: [],
          workouts: [updated],
        }),
      ).workouts[0],
    ).toEqual(updated);
    const existing = updated.exercises[0]!;
    const full = {
      ...workout,
      exercises: [
        { ...existing, sets: Array.from({ length: MAX_WORKOUT_SETS }, () => existing.sets[0]!) },
      ],
    };
    expect(appendQuickExercise(full, push, exerciseById)).toBeUndefined();
  });

  it('只將做過的動作與完成組數轉成單堂課表', () => {
    const workout = appendQuickExercise(
      newQuickWorkout(push, null, exerciseById),
      plank,
      exerciseById,
    )!;
    expect(() => quickWorkoutPlan(workout)).toThrow();
    workout.exercises[0]!.sets[0]!.completed = true;
    workout.exercises[0]!.sets[0]!.actual = 8;
    const plan = quickWorkoutPlan({ ...workout, status: 'completed' });
    expect(plan.id).toBe(workout.planId);
    expect(plan.days[0]?.exercises).toMatchObject([{ exerciseId: push.id, sets: 1, target: 10 }]);
    expect(planError(plan)).toBeUndefined();
  });
});
