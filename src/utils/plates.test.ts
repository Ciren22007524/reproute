/** 槓片計算：每邊槓片、空槓與湊不到的差額。 */
import { describe, expect, it } from 'vitest';
import type { Exercise } from '@/types/exercise';
import { plateHint, plateLoading, usesBarbellPlates } from './plates';

function exercise(equipment: string[][]): Exercise {
  return {
    id: 'x',
    name: 'x',
    nameEn: 'x',
    pattern: '蹲',
    primaryMuscles: [],
    secondaryMuscles: [],
    equipment,
    alternatives: [],
  };
}

describe('槓片計算', () => {
  it('依總重量算出每邊槓片，由重到輕', () => {
    expect(plateLoading(100)).toEqual({ perSide: [25, 15], shortKg: 0 });
    expect(plateLoading(62.5)).toEqual({ perSide: [20, 1.25], shortKg: 0 });
    expect(plateHint(85)).toBe('每邊 25 + 5 + 2.5');
  });

  it('剛好 20 kg 顯示空槓', () => {
    expect(plateHint(20)).toBe('空槓');
  });

  it('湊不到時顯示差額', () => {
    expect(plateLoading(61)).toEqual({ perSide: [20], shortKg: 1 });
    expect(plateHint(61)).toBe('每邊 20（差 1 kg）');
  });

  it('沒填或少於空槓時不顯示', () => {
    expect(plateHint(null)).toBe('');
    expect(plateHint(15)).toBe('');
    expect(plateHint(Number.NaN)).toBe('');
  });
});

describe('是否顯示槓片計算', () => {
  it('每種做法都用槓鈴加槓片時顯示', () => {
    expect(
      usesBarbellPlates(
        exercise([
          ['olympic-barbell', 'weight-plate', 'power-rack'],
          ['olympic-barbell', 'weight-plate', 'squat-rack'],
        ]),
      ),
    ).toBe(true);
  });

  it('徒手、啞鈴或可以不用槓鈴時不顯示', () => {
    expect(usesBarbellPlates(exercise([[]]))).toBe(false);
    expect(usesBarbellPlates(exercise([['dumbbell']]))).toBe(false);
    expect(
      usesBarbellPlates(exercise([['olympic-barbell', 'weight-plate'], ['smith-machine']])),
    ).toBe(false);
    expect(usesBarbellPlates(undefined)).toBe(false);
  });
});
