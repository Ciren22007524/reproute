/** 本機訓練存取、唯一進行中紀錄與跨分頁版本保護。 */
import { listExercises } from './exercises';
import { getGym } from './gyms';
import { db } from './index';
import type { Workout } from '@/types/workout';
import { gymAdjustments, type GymAdjustment } from '@/utils/gymAdjustments';
import { newQuickWorkout, quickWorkoutPlan } from '@/utils/quickWorkouts';
import { savePlan } from './plans';
import { newWorkout, workoutError, workoutSummary } from '@/utils/workouts';

/** 另一個分頁已更新訓練，拒絕覆蓋。 */
export class WorkoutConflictError extends Error {}
/** 已有進行中的訓練，應先接續或放棄。 */
export class ActiveWorkoutError extends Error {}
/** 課表或廠區已更新，需重新顯示預覽。 */
export class WorkoutPreviewConflictError extends Error {}

/** 使用者確認時所看到的課表、廠區版本及替換結果。 */
export interface WorkoutStartPreview {
  /** 課表版本。 */
  planVersion: number;
  /** 選取廠區版本；未選廠區時為空。 */
  gymVersion: number | null;
  /** 預覽中列出的替換和無替代動作。 */
  adjustments: GymAdjustment[];
}

/** 載入進行中訓練；重新整理可接續。 */
export function getActiveWorkout(): Promise<Workout | undefined> {
  return db.workouts.where('status').equals('active').first();
}
/** 完整歷史，最新訓練在前，忽略已刪除資料。 */
export function listWorkouts(): Promise<Workout[]> {
  return db.workouts
    .orderBy('startedAt')
    .reverse()
    .filter((item) => item.status === 'completed' && !item.deletedAt)
    .toArray();
}
/** 取得仍可查看的紀錄。 */
export async function getWorkout(id: string): Promise<Workout | undefined> {
  const item = await db.workouts.get(id);
  return item?.deletedAt || item?.status === 'discarded' ? undefined : item;
}
/** 交易內重讀課表與廠區，並防止同時建立兩堂訓練。 */
export async function startWorkout(
  planId: string,
  dayId: string,
  gymId: string | null,
  preview: WorkoutStartPreview,
): Promise<Workout> {
  return db.transaction('rw', db.workouts, db.plans, db.gyms, db.customExercises, async () => {
    if (await db.workouts.where('status').equals('active').first()) throw new ActiveWorkoutError();
    const plan = await db.plans.get(planId);
    if (!plan || plan.deletedAt || plan.updatedAt !== preview.planVersion)
      throw new WorkoutPreviewConflictError();
    const gym = gymId ? await getGym(gymId) : undefined;
    if ((gymId && !gym) || (gym?.updatedAt ?? null) !== preview.gymVersion)
      throw new WorkoutPreviewConflictError();
    const day = plan.days.find((item) => item.id === dayId);
    if (!day) throw new WorkoutPreviewConflictError();
    const catalog = new Map((await listExercises()).map((item) => [item.id, item]));
    const adjustments = gym ? gymAdjustments(day, catalog, gym.inventory) : [];
    if (JSON.stringify(adjustments) !== JSON.stringify(preview.adjustments))
      throw new WorkoutPreviewConflictError();
    const workout = newWorkout(plan, dayId, gym ?? null, catalog, adjustments);
    await db.workouts.add(workout);
    return workout;
  });
}
/** 從選取的動作開練，不寫入課表；仍維持同裝置唯一進行中訓練。 */
export async function startQuickWorkout(
  exerciseId: string,
  gymId: string | null,
): Promise<Workout> {
  return db.transaction('rw', db.workouts, db.gyms, db.customExercises, async () => {
    if (await db.workouts.where('status').equals('active').first()) throw new ActiveWorkoutError();
    const gym = gymId ? await getGym(gymId) : undefined;
    if (gymId && !gym) throw new WorkoutPreviewConflictError();
    const catalog = new Map((await listExercises()).map((item) => [item.id, item]));
    const exercise = catalog.get(exerciseId);
    if (!exercise || exercise.archived) throw new Error('Exercise unavailable');
    const workout = newQuickWorkout(exercise, gym ?? null, catalog);
    await db.workouts.add(workout);
    return workout;
  });
}

