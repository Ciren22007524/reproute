/** 本週訓練摘要與連續訓練週數，週一開始、以裝置當地時間計算。 */
import type { Workout } from '@/types/workout';

/** 本週摘要。 */
export interface WeeklyStats {
  /** 本週完成的訓練堂數。 */
  sessions: number;
  /** 本週完成的組數。 */
  sets: number;
  /** 本週總訓練量（重量 × 次數，kg），只算以次數記錄且有填重量的組。 */
  volumeKg: number;
  /** 連續有訓練的週數；本週還沒練時從上週往回算。 */
  streakWeeks: number;
}

/** 指定時間所在那一週的週一 00:00（當地時間，毫秒）。 */
export function weekStart(time: number): number {
  const date = new Date(time);
  date.setHours(0, 0, 0, 0);
  // getDay()：週日是 0，改成週一為一週的第一天
  date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
  return date.getTime();
}

/** 往前或往後移動整週；用日期計算，跨日光節約時間也不會偏移。 */
function shiftWeeks(start: number, weeks: number): number {
  const date = new Date(start);
  date.setDate(date.getDate() + weeks * 7);
  return date.getTime();
}

/** 時間是否落在 now 所在的那一週。 */
export function inWeek(time: number, now: number): boolean {
  const start = weekStart(now);
  return time >= start && time < shiftWeeks(start, 1);
}

/** 計算本週摘要；只看已完成的紀錄。 */
export function weeklyStats(workouts: readonly Workout[], now: number): WeeklyStats {
  const completed = workouts.filter((item) => item.status === 'completed');
  const thisWeek = weekStart(now);
  let sessions = 0;
  let sets = 0;
  let volumeKg = 0;
  const weeks = new Set<number>();
  for (const workout of completed) {
    weeks.add(weekStart(workout.startedAt));
    if (!inWeek(workout.startedAt, now)) continue;
    sessions += 1;
    for (const row of workout.exercises) {
      for (const set of row.sets) {
        if (!set.completed) continue;
        sets += 1;
        if (row.targetUnit === 'reps' && set.weightKg && set.actual)
          volumeKg += set.weightKg * set.actual;
      }
    }
  }
  let streakWeeks = 0;
  let cursor = weeks.has(thisWeek) ? thisWeek : shiftWeeks(thisWeek, -1);
  while (weeks.has(cursor)) {
    streakWeeks += 1;
    cursor = shiftWeeks(cursor, -1);
  }
  return { sessions, sets, volumeKg: Math.round(volumeKg), streakWeeks };
}
