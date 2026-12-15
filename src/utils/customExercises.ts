/** 自訂動作的識別、格式驗證與欄位正規化。 */
import { equipmentById } from '../data/catalog';
import { exercises } from '../data/exercises';
import type { Exercise } from '../types/exercise';

/** 自訂動作使用獨立的 id 空間，避免與內建動作衝突。 */
export function isCustomExercise(id: string): boolean {
  return /^custom-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
}

/** 自訂動作表單可以修改的欄位。 */
export type CustomExerciseDraft = Pick<
  Exercise,
  'name' | 'nameEn' | 'pattern' | 'primaryMuscles' | 'secondaryMuscles' | 'equipment'
>;

/** 目前可供自訂動作選擇的動作模式。 */
export const exercisePatterns = [...new Set(exercises.map((item) => item.pattern))];

function names(values: unknown): string[] {
  if (!Array.isArray(values) || values.length > 20) throw new Error('Invalid exercise list');
  return [
    ...new Set(
      values.map((value: unknown) => {
        if (typeof value !== 'string' || !value.trim() || value.length > 80)
          throw new Error('Invalid exercise value');
        return value.trim();
      }),
    ),
  ];
}

/** 僅保留已驗證的欄位；自訂候選由模式與肌群動態推導。 */
export function parseCustomExercise(value: unknown): Exercise {
  if (typeof value !== 'object' || value === null || Array.isArray(value))
    throw new Error('Invalid exercise');
  const raw = value as Record<string, unknown>;
  const { id, name, nameEn, pattern } = raw;
  if (
    typeof id !== 'string' ||
    !isCustomExercise(id) ||
    typeof name !== 'string' ||
    !name.trim() ||
    name.length > 80 ||
    typeof nameEn !== 'string' ||
    nameEn.length > 80 ||
    typeof pattern !== 'string' ||
    !exercisePatterns.includes(pattern) ||
    !Array.isArray(raw.equipment) ||
    raw.equipment.length < 1 ||
    raw.equipment.length > 10
  )
    throw new Error('Invalid exercise');
  const primaryMuscles = names(raw.primaryMuscles);
  const secondaryMuscles = names(raw.secondaryMuscles);
  const equipment = raw.equipment.map(names);
  if (
    !primaryMuscles.length ||
    equipment.some((group) => group.some((key) => !equipmentById.has(key)))
  )
    throw new Error('Invalid exercise requirements');
  const { archived, updatedAt } = raw;
  if (archived !== undefined && archived !== true) throw new Error('Invalid archived flag');
  if (
    updatedAt !== undefined &&
    (typeof updatedAt !== 'number' || !Number.isSafeInteger(updatedAt) || updatedAt < 0)
  )
    throw new Error('Invalid exercise version');
  return {
    id,
    name: name.trim(),
    nameEn: nameEn.trim(),
    pattern,
    primaryMuscles,
    secondaryMuscles,
    equipment,
    alternatives: [],
    ...(archived && { archived }),
    ...(updatedAt !== undefined && { updatedAt }),
  };
}
