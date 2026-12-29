/** 動作要點提示。 */
import { describe, expect, it } from 'vitest';
import { exerciseById, exercises } from '../data/exercises';
import { formCue } from './formCues';

describe('動作要點', () => {
  it('每個內建動作都有要點，除了靜態的核心動作都提醒慢慢放回', () => {
    for (const exercise of exercises) {
      const cue = formCue(exercise);
      expect(cue, exercise.name).toMatch(/^要點：/);
      expect(cue.includes('1–2 秒'), exercise.name).toBe(exercise.pattern !== '核心穩定');
    }
  });

  it('自訂動作依模式顯示；找不到動作或模式時不顯示', () => {
    const custom = { ...exerciseById.get('dumbbell-curl')!, id: 'custom', name: '自訂彎舉' };
    expect(formCue(custom)).toBe(formCue(exerciseById.get('dumbbell-curl')));
    expect(formCue({ ...custom, pattern: '其他' })).toBe('');
    expect(formCue(undefined)).toBe('');
  });
});
