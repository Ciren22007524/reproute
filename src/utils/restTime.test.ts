/** 組間休息秒數依動作自動決定的規則。 */
import { describe, expect, it } from 'vitest';
import { exerciseById } from '../data/exercises';
import type { Exercise } from '../types/exercise';
import type { Workout, WorkoutExercise } from '../types/workout';
import { allSetsDone, findNextSet, formatRest, nextSetText, restSeconds } from './restTime';

function row(target: number, targetUnit: 'reps' | 'seconds' = 'reps', done = [false]) {
  return {
    id: 'r',
    exerciseId: 'x',
    name: 'x',
    target,
    targetUnit,
    sets: done.map((completed, index) => ({
      id: `s${index}`,
      weightKg: null,
      actual: null,
      effortKind: 'rir' as const,
      effort: null,
      completed,
    })),
  } satisfies WorkoutExercise;
}
const exercise = (id: string) => exerciseById.get(id);

describe('組間休息秒數', () => {
  it('多關節負重動作：一般 120 秒，目標 6 次以下 180 秒', () => {
    expect(restSeconds(row(10), exercise('barbell-squat'))).toBe(120);
    expect(restSeconds(row(5), exercise('barbell-squat'))).toBe(180);
    expect(restSeconds(row(6), exercise('lat-pulldown'))).toBe(180);
  });

  it('單關節與核心動作 60 秒', () => {
    expect(restSeconds(row(5), exercise('dumbbell-curl'))).toBe(60);
    expect(restSeconds(row(12), exercise('leg-extension'))).toBe(60);
    expect(restSeconds(row(30, 'seconds'), exercise('plank'))).toBe(60);
  });

  it('徒手多關節動作 90 秒', () => {
    expect(restSeconds(row(5), exercise('push-up'))).toBe(90);
  });

  it('找不到動作或自訂的動作模式用 90 秒', () => {
    expect(restSeconds(row(5), undefined)).toBe(90);
    const custom = { ...exercise('barbell-squat'), pattern: '其他' } as Exercise;
    expect(restSeconds(row(5), custom)).toBe(90);
  });
});

describe('整堂完成', () => {
  it('所有組都完成才算', () => {
    const workout = { exercises: [row(5, 'reps', [true, true])] } as Workout;
    expect(allSetsDone(workout)).toBe(true);
    const partial = { exercises: [row(5, 'reps', [true, false])] } as Workout;
    expect(allSetsDone(partial)).toBe(false);
  });
});

describe('休息列的文字', () => {
  it('倒數補零成分秒', () => {
    expect([125, 60, 9].map(formatRest)).toEqual(['2:05', '1:00', '0:09']);
  });

  it('下一組先找剛做的動作，再往後，最後回頭找跳過的', () => {
    const named = (id: string, done: boolean[]) => ({ ...row(10, 'reps', done), id, name: id });
    const text = (rows: WorkoutExercise[], rowId: string | null) =>
      nextSetText(findNextSet({ exercises: rows } as Workout, rowId));
    const skipped = named('A', [false]);
    expect(text([skipped, named('B', [true, false])], 'B')).toBe('B 第 2 組，10 次');
    expect(text([skipped, named('B', [true]), named('C', [false])], 'B')).toBe('C 第 1 組，10 次');
    expect(text([skipped, named('B', [true])], 'B')).toBe('A 第 1 組，10 次');
    expect(text([named('A', [true])], 'A')).toBe('');
    expect(text([skipped], null)).toBe('A 第 1 組，10 次');
  });
});