/** 轉存同一份訓練時回到已建立的課表；重複點擊不產生副本。 */
export async function saveQuickWorkoutPlan(id: string): Promise<string> {
  return db.transaction('rw', db.workouts, db.plans, db.customExercises, async () => {
    const workout = await db.workouts.get(id);
    if (!workout?.quick || workout.status !== 'completed' || workout.deletedAt)
      throw new Error('Workout unavailable');
    const existing = await db.plans.get(workout.planId);
    if (existing && !existing.deletedAt) return existing.id;
    if (existing) throw new Error('Workout plan was deleted');
    const saved = await savePlan(quickWorkoutPlan(workout), null);
    return saved.id;
  });
}

/** 儲存進度或完成訓練；已結束紀錄不可被舊分頁改寫。 */
export async function saveWorkout(
  draft: Workout,
  expectedUpdatedAt: number,
  finish = false,
): Promise<Workout> {
  const error = workoutError(draft);
  if (error) throw new Error(error);
  if (finish && !workoutSummary(draft).completed) throw new Error('至少完成一組後才能結束訓練。');
  const copy = JSON.parse(JSON.stringify(draft)) as Workout;
  return db.transaction('rw', db.workouts, async () => {
    const current = await db.workouts.get(copy.id);
    if (
      !current ||
      current.deletedAt ||
      current.status !== 'active' ||
      current.updatedAt !== expectedUpdatedAt
    )
      throw new WorkoutConflictError();
    copy.updatedAt = Math.max(Date.now(), current.updatedAt + 1);
    copy.status = finish ? 'completed' : 'active';
    copy.endedAt = finish ? copy.updatedAt : null;
    await db.workouts.put(copy);
    return copy;
  });
}
/**
 * 修正已完成紀錄中打錯的數值；只接受已完成組的重量、次數與強度，
 * 訓練時間、動作、組數與完成狀態一律保留資料庫裡的內容。
 */
export async function updateWorkoutRecord(
  draft: Workout,
  expectedUpdatedAt: number,
): Promise<Workout> {
  const error = workoutError(draft);
  if (error) throw new Error(error);
  const edited = new Map(
    draft.exercises.flatMap((row) => row.sets.map((set) => [set.id, set] as const)),
  );
  return db.transaction('rw', db.workouts, async () => {
    const current = await db.workouts.get(draft.id);
    if (
      current?.status !== 'completed' ||
      current.deletedAt ||
      current.updatedAt !== expectedUpdatedAt
    )
      throw new WorkoutConflictError();
    const updated: Workout = {
      ...current,
      updatedAt: Math.max(Date.now(), current.updatedAt + 1),
      exercises: current.exercises.map((row) => ({
        ...row,
        sets: row.sets.map((set) => {
          const next = edited.get(set.id);
          if (!set.completed || !next) return set;
          const { weightKg, actual, effortKind, effort } = next;
          return { ...set, weightKg, actual, effortKind, effort };
        }),
      })),
    };
    if (workoutError(updated)) throw new Error('Invalid record');
    await db.workouts.put(updated);
    return updated;
  });
}
/** 放棄進行中訓練或刪除歷史，保留軟刪除標記；回傳刪除後的版本，供復原比對。 */
export async function deleteWorkout(workout: Workout): Promise<Workout> {
  return db.transaction('rw', db.workouts, async () => {
    const current = await db.workouts.get(workout.id);
    if (!current || current.deletedAt || current.updatedAt !== workout.updatedAt)
      throw new WorkoutConflictError();
    const now = Math.max(Date.now(), current.updatedAt + 1);
    const deleted: Workout = {
      ...current,
      status: current.status === 'active' ? 'discarded' : current.status,
      updatedAt: now,
      deletedAt: now,
    };
    await db.workouts.put(deleted);
    return deleted;
  });
}
/** 超過這段時間沒有任何紀錄，就當成忘記按結束（毫秒）。 */
export const FORGOTTEN_AFTER_MS = 4 * 60 * 60 * 1000;

