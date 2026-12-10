/** 新訓練工具的歷史匹配、廠區限制與回報計數測試。 */
import { describe, expect, it } from 'vitest';
import { exerciseById } from '../data/exercises';
import type { Gym } from '../types/domain';
import { buildAutoPlan } from './autoPlan';
import { canPerform } from './exercises';
import { gymTraffic } from './gymTraffic';
import { newPlan, newPlanExercise, planError } from './plans';
import { hasTrainingPlateau, trainingTrend, weightSuggestion } from './trainingInsights';
import { newWorkout } from './workouts';

const gym: Gym = {
  id: 'gym',
  name: '測試廠區',
  inventory: { dumbbell: { count: 2 }, 'flat-bench': { count: 1 } },
  createdAt: 1,
  updatedAt: 1,
};

function fixture() {
  const plan = newPlan('課表', 'single');
  const day = plan.days[0]!;
  day.exercises = [newPlanExercise('dumbbell-bench-press')];
  return newWorkout(plan, day.id, gym);
}

describe('本機訓練工具', () => {
  it('重量建議只採同動作已完成的負重組，增幅有限', () => {
    const prior = fixture();
    const row = prior.exercises[0]!;
    Object.assign(row.sets[0]!, { completed: true, actual: 10, weightKg: 20, effort: 4 });
    expect(weightSuggestion(fixture().exercises[0]!, [prior], gym.id)).toContain('建議維持重量');
    expect(weightSuggestion({ ...row, exerciseId: 'push-up' }, [prior], gym.id)).toBe('');
    expect(trainingTrend([prior], row.exerciseId)[0]).toMatchObject({ weight: 20, reps: 10 });
  });

  it('同廠區最近兩堂全組達標且有餘力才建議加重', () => {
    const sessions = [fixture(), fixture()];
    for (const session of sessions) {
      for (const set of session.exercises[0]!.sets) {
        Object.assign(set, {
          completed: true,
          actual: 10,
          weightKg: 20,
          effortKind: 'rpe',
          effort: 8,
        });
      }
    }
    const row = fixture().exercises[0]!;
    expect(weightSuggestion(row, sessions, gym.id)).toContain('建議加至約 20.5 kg');
    expect(weightSuggestion(row, sessions, 'other')).toBe('');
    sessions[1]!.exercises[0]!.sets[1]!.completed = false;
    expect(weightSuggestion(row, sessions, gym.id)).toContain('建議維持重量');
    sessions[0]!.exercises[0]!.sets[0]!.actual = 7;
    expect(weightSuggestion(row, sessions, gym.id)).toContain('建議約 18.5 kg');
  });

  it('停滯提示須有同廠區的基準及三堂可比較的紀錄', () => {
    const points = [4, 3, 2, 1].map((date) => ({
      date,
      gymId: gym.id,
      weight: 20,
      reps: 10,
      estimate: 26.7,
    }));
    expect(hasTrainingPlateau(points)).toBe(true);
    expect(hasTrainingPlateau(points.slice(0, 3))).toBe(false);
    expect(hasTrainingPlateau([{ ...points[0]!, gymId: 'other' }, ...points])).toBe(false);
    expect(hasTrainingPlateau([{ ...points[0]!, estimate: 27 }, ...points.slice(1)])).toBe(false);
  });

  it('占用回報同一堂同一時段只計一次，舊歷史不當成空閒樣本', () => {
    const at = new Date(2026, 0, 1, 10).getTime();
    const prior = { ...fixture(), startedAt: at };
    const legacy = { ...prior };
    delete legacy.busyReports;
    expect(gymTraffic([legacy, prior, { ...prior, busyReports: [at, at + 5000] }], gym.id)).toEqual(
      [{ hour: 10, visits: 2, busy: 1 }],
    );
  });

  it('依週訓練天數建立有效課表，動作均符合廠區器材', () => {
    const plan = buildAutoPlan(gym, 3, 'strength')!;
    expect(plan.days).toHaveLength(3);
    expect(planError(plan)).toBeUndefined();
    for (const day of plan.days) {
      expect(day.exercises.length).toBeLessThanOrEqual(5);
      for (const row of day.exercises) {
        expect(canPerform(exerciseById.get(row.exerciseId)!, gym.inventory)).toBe(true);
        expect(row.sets).toBe(4);
      }
    }
    expect(buildAutoPlan(gym, 0, 'strength')).toBeUndefined();
  });
});
