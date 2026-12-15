/** 器材被占用的自動處理：替代動作排序、往後排與一鍵處理的決策測試。 */
import { describe, expect, it } from 'vitest';
import { exerciseById, exercises } from '../data/exercises';
import type { GymInventory } from '../types/domain';
import type { Workout, WorkoutExercise } from '../types/workout';
import {
  handleBusy,
  needsEquipment,
  postponeExercise,
  substituteCandidates,
  substituteExercise,
} from './equipmentBusy';

function exercise(id: string) {
  const item = exerciseById.get(id);
  if (!item) throw new Error(`missing ${id}`);
  return item;
}
function row(exerciseId: string, completed: boolean[] = [false, false]): WorkoutExercise {
  return {
    id: `row-${exerciseId}`,
    exerciseId,
    name: exercise(exerciseId).name,
    target: 10,
    targetUnit: 'reps',
    sets: completed.map((done, index) => ({
      id: `${exerciseId}-${index}`,
      weightKg: done ? 20 : 15,
      actual: done ? 10 : null,
      effortKind: 'rir',
      effort: done ? 2 : null,
      completed: done,
    })),
  };
}
function workout(rows: WorkoutExercise[]): Workout {
  return {
    id: 'w',
    planId: 'p',
    dayId: 'd',
    planName: '課表',
    dayName: '推',
    gymId: null,
    gymName: null,
    status: 'active',
    startedAt: 1,
    updatedAt: 1,
    endedAt: null,
    exercises: rows,
  };
}
const order = (value: Workout) => value.exercises.map((item) => item.exerciseId);
const inventory: GymInventory = {
  dumbbell: { count: 1 },
  'flat-bench': { count: 2 },
  'olympic-barbell': { count: 1 },
  'weight-plate': { count: 1 },
  'flat-bench-press': { count: 1 },
  'seated-row-machine': { count: 1 },
};

describe('替代動作', () => {
  it('排除和被占用動作共用器材的動作，有器材的優先、徒手的最後', () => {
    const ids = substituteCandidates(exercise('dumbbell-bench-press'), exercises, {
      ...inventory,
      'chest-press-machine': { count: 1 },
    }).map((item) => item.id);
    expect(ids).toEqual(['barbell-bench-press', 'machine-chest-press', 'push-up']);
  });

  it('廠區沒有的器材不推薦', () => {
    const ids = substituteCandidates(exercise('dumbbell-bench-press'), exercises, inventory).map(
      (item) => item.id,
    );
    expect(ids).not.toContain('machine-chest-press');
  });

  it('用到同樣器材的動作不推薦', () => {
    // 高腳杯深蹲用啞鈴或壺鈴，被占用時不推薦同樣要啞鈴的動作
    const ids = substituteCandidates(exercise('goblet-squat'), exercises, undefined).map(
      (item) => item.id,
    );
    expect(ids).toEqual(['barbell-squat', 'leg-press', 'hack-squat', 'bodyweight-squat']);
  });

  it('以肌群重疊排序，已完成的替換可以調整相近候選的順序', () => {
    const original = exercise('dumbbell-bench-press');
    const bench = exercise('barbell-bench-press');
    const machine = { ...exercise('machine-chest-press'), secondaryMuscles: [] };
    const source = { ...original, alternatives: [machine.id, bench.id] };
    expect(substituteCandidates(source, [machine, bench], undefined)[0]?.id).toBe(bench.id);

    const equivalent = { ...machine, secondaryMuscles: bench.secondaryMuscles };
    const history = Array.from({ length: 3 }, () => ({
      ...workout([
        {
          ...row(bench.id, [true]),
          replacedFrom: { exerciseId: original.id, name: original.name },
        },
      ]),
      status: 'completed' as const,
    }));
    const active = workout([row(original.id)]);
    const catalog = new Map([[source.id, source]]);
    expect(
      handleBusy(active, active.exercises[0]!.id, catalog, [equivalent, bench], undefined),
    ).toMatchObject({ action: 'substituted', substitute: { id: machine.id } });
    expect(
      handleBusy(active, active.exercises[0]!.id, catalog, [equivalent, bench], undefined, history),
    ).toMatchObject({ action: 'substituted', substitute: { id: bench.id } });
  });

  it('同一組器材須同時避開占用並在廠區齊全', () => {
    const candidate = {
      ...exercise('machine-chest-press'),
      equipment: [['dumbbell'], ['chest-press-machine']],
    };
    expect(substituteCandidates(exercise('dumbbell-bench-press'), [candidate], inventory)).toEqual(
      [],
    );
  });

  it('徒手動作不需要回報被占用', () => {
    expect(needsEquipment(exercise('push-up'))).toBe(false);
    expect(needsEquipment(exercise('dumbbell-row'))).toBe(true);
  });
});

