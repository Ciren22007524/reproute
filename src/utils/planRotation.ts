/** 依同一課表最近完成的訓練日與目前順序建議下一堂。 */
import type { TrainingPlan } from '../types/plan';
import type { Workout } from '../types/workout';

/** 取得預設訓練日；僅多日課表進行循環，找不到舊訓練日時回到第一天。 */
export function nextPlanDay(plan: TrainingPlan, history: readonly Workout[]) {
  const first = plan.days[0];
  if (plan.mode !== 'multi' || plan.days.length < 2) return { day: first };
  let latest: Workout | undefined;
  for (const workout of history) {
    if (
      workout.planId !== plan.id ||
      workout.status !== 'completed' ||
      workout.deletedAt !== undefined ||
      workout.quick ||
      workout.endedAt === null
    )
      continue;
    if (
      !latest ||
      workout.endedAt > (latest.endedAt ?? 0) ||
      (workout.endedAt === latest.endedAt && workout.startedAt > latest.startedAt)
    )
      latest = workout;
  }
  const index = plan.days.findIndex((day) => day.id === latest?.dayId);
  if (index < 0) return { day: first };
  return { day: plan.days[(index + 1) % plan.days.length], previous: plan.days[index] };
}

/**
 * 打開今日訓練時預選的課表：指定的課表優先，其次是最近完成訓練的課表，
 * 都沒有就用清單第一份（最近更新）。
 */
export function defaultPlan(
  plans: readonly TrainingPlan[],
  history: readonly Workout[],
  requestedId?: unknown,
): TrainingPlan | undefined {
  const requested = plans.find((plan) => plan.id === requestedId);
  if (requested) return requested;
  const [latest] = history
    .filter(
      (item) =>
        item.status === 'completed' &&
        item.deletedAt === undefined &&
        !item.quick &&
        plans.some((plan) => plan.id === item.planId),
    )
    .sort((a, b) => (b.endedAt ?? 0) - (a.endedAt ?? 0));
  return plans.find((plan) => plan.id === latest?.planId) ?? plans[0];
}
