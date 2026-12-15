/**
 * IndexedDB 資料庫定義（使用 Dexie）。
 *
 * 個人資料只存在這台裝置的瀏覽器裡；之後會再同步到 Cloudflare D1 當備份。
 * 頁面和組件不要直接 import 這個檔案，請透過同資料夾的 repository（例如 gyms.ts）存取，
 * 之後加同步邏輯時只需要改 repository。
 */
import Dexie, { type EntityTable } from 'dexie';
import type { Exercise } from '@/types/exercise';
import type { Gym } from '@/types/domain';
import type { TrainingPlan } from '@/types/plan';
import type { Workout } from '@/types/workout';

export const db = new Dexie('reproute') as Dexie & {
  gyms: EntityTable<Gym, 'id'>;
  plans: EntityTable<TrainingPlan, 'id'>;
  workouts: EntityTable<Workout, 'id'>;
  customExercises: EntityTable<Exercise, 'id'>;
};

// 資料表與索引。之後改結構時要新增 db.version(2)，不能直接改這裡。
db.version(1).stores({
  gyms: 'id, name, updatedAt',
});

// 新增課表資料表，保留 version(1) 的廠區資料與索引。
db.version(2).stores({
  plans: 'id, updatedAt',
});

// 本機訓練紀錄，升級不改動既有廠區與課表。
db.version(3).stores({
  workouts: 'id, status, startedAt, updatedAt',
});

db.version(4).stores({ customExercises: 'id' });
