/** 從本機訓練紀錄計算重量建議與單一動作的趨勢。 */
import type { Workout, WorkoutExercise, WorkoutSet } from '../types/workout';
import { floorWeight, nearestWeight, nextWeight, weightStep } from './weightStep';

/** 同一次訓練中同一動作的代表組。 */
export interface TrainingPoint {
  /** 訓練開始時間。 */
  date: number;
  /** 廠區識別，用於避免比較不同器材的負重。 */
  gymId: string | null;
  /** 實際負重。 */
  weight: number;
  /** 實際次數。 */
  reps: number;
  /** Epley 估算；高次數不估算。 */
  estimate: number | null;
}

function loadedSet(set: WorkoutSet): set is WorkoutSet & { weightKg: number; actual: number } {
  return set.completed && set.weightKg !== null && set.weightKg > 0 && !!set.actual;
}

/** 只用 1–12 次的正負重組做 Epley 估算。 */
export function estimateOneRepMax(weight: number, reps: number): number | null {
  return weight > 0 && reps > 0 && reps <= 12 ? weight * (1 + reps / 30) : null;
}

/** 每堂取估算強度最高的有效組；高次數組仍顯示實際表現。 */
export function trainingTrend(history: readonly Workout[], exerciseId: string): TrainingPoint[] {
  return history
    .flatMap((workout) => {
      const best = workout.exercises
        .filter((row) => row.exerciseId === exerciseId && row.targetUnit === 'reps')
        .flatMap((row) => row.sets.filter(loadedSet))
        .map((set) => ({
          date: workout.startedAt,
          gymId: workout.gymId,
          weight: set.weightKg,
          reps: set.actual,
          estimate: estimateOneRepMax(set.weightKg, set.actual),
        }))
        .sort((a, b) => (b.estimate ?? b.weight) - (a.estimate ?? a.weight))[0];
      return best ? [best] : [];
    })
    .sort((a, b) => b.date - a.date);
}

/** 沒填強度時假設的餘力；當成力竭會讓不填的人每堂都被調輕。 */
const ASSUMED_RESERVE = 2;

/** 至少剩這麼多次才加重；1 至 3 次都是有效組，做到力竭才不加。 */
const MIN_RESERVE = 1;

/** 還能再做幾次。 */
function reserve(set: WorkoutSet): number {
  if (set.effort === null) return ASSUMED_RESERVE;
  return set.effortKind === 'rir' ? set.effort : 10 - set.effort;
}

/** 還剩這麼多次以上時重量太輕，只算暖身。 */
const TOO_LIGHT_RESERVE = 5;

/** 有填強度而且明顯太輕；沒填的不猜。 */
function tooLight(set: WorkoutSet): boolean {
  return set.effort !== null && reserve(set) >= TOO_LIGHT_RESERVE;
}

/** 去掉太輕、之後又加重的組；那些組等於暖身，不代表工作重量。 */
function workingSets(row: WorkoutExercise): WorkoutSet[] {
  const heaviest = Math.max(...row.sets.filter(loadedSet).map((set) => set.weightKg));
  return row.sets.filter((set) => !(loadedSet(set) && tooLight(set) && set.weightKg < heaviest));
}

function readyForIncrease(row: WorkoutExercise, target: number, weight: number): boolean {
  return workingSets(row).every(
    (set) =>
      loadedSet(set) &&
      set.weightKg === weight &&
      set.actual >= target &&
      reserve(set) >= MIN_RESERVE,
  );
}

/** 依同動作做過的重量推測級距。 */
function stepFor(exerciseId: string, weight: number, workouts: readonly Workout[]): number {
  return weightStep(
    weight,
    workouts.flatMap((workout) =>
      workout.exercises
        .filter((item) => item.exerciseId === exerciseId)
        .flatMap((item) => item.sets.filter(loadedSet).map((set) => set.weightKg)),
    ),
  );
}

/**
 * 訓練中的提醒：剛做完的一組達標且還剩很多次，而下一組沒有更重。
 * 只提醒不改重量；沒填 RIR／RPE、已經加重或沒有下一組時回傳空字串。
 */
export function tooLightHint(
  row: WorkoutExercise,
  history: readonly Workout[],
  gymId: string | null,
): string {
  if (row.targetUnit !== 'reps') return '';
  const next = row.sets.find((set) => !set.completed);
  const done = row.sets.filter((set) => set.completed).at(-1);
  if (!next || !done || !loadedSet(done) || done.actual < row.target || !tooLight(done)) return '';
  if (next.weightKg !== null && next.weightKg > done.weightKg) return '';
  const sameGym = history.filter((workout) => workout.gymId === gymId);
  const heavier = nextWeight(done.weightKg, stepFor(row.exerciseId, done.weightKg, sameGym));
  return `還剩 ${reserve(done)} 次太輕了，下一組可加到 ${heavier} kg`;
}

/** 一個動作的重量建議：畫面顯示的說明，以及可以直接帶入各組的重量。 */
export interface LoadSuggestion {
  /** 顯示在動作下方的說明；沒有建議時為空字串。 */
  text: string;
  /** 建議帶入的重量；沒有可用的歷史時為 null。 */
  weightKg: number | null;
}

