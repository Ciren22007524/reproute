/** 內建 A／B／C 課表的內容與可儲存性測試。 */
import { describe, expect, it } from 'vitest';
import { planError } from './plans';
import { buildStarterPlan } from './starterPlan';

describe('內建 A／B／C 課表', () => {
  it('三天各五個動作、每個動作 3 組，通過儲存驗證', () => {
    const plan = buildStarterPlan();
    expect(planError(plan)).toBeUndefined();
    expect(plan.mode).toBe('multi');
    expect(plan.days.map((day) => day.name[0])).toEqual(['A', 'B', 'C']);
    for (const day of plan.days) {
      expect(day.exercises).toHaveLength(5);
      expect(day.exercises.every((item) => item.sets === 3)).toBe(true);
    }
  });
  it('棒式以秒數計，捲腹目標 15 次，其餘 10 次', () => {
    const rows = buildStarterPlan().days.flatMap((day) => day.exercises);
    for (const row of rows) {
      const expected =
        row.exerciseId === 'plank'
          ? [30, 'seconds']
          : [row.exerciseId === 'crunch' ? 15 : 10, 'reps'];
      expect([row.target, row.targetUnit]).toEqual(expected);
    }
  });
  it('重複加入時 id 不相同', () => {
    expect(buildStarterPlan().id).not.toBe(buildStarterPlan().id);
  });
});
