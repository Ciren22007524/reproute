/** 課表週期依目前順序與最近已完成紀錄循環。 */
import { describe, expect, it } from 'vitest';
import { defaultPlan, nextPlanDay } from './planRotation';
import { newPlan, newPlanDay, newPlanExercise } from './plans';
import { newWorkout } from './workouts';

function fixture() {
  const plan = newPlan('循環課表', 'multi');
  const days = ['A', 'B', 'C'].map((name) => ({
    ...newPlanDay(name),
    exercises: [newPlanExercise('push-up')],
  }));
  plan.days = days;
  return { plan, days };
}

describe('課表週期', () => {
  it('依同課表最近完成的訓練前進，最後一天回到第一天', () => {
    const { plan, days } = fixture();
    const older = {
      ...newWorkout(plan, days[0]!.id, null),
      status: 'completed' as const,
      endedAt: 1,
    };
    const latest = {
      ...newWorkout(plan, days[2]!.id, null),
      status: 'completed' as const,
      endedAt: 2,
    };
    const unrelated = { ...latest, endedAt: 4, planId: 'other', dayId: days[1]!.id };
    const discarded = { ...latest, status: 'discarded' as const, endedAt: 5, dayId: days[1]!.id };
    const deleted = { ...latest, deletedAt: 1, endedAt: 6, dayId: days[1]!.id };
    expect(nextPlanDay(plan, [older, unrelated, latest, discarded, deleted])).toEqual({
      day: days[0],
      previous: days[2],
    });
    expect(nextPlanDay(plan, [older]).day).toBe(days[1]);
  });

  it('課表重排後依新順序，最近訓練日已移除時回到第一天', () => {
    const { plan, days } = fixture();
    const previous = {
      ...newWorkout(plan, days[0]!.id, null),
      status: 'completed' as const,
      endedAt: 1,
    };
    plan.days = [days[1]!, days[0]!, days[2]!];
    expect(nextPlanDay(plan, [previous]).day).toBe(days[2]);
    plan.days = [days[1]!, days[2]!];
    expect(nextPlanDay(plan, [previous])).toEqual({ day: days[1] });
    expect(nextPlanDay(plan, []).day).toBe(days[1]);
  });
});

describe('今日訓練預選課表', () => {
  it('依序採用指定課表、最近完成的課表、清單第一份', () => {
    const first = fixture().plan;
    const { plan: second, days } = fixture();
    const done = {
      ...newWorkout(second, days[0]!.id, null),
      status: 'completed' as const,
      endedAt: 1,
    };
    const plans = [first, second];
    expect(defaultPlan(plans, [done], first.id)).toBe(first);
    expect(defaultPlan(plans, [done], '不存在')).toBe(second);
    expect(defaultPlan([first], [done])).toBe(first);
    expect(defaultPlan(plans, [{ ...done, deletedAt: 2 }])).toBe(first);
    expect(defaultPlan([], [])).toBeUndefined();
  });
});
