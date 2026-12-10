/** 臨時訓練的預設目標、追加動作與轉存課表。 */
import type { Exercise } from '../types/exercise';
import type { Gym } from '../types/domain';
import type { PlanExercise, TrainingPlan } from '../types/plan';
import type { Workout } from '../types/workout';
import { newPlan, newPlanExercise } from './plans';
import { MAX_WORKOUT_SETS, newWorkout, newWorkoutExercise, workoutSummary } from './workouts';

function planExercise(exercise: Exercise, catalog: ReadonlyMap<string, Exercise>): PlanExercise {
  const row = newPlanExercise(exercise.id, catalog);
  return exercise.id === 'plank' ? { ...row, target: 30, targetUnit: 'seconds' } : row;
}

/** 啟動臨時訓練，課表只作為快照來源。 */
export function newQuickWorkout(
  exercise: Exercise,
  gym: Gym | null,
  catalog: ReadonlyMap<string, Exercise>,
): Workout {
  const plan = newPlan('臨時訓練', 'single');
  const day = plan.days[0]!;
  day.exercises = [planExercise(exercise, catalog)];
  return { ...newWorkout(plan, day.id, gym, catalog), quick: true };
}

/** 在 500 組上限內新增預設動作，保留既有填寫進度。 */
export function appendQuickExercise(
  workout: Workout,
  exercise: Exercise,
  catalog: ReadonlyMap<string, Exercise>,
): Workout | undefined {
  if (!workout.quick || workout.status !== 'active') return;
  const row = planExercise(exercise, catalog);
  if (workoutSummary(workout).total + row.sets > MAX_WORKOUT_SETS) return;
  return { ...workout, exercises: [...workout.exercises, newWorkoutExercise(row, exercise)] };
}

/** 從實際做過的動作、已完成組數和原定目標建立單堂課表。 */
export function quickWorkoutPlan(workout: Workout): TrainingPlan {
  if (!workout.quick || workout.status !== 'completed') throw new Error('Workout not completed');
  const plan = newPlan('臨時訓練課表', 'single');
  return {
    ...plan,
    id: workout.planId,
    days: [
      {
        ...plan.days[0]!,
        id: workout.dayId,
        exercises: workout.exercises.flatMap((row) => {
          const sets = row.sets.filter((set) => set.completed).length;
          return sets
            ? [
                {
                  id: crypto.randomUUID(),
                  exerciseId: row.exerciseId,
                  sets,
                  target: row.target,
                  targetUnit: row.targetUnit,
                },
              ]
            : [];
        }),
      },
    ],
  };
}
