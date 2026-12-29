/** 新訓練工具的歷史匹配、廠區限制與回報計數測試。 */
import { describe, expect, it } from 'vitest';
import { exerciseById } from '../data/exercises';
import type { Gym } from '../types/domain';
import { buildAutoPlan } from './autoPlan';
import { canPerform } from './exercises';
import { gymTraffic } from './gymTraffic';
import { newPlan, newPlanExercise, planError } from './plans';
import {
  hasTrainingPlateau,
  loadSuggestion,
  tooLightHint,
  prefillWeights,
  trainingTrend,
  weightSuggestion,
} from './trainingInsights';
import type { Workout } from '../types/workout';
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
    expect(weightSuggestion(fixture().exercises[0]!, [prior], gym.id)).toContain('建議維持 20 kg');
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
    expect(weightSuggestion(row, sessions, gym.id)).toContain('建議加至 22.5 kg');
    expect(weightSuggestion(row, sessions, 'other')).toBe('');
    sessions[1]!.exercises[0]!.sets[1]!.completed = false;
    expect(weightSuggestion(row, sessions, gym.id)).toContain('建議維持 20 kg');
    sessions[0]!.exercises[0]!.sets[0]!.actual = 7;
    expect(weightSuggestion(row, sessions, gym.id)).toContain('建議 17.5 kg');
  });

  describe('全組做滿目標次數時依餘力決定重量', () => {
    /** 連續幾堂都是 60 kg，全組做滿指定次數（目標 10 次）。 */
    function suggestion(
      sessions: number,
      effort: number | null,
      effortKind: 'rir' | 'rpe' = 'rir',
      actual = 10,
    ) {
      const history = Array.from({ length: sessions }, fixture);
      for (const set of history.flatMap((item) => item.exercises[0]!.sets))
        Object.assign(set, { completed: true, actual, weightKg: 60, effortKind, effort });
      return loadSuggestion(fixture().exercises[0]!, history, gym.id);
    }
    const suggest = (...args: Parameters<typeof suggestion>) => suggestion(...args).weightKg;

    it('剩 1 至 3 次都是有效組：第一堂維持，連續兩堂加重', () => {
      for (const rir of [1, 2, 3]) {
        expect(suggest(1, rir)).toBe(60);
        expect(suggest(2, rir)).toBe(62.5);
      }
      expect(suggest(2, 9, 'rpe')).toBe(62.5);
    });

    it('維持重量時提示多做 1 下', () => {
      expect(suggestion(1, 1).text).toBe('上次 60 kg × 10 次・建議維持 60 kg，這次多做 1 下');
      expect(suggestion(1, null).text).toContain('這次多做 1 下');
    });

    it('照提示多做到超過 12 次，連續兩堂一樣加重', () => {
      expect(suggest(1, 1, 'rir', 13)).toBe(60);
      expect(suggest(2, 1, 'rir', 13)).toBe(62.5);
    });

    it('做到力竭但重量維持時，不要求再多做', () => {
      const prior = fixture();
      for (const set of prior.exercises[0]!.sets)
        Object.assign(set, { completed: true, actual: 10, weightKg: 20, effort: 0 });
      const { text } = loadSuggestion(fixture().exercises[0]!, [prior], gym.id);
      expect(text).toBe('上次 20 kg × 10 次・建議維持 20 kg');
    });

    it('做到力竭：不加重，稍微調輕', () => {
      expect(suggest(1, 0)).toBe(57.5);
      expect(suggest(2, 0)).toBe(57.5);
    });
  });

  describe('重量太輕（還剩 5 次以上）', () => {
    /** 依序填入各組的重量、次數與 RIR。 */
    function session(...sets: [weightKg: number, actual: number | null, rir: number | null][]) {
      const workout = fixture();
      const row = workout.exercises[0]!;
      sets.forEach(([weightKg, actual, effort], index) => {
        const completed = actual !== null;
        Object.assign(row.sets[index]!, { weightKg, actual, effort, completed });
      });
      return workout;
    }
    const hint = (workout: Workout) => tooLightHint(workout.exercises[0]!, [], gym.id);
    const suggest = (...history: Workout[]) =>
      loadSuggestion(fixture().exercises[0]!, history, gym.id);

    it('做完一組還剩 5 次以上：提醒下一組加重', () => {
      const text = '還剩 6 次太輕了，下一組可加到 62.5 kg';
      expect(hint(session([60, 10, 6], [60, null, null]))).toBe(text);
      expect(hint(session([60, 10, 5], [60, null, null]))).not.toBe('');
    });

    it('沒填、餘力 4 次以內、沒做滿、下一組已加重或全部做完時不提醒', () => {
      expect(hint(session([60, 10, null], [60, null, null]))).toBe('');
      expect(hint(session([60, 10, 4], [60, null, null]))).toBe('');
      expect(hint(session([60, 8, 6], [60, null, null]))).toBe('');
      expect(hint(session([60, 10, 6], [62.5, null, null]))).toBe('');
      expect(hint(session([60, 10, 6], [60, 10, 6], [60, 10, 6]))).toBe('');
    });

    it('上次每組都太輕：一堂就加重；只有一組太輕時仍維持', () => {
      expect(suggest(session([60, 10, 6], [60, 10, 5], [60, 10, 5]))).toMatchObject({
        weightKg: 62.5,
        text: expect.stringContaining('太輕了') as string,
      });
      expect(suggest(session([60, 10, 6], [60, 10, 3], [60, 10, 2])).weightKg).toBe(60);
    });

    it('中途加重後，下次以加重後的重量為準，不退回太輕的第一組', () => {
      const raised = () => session([60, 10, 6], [62.5, 10, 3], [62.5, 10, 2]);
      expect(suggest(raised()).weightKg).toBe(62.5);
      expect(suggest(raised(), raised()).weightKg).toBe(65);
    });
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

  it('廠區還沒清點過時照一般器材排課，不會只剩徒手動作', () => {
    const plan = buildAutoPlan({ ...gym, inventory: {} }, 1, 'muscle')!;
    const ids = plan.days[0]!.exercises.map((row) => row.exerciseId);
    expect(ids.some((id) => !canPerform(exerciseById.get(id)!, {}))).toBe(true);
  });
});

