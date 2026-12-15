/** 內建的 A／B／C 全身課表，加入後就是一般課表，可自由修改。 */
import type { PlanExercise, TrainingPlan } from '../types/plan';
import { newPlan, newPlanDay, newPlanExercise } from './plans';

type Row = [exerciseId: string, target?: number, unit?: PlanExercise['targetUnit']];

/** 每週三天輪替；大肌群在前、手臂與核心在後。沒寫目標的動作是 3 組 10 次。 */
const DAYS: { name: string; rows: Row[] }[] = [
  {
    name: 'A 背部與推力',
    rows: [
      ['lat-pulldown'],
      ['machine-chest-press'],
      ['leg-press'],
      ['lying-leg-curl'],
      ['crunch', 15],
    ],
  },
  {
    name: 'B 推力與下肢',
    rows: [
      ['machine-row'],
      ['dumbbell-bench-press'],
      ['leg-extension'],
      ['cable-kickback'],
      ['plank', 30, 'seconds'],
    ],
  },
  {
    name: 'C 全身與手臂',
    rows: [
      ['assisted-pull-up'],
      ['machine-chest-press'],
      ['leg-press'],
      ['dumbbell-curl'],
      ['rope-pushdown'],
    ],
  },
];

/** 建立一份新的 A／B／C 課表草稿，每次呼叫都有獨立 id。 */
export function buildStarterPlan(): TrainingPlan {
  return {
    ...newPlan('A／B／C 全身課表', 'multi'),
    days: DAYS.map(({ name, rows }) => ({
      ...newPlanDay(name),
      exercises: rows.map(([exerciseId, target = 10, targetUnit = 'reps']) => ({
        ...newPlanExercise(exerciseId),
        target,
        targetUnit,
      })),
    })),
  };
}
