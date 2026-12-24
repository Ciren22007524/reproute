/** 自訂動作的封存、復原與版本比對。 */
import { beforeEach, describe, expect, it } from 'vitest';
import { resetDb } from './test-helpers';
import {
  ExerciseConflictError,
  listExercises,
  saveCustomExercise,
  setCustomExerciseArchived,
} from './exercises';

/** 新增一個自訂動作並讀回來。 */
async function create() {
  await saveCustomExercise({
    name: '單手划船',
    nameEn: '',
    primaryMuscles: ['背'],
    secondaryMuscles: [],
    pattern: '水平拉',
    equipment: [['dumbbell']],
  });
  return (await stored())!;
}
async function stored() {
  return (await listExercises()).find((item) => item.name === '單手划船');
}

beforeEach(async () => {
  await resetDb();
});

describe('封存自訂動作', () => {
  it('用回傳的版本復原後，內容與封存前相同', async () => {
    const before = await create();
    const archived = await setCustomExerciseArchived(before, true);
    expect(archived.archived).toBe(true);
    expect(await stored()).toEqual(archived);
    const restored = await setCustomExerciseArchived(archived, false);
    expect(await stored()).toEqual({ ...before, updatedAt: restored.updatedAt });
  });

  it('封存後又被修改：拒絕用舊版本復原，保留修改', async () => {
    const archived = await setCustomExerciseArchived(await create(), true);
    await setCustomExerciseArchived(archived, true);
    await expect(setCustomExerciseArchived(archived, false)).rejects.toThrow(ExerciseConflictError);
    expect((await stored())?.archived).toBe(true);
  });
});
