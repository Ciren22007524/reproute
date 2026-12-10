/** 以已完成的本機訓練快照找出本堂刷新了哪些表現。 */
import type { Workout } from '../types/workout';
import { estimateOneRepMax } from './trainingInsights';

/** 一項有歷史基準的新紀錄。 */
export interface PersonalRecord {
  /** 實際完成的動作識別與當時名稱。 */
  exerciseId: string;
  /** 訓練快照名稱。 */
  name: string;
  /** 可比較的表現種類。 */
  kind: 'weight' | 'reps' | 'estimate';
  /** 之前的最佳值。 */
  previous: number;
  /** 本堂的最佳值。 */
  current: number;
  /** 同重量次數紀錄的負重。 */
  weightKg?: number;
}

interface ExerciseBests {
  name: string;
  weight: number;
  estimate: number;
  reps: Map<number, number>;
}

function updateBests(
  workout: Workout,
  bests: Map<string, ExerciseBests>,
  eligible?: ReadonlySet<string>,
) {
  for (const row of workout.exercises) {
    if (row.targetUnit !== 'reps' || (eligible && !eligible.has(row.exerciseId))) continue;
    for (const set of row.sets) {
      const { weightKg: weight, actual: reps } = set;
      if (!set.completed || weight === null || reps === null) continue;
      const best = bests.get(row.exerciseId) ?? {
        name: row.name,
        weight: 0,
        estimate: 0,
        reps: new Map<number, number>(),
      };
      const estimate = estimateOneRepMax(weight, reps);
      best.weight = Math.max(best.weight, weight);
      if (estimate !== null)
        best.estimate = Math.max(best.estimate, Math.round(estimate * 10) / 10);
      best.reps.set(weight, Math.max(best.reps.get(weight) ?? 0, reps));
      bests.set(row.exerciseId, best);
    }
  }
}

/** 只比較之前已結束的同廠區訓練，新紀錄必須嚴格超過既有最佳。 */
export function personalRecords(workout: Workout, history: readonly Workout[]): PersonalRecord[] {
  if (workout.status !== 'completed' || workout.deletedAt !== undefined || workout.endedAt === null)
    return [];
  const current = new Map<string, ExerciseBests>();
  const previous = new Map<string, ExerciseBests>();
  updateBests(workout, current);
  if (!current.size) return [];
  const eligible = new Set(current.keys());
  for (const prior of history) {
    if (
      prior.id !== workout.id &&
      prior.status === 'completed' &&
      prior.deletedAt === undefined &&
      prior.gymId === workout.gymId &&
      prior.endedAt !== null &&
      prior.endedAt < workout.endedAt
    ) {
      updateBests(prior, previous, eligible);
    }
  }

  const records: PersonalRecord[] = [];
  for (const [exerciseId, best] of current) {
    const baseline = previous.get(exerciseId);
    if (!baseline) continue;
    const label = { exerciseId, name: best.name };
    for (const kind of ['weight', 'estimate'] as const) {
      if (baseline[kind] > 0 && best[kind] > baseline[kind])
        records.push({ ...label, kind, previous: baseline[kind], current: best[kind] });
    }
    let repsRecord: PersonalRecord | undefined;
    for (const [weightKg, reps] of best.reps) {
      const oldReps = baseline.reps.get(weightKg);
      if (oldReps === undefined || reps <= oldReps) continue;
      const gain = reps - oldReps;
      const maxGain = repsRecord ? repsRecord.current - repsRecord.previous : 0;
      if (gain > maxGain || (gain === maxGain && weightKg > (repsRecord?.weightKg ?? 0)))
        repsRecord = { ...label, kind: 'reps', previous: oldReps, current: reps, weightKg };
    }
    if (repsRecord) records.push(repsRecord);
  }
  return records;
}
