/** 槓鈴熱身組建議。 */
import { describe, expect, it } from 'vitest';
import { warmupHint, warmupSets } from './warmup';

describe('熱身組', () => {
  it('依工作重量排空槓、50%、70%，取 2.5 kg 倍數', () => {
    expect(warmupSets(82.5)).toEqual([
      { weightKg: 20, reps: 10 },
      { weightKg: 40, reps: 5 },
      { weightKg: 57.5, reps: 3 },
    ]);
    expect(warmupHint(82.5)).toBe('熱身：空槓 × 10、40 kg × 5、57.5 kg × 3');
  });

  it('100 kg 以上多一組 85% × 1', () => {
    expect(warmupHint(140)).toBe('熱身：空槓 × 10、70 kg × 5、97.5 kg × 3、117.5 kg × 1');
  });

  it('跳過不比上一組重的組', () => {
    expect(warmupSets(40)).toEqual([
      { weightKg: 20, reps: 10 },
      { weightKg: 27.5, reps: 3 },
    ]);
  });

  it('少於 40 kg 或沒有重量時不建議', () => {
    expect(warmupHint(37.5)).toBe('');
    expect(warmupHint(null)).toBe('');
    expect(warmupHint(Number.NaN)).toBe('');
  });
});
