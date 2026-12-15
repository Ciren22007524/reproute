/** 從本機訓練紀錄計算重量建議與單一動作的趨勢。 */
import type { Workout, WorkoutExercise, WorkoutSet } from '../types/workout';

/** 同一次訓練中同一動作的代表組。 */
export interface TrainingPoint {
  /** 訓練開始時間。 */
  date: number;
  /** 廠區識別，用於避免比較不同器材的負重。 */
  gymId: string | null;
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

/** 只用 1–12 次的正負重組做 Epley 估算。 */
export function estimateOneRepMax(weight: number, reps: number): number | null {
  return weight > 0 && reps > 0 && reps <= 12 ? weight * (1 + reps / 30) : null;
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
          gymId: workout.gymId,
          weight: set.weightKg,
          reps: set.actual,
          estimate: estimateOneRepMax(set.weightKg, set.actual),
        }))
        .sort((a, b) => (b.estimate ?? b.weight) - (a.estimate ?? a.weight))[0];
      return best ? [best] : [];
    })
    .sort((a, b) => b.date - a.date);
}

function reserve(set: WorkoutSet): number | null {
  if (set.effort === null) return null;
  return set.effortKind === 'rir' ? set.effort : 10 - set.effort;
}

function readyForIncrease(row: WorkoutExercise, target: number, weight: number): boolean {
  return row.sets.every(
    (set) =>
      loadedSet(set) && set.weightKg === weight && set.actual >= target && (reserve(set) ?? 0) >= 2,
  );
}

/** 以兩堂同重量、全組達標且有餘力作為加重條件。 */
export function weightSuggestion(
  row: WorkoutExercise,
  history: readonly Workout[],
  gymId: string | null,
): string {
  if (row.targetUnit !== 'reps' || row.sets[0]?.completed) return '';
  const [latest, previous] = history
    .filter((workout) => workout.gymId === gymId)
    .map((workout) =>
      workout.exercises.find(
        (item) =>
          item.exerciseId === row.exerciseId &&
          item.targetUnit === 'reps' &&
          item.sets.some(loadedSet),
      ),
    )
    .filter((item) => item !== undefined);

  const set = latest?.sets.find(loadedSet);
  if (!set || !latest) return '';
  const last = `上次 ${set.weightKg} kg × ${set.actual} 次`;
  if (set.actual > 12 || row.target > 12) return last;

  if (
    previous &&
    readyForIncrease(latest, row.target, set.weightKg) &&
    readyForIncrease(previous, row.target, set.weightKg)
  ) {
    const increased = Math.floor(set.weightKg * 1.025 * 10 + 1e-9) / 10;
    if (increased > set.weightKg)
      return `${last}・建議加至約 ${increased} kg（近兩堂全組達標，仍有至少 2 次餘力）`;
  }
  const estimate =
    set.weightKg * (1 + (set.actual + Math.min(4, Math.max(0, reserve(set) ?? 0))) / 30);
  const rawWeight = Math.min(set.weightKg, estimate / (1 + (row.target + 2) / 30));
  const suggested = Math.floor(rawWeight * 10 + 1e-9) / 10;
  if (suggested > 0 && suggested < set.weightKg)
    return `${last}・建議約 ${suggested} kg，依目標次數與約 2 次餘力調整`;
  return `${last}・建議維持重量，依器材調整`;
}

/** 以最近同廠區的四堂比較，最近三堂都未超過起始表現才顯示停滯提示。 */
export function hasTrainingPlateau(points: readonly TrainingPoint[]): boolean {
  const latest = points[0];
  if (!latest) return false;
  const recent = points.filter((point) => point.gymId === latest.gymId).slice(0, 4);
  const baseline = recent[3]?.estimate;
  if (baseline === undefined || baseline === null) return false;
  return recent
    .slice(0, 3)
    .every((point) => point.estimate !== null && point.estimate <= baseline + 0.1);
}
