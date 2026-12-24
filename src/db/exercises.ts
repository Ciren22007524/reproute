/** 合併內建與本機自訂動作，並保存經驗證的自訂動作。 */
import { exercises } from '@/data/exercises';
import type { Exercise } from '@/types/exercise';
import { parseCustomExercise, type CustomExerciseDraft } from '@/utils/customExercises';
import { db } from './index';

/** 讀取可用於排名、課表和訓練的完整動作清單。 */
export async function listExercises(): Promise<Exercise[]> {
  return [...exercises, ...(await db.customExercises.toArray())];
}

/** 另一個分頁已變更這個動作。 */
export class ExerciseConflictError extends Error {}

/** 新增或更新動作，編輯保留動作識別與封存狀態。 */
export async function saveCustomExercise(
  draft: CustomExerciseDraft,
  previous?: Exercise,
): Promise<void> {
  if (!previous) {
    await db.customExercises.add(
      parseCustomExercise({
        ...draft,
        id: `custom-${crypto.randomUUID()}`,
        updatedAt: Date.now(),
      }),
    );
    return;
  }
  await updateCustomExercise(previous, (current) => ({ ...current, ...draft }));
}

/** 封存或恢復選單可見性，仍保留動作識別與內容；回傳更新後的動作，供復原比對版本。 */
export async function setCustomExerciseArchived(
  previous: Exercise,
  archived: boolean,
): Promise<Exercise> {
  return updateCustomExercise(previous, (current) => {
    const next = { ...current };
    if (archived) next.archived = true;
    else delete next.archived;
    return next;
  });
}

function updateCustomExercise(
  previous: Exercise,
  update: (current: Exercise) => Exercise,
): Promise<Exercise> {
  return db.transaction('rw', db.customExercises, async () => {
    const current = await db.customExercises.get(previous.id);
    if (!current || current.updatedAt !== previous.updatedAt) throw new ExerciseConflictError();
    const updatedAt = Math.max(Date.now(), (current.updatedAt ?? 0) + 1);
    const updated = parseCustomExercise({ ...update(current), updatedAt });
    await db.customExercises.put(updated);
    return updated;
  });
}
