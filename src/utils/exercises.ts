/** 動作搜尋與器材相容性判斷，不依賴頁面或資料庫。 */
import type { GymInventory } from '../types/domain';
import type { Exercise } from '../types/exercise';
import { isCustomExercise } from './customExercises';
import type { Workout } from '../types/workout';

/** 至少一組器材齊全才可執行；器材數量為零視為沒有。 */
export function canPerform(
  exercise: Exercise,
  inventory?: GymInventory,
  unavailable?: ReadonlySet<string>,
): boolean {
  return exercise.equipment.some((group) =>
    group.every((id) => !unavailable?.has(id) && (!inventory || (inventory[id]?.count ?? 0) > 0)),
  );
}

/** 以中英文名稱與肌群搜尋；可指定模式及廠區器材。 */
export function filterExercises(
  items: Exercise[],
  keyword: string,
  pattern: string | null,
  inventory?: GymInventory,
): Exercise[] {
  const query = keyword.trim().toLowerCase();
  return items.filter(
    (item) =>
      (!pattern || item.pattern === pattern) &&
      (!query ||
        [item.name, item.nameEn, ...item.primaryMuscles, ...item.secondaryMuscles]
          .join(' ')
          .toLowerCase()
          .includes(query)) &&
      (inventory === undefined || canPerform(item, inventory)),
  );
}

function overlap(left: string[], right: string[]): number {
  const union = new Set([...left, ...right]);
  return union.size
    ? [...new Set(left)].filter((item) => right.includes(item)).length / union.size
    : 0;
}

/** 每堂訓練對同一原動作與替代動作最多計一次，且至少完成一組才採計。 */
export function completedSubstitutions(
  history: readonly Workout[],
  originalId: string,
): Map<string, number> {
  const counts = new Map<string, number>();
  for (const workout of history) {
    if (workout.status !== 'completed' || workout.deletedAt !== undefined) continue;
    const used = new Set(
      workout.exercises
        .filter(
          (row) =>
            row.replacedFrom?.exerciseId === originalId && row.sets.some((set) => set.completed),
        )
        .map((row) => row.exerciseId),
    );
    for (const id of used) counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return counts;
}

/** 先篩除不相容的候選，再依肌群重疊與完成紀錄評分；同分依清單順序。 */
export function availableAlternatives(
  exercise: Exercise,
  items: readonly Exercise[],
  inventory?: GymInventory,
  unavailable?: ReadonlySet<string>,
  completed?: ReadonlyMap<string, number>,
): Exercise[] {
  const order = new Map(exercise.alternatives.map((id, index) => [id, index]));
  return items
    .filter(
      (item) =>
        !item.archived &&
        item.id !== exercise.id &&
        (exercise.alternatives.includes(item.id) ||
          isCustomExercise(exercise.id) ||
          isCustomExercise(item.id)) &&
        item.pattern === exercise.pattern &&
        item.primaryMuscles.some((muscle) => exercise.primaryMuscles.includes(muscle)) &&
        canPerform(item, inventory, unavailable),
    )
    .map((item) => {
      const count = completed?.get(item.id) ?? 0;
      return {
        item,
        score:
          70 * overlap(exercise.primaryMuscles, item.primaryMuscles) +
          20 * overlap(exercise.secondaryMuscles, item.secondaryMuscles) +
          25 * (count / (count + 2)),
      };
    })
    .sort(
      (a, b) =>
        b.score - a.score ||
        (order.get(a.item.id) ?? order.size) - (order.get(b.item.id) ?? order.size),
    )
    .map(({ item }) => item);
}
