/** 本週各部位組數。 */
import { describe, expect, it } from 'vitest';
import { exercises, exerciseById } from '../data/exercises';
import type { Workout } from '../types/workout';
import { muscleSets } from './muscleSets';
import { newPlan, newPlanExercise } from './plans';
import { newWorkout } from './workouts';

// 2026-12-23 是週三
const NOW = new Date(2026, 11, 23, 20).getTime();

/** 每個動作完成指定組數的一堂。 */
function done(rows: Array<[id: string, completed: number]>, startedAt = NOW): Workout {
  const plan = newPlan('課表', 'single');
  const day = plan.days[0]!;
  day.exercises = rows.map(([id]) => ({ ...newPlanExercise(id), sets: 3 }));
  const workout = newWorkout(plan, day.id, null);
  workout.exercises.forEach((row, index) =>
    row.sets.forEach((set, at) => (set.completed = at < rows[index]![1])),
  );
  return { ...workout, status: 'completed', startedAt, endedAt: startedAt };
}
const count = (workouts: Workout[], catalog = exerciseById) =>
  Object.fromEntries(muscleSets(workouts, catalog, NOW).map((item) => [item.name, item.sets]));

describe('本週各部位組數', () => {
  it('只算主要肌群與完成的組；同一組對同一部位只算一次', () => {
    // 划船的主要肌群是背闊肌與菱形肌，次要是肱二頭肌
    expect(count([done([['dumbbell-row', 2]]), done([['barbell-squat', 3]])])).toEqual({
      背: 2,
      臀腿: 3,
      胸: 0,
      肩: 0,
      手臂: 0,
      核心: 0,
    });
  });

  it('由多到少排列，不計上週的紀錄', () => {
    const lastWeek = new Date(2026, 11, 20, 10).getTime();
    const result = muscleSets(
      [
        done([
          ['push-up', 1],
          ['plank', 3],
        ]),
        done([['push-up', 3]], lastWeek),
      ],
      exerciseById,
      NOW,
    );
    expect(result.slice(0, 2)).toEqual([
      { name: '核心', sets: 3 },
      { name: '胸', sets: 1 },
    ]);
  });

  it('找不到的動作略過，不影響其他動作', () => {
    expect(count([done([['push-up', 2]])], new Map())).toMatchObject({ 胸: 0 });
  });

  it('每個內建動作都歸得到部位', () => {
    for (const item of exercises)
      expect(
        Object.values(count([done([[item.id, 1]])])).some((sets) => sets > 0),
        item.name,
      ).toBe(true);
  });

  it('內建動作用到的次要肌群也都有歸屬，自訂動作可能選它當主要肌群', () => {
    for (const muscle of new Set(exercises.flatMap((item) => item.secondaryMuscles))) {
      const custom = { ...exercises[0]!, primaryMuscles: [muscle] };
      const total = Object.values(count([done([[custom.id, 1]])], new Map([[custom.id, custom]])));
      expect(
        total.some((sets) => sets > 0),
        muscle,
      ).toBe(true);
    }
  });
});
