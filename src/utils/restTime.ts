/**
 * 組間休息秒數：依動作自動決定，不讓使用者設定。
 * 多關節負重動作恢復較慢、低次數高強度時更久；單關節動作恢復快。
 * 數值是一般訓練建議的參考值（多關節 2–3 分鐘、單關節約 1 分鐘）。
 */
import type { Exercise } from '../types/exercise';
import type { Workout, WorkoutExercise, WorkoutSet } from '../types/workout';
import { needsEquipment } from './equipmentBusy';
import { setAmount } from './workouts';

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

/** 倒數顯示成「分:秒」，例如 1:05。 */
export function formatRest(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

/** 接下來要做的一組。 */
export interface NextSet {
  /** 所屬的動作列。 */
  row: WorkoutExercise;
  /** 還沒完成的那一組。 */
  set: WorkoutSet;
  /** 在該動作中的順序，從 0 開始。 */
  index: number;
}

/** 先找剛做的動作，再往後找，最後回頭找前面跳過的；全部做完時為 undefined。 */
export function findNextSet(workout: Workout, rowId: string | null): NextSet | undefined {
  const start = Math.max(
    0,
    workout.exercises.findIndex((row) => row.id === rowId),
  );
  const rows = [...workout.exercises.slice(start), ...workout.exercises.slice(0, start)];
  for (const row of rows) {
    const index = row.sets.findIndex((set) => !set.completed);
    const set = row.sets[index];
    if (set) return { row, set, index };
  }
  return undefined;
}

/** 下一組的說明，例如「單臂啞鈴划船 第 2 組，20 kg × 10 次」；全部做完時為空字串。 */
export function nextSetText(next: NextSet | undefined): string {
  return next ? `${next.row.name} 第 ${next.index + 1} 組，${setAmount(next.row, next.set)}` : '';
}
