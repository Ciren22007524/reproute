/** 熱量粗估的公式、上限與無效輸入測試。 */
import { describe, expect, it } from 'vitest';
import type { Workout } from '../types/workout';
import { estimateCalories, validBodyWeight } from './calories';

function workout(minutes: number | null): Workout {
  return {
    id: 'w',
    planId: 'p',
    dayId: 'd',
    planName: '課表',
    dayName: '全身',
    gymId: null,
    gymName: null,
    status: minutes === null ? 'active' : 'completed',
    startedAt: 0,
    updatedAt: 0,
    endedAt: minutes === null ? null : minutes * 60000,
    exercises: [],
  };
}

describe('熱量粗估', () => {
  it('MET 3.5 × 體重 × 小時，四捨五入到整數', () => {
    // 3.5 × 70 × 1 = 245
    expect(estimateCalories(workout(60), 70)).toBe(245);
    expect(estimateCalories(workout(45), 60)).toBe(158);
  });

  it('超過三小時只算三小時，避免忘記結束時數字誇大', () => {
    expect(estimateCalories(workout(600), 70)).toBe(estimateCalories(workout(180), 70));
  });

  it('沒有體重、進行中或時間為零時不估算', () => {
    expect(estimateCalories(workout(60), null)).toBeNull();
    expect(estimateCalories(workout(null), 70)).toBeNull();
    expect(estimateCalories(workout(0), 70)).toBeNull();
  });

  it('體重須在 20–300 kg', () => {
    expect(validBodyWeight(70)).toBe(true);
    expect(validBodyWeight(19)).toBe(false);
    expect(validBodyWeight(301)).toBe(false);
    expect(validBodyWeight(Number.NaN)).toBe(false);
    expect(estimateCalories(workout(60), 500)).toBeNull();
  });
});
