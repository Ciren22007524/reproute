/** 本週訓練摘要與連續訓練週數。 */
import { describe, expect, it } from 'vitest';
import type { Workout } from '@/types/workout';
import { weekStart, weeklyStats } from './weeklyStats';

/** 當地時間的日期（月份從 1 開始）。 */
function at(year: number, month: number, day: number, hour = 10): number {
  return new Date(year, month - 1, day, hour).getTime();
}

function workout(startedAt: number, sets: Array<[number | null, number | null, boolean]>): Workout {
  return {
    id: String(startedAt),
    planId: 'p',
    dayId: 'd',
    planName: '課表',
    dayName: 'A',
    gymId: null,
    gymName: null,
    status: 'completed',
    startedAt,
    updatedAt: startedAt,
    endedAt: startedAt,
    exercises: [
      {
        id: 'r',
        exerciseId: 'barbell-bench-press',
        name: '槓鈴臥推',
        target: 5,
        targetUnit: 'reps',
        sets: sets.map(([weightKg, actual, completed], index) => ({
          id: String(index),
          weightKg,
          actual,
          effortKind: 'rir' as const,
          effort: null,
          completed,
        })),
      },
    ],
  };
}

// 2026-12-23 是週三
const NOW = at(2026, 12, 23, 20);

describe('週的起點', () => {
  it('週一開始；週日屬於前一週', () => {
    expect(weekStart(NOW)).toBe(at(2026, 12, 21, 0));
    expect(weekStart(at(2026, 12, 27))).toBe(at(2026, 12, 21, 0));
    expect(weekStart(at(2026, 12, 28))).toBe(at(2026, 12, 28, 0));
  });
});

describe('本週摘要', () => {
  it('只算本週已完成的組與訓練量', () => {
    const stats = weeklyStats(
      [
        workout(at(2026, 12, 21), [
          [60, 5, true],
          [60, 5, true],
          [60, null, false],
        ]),
        workout(at(2026, 12, 23), [
          [null, 10, true],
          [62.5, 4, true],
        ]),
        workout(at(2026, 12, 20), [[100, 5, true]]),
      ],
      NOW,
    );
    expect(stats).toMatchObject({ sessions: 2, sets: 4, volumeKg: 850 });
  });

  it('沒有紀錄時全部為零', () => {
    expect(weeklyStats([], NOW)).toEqual({ sessions: 0, sets: 0, volumeKg: 0, streakWeeks: 0 });
  });
});

describe('連續訓練週數', () => {
  it('本週有練時從本週往回算，中斷就停', () => {
    const stats = weeklyStats(
      [
        workout(at(2026, 12, 22), [[60, 5, true]]),
        workout(at(2026, 12, 15), [[60, 5, true]]),
        workout(at(2026, 12, 8), [[60, 5, true]]),
        workout(at(2026, 11, 24), [[60, 5, true]]),
      ],
      NOW,
    );
    expect(stats.streakWeeks).toBe(3);
  });

  it('本週還沒練時從上週往回算，不算中斷', () => {
    const stats = weeklyStats(
      [workout(at(2026, 12, 16), [[60, 5, true]]), workout(at(2026, 12, 9), [[60, 5, true]])],
      NOW,
    );
    expect(stats.streakWeeks).toBe(2);
  });

  it('上週也沒練時為零', () => {
    expect(weeklyStats([workout(at(2026, 12, 9), [[60, 5, true]])], NOW).streakWeeks).toBe(0);
  });
});
