/**
 * 器材被占用時的自動處理規則，不依賴頁面或資料庫。
 * 使用者只按一下「器材被占用」，由這裡決定往後排或換成替代動作，不讓使用者另外選擇。
 */
import type { GymInventory } from '../types/domain';
import type { Exercise } from '../types/exercise';
import type { Workout, WorkoutExercise } from '../types/workout';
import { canPerform } from './exercises';

/** 自動處理的結果，畫面依此顯示通知。 */
export type BusyResult =
  | { action: 'postponed'; workout: Workout; next: WorkoutExercise }
  | { action: 'substituted'; workout: Workout; substitute: Exercise }
  | { action: 'none'; workout: Workout };

/** 本組動作是否全部完成；全部完成就不必再處理占用。 */
export function isFinished(item: WorkoutExercise): boolean {
  return item.sets.every((set) => set.completed);
}

/** 動作需要器材才可能被占用；徒手動作不提供回報。 */
export function needsEquipment(exercise: Exercise): boolean {
  return exercise.equipment.some((group) => group.length > 0);
}

/**
 * 替代動作：相同模式、主要肌群有交集、廠區器材做得到，並排除和被占用動作共用任何器材的動作
 * （不知道是哪一項被占用，保守地全部避開）。有器材的動作優先，徒手的放最後，其餘依資料順序。
 */
export function substituteCandidates(
  exercise: Exercise,
  items: readonly Exercise[],
  inventory: GymInventory | undefined,
): Exercise[] {
  const busy = new Set(exercise.equipment.flat());
  return items
    .filter(
      (item) =>
        item.id !== exercise.id &&
        exercise.alternatives.includes(item.id) &&
        item.pattern === exercise.pattern &&
        item.primaryMuscles.some((muscle) => exercise.primaryMuscles.includes(muscle)) &&
        (inventory === undefined || canPerform(item, inventory)) &&
        // 至少一組器材完全不碰被占用動作的器材
        item.equipment.some((group) => group.every((id) => !busy.has(id))),
    )
    .sort(
      (a, b) =>
        Number(!needsEquipment(a)) - Number(!needsEquipment(b)) ||
        exercise.alternatives.indexOf(a.id) - exercise.alternatives.indexOf(b.id),
    );
}

/**
 * 往後排：後面第一個主要肌群不重疊的動作提前到這個位置先做，被占用的動作接在它之後；
 * 中間同肌群的動作維持在後面，避免先做同肌群動作造成疲勞。找不到不重疊的動作就排到最後。
 */
export function postponeExercise(
  workout: Workout,
  rowId: string,
  catalog: ReadonlyMap<string, Exercise>,
): Workout {
  const rows = workout.exercises;
  const index = rows.findIndex((item) => item.id === rowId);
  const row = rows[index];
  if (!row || isFinished(row)) return workout;
  const muscles = catalog.get(row.exerciseId)?.primaryMuscles ?? [];
  // 已全部完成的動作不算「接下來要做的」
  const next = rows.findIndex(
    (item, position) =>
      position > index &&
      !isFinished(item) &&
      !(catalog.get(item.exerciseId)?.primaryMuscles ?? []).some((muscle) =>
        muscles.includes(muscle),
      ),
  );
  if (next === -1)
    // 後面沒有要做的動作時往後排沒有意義
    return rows.slice(index + 1).some((item) => !isFinished(item))
      ? { ...workout, exercises: [...rows.filter((item) => item.id !== rowId), row] }
      : workout;
  const first = rows[next]!;
  const between = rows.slice(index + 1).filter((item) => item.id !== first.id);
  return { ...workout, exercises: [...rows.slice(0, index), first, row, ...between] };
}

/**
 * 換成替代動作：沒做過的動作直接替換；做到一半時已完成的組留在原動作，
 * 剩下的組拆成替代動作接在後面，歷史看得出原本做了什麼。
 */
export function substituteExercise(workout: Workout, rowId: string, substitute: Exercise): Workout {
  const index = workout.exercises.findIndex((item) => item.id === rowId);
  const row = workout.exercises[index];
  if (!row || isFinished(row) || row.exerciseId === substitute.id) return workout;
  const done = row.sets.filter((set) => set.completed);
  const replacement: WorkoutExercise = {
    id: done.length ? crypto.randomUUID() : row.id,
    exerciseId: substitute.id,
    name: substitute.name,
    target: row.target,
    targetUnit: row.targetUnit,
    // 原動作的重量不適用新動作，未完成的組清空重填
    sets: row.sets
      .filter((set) => !set.completed)
      .map((set) => ({ ...set, weightKg: null, actual: null, effort: null })),
    replacedFrom: row.replacedFrom ?? { exerciseId: row.exerciseId, name: row.name },
  };
  const rows = done.length ? [{ ...row, sets: done }, replacement] : [replacement];
  return {
    ...workout,
    exercises: [
      ...workout.exercises.slice(0, index),
      ...rows,
      ...workout.exercises.slice(index + 1),
    ],
  };
}

/**
 * 一鍵處理器材被占用：後面還有沒做完的動作就先往後排（器材等一下可能就空出來，
 * 也保留原本的課表）；已經是最後一個才換成最優先的替代動作；都不行就維持原狀。
 */
export function handleBusy(
  workout: Workout,
  rowId: string,
  catalog: ReadonlyMap<string, Exercise>,
  items: readonly Exercise[],
  inventory: GymInventory | undefined,
): BusyResult {
  const index = workout.exercises.findIndex((item) => item.id === rowId);
  const row = workout.exercises[index];
  const exercise = row ? catalog.get(row.exerciseId) : undefined;
  if (!row || !exercise || isFinished(row)) return { action: 'none', workout };
  const postponed = postponeExercise(workout, rowId, catalog);
  const next = postponed.exercises.slice(index).find((item) => !isFinished(item));
  if (postponed !== workout && next) return { action: 'postponed', workout: postponed, next };
  const [substitute] = substituteCandidates(exercise, items, inventory);
  if (substitute)
    return {
      action: 'substituted',
      workout: substituteExercise(workout, rowId, substitute),
      substitute,
    };
  return { action: 'none', workout };
}
