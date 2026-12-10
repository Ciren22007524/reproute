/** 自訂動作可加入課表、匹配替代候選，並以完整備份保留參照。 */
import { describe, expect, it } from 'vitest';
import { exerciseById } from '../data/exercises';
import { backupCopies, parseBackup, type AppBackup } from './backup';
import { parseCustomExercise } from './customExercises';
import { availableAlternatives } from './exercises';
import { newPlan, newPlanExercise } from './plans';
import { newWorkout } from './workouts';

const pushup = exerciseById.get('push-up')!;
const draft = {
  ...pushup,
  id: 'custom-2e39b064-b3b3-47d6-9ae0-4c03820c880b',
  name: ' 自訂伏地挺身 ',
  equipment: [[], ['dumbbell']],
};

describe('自訂動作', () => {
  it('驗證器材並與內建動作雙向匹配', () => {
    expect(() => parseCustomExercise({ ...draft, equipment: [['missing']] })).toThrow();
    expect(() => parseCustomExercise({ ...draft, id: pushup.id })).toThrow();
    const custom = parseCustomExercise(draft);
    expect(custom.name).toBe('自訂伏地挺身');
    expect(availableAlternatives(custom, [pushup], {})).toEqual([pushup]);
    expect(availableAlternatives(pushup, [custom], {})).toEqual([custom]);
  });

  it('已封存動作仍可出現在既有課表與備份，但不列入替代候選', () => {
    const custom = parseCustomExercise({ ...draft, archived: true, updatedAt: 42 });
    expect(availableAlternatives(pushup, [custom], {})).toEqual([]);
    const catalog = new Map([...exerciseById, [custom.id, custom]]);
    const plan = newPlan('原課表', 'single');
    const day = plan.days[0]!;
    day.exercises = [newPlanExercise(custom.id, catalog)];
    const workout = newWorkout(plan, day.id, null, catalog);
    const parsed = parseBackup(
      JSON.stringify({
        format: 'reproute-backup',
        version: 1,
        exportedAt: Date.now(),
        gyms: [],
        plans: [plan],
        workouts: [workout],
        customExercises: [custom],
      }),
    );
    expect(parsed.customExercises?.[0]).toMatchObject({ archived: true, updatedAt: 42 });
    expect(parsed.workouts[0]?.exercises[0]?.name).toBe(custom.name);
  });

  it('還原副本時，課表與訓練快照都連向同一個新動作', () => {
    const custom = parseCustomExercise(draft);
    const catalog = new Map([...exerciseById, [custom.id, custom]]);
    const plan = newPlan('自訂課表', 'single');
    const day = plan.days[0]!;
    day.exercises = [newPlanExercise(custom.id, catalog)];
    const workout = newWorkout(plan, day.id, null, catalog);
    const backup: AppBackup = {
      format: 'reproute-backup',
      version: 1,
      exportedAt: Date.now(),
      gyms: [],
      plans: [plan],
      workouts: [workout],
      customExercises: [custom],
    };
    const restored = backupCopies(parseBackup(JSON.stringify(backup)));
    const newId = restored.customExercises?.[0]?.id;
    expect(newId).toBeTruthy();
    expect(newId).not.toBe(custom.id);
    expect(restored.plans[0]?.days[0]?.exercises[0]?.exerciseId).toBe(newId);
    expect(restored.workouts[0]?.exercises[0]).toMatchObject({
      exerciseId: newId,
      name: custom.name,
    });
  });
});
