/**
 * 訓練熱量粗估：MET × 體重（kg）× 時間（小時），只當參考值。
 * MET 採 2024 年身體活動綱要（Compendium of Physical Activities）的
 * 「阻力訓練，多個動作、每組 8–15 次」3.5。
 */
import type { Workout } from '../types/workout';

/** 一般重量訓練的 MET。 */
export const RESISTANCE_TRAINING_MET = 3.5;

/** 忘記按結束時時間會被拉長，最多只算三小時。 */
export const MAX_CALORIE_MINUTES = 180;

/** 體重合理範圍（kg），超出時視為輸入錯誤。 */
export const BODY_WEIGHT_RANGE = { min: 20, max: 300 } as const;

/** 體重是否在合理範圍內。 */
export function validBodyWeight(value: number): boolean {
  return Number.isFinite(value) && value >= BODY_WEIGHT_RANGE.min && value <= BODY_WEIGHT_RANGE.max;
}

/** 已結束的訓練才估算；沒有體重或時間不合理時回傳 null。結果四捨五入到整數 kcal。 */
export function estimateCalories(workout: Workout, bodyWeightKg: number | null): number | null {
  if (bodyWeightKg === null || !validBodyWeight(bodyWeightKg) || workout.endedAt === null)
    return null;
  const minutes = Math.min(MAX_CALORIE_MINUTES, (workout.endedAt - workout.startedAt) / 60000);
  if (!(minutes > 0)) return null;
  return Math.round(RESISTANCE_TRAINING_MET * bodyWeightKg * (minutes / 60));
}
