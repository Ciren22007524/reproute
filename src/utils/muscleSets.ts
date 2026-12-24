/** 本週各部位的完成組數，看出哪裡練得少、哪裡還沒練。 */
import type { Exercise } from '../types/exercise';
import type { Workout } from '../types/workout';
import { inWeek } from './weeklyStats';

/** 部位與所包含的肌群；分太細反而看不出重點。 */
const GROUPS: ReadonlyArray<readonly [name: string, muscles: readonly string[]]> = [
  ['胸', ['胸肌']],
  ['背', ['背闊肌', '菱形肌', '豎脊肌']],
  ['肩', ['三角肌', '前三角肌', '後三角肌']],
  ['手臂', ['肱二頭肌', '肱三頭肌', '肱肌']],
  ['臀腿', ['股四頭肌', '腿後肌群', '臀大肌', '小腿肌群']],
  ['核心', ['核心']],
];

/** 一個部位的完成組數。 */
export interface MuscleSets {
  /** 部位名稱。 */
  name: string;
  /** 本週完成的組數。 */
  sets: number;
}

/**
 * 計算本週每個部位的組數，固定列出全部部位，由多到少。
 * 只算主要肌群；同一組對同一部位只算一次（划船同時練背闊肌與菱形肌，仍是背 1 組）。
 */
export function muscleSets(
  workouts: readonly Workout[],
  catalog: ReadonlyMap<string, Exercise>,
  now: number,
): MuscleSets[] {
  const rows = workouts
    .filter((item) => item.status === 'completed' && inWeek(item.startedAt, now))
    .flatMap((item) => item.exercises);
  return GROUPS.map(([name, muscles]) => ({
    name,
    sets: rows
      .filter((row) =>
        catalog.get(row.exerciseId)?.primaryMuscles.some((muscle) => muscles.includes(muscle)),
      )
      .reduce((total, row) => total + row.sets.filter((set) => set.completed).length, 0),
  })).sort((a, b) => b.sets - a.sets);
}