/** 建立一堂已完成的同廠區紀錄，每組都是指定重量與次數。 */
function done(weightKg: number, actual: number, startedAt: number): Workout {
  const workout = fixture();
  for (const set of workout.exercises[0]!.sets)
    Object.assign(set, { completed: true, actual, weightKg, effortKind: 'rir', effort: 2 });
  return { ...workout, status: 'completed', startedAt, endedAt: startedAt + 1 };
}

describe('自動帶入重量', () => {
  it('建議的重量可直接帶入，維持時帶入上次重量', () => {
    const history = [done(20, 10, 2)];
    expect(loadSuggestion(fixture().exercises[0]!, history, gym.id)).toMatchObject({
      weightKg: 20,
    });
  });

  it('只填還沒完成、也還沒填的組，不覆蓋已填的重量', () => {
    const workout = fixture();
    workout.exercises[0]!.sets[0]!.weightKg = 15;
    const filled = prefillWeights(workout, [done(20, 10, 2)]);
    expect(filled.exercises[0]!.sets.map((set) => set.weightKg)).toEqual([
      15,
      ...workout.exercises[0]!.sets.slice(1).map(() => 20),
    ]);
    // 原物件不變
    expect(workout.exercises[0]!.sets[1]!.weightKg).toBeNull();
  });

  it('沒有歷史或不同廠區時不帶入，回傳原物件', () => {
    const workout = fixture();
    expect(prefillWeights(workout, [])).toBe(workout);
    expect(prefillWeights({ ...workout, gymId: 'other' }, [done(20, 10, 2)]).exercises).toBe(
      workout.exercises,
    );
  });

  it('最近三堂沒有進步時減量至約九成', () => {
    const history = [done(20, 8, 4), done(20, 8, 3), done(20, 8, 2), done(20, 8, 1)];
    const result = loadSuggestion(fixture().exercises[0]!, history, gym.id);
    expect(result.weightKg).toBe(17.5);
    expect(result.text).toContain('減量至 17.5 kg');
  });

  it('有進步時不減量', () => {
    const history = [done(22, 8, 4), done(20, 8, 3), done(20, 8, 2), done(20, 8, 1)];
    expect(loadSuggestion(fixture().exercises[0]!, history, gym.id).text).not.toContain('減量');
  });
});

describe('沒填 RIR／RPE', () => {
  /** 沒填強度的一堂。 */
  function blank(weightKg: number, actual: number, startedAt: number): Workout {
    const workout = done(weightKg, actual, startedAt);
    for (const set of workout.exercises[0]!.sets) set.effort = null;
    return workout;
  }
  const next = (history: Workout[]) =>
    loadSuggestion(fixture().exercises[0]!, history, gym.id).weightKg;

  it('達標一堂維持重量，不會越練越輕', () => {
    expect(next([blank(100, 10, 1)])).toBe(100);
  });
  it('近兩堂全組達標就加重一級', () => {
    expect(next([blank(100, 10, 2), blank(100, 10, 1)])).toBe(102.5);
  });
  it('沒達標時依表現降低', () => {
    expect(next([blank(100, 7, 1)])).toBe(92.5);
  });
  it('有填且餘力不足 2 次時不加重', () => {
    const history = [blank(100, 10, 2), blank(100, 10, 1)];
    history[0]!.exercises[0]!.sets[0]!.effort = 0;
    expect(next(history)).toBeLessThanOrEqual(100);
  });
});
