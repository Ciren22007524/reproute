/** 變化式輪替：長期停滯的判斷、輪替幾堂後換回、沿用上次的變化式。 */
import { describe, expect, it } from 'vitest';
import { exerciseById } from '../data/exercises';
import type { GymInventory } from '../types/domain';
import type { Workout, WorkoutExercise } from '../types/workout';
import { applyRotations, planRotations } from './variationRotation';

const inventory: GymInventory = {
  dumbbell: { count: 1 },
  'flat-bench': { count: 2 },
  'olympic-barbell': { count: 1 },
  'weight-plate': { count: 1 },
  'flat-bench-press': { count: 1 },
};

function row(exerciseId: string, weight: number | null, completed: boolean): WorkoutExercise {
  return {
    id: `row-${exerciseId}`,
    exerciseId,
    name: exerciseById.get(exerciseId)?.name ?? exerciseId,
    target: 8,
    targetUnit: 'reps',
    sets: [
      {
        id: `${exerciseId}-0`,
        weightKg: weight,
        actual: completed ? 8 : null,
        effortKind: 'rir',
        effort: completed ? 1 : null,
        completed,
      },
    ],
  };
}

function workout(startedAt: number, rows: WorkoutExercise[], gymId = 'g'): Workout {
  return {
    id: `w-${startedAt}-${gymId}`,
    planId: 'p',
    dayId: 'd',
    planName: '課表',
    dayName: '推',
    gymId,
    gymName: '廠區',
    status: 'completed',
    startedAt,
    updatedAt: startedAt,
    endedAt: startedAt + 1,
    exercises: rows,
  };
}

/** 同重量同次數做了 n 堂（完全沒進步）。 */
function stalled(n: number, gymId = 'g'): Workout[] {
  return Array.from({ length: n }, (_, index) =>
    workout(index + 1, [row('barbell-bench-press', 60, true)], gymId),
  );
}

function rotated(startedAt: number, to: string): Workout {
  return workout(startedAt, [
    {
      ...row(to, 20, true),
      replacedFrom: { exerciseId: 'barbell-bench-press', name: '槓鈴臥推' },
    },
  ]);
}

const today = () => ({
  ...workout(100, [row('barbell-bench-press', null, false)]),
  status: 'active' as const,
});

describe('變化式輪替', () => {
  it('同廠區連續六堂沒有進步：換成有負重的變化式並記錄原動作', () => {
    const rotations = planRotations(today(), stalled(7), exerciseById, inventory);
    expect(rotations.map((item) => [item.from.id, item.to.id])).toEqual([
      ['barbell-bench-press', 'dumbbell-bench-press'],
    ]);
    const next = applyRotations(today(), rotations);
    expect(next.exercises[0]).toMatchObject({
      exerciseId: 'dumbbell-bench-press',
      replacedFrom: { exerciseId: 'barbell-bench-press' },
    });
    expect(next.exercises[0]?.sets[0]?.weightKg).toBeNull();
  });

  it('紀錄不足七堂或近六堂有進步：不輪替', () => {
    expect(planRotations(today(), stalled(6), exerciseById, inventory)).toEqual([]);
    const improving = [...stalled(6), workout(7, [row('barbell-bench-press', 62.5, true)])];
    expect(planRotations(today(), improving, exerciseById, inventory)).toEqual([]);
  });

  it('其他廠區的紀錄不算', () => {
    expect(planRotations(today(), stalled(7, 'other'), exerciseById, inventory)).toEqual([]);
  });

  it('沿用上次輪替用的變化式', () => {
    const history = [...stalled(7), rotated(8, 'push-up')];
    expect(planRotations(today(), history, exerciseById, inventory)[0]?.to.id).toBe('push-up');
  });

  it('輪替滿三堂後換回原動作', () => {
    const history = [
      ...stalled(7),
      rotated(8, 'dumbbell-bench-press'),
      rotated(9, 'dumbbell-bench-press'),
      rotated(10, 'dumbbell-bench-press'),
    ];
    expect(planRotations(today(), history, exerciseById, inventory)).toEqual([]);
  });

  it('已開始做或已被其他規則換過的動作不輪替', () => {
    const started = { ...today(), exercises: [row('barbell-bench-press', 60, true)] };
    expect(planRotations(started, stalled(7), exerciseById, inventory)).toEqual([]);
    const replaced = {
      ...today(),
      exercises: [
        {
          ...row('barbell-bench-press', null, false),
          replacedFrom: { exerciseId: 'machine-chest-press', name: '機械胸推' },
        },
      ],
    };
    expect(planRotations(replaced, stalled(7), exerciseById, inventory)).toEqual([]);
  });

  it('沒有輪替時回傳同一個物件', () => {
    const current = today();
    expect(applyRotations(current, [])).toBe(current);
  });
});
