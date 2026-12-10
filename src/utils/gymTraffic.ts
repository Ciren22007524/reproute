/** 依廠區與本地時段統計有回報占用的訓練比例。 */
import type { Workout } from '../types/workout';

/** 以每兩小時分組，每堂在同時段只計一次。 */
export function gymTraffic(workouts: readonly Workout[], gymId: string) {
  const counts = new Map<number, { visits: number; busy: number }>();
  const slot = (time: number) => Math.floor(new Date(time).getHours() / 2) * 2;
  for (const workout of workouts) {
    if (workout.gymId !== gymId || workout.busyReports === undefined) continue;
    const busy = new Set(workout.busyReports.map(slot));
    const visited = new Set([slot(workout.startedAt), ...busy]);
    for (const hour of visited) {
      const count = counts.get(hour) ?? { visits: 0, busy: 0 };
      count.visits++;
      if (busy.has(hour)) count.busy++;
      counts.set(hour, count);
    }
  }
  return [...counts].map(([hour, count]) => ({ hour, ...count })).sort((a, b) => a.hour - b.hour);
}