/**
 * 依同廠區、同動作的歷史建議重量：
 * 近兩堂同重量全組達標且有餘力時加重一級，上次每組都太輕時一堂就加；最近三堂估算強度沒有進步時減量至約九成；
 * 其他情況依上次表現估算維持或降低的重量。級距依做過的重量推測（見 weightStep.ts）。
 */
export function loadSuggestion(
  row: WorkoutExercise,
  history: readonly Workout[],
  gymId: string | null,
): LoadSuggestion {
  const none = { text: '', weightKg: null };
  if (row.targetUnit !== 'reps' || row.sets[0]?.completed) return none;
  const sameGym = history.filter((workout) => workout.gymId === gymId);
  const [latest, previous] = sameGym
    .map((workout) =>
      workout.exercises.find(
        (item) =>
          item.exerciseId === row.exerciseId &&
          item.targetUnit === 'reps' &&
          item.sets.some(loadedSet),
      ),
    )
    .filter((item) => item !== undefined);

  const working = latest ? workingSets(latest) : [];
  const set = working.find(loadedSet);
  if (!set || !latest) return none;
  const last = `上次 ${set.weightKg} kg × ${set.actual} 次`;
  if (row.target > 12) return { text: last, weightKg: set.weightKg };

  const step = stepFor(row.exerciseId, set.weightKg, sameGym);
  const ready = readyForIncrease(latest, row.target, set.weightKg);
  if (previous && ready && readyForIncrease(previous, row.target, set.weightKg)) {
    const increased = nextWeight(set.weightKg, step);
    return {
      text: `${last}・建議加至 ${increased} kg（近兩堂全組達標）`,
      weightKg: increased,
    };
  }
  if (ready && working.every(tooLight)) {
    const increased = nextWeight(set.weightKg, step);
    return {
      text: `${last}・太輕了，建議加至 ${increased} kg（每組都還剩 ${TOO_LIGHT_RESERVE} 次以上）`,
      weightKg: increased,
    };
  }
  // 超過 12 次的估算不準，達標與否照樣判斷，但不用估算調整重量
  if (set.actual > 12) return { text: last, weightKg: set.weightKg };
  // 停滯時先減量一堂讓身體恢復，比繼續硬推同重量更容易再進步
  if (hasTrainingPlateau(trainingTrend(sameGym, row.exerciseId))) {
    const deload = floorWeight(set.weightKg * 0.9, step);
    if (deload > 0 && deload < set.weightKg)
      return {
        text: `${last}・近三堂沒有進步，這次減量至 ${deload} kg（約九成），下次再回到原重量`,
        weightKg: deload,
      };
  }
  const estimate = set.weightKg * (1 + (set.actual + Math.min(4, Math.max(0, reserve(set)))) / 30);
  // 剛達標一堂時維持重量；用 2 次餘力估算會把只剩 1 次的人調輕
  const suggested = ready
    ? set.weightKg
    : nearestWeight(estimate / (1 + (row.target + 2) / 30), step);
  if (suggested > 0 && suggested < set.weightKg)
    return {
      text: `${last}・建議 ${suggested} kg，依目標次數與約 2 次餘力調整`,
      weightKg: suggested,
    };
  // 已經做到力竭的組沒有多做的空間
  const spare = working.filter(loadedSet).every((item) => reserve(item) >= MIN_RESERVE);
  return {
    text: `${last}・建議維持 ${set.weightKg} kg${spare ? '，這次多做 1 下' : ''}`,
    weightKg: set.weightKg,
  };
}

/** 只要說明文字時使用，例如顯示在動作下方。 */
export function weightSuggestion(
  row: WorkoutExercise,
  history: readonly Workout[],
  gymId: string | null,
): string {
  return loadSuggestion(row, history, gymId).text;
}

/**
 * 把建議重量帶入還沒完成、也還沒填重量的組，使用者不必自己算或輸入；
 * 已填的重量一律不覆蓋。沒有任何變更時回傳原物件。
 */
export function prefillWeights(workout: Workout, history: readonly Workout[]): Workout {
  let changed = false;
  const exercises = workout.exercises.map((row) => {
    const { weightKg } = loadSuggestion(row, history, workout.gymId);
    if (weightKg === null || !row.sets.some((set) => !set.completed && set.weightKg === null))
      return row;
    changed = true;
    return {
      ...row,
      sets: row.sets.map((set) =>
        !set.completed && set.weightKg === null ? { ...set, weightKg } : set,
      ),
    };
  });
  return changed ? { ...workout, exercises } : workout;
}

/** 以最近同廠區的四堂比較，最近三堂都未超過起始表現才顯示停滯提示。 */
export function hasTrainingPlateau(points: readonly TrainingPoint[]): boolean {
  const latest = points[0];
  if (!latest) return false;
  const recent = points.filter((point) => point.gymId === latest.gymId).slice(0, 4);
  const baseline = recent[3]?.estimate;
  if (baseline === undefined || baseline === null) return false;
  return recent
    .slice(0, 3)
    .every((point) => point.estimate !== null && point.estimate <= baseline + 0.1);
}