/** 進行中的訓練是否已經放著沒動太久。 */
export function isForgotten(workout: Workout, now = Date.now()): boolean {
  return workout.status === 'active' && now - workout.updatedAt >= FORGOTTEN_AFTER_MS;
}

/**
 * 收掉忘記按結束的訓練：有完成的組就保存，一組都沒做就放棄；沒有需要處理的回傳 undefined。
 * 結束時間用最後一次紀錄的時間，訓練時間才不會變成一整天。
 */
export async function closeForgottenWorkout(now = Date.now()): Promise<Workout | undefined> {
  return db.transaction('rw', db.workouts, async () => {
    const current = await getActiveWorkout();
    if (!current || !isForgotten(current, now)) return undefined;
    if (!workoutSummary(current).completed) return deleteWorkout(current);
    const finished: Workout = {
      ...current,
      status: 'completed',
      endedAt: current.updatedAt,
      updatedAt: now,
    };
    await db.workouts.put(finished);
    return finished;
  });
}
/** 把剛結束或放棄的訓練改回進行中；已有另一堂進行中，或之後又被改過就拒絕。 */
async function reactivate(
  previous: Workout,
  status: 'completed' | 'discarded',
  exercises: Workout['exercises'],
): Promise<void> {
  const copy = JSON.parse(JSON.stringify(exercises)) as Workout['exercises'];
  await db.transaction('rw', db.workouts, async () => {
    if (await db.workouts.where('status').equals('active').first()) throw new ActiveWorkoutError();
    const current = await db.workouts.get(previous.id);
    if (current?.status !== status || current.updatedAt !== previous.updatedAt)
      throw new WorkoutConflictError();
    const restored: Workout = {
      ...current,
      exercises: copy,
      status: 'active',
      endedAt: null,
      updatedAt: Math.max(Date.now(), current.updatedAt + 1),
    };
    delete restored.deletedAt;
    await db.workouts.put(restored);
  });
}
/** 復原剛放棄的訓練；exercises 是放棄當下畫面上的內容，讓還沒儲存的輸入一起回來。 */
export function restoreDiscardedWorkout(
  discarded: Workout,
  exercises: Workout['exercises'],
): Promise<void> {
  return reactivate(discarded, 'discarded', exercises);
}
/** 復原剛結束的訓練，回到進行中接著練；結束後在紀錄頁修正過的數值一起保留。 */
export async function reopenWorkout(finished: Workout): Promise<void> {
  await db.transaction('rw', db.workouts, async () => {
    const current = await db.workouts.get(finished.id);
    if (!current || current.deletedAt || current.endedAt !== finished.endedAt)
      throw new WorkoutConflictError();
    await reactivate(current, 'completed', current.exercises);
  });
}
/** 復原剛刪除的歷史紀錄；刪除後又被改過就拒絕。放棄的訓練用 restoreDiscardedWorkout。 */
export async function restoreWorkout(deleted: Workout): Promise<void> {
  await db.transaction('rw', db.workouts, async () => {
    const current = await db.workouts.get(deleted.id);
    if (
      !current?.deletedAt ||
      current.status !== 'completed' ||
      current.updatedAt !== deleted.updatedAt
    )
      throw new WorkoutConflictError();
    const restored = { ...current, updatedAt: Math.max(Date.now(), current.updatedAt + 1) };
    delete restored.deletedAt;
    await db.workouts.put(restored);
  });
}
