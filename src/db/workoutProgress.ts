/**
 * 訓練做到哪裡：剛做的動作與休息截止時間，只存在這台裝置的 localStorage。
 * 只影響畫面接續，不屬於訓練紀錄，所以不進 IndexedDB 與備份；無法儲存時只是重新整理後不接續。
 */
const PROGRESS_KEY = 'reproute.workoutProgress';

/** 進行中訓練的接續位置。 */
export interface WorkoutProgress {
  /** 所屬的訓練。 */
  workoutId: string;
  /** 最近完成一組的動作列。 */
  rowId: string;
  /** 休息截止時間（毫秒）；沒有在休息時為 0。 */
  restUntil: number;
}

/** 讀取指定訓練的接續位置；沒有紀錄、格式不對或屬於另一堂時回傳 null。 */
export function getWorkoutProgress(workoutId: string): WorkoutProgress | null {
  try {
    const value = JSON.parse(
      localStorage.getItem(PROGRESS_KEY) ?? 'null',
    ) as Partial<WorkoutProgress> | null;
    if (value?.workoutId !== workoutId) return null;
    if (typeof value.rowId !== 'string' || typeof value.restUntil !== 'number') return null;
    return { workoutId, rowId: value.rowId, restUntil: value.restUntil };
  } catch {
    return null;
  }
}

/** 記錄接續位置，取代前一筆。 */
export function saveWorkoutProgress(progress: WorkoutProgress) {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
  } catch {
    // 無法記錄時只影響重新整理後的接續
  }
}

/** 訓練結束或放棄後清除。 */
export function clearWorkoutProgress() {
  try {
    localStorage.removeItem(PROGRESS_KEY);
  } catch {
    // 留下的紀錄屬於舊的訓練，之後不會被採用
  }
}
