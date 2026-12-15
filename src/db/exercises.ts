/** 合併內建與本機自訂動作，並保存經驗證的自訂動作。 */
import { exercises } from '@/data/exercises';
import type { Exercise } from '@/types/exercise';
import { parseCustomExercise } from '@/utils/customExercises';
import { db } from './index';

/** 讀取可用於排名、課表和訓練的完整動作清單。 */
export async function listExercises(): Promise<Exercise[]> {
  return [...exercises, ...(await db.customExercises.toArray())];
}

/** 自訂動作以新 id 寫入，避免覆蓋跨分頁或還原資料。 */
export async function addCustomExercise(
  draft: Omit<Exercise, 'id' | 'alternatives'>,
): Promise<void> {
  const value = parseCustomExercise({ ...draft, id: `custom-${crypto.randomUUID()}` });
  await db.customExercises.add(value);
}
