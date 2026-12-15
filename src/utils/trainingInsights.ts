/** 從本機訓練紀錄計算重量建議與單一動作的趨勢。 */
import type { Workout, WorkoutExercise, WorkoutSet } from '../types/workout';

/** 同一次訓練中同一動作的代表組。 */
export interface TrainingPoint {
  /** 訓練開始時間。 */
  date: number;
  /** 實際負重。 */
  weight: number;
  /** 實際次數。 */
  reps: number;
  /** Epley 估算；高次數不估算。 */
  estimate: number | null;
}

function loadedSet(set: WorkoutSet): set is WorkoutSet & { weightKg: number; actual: number } {
  return set.completed && set.weightKg !== null && set.weightKg > 0 && !!set.actual;
}

/** 每堂取估算強度最高的有效組；高次數組仍顯示實際表現。 */
export function trainingTrend(history: readonly Workout[], exerciseId: string): TrainingPoint[] {
  return history
    .flatMap((workout) => {
      const best = workout.exercises
        .filter((row) => row.exerciseId === exerciseId && row.targetUnit === 'reps')
        .flatMap((row) => row.sets.filter(loadedSet))
        .map((set) => ({
          date: workout.startedAt,
          weight: set.weightKg,
          reps: set.actual,
          estimate: set.actual <= 12 ? set.weightKg * (1 + set.actual / 30) : null,
        }))
        .sort((a, b) => (b.estimate ?? b.weight) - (a.estimate ?? a.weight))[0];
      return best ? [best] : [];
    })
    .sort((a, b) => b.date - a.date);
}

/** 用最近一次同動作負重組估算，目標保留約兩次餘力，單次增幅限制為 5%。 */
export function weightSuggestion(row: WorkoutExercise, history: readonly Workout[]): string {
  if (row.targetUnit !== 'reps' || row.sets[0]?.completed) return '';
  for (const workout of history) {
    const previous = workout.exercises.find(
      (item) =>
        item.exerciseId === row.exerciseId &&
        item.targetUnit === 'reps' &&
        item.sets.some(loadedSet),
    );
    const set = previous?.sets.find(loadedSet);
    if (!set) continue;
    const last = `上次 ${set.weightKg} kg × ${set.actual} 次`;
    if (set.actual > 12 || row.target > 12) return last;
    const reserve =
      set.effort === null ? 0 : set.effortKind === 'rir' ? set.effort : 10 - set.effort;
    const estimate = set.weightKg * (1 + (set.actual + Math.min(4, Math.max(0, reserve))) / 30);
    const rawWeight = Math.min(set.weightKg * 1.05, estimate / (1 + (row.target + 2) / 30));
    const suggested = Math.floor(rawWeight * 10 + 1e-9) / 10;
    return suggested > 0 ? `${last}・建議約 ${suggested} kg，依器材調整` : last;
  }
  return '';
}
