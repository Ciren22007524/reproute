/** 訓練快照、數值驗證與統計，不依賴資料庫或登入。 */
import { exerciseById } from '../data/exercises';
import type { Exercise } from '../types/exercise';
import type { Gym } from '../types/domain';
import type { PlanExercise, TrainingPlan } from '../types/plan';
import type { Workout, WorkoutExercise, WorkoutSet } from '../types/workout';
import type { GymAdjustment } from './gymAdjustments';
import { planError } from './plans';

/** 開始時限制單堂總組數，避免異常課表耗盡瀏覽器資源。 */
export const MAX_WORKOUT_SETS = 500;

/** 複製選定訓練日，保留獨立的實際紀錄與顯示名稱。 */
export function newWorkout(
  plan: TrainingPlan,
  dayId: string,
  gym: Gym | null,
  catalog: ReadonlyMap<string, Exercise> = exerciseById,
  adjustments: readonly GymAdjustment[] = [],
): Workout {
  const error = planError(plan, catalog);
  if (error) throw new Error(error);
  const day = plan.days.find((item) => item.id === dayId);
  if (!day) throw new Error('找不到選定的訓練日。');
  if (day.exercises.reduce((sum, item) => sum + item.sets, 0) > MAX_WORKOUT_SETS)
    throw new Error('每堂最多 500 組，請先調整課表。');
  const now = Date.now();
  const replacements = new Map(adjustments.map((item) => [item.rowId, item.replacement]));
  return {
    id: crypto.randomUUID(),
    planId: plan.id,
    dayId,
    planName: plan.name,
    dayName: day.name,
    gymId: gym?.id ?? null,
    gymName: gym?.name ?? null,
    status: 'active',
    busyReports: [],
    startedAt: now,
    updatedAt: now,
    endedAt: null,
    exercises: day.exercises.map((item) => {
      const original = catalog.get(item.exerciseId)!;
      const replacement = replacements.get(item.id);
      const row = newWorkoutExercise(item, replacement ?? original);
      return replacement
        ? { ...row, replacedFrom: { exerciseId: original.id, name: original.name } }
        : row;
    }),
  };
}

/** 把課表目標或臨時動作轉為獨立的訓練列。 */
export function newWorkoutExercise(
  item: PlanExercise,
  exercise: Pick<Exercise, 'id' | 'name'>,
): WorkoutExercise {
  return {
    id: crypto.randomUUID(),
    exerciseId: exercise.id,
    name: exercise.name,
    target: item.target,
    targetUnit: item.targetUnit,
    sets: Array.from({ length: item.sets }, emptyWorkoutSet),
  };
}

function emptyWorkoutSet(): WorkoutSet {
  return {
    id: crypto.randomUUID(),
    weightKg: null,
    actual: null,
    effortKind: 'rir',
    effort: null,
    completed: false,
  };
}

/** 還沒做的組才能刪除，且刪除後仍有其他組；重量多半是自動帶入的，不算已填。 */
export function canRemoveWorkoutSet(exercise: WorkoutExercise, set: WorkoutSet): boolean {
  return exercise.sets.length > 1 && !set.completed && set.actual === null && set.effort === null;
}

/** 在既有動作最後新增一個空白組。 */
export function addWorkoutSet(workout: Workout, rowId: string): Workout {
  if (workout.status !== 'active' || workoutSummary(workout).total >= MAX_WORKOUT_SETS)
    return workout;
  return changeWorkoutSets(workout, rowId, (row) => [...row.sets, emptyWorkoutSet()]);
}

/** 刪除一個確定仍可移除的組，避免動到已輸入的訓練資料。 */
export function removeWorkoutSet(workout: Workout, rowId: string, setId: string): Workout {
  if (workout.status !== 'active') return workout;
  return changeWorkoutSets(workout, rowId, (row) => {
    const set = row.sets.find((item) => item.id === setId);
    return set && canRemoveWorkoutSet(row, set)
      ? row.sets.filter((item) => item.id !== setId)
      : row.sets;
  });
}

function changeWorkoutSets(
  workout: Workout,
  rowId: string,
  update: (row: WorkoutExercise) => WorkoutSet[],
): Workout {
  const row = workout.exercises.find((item) => item.id === rowId);
  if (!row) return workout;
  const sets = update(row);
  if (sets === row.sets) return workout;
  return {
    ...workout,
    exercises: workout.exercises.map((item) => (item === row ? { ...item, sets } : item)),
  };
}

/** 驗證已填數值；尚未完成的組可留白，但不能儲存不合法數字。 */
export function workoutSetError(set: WorkoutSet): string | undefined {
  if (set.weightKg !== null && (!Number.isFinite(set.weightKg) || set.weightKg < 0))
    return '重量必須是零或正數。';
  if (set.actual !== null && (!Number.isSafeInteger(set.actual) || set.actual <= 0))
    return '實際次數或秒數必須是大於零的整數。';
  if (set.completed && set.actual === null) return '完成本組前，請填寫實際次數或秒數。';
  if (!['rir', 'rpe'].includes(set.effortKind)) return '請選擇 RIR 或 RPE。';
  if (
    set.effort !== null &&
    (!Number.isFinite(set.effort) ||
      (set.effortKind === 'rir'
        ? !Number.isInteger(set.effort) || set.effort < 0 || set.effort > 10
        : set.effort < 1 || set.effort > 10 || !Number.isInteger(set.effort * 2)))
  )
    return 'RIR 請填 0–10 的整數；RPE 請填 1–10，可用 0.5 間隔。';
  return undefined;
}