describe('往後排', () => {
  it('提前後面第一個不同肌群的動作，同肌群的動作維持在後面', () => {
    const value = workout([
      row('dumbbell-bench-press'),
      row('machine-chest-press'),
      row('machine-row'),
      row('goblet-squat'),
    ]);
    expect(order(postponeExercise(value, 'row-dumbbell-bench-press', exerciseById))).toEqual([
      'machine-row',
      'dumbbell-bench-press',
      'machine-chest-press',
      'goblet-squat',
    ]);
  });

  it('後面都是同肌群時排到最後', () => {
    const value = workout([
      row('dumbbell-bench-press'),
      row('machine-chest-press'),
      row('push-up'),
    ]);
    expect(order(postponeExercise(value, 'row-dumbbell-bench-press', exerciseById))).toEqual([
      'machine-chest-press',
      'push-up',
      'dumbbell-bench-press',
    ]);
  });

  it('跳過已完成的動作，前面已做的順序不變', () => {
    const value = workout([
      row('goblet-squat', [true, true]),
      row('dumbbell-bench-press'),
      row('machine-row', [true]),
      row('dumbbell-curl'),
    ]);
    expect(order(postponeExercise(value, 'row-dumbbell-bench-press', exerciseById))).toEqual([
      'goblet-squat',
      'dumbbell-curl',
      'dumbbell-bench-press',
      'machine-row',
    ]);
  });

  it('後面沒有要做的動作時不變', () => {
    const last = workout([row('machine-row'), row('dumbbell-bench-press')]);
    expect(postponeExercise(last, 'row-dumbbell-bench-press', exerciseById)).toBe(last);
    const rest = workout([row('dumbbell-bench-press'), row('machine-row', [true, true])]);
    expect(postponeExercise(rest, 'row-dumbbell-bench-press', exerciseById)).toBe(rest);
  });

  it('不修改原本的訓練資料', () => {
    const value = workout([row('dumbbell-bench-press'), row('machine-row')]);
    postponeExercise(value, 'row-dumbbell-bench-press', exerciseById);
    expect(order(value)).toEqual(['dumbbell-bench-press', 'machine-row']);
  });
});

describe('換成替代動作', () => {
  it('還沒做的動作整個替換，記錄原動作並清空重量', () => {
    const value = workout([row('dumbbell-bench-press'), row('machine-row')]);
    const next = substituteExercise(value, 'row-dumbbell-bench-press', exercise('push-up'));
    expect(order(next)).toEqual(['push-up', 'machine-row']);
    expect(next.exercises[0]).toMatchObject({
      id: 'row-dumbbell-bench-press',
      name: '伏地挺身',
      target: 10,
      replacedFrom: { exerciseId: 'dumbbell-bench-press', name: '啞鈴臥推' },
    });
    expect(next.exercises[0]!.sets.every((set) => set.weightKg === null)).toBe(true);
  });

  it('做到一半時已完成的組留在原動作，剩下的組拆成替代動作', () => {
    const value = workout([row('dumbbell-bench-press', [true, false, false])]);
    const next = substituteExercise(value, 'row-dumbbell-bench-press', exercise('push-up'));
    expect(order(next)).toEqual(['dumbbell-bench-press', 'push-up']);
    expect(next.exercises[0]!.sets.map((set) => set.completed)).toEqual([true]);
    expect(next.exercises[1]!.sets).toHaveLength(2);
    expect(next.exercises[1]!.id).not.toBe('row-dumbbell-bench-press');
  });

  it('再換一次時仍記錄課表上的原動作', () => {
    const value = substituteExercise(
      workout([row('dumbbell-bench-press')]),
      'row-dumbbell-bench-press',
      exercise('push-up'),
    );
    const next = substituteExercise(
      value,
      'row-dumbbell-bench-press',
      exercise('machine-chest-press'),
    );
    expect(next.exercises[0]!.replacedFrom?.exerciseId).toBe('dumbbell-bench-press');
  });
});

describe('一鍵處理', () => {
  it('後面還有動作時先往後排，並告知接下來做什麼', () => {
    const value = workout([row('dumbbell-bench-press'), row('machine-row')]);
    const result = handleBusy(
      value,
      'row-dumbbell-bench-press',
      exerciseById,
      exercises,
      inventory,
    );
    expect(result.action).toBe('postponed');
    expect(order(result.workout)).toEqual(['machine-row', 'dumbbell-bench-press']);
    expect(result.action === 'postponed' && result.next.exerciseId).toBe('machine-row');
  });

  it('接下來要做的動作會跳過已完成的', () => {
    const value = workout([
      row('dumbbell-bench-press'),
      row('machine-row', [true, true]),
      row('push-up'),
    ]);
    const result = handleBusy(
      value,
      'row-dumbbell-bench-press',
      exerciseById,
      exercises,
      inventory,
    );
    expect(result.action === 'postponed' && result.next.exerciseId).toBe('push-up');
  });

  it('已經是最後一個時換成最優先的替代動作', () => {
    const value = workout([row('machine-row', [true, true]), row('dumbbell-bench-press')]);
    const result = handleBusy(
      value,
      'row-dumbbell-bench-press',
      exerciseById,
      exercises,
      inventory,
    );
    expect(result.action).toBe('substituted');
    expect(order(result.workout)).toEqual(['machine-row', 'barbell-bench-press']);
  });

  it('沒有替代動作也不能往後排時維持原狀', () => {
    const value = workout([row('plank')]);
    expect(handleBusy(value, 'row-plank', exerciseById, exercises, inventory)).toEqual({
      action: 'none',
      workout: value,
    });
  });

  it('已全部完成的動作不處理', () => {
    const value = workout([row('dumbbell-bench-press', [true, true]), row('machine-row')]);
    const result = handleBusy(
      value,
      'row-dumbbell-bench-press',
      exerciseById,
      exercises,
      inventory,
    );
    expect(result.action).toBe('none');
  });
});
