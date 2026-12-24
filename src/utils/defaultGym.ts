/** 今日訓練預選廠區，使用者不必每次重選。 */
import type { Gym } from '../types/domain';
import type { Workout } from '../types/workout';
import { ownedCount } from './inventory';

/**
 * 預選最近一次訓練的廠區，不論有沒有清點過；沒有可參考的紀錄但只有一間時選那一間。
 * 沒練過也還沒清點的廠區不預選（見 docs/decisions.md 2026-12-24）。
 * @param history 已完成的訓練，最近的在前
 */
export function defaultGym(gyms: readonly Gym[], history: readonly Workout[]): Gym | undefined {
  const byId = new Map(gyms.map((gym) => [gym.id, gym]));
  const recent = history.find((workout) => workout.gymId !== null && byId.has(workout.gymId));
  if (recent?.gymId) return byId.get(recent.gymId);
  const [only] = gyms;
  return gyms.length === 1 && only && ownedCount(only.inventory) > 0 ? only : undefined;
}
