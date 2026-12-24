/** 使用目前廠區可執行的動作建立可編輯課表。 */
import type { Exercise } from '../types/exercise';
import { exercises } from '../data/exercises';
import type { Gym } from '../types/domain';
import type { TrainingPlan } from '../types/plan';
import { canPerform } from './exercises';
import { knownInventory } from './inventory';
import { newPlan, newPlanDay, newPlanExercise } from './plans';

/** 自動排課的組數與次數方向。 */
export type PlanGoal = 'strength' | 'muscle' | 'general';

const GOALS = {
  strength: { name: '肌力', sets: 4, reps: 5 },
  muscle: { name: '增肌', sets: 3, reps: 10 },
  general: { name: '一般體能', sets: 2, reps: 12 },
};
const PATTERNS = [
  ['蹲', '水平推', '水平拉', '髖鉸鏈', '核心穩定'],
  ['髖鉸鏈', '垂直推', '垂直拉', '蹲', '核心穩定'],
  ['蹲', '水平推', '垂直拉', '水平拉', '肘屈'],
];

/** 每天至多五個不同動作，複合動作優先，器材不足時用相容動作補位。 */
export function buildAutoPlan(
  gym: Gym,
  days: number,
  goal: PlanGoal,
  catalog: Exercise[] = exercises,
): TrainingPlan | undefined {
  if (!Number.isInteger(days) || days < 1 || days > 5) return;
  const inventory = knownInventory(gym.inventory);
  const options = catalog.filter((item) => !item.archived && canPerform(item, inventory));
  if (!options.length) return;
  const preset = GOALS[goal];
  const catalogById = new Map(catalog.map((item) => [item.id, item]));
  const plan = newPlan(`${gym.name}・${preset.name}課表`, days === 1 ? 'single' : 'multi');
  plan.days = Array.from({ length: days }, (_, index) => {
    const day = newPlanDay(`第 ${index + 1} 天`);
    const patterns = PATTERNS[index % PATTERNS.length] ?? [];
    const selected = patterns.flatMap((pattern) => {
      const choices = options.filter((item) => item.pattern === pattern);
      const item = choices[index % choices.length];
      return item ? [item] : [];
    });
    const extras = options.filter(
      (item) => !selected.some((chosen) => chosen.pattern === item.pattern),
    );
    day.exercises = [...selected, ...extras].slice(0, 5).map((item) => ({
      ...newPlanExercise(item.id, catalogById),
      sets: preset.sets,
      target: item.pattern === '核心穩定' ? 30 : preset.reps,
      targetUnit: item.pattern === '核心穩定' ? 'seconds' : 'reps',
    }));
    return day;
  });
  return plan;
}
