/**
 * 變化式輪替：同一個動作在同廠區長期沒有進步（減量後仍停滯）時，
 * 開始訓練就自動換成變化式做幾堂，再換回原動作。由 App 決定，不讓使用者挑選。
 */
import type { GymInventory } from '../types/domain';
import type { Exercise } from '../types/exercise';
import type { Workout } from '../types/workout';
import { needsEquipment, substituteExercise } from './equipmentBusy';
import { availableAlternatives, completedSubstitutions } from './exercises';
import { trainingTrend, type TrainingPoint } from './trainingInsights';

/** 連續幾堂沒有超過起始表現才輪替；三堂停滯會先減量，六堂仍停滯代表減量也沒用。 */
export const ROTATION_PLATEAU_SESSIONS = 6;

/** 變化式做幾堂後換回原動作。 */
export const ROTATION_SESSIONS = 3;

/** 一次自動輪替：把哪一列從原動作換成哪個變化式。 */
export interface VariationRotation {
  /** 原本的訓練動作列。 */
  rowId: string;
  /** 長期停滯的原動作。 */
  from: Exercise;
  /** 今天改做的變化式。 */
  to: Exercise;
}

/** 同廠區最近 N 堂的估算都沒有超過第 N+1 堂（起始表現）時視為長期停滯。 */
export function hasLongPlateau(points: readonly TrainingPoint[]): boolean {
  const recent = points.slice(0, ROTATION_PLATEAU_SESSIONS + 1);
  const baseline = recent[ROTATION_PLATEAU_SESSIONS]?.estimate;
  if (baseline === undefined || baseline === null) return false;
  return recent
    .slice(0, ROTATION_PLATEAU_SESSIONS)
    .every((point) => point.estimate !== null && point.estimate <= baseline + 0.1);
}

/**
 * 找出今天要輪替的動作：還沒開始做的次數動作、沒被其他規則換過，且同廠區長期停滯。
 * 原動作最後一次之後已經輪替滿 ROTATION_SESSIONS 堂就換回原動作，不再輪替。
 */
export function planRotations(
  workout: Workout,
  history: readonly Workout[],
  catalog: ReadonlyMap<string, Exercise>,
  inventory: GymInventory | undefined,
): VariationRotation[] {
  const done = history.filter(
    (item) =>
      item.status === 'completed' && item.deletedAt === undefined && item.gymId === workout.gymId,
  );
  const items = [...catalog.values()];
  const used = new Set(workout.exercises.map((row) => row.exerciseId));
  return workout.exercises.flatMap((row) => {
    const from = catalog.get(row.exerciseId);
    if (
      !from ||
      row.targetUnit !== 'reps' ||
      row.replacedFrom !== undefined ||
      row.sets.some((set) => set.completed)
    )
      return [];
    const points = trainingTrend(done, from.id);
    const latest = points[0];
    if (!latest || !hasLongPlateau(points)) return [];
    // 原動作最後一次之後，把它換掉的訓練（含器材被占用），由新到舊
    const rotated = done
      .filter(
        (item) =>
          item.startedAt > latest.date &&
          item.exercises.some((other) => other.replacedFrom?.exerciseId === from.id),
      )
      .sort((a, b) => b.startedAt - a.startedAt);
    if (rotated.length >= ROTATION_SESSIONS) return [];
    // 沿用上次的變化式，換來換去就無法比較進步
    const previous = rotated[0]?.exercises.find(
      (other) => other.replacedFrom?.exerciseId === from.id,
    )?.exerciseId;
    const candidates = availableAlternatives(
      from,
      items,
      inventory,
      undefined,
      completedSubstitutions(done, from.id),
    )
      .filter((item) => !used.has(item.id))
      // 有負重的變化式優先，才能延續漸進加重
      .sort((a, b) => Number(!needsEquipment(a)) - Number(!needsEquipment(b)));
    const to = candidates.find((item) => item.id === previous) ?? candidates[0];
    if (!to) return [];
    used.add(to.id);
    return [{ rowId: row.id, from, to }];
  });
}

/** 依序套用輪替；沒有輪替時回傳同一個物件。 */
export function applyRotations(workout: Workout, rotations: readonly VariationRotation[]): Workout {
  return rotations.reduce((next, item) => substituteExercise(next, item.rowId, item.to), workout);
}
