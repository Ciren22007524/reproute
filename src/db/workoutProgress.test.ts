/** 訓練接續位置的讀寫與防呆。 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearWorkoutProgress, getWorkoutProgress, saveWorkoutProgress } from './workoutProgress';

let store: Map<string, string>;
beforeEach(() => {
  store = new Map();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => store.set(key, value),
    removeItem: (key: string) => store.delete(key),
  });
});
afterEach(() => vi.unstubAllGlobals());

const progress = { workoutId: 'a', rowId: 'r', restUntil: 123 };

describe('訓練接續位置', () => {
  it('讀回同一堂的紀錄，另一堂不採用，清除後沒有紀錄', () => {
    saveWorkoutProgress(progress);
    expect(getWorkoutProgress('a')).toEqual(progress);
    expect(getWorkoutProgress('b')).toBeNull();
    clearWorkoutProgress();
    expect(getWorkoutProgress('a')).toBeNull();
  });

  it.each([
    '不是 JSON',
    'null',
    '{"workoutId":"a"}',
    '{"workoutId":"a","rowId":"r","restUntil":"1"}',
  ])('內容損壞時當成沒有紀錄：%s', (raw) => {
    saveWorkoutProgress(progress);
    store.set([...store.keys()][0]!, raw);
    expect(getWorkoutProgress('a')).toBeNull();
  });

  it('瀏覽器不允許儲存時不拋出錯誤', () => {
    vi.stubGlobal('localStorage', undefined);
    expect(() => saveWorkoutProgress(progress)).not.toThrow();
    expect(() => clearWorkoutProgress()).not.toThrow();
    expect(getWorkoutProgress('a')).toBeNull();
  });
});