/** 找到第一個需修正的組，不部分儲存。 */
export function workoutError(workout: Workout): string | undefined {
  for (const exercise of workout.exercises)
    for (const [index, set] of exercise.sets.entries()) {
      const error = workoutSetError(set);
      if (error) return `${exercise.name}第 ${index + 1} 組：${error}`;
    }
  return undefined;
}

/** 每組可以輸入的欄位。 */
export type SetField = 'weightKg' | 'actual' | 'effort' | 'effortKind';

/** 把輸入框的值轉成要更新的內容；清空代表沒填，換強度方式時清掉舊的數字。 */
export function setPatch(field: SetField, value: string | number | null): Partial<WorkoutSet> {
  if (field === 'effortKind') return { effortKind: value === 'rpe' ? 'rpe' : 'rir', effort: null };
  return { [field]: value === null || value === '' ? null : Number(value) };
}

/** 僅更新一組，避免污染課表、其他動作與舊狀態。 */
export function updateWorkoutSet(
  workout: Workout,
  setId: string,
  patch: Partial<WorkoutSet>,
): Workout {
  return {
    ...workout,
    exercises: workout.exercises.map((exercise) => ({
      ...exercise,
      sets: exercise.sets.map((set) => (set.id === setId ? { ...set, ...patch } : set)),
    })),
  };
}

/**
 * 修改一組的重量，並讓同動作後面還沒做、重量原本相同的組跟著改。
 * 重量不同（例如遞增組）或已填次數的組是使用者自己安排的，不更動。
 */
export function updateSetWeight(workout: Workout, setId: string, weightKg: number | null): Workout {
  return {
    ...workout,
    exercises: workout.exercises.map((row) => {
      const index = row.sets.findIndex((set) => set.id === setId);
      const before = row.sets[index]?.weightKg;
      if (before === undefined) return row;
      return {
        ...row,
        sets: row.sets.map((set, position) =>
          position === index ||
          (position > index && !set.completed && set.actual === null && set.weightKg === before)
            ? { ...set, weightKg }
            : set,
        ),
      };
    }),
  };
}

/**
 * 為每個未完成組找同一動作列中前面最近完成組的重量與實際次數或秒數；
 * 和直接按「完成本組」會記錄的數值相同時不列入，少一個多餘的按鈕。
 */
export function reusableSetValues(
  workout: Workout,
): Map<string, Pick<WorkoutSet, 'weightKg' | 'actual'>> {
  const values = new Map<string, Pick<WorkoutSet, 'weightKg' | 'actual'>>();
  for (const exercise of workout.exercises) {
    let previous: WorkoutSet | undefined;
    for (const set of exercise.sets) {
      if (set.completed) {
        if (!workoutSetError(set)) previous = set;
      } else if (previous) {
        const { weightKg, actual } = previous;
        const direct = completionValues(exercise, set);
        if (direct.weightKg !== weightKg || direct.actual !== actual)
          values.set(set.id, { weightKg, actual });
      }
    }
  }
  return values;
}

/**
 * 按「完成本組」時要記錄的數值：已填的照填的；沒填次數或秒數就用目標，
 * 沒填重量就用同動作前面最近完成組的重量。
 */
export function completionValues(
  row: WorkoutExercise,
  set: WorkoutSet,
): Pick<WorkoutSet, 'weightKg' | 'actual'> {
  const index = row.sets.findIndex((item) => item.id === set.id);
  const previous = row.sets.slice(0, Math.max(0, index)).findLast((item) => item.completed);
  return {
    weightKg: set.weightKg ?? previous?.weightKg ?? null,
    actual: set.actual ?? row.target,
  };
}

/** 這一組會記錄的重量與次數或秒數，例如「20 kg × 10 次」。 */
export function setAmount(row: WorkoutExercise, set: WorkoutSet): string {
  const { weightKg, actual } = completionValues(row, set);
  const amount = `${actual} ${row.targetUnit === 'reps' ? '次' : '秒'}`;
  return `${weightKg ? `${weightKg} kg × ` : ''}${amount}`;
}

/** 完成按鈕的文字，直接寫出會記錄的數值，按之前就看得到。 */
export function completionLabel(row: WorkoutExercise, set: WorkoutSet): string {
  return `完成本組（${setAmount(row, set)}）`;
}

/** 最近幾堂有沒有在記 RIR／RPE；有在記的人才顯示欄位。 */
const EFFORT_LOOKBACK = 5;

/** @param workouts 由新到舊 */
export function tracksEffort(workouts: readonly Workout[]): boolean {
  return workouts
    .slice(0, EFFORT_LOOKBACK)
    .some((workout) =>
      workout.exercises.some((row) => row.sets.some((set) => set.effort !== null)),
    );
}

/** 只計入完成的組；計時動作不混入公斤次數總量。 */
export function workoutSummary(workout: Workout) {
  let completed = 0;
  let total = 0;
  let volumeKg = 0;
  for (const exercise of workout.exercises)
    for (const set of exercise.sets) {
      total++;
      if (set.completed) {
        completed++;
        if (exercise.targetUnit === 'reps') volumeKg += (set.weightKg ?? 0) * (set.actual ?? 0);
      }
    }
  return { completed, total, volumeKg };
}
