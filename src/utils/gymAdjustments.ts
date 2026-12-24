/** 開練前依廠區清點找出需要替換的課表動作。 */
import type { GymInventory } from '../types/domain';
import type { Exercise } from '../types/exercise';
import type { PlanDay } from '../types/plan';
import { availableAlternatives, canPerform } from './exercises';
import { knownInventory } from './inventory';

/** 每個無法按原課表執行的動作及對應替代。 */
export interface GymAdjustment {
  /** 原課表動作列。 */
  rowId: string;
  /** 顯示用的原動作名稱。 */
  name: string;
  /** 可用的替代動作；空值表示保留原動作並提醒。 */
  replacement: Pick<Exercise, 'id' | 'name'> | null;
}

/** 有清點資料時才比對；每一列各自保留結果，重複動作也不會互相覆蓋。 */
export function gymAdjustments(
  day: PlanDay,
  catalog: ReadonlyMap<string, Exercise>,
  inventory: GymInventory,
): GymAdjustment[] {
  if (!knownInventory(inventory)) return [];
  const exercises = [...catalog.values()];
  return day.exercises.flatMap((row) => {
    const original = catalog.get(row.exerciseId);
    if (!original || canPerform(original, inventory)) return [];
    const [candidate] = availableAlternatives(original, exercises, inventory);
    return [
      {
        rowId: row.id,
        name: original.name,
        replacement: candidate ? { id: candidate.id, name: candidate.name } : null,
      },
    ];
  });
}
