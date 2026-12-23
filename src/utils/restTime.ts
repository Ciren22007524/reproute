/**
 * 組間休息秒數：依動作自動決定，不讓使用者設定。
 * 多關節負重動作恢復較慢、低次數高強度時更久；單關節動作恢復快。
 * 數值是一般訓練建議的參考值（多關節 2–3 分鐘、單關節約 1 分鐘）。
 */
import type { Exercise } from '../types/exercise';
import type { Workout, WorkoutExercise } from '../types/workout';
import { needsEquipment } from './equipmentBusy';

/** 單關節或核心動作模式。 */
const ISOLATION_PATTERNS = new Set([
  '肘屈',
  '肘伸',
  '膝屈',
  '膝伸',
  '髖伸',
  '核心穩定',
  '軀幹屈曲',
]);

/** 多關節動作模式。 */
const COMPOUND_PATTERNS = new Set(['蹲', '髖鉸鏈', '水平推', '垂直推', '水平拉', '垂直拉']);

/** 目標次數不超過這個值時視為高強度。 */
export const HEAVY_MAX_REPS = 6;

/** 依動作與目標決定休息秒數；未知的動作模式（例如自訂）用 90 秒。 */
export function restSeconds(row: WorkoutExercise, exercise: Exercise | undefined): number {
  if (!exercise) return 90;
  if (ISOLATION_PATTERNS.has(exercise.pattern)) return 60;
  if (!COMPOUND_PATTERNS.has(exercise.pattern)) return 90;
  if (!needsEquipment(exercise)) return 90;
  return row.targetUnit === 'reps' && row.target <= HEAVY_MAX_REPS ? 180 : 120;
}

/** 整堂的組都完成時不必再休息。 */
export function allSetsDone(workout: Workout): boolean {
  return workout.exercises.every((row) => row.sets.every((set) => set.completed));
}
