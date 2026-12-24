/** 資料存取測試共用：模擬瀏覽器資料庫、清空資料與建立範例資料。只給測試使用。 */
import 'fake-indexeddb/auto';
import type { Gym } from '@/types/domain';
import type { TrainingPlan } from '@/types/plan';
import type { Workout } from '@/types/workout';
import { db } from './index';

/** 範例資料的時間；固定值，方便比對版本。 */
export const CREATED_AT = 1_700_000_000_000;

/** 清空所有資料表，讓每個測試互不影響。 */
export async function resetDb(): Promise<void> {
  await Promise.all(db.tables.map((table) => table.clear()));
}

/** 有清點結果的廠區。 */
export function sampleGym(id = 'gym'): Gym {
  return {
    id,
    name: '測試廠',
    inventory: { dumbbell: { count: 7, maxWeightKg: 40 } },
    createdAt: CREATED_AT,
    updatedAt: CREATED_AT,
  };
}

/** 一天一個動作的單堂課表。 */
export function samplePlan(id = 'plan'): TrainingPlan {
  return {
    id,
    name: '胸',
    mode: 'single',
    createdAt: CREATED_AT,
    updatedAt: CREATED_AT,
    days: [
      {
        id: 'day',
        name: 'A',
        exercises: [{ id: 'row', exerciseId: 'push-up', sets: 2, target: 10, targetUnit: 'reps' }],
      },
    ],
  };
}

/** 兩組伏地挺身、只完成第一組的訓練。 */
export function sampleWorkout(status: Workout['status'], id = 'workout'): Workout {
  return {
    id,
    planId: 'plan',
    dayId: 'day',
    planName: '胸',
    dayName: 'A',
    gymId: null,
    gymName: null,
    status,
    startedAt: CREATED_AT,
    updatedAt: CREATED_AT,
    endedAt: status === 'completed' ? CREATED_AT : null,
    exercises: [
      {
        id: 'row',
        exerciseId: 'push-up',
        name: '伏地挺身',
        target: 10,
        targetUnit: 'reps',
        sets: [
          { id: 's1', weightKg: null, actual: 10, effortKind: 'rir', effort: 2, completed: true },
          {
            id: 's2',
            weightKg: null,
            actual: null,
            effortKind: 'rir',
            effort: null,
            completed: false,
          },
        ],
      },
    ],
  };
}
