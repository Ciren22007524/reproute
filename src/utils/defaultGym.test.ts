/** 預選廠區：最近用過的優先，已刪除的不選。 */
import { describe, expect, it } from 'vitest';
import type { Gym } from '../types/domain';
import type { Workout } from '../types/workout';
import { defaultGym } from './defaultGym';

function gym(id: string, count = 1): Gym {
  return { id, name: id, inventory: { dumbbell: { count } }, createdAt: 1, updatedAt: 1 };
}
function workout(gymId: string | null): Workout {
  return {
    id: 'w',
    planId: 'p',
    dayId: 'd',
    planName: '課表',
    dayName: 'A',
    gymId,
    gymName: gymId,
    status: 'completed',
    startedAt: 1,
    updatedAt: 1,
    endedAt: 2,
    exercises: [],
  };
}

describe('預選廠區', () => {
  it('選最近一次有選廠區的訓練，略過沒選廠區的', () => {
    const history = [workout(null), workout('b'), workout('a')];
    expect(defaultGym([gym('a'), gym('b')], history)?.id).toBe('b');
  });
  it('最近的廠區已刪除時，往前找還在的', () => {
    expect(defaultGym([gym('a'), gym('b')], [workout('gone'), workout('a')])?.id).toBe('a');
  });
  it('沒有紀錄時，只有一間才預選，多間不猜', () => {
    expect(defaultGym([gym('a')], [])?.id).toBe('a');
    expect(defaultGym([gym('a'), gym('b')], [])).toBeUndefined();
  });
  it('還沒清點器材的廠區：練過就預選，沒練過不預選', () => {
    expect(defaultGym([gym('a', 0), gym('b')], [workout('a'), workout('b')])?.id).toBe('a');
    expect(defaultGym([gym('a', 0)], [])).toBeUndefined();
  });
});
