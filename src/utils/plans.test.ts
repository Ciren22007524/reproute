/** 課表模式、完整性與排序測試，確保草稿不會改到其他訓練日。 */
import { describe, expect, it } from 'vitest';
import {
  insertPlanDay,
  insertPlanExercise,
  moveItem,
  defaultPlanName,
  newPlan,
  newPlanDay,
  newPlanExercise,
  planError,
  updatePlanDay,
} from './plans';
import type { PlanDay } from '../types/plan';

function validPlan() {
  const plan = newPlan('全身', 'single');
  plan.days = [{ ...newPlanDay('本堂訓練'), exercises: [newPlanExercise('push-up')] }];
  return plan;
}

describe('課表結構與驗證', () => {
  it('兩種模式共用訓練日，但保留模式與獨立 id', () => {
    const single = newPlan('單堂', 'single');
    const multi = newPlan('多日', 'multi');
    expect(single.mode).toBe('single');
    expect(multi.mode).toBe('multi');
    expect(single.days).toHaveLength(1);
    expect(multi.days).toHaveLength(1);
    expect(single.id).not.toBe(multi.id);
    expect(single.days[0]?.id).not.toBe(multi.days[0]?.id);
  });
  it('預設名稱避開已有的課表，補上空出來的編號', () => {
    const named = (...names: string[]) => names.map((name) => newPlan(name, 'single'));
    expect(defaultPlanName([])).toBe('我的課表');
    expect(defaultPlanName(named('我的課表'))).toBe('我的課表 2');
    expect(defaultPlanName(named('我的課表', '我的課表 3'))).toBe('我的課表 2');
  });

  it('不允許空名稱與沒有動作的草稿被儲存', () => {
    expect(planError(newPlan('', 'single'))).toBeDefined();
    expect(planError(newPlan('空白', 'multi'))).toBeDefined();
    expect(planError(validPlan())).toBeUndefined();
  });
  it('單堂只能有一個訓練單元，多日接受多個非空訓練日', () => {
    const plan = validPlan();
    plan.days.push({ ...newPlanDay('第二天'), exercises: [newPlanExercise('goblet-squat')] });
    expect(planError(plan)).toBeDefined();
    expect(planError({ ...plan, mode: 'multi' })).toBeUndefined();
    expect(planError({ ...plan, mode: 'multi', days: [] })).toBeDefined();
  });
  it.each([0, -1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1])(
    '拒絕不合法組數或目標：%s',
    (value) => {
      const plan = validPlan();
      const day = plan.days[0]!;
      const item = day.exercises[0]!;
      expect(
        planError({ ...plan, days: [{ ...day, exercises: [{ ...item, sets: value }] }] }),
      ).toBeDefined();
      expect(
        planError({ ...plan, days: [{ ...day, exercises: [{ ...item, target: value }] }] }),
      ).toBeDefined();
    },
  );
  it('接受秒數目標，拒絕未知動作與重複列 id', () => {
    const plan = validPlan();
    const day = plan.days[0]!;
    const item = day.exercises[0]!;
    expect(
      planError({
        ...plan,
        days: [{ ...day, exercises: [{ ...item, target: 30, targetUnit: 'seconds' }] }],
      }),
    ).toBeUndefined();
    expect(
      planError({ ...plan, days: [{ ...day, exercises: [{ ...item, exerciseId: 'missing' }] }] }),
    ).toBeDefined();
    expect(planError({ ...plan, days: [{ ...day, exercises: [item, item] }] })).toBeDefined();
    expect(() => newPlanExercise('missing')).toThrow();
  });
  it('同動作可重複加入，但每列仍有獨立 id', () => {
    const first = newPlanExercise('push-up');
    const second = newPlanExercise('push-up');
    expect(first.id).not.toBe(second.id);
    const plan = validPlan();
    expect(
      planError({ ...plan, days: [{ ...newPlanDay('重複動作'), exercises: [first, second] }] }),
    ).toBeUndefined();
  });
});

describe('課表不可變編輯', () => {
  it('移動中間項目與第一、最後項目，保留所有項目及原陣列', () => {
    const original = ['a', 'b', 'c'];
    expect(moveItem(original, 0, 2)).toEqual(['b', 'c', 'a']);
    expect(moveItem(original, 2, 0)).toEqual(['c', 'a', 'b']);
    expect(moveItem(original, 1, 0)).toEqual(['b', 'a', 'c']);
    expect(original).toEqual(['a', 'b', 'c']);
  });
  it('越界、找不到與非整數排序位置不遺失項目', () => {
    const items = ['a', 'b'];
    for (const [from, to] of [
      [-1, 0],
      [0, 2],
      [NaN, 0],
      [0.5, 0],
    ])
      expect(moveItem(items, from!, to!)).toEqual(items);
  });
  it('刪除的訓練日放回原位，保留動作與其他天的修改，不改到原課表', () => {
    const plan = newPlan('多日', 'multi');
    const [a, b, c] = ['A', 'B', 'C'].map(newPlanDay) as [PlanDay, PlanDay, PlanDay];
    b.exercises = [newPlanExercise('push-up')];
    const removed = { ...plan, days: [{ ...a, name: '改過' }, c] };
    expect(insertPlanDay(removed, b, 1).days).toEqual([{ ...a, name: '改過' }, b, c]);
    expect(removed.days).toHaveLength(2);
  });
  it('放回時天數已變少就放最後，已存在的訓練日不重複加入', () => {
    const plan = newPlan('多日', 'multi');
    const day = newPlanDay('C');
    const restored = insertPlanDay(plan, day, 5);
    expect(restored.days).toEqual([...plan.days, day]);
    expect(insertPlanDay(restored, day, 0)).toBe(restored);
  });
  it('移除的動作放回原位，保留組數與其他列的修改，不改到原課表', () => {
    const plan = validPlan();
    const day = plan.days[0]!;
    const kept = { ...newPlanExercise('goblet-squat'), sets: 5 };
    const item = { ...newPlanExercise('push-up'), sets: 4, target: 9 };
    const removed = { ...plan, days: [{ ...day, exercises: [...day.exercises, kept] }] };
    const restored = insertPlanExercise(removed, day.id, item, 1);
    expect(restored.days[0]?.exercises).toEqual([day.exercises[0], item, kept]);
    expect(removed.days[0]?.exercises).toHaveLength(2);
  });
  it('訓練日已不在或動作已存在時，維持原課表', () => {
    const plan = validPlan();
    const day = plan.days[0]!;
    expect(insertPlanExercise(plan, 'missing', newPlanExercise('push-up'), 0)).toBe(plan);
    expect(insertPlanExercise(plan, day.id, day.exercises[0]!, 0)).toBe(plan);
  });
  it('僅更新指定日，不修改原課表或其他訓練日', () => {
    const plan = newPlan('推拉', 'multi');
    const first = plan.days[0]!;
    const second = newPlanDay('拉');
    plan.days.push(second);
    const result = updatePlanDay(plan, first.id, (day) => ({
      ...day,
      exercises: [newPlanExercise('push-up')],
    }));
    expect(plan.days[0]?.exercises).toHaveLength(0);
    expect(result.days[0]?.exercises).toHaveLength(1);
    expect(result.days[1]).toBe(second);
  });
});
